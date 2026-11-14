import { AppError } from '../../../shared/http';
import type { Actor, AddendumDto, NoteDto, NoteRow } from '../types/visit-types';
import type { AddendumInput, CreateNoteInput, UpdateNoteInput } from '../validation/visit-schemas';
import type { AddendumRow } from '../repository/addendum-repository';
import { ComputeNoteMac } from './note-mac';
import { BuildAudit, OrNull, RequireOpenVisit, RequireVisit, type VisDeps } from './vis-deps';
import { ToNoteDto } from './visit-mapper';

const NOTE_LOCKED_MESSAGE = 'This note is signed and locked. Add an addendum instead.';

export class NoteService {
  constructor(private readonly deps: VisDeps) {}

  /** US-VIS-003: creates a draft on an open visit. */
  CreateDraft(actor: Actor, visitId: string, input: CreateNoteInput): NoteDto {
    const { ctx, notes } = this.deps;
    RequireOpenVisit(this.deps, visitId);
    const id = ctx.ids.NewId();
    ctx.WithTransaction((db) => {
      notes.Insert({ id, visitId, noteType: input.noteType, body: input.body, createdBy: actor.userId, nowIso: ctx.clock.NowIso() });
      ctx.ports.audit.Record(BuildAudit(actor, 'note.draft_saved', 'clinical_note', id, `visit ${visitId}; created`), db);
    });
    return ToNoteDto(this.deps, notes.FindById(id) as NoteRow);
  }

  /** Saves the draft body (auto-save and manual save are both audited). A signed note answers 409 NOTE_LOCKED (G-08). */
  SaveDraft(actor: Actor, noteId: string, input: UpdateNoteInput): NoteDto {
    const { ctx, notes } = this.deps;
    const note = this.RequireNote(noteId);
    if (note.status === 'signed') throw AppError.Conflict('NOTE_LOCKED', NOTE_LOCKED_MESSAGE);
    this.RequireAuthor(actor, note, 'edit');
    ctx.WithTransaction((db) => {
      if (!notes.UpdateDraftBody(noteId, input.body, ctx.clock.NowIso())) throw AppError.Conflict('NOTE_LOCKED', NOTE_LOCKED_MESSAGE);
      ctx.ports.audit.Record(BuildAudit(actor, 'note.draft_saved', 'clinical_note', noteId, `visit ${note.visitId}; updated`), db);
    });
    return ToNoteDto(this.deps, notes.FindById(noteId) as NoteRow);
  }

  /**
   * US-VIS-004: the authoring doctor signs; the body MAC is computed with the note-MAC key and the row becomes immutable
   * (service guard here, CHECK constraint and trigger in the database). The visit needs a chief complaint (AC-VIS-003-3).
   */
  SignNote(actor: Actor, noteId: string): NoteDto {
    const { ctx, notes, visits } = this.deps;
    const note = this.RequireNote(noteId);
    if (note.status === 'signed') throw AppError.Conflict('NOTE_LOCKED', 'This note is already signed.');
    this.RequireAuthor(actor, note, 'sign');
    const visit = visits.FindById(note.visitId);
    if (!visit || !visits.ReadContent(visit).chiefComplaint?.trim()) {
      throw AppError.Validation('The visit is incomplete', { chiefComplaint: ['Chief complaint is required before a note can be signed.'] });
    }
    const mac = ComputeNoteMac(ctx.crypto.keys.noteMacKey, notes.ReadBody(note));
    ctx.WithTransaction((db) => {
      if (!notes.Sign(noteId, actor.userId, mac, ctx.clock.NowIso())) throw AppError.Conflict('NOTE_LOCKED', 'This note is already signed.');
      ctx.ports.audit.Record(BuildAudit(actor, 'note.signed', 'clinical_note', noteId, `visit ${note.visitId}`), db);
    });
    ctx.Publish('NoteSigned', { noteId, visitId: note.visitId });
    return ToNoteDto(this.deps, notes.FindById(noteId) as NoteRow);
  }

  /** US-VIS-005: dated addendum to a signed note; the original row is never touched. */
  AddAddendum(actor: Actor, noteId: string, input: AddendumInput): AddendumDto {
    const { ctx, addenda } = this.deps;
    const note = this.RequireNote(noteId);
    if (note.status !== 'signed') throw AppError.Conflict('INVALID_STATE', 'Addenda can only be added to signed notes.');
    const id = ctx.ids.NewId();
    ctx.WithTransaction((db) => {
      addenda.Insert({ id, noteId, body: input.body, reason: input.reason, createdBy: actor.userId, createdAt: ctx.clock.NowIso() });
      ctx.ports.audit.Record(BuildAudit(actor, 'note.addendum_added', 'note_addendum', id, `note ${noteId}; visit ${note.visitId}`), db);
    });
    return this.ToAddendumDto(addenda.ListForNote(noteId).find((row) => row.id === id) as AddendumRow);
  }

  /** Addenda of a note in chronological order; audited as a note read. */
  ListAddenda(actor: Actor, noteId: string, audit = true): AddendumDto[] {
    const { ctx, addenda } = this.deps;
    const note = this.RequireNote(noteId);
    RequireVisit(this.deps, note.visitId);
    const rows = addenda.ListForNote(noteId);
    if (audit) ctx.ports.audit.Record(BuildAudit(actor, 'note.addenda.read', 'clinical_note', noteId, `${rows.length} addenda`), ctx.db);
    return rows.map((row) => this.ToAddendumDto(row));
  }

  private ToAddendumDto(row: AddendumRow): AddendumDto {
    const authorName = OrNull(() => this.deps.ports.staff.FindDoctorName(row.createdBy));
    return { id: row.id, noteId: row.noteId, body: this.deps.addenda.ReadBody(row), reason: row.reason, createdBy: row.createdBy, authorName, createdAt: row.createdAt };
  }

  private RequireNote(noteId: string): NoteRow {
    const note = this.deps.notes.FindById(noteId);
    if (!note) throw AppError.NotFound('Note not found');
    return note;
  }

  private RequireAuthor(actor: Actor, note: NoteRow, verb: 'edit' | 'sign'): void {
    if (note.createdBy === actor.userId) return;
    // F-06: service-level denial is audited (IDs only, no note content); the audit row commits on its own.
    this.deps.ctx.ports.audit.Record(
      BuildAudit(actor, `note.${verb}_denied`, 'clinical_note', note.id, `visit ${note.visitId}; not the author`, 'denied'),
    );
    throw AppError.Forbidden(`Only the authoring doctor can ${verb} this note`);
  }
}
