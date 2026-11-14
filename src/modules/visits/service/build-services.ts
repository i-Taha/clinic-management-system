import type { ModuleContext } from '../../../shared/module-api';
import { AddendumRepository } from '../repository/addendum-repository';
import { DiagnosisRepository } from '../repository/diagnosis-repository';
import { Icd10Repository } from '../repository/icd10-repository';
import { NoteRepository } from '../repository/note-repository';
import { VisitRepository } from '../repository/visit-repository';
import { VitalsRepository } from '../repository/vitals-repository';
import type { ExternalPorts } from '../types/external-ports';
import { DiagnosisService } from './diagnosis-service';
import { NoteService } from './note-service';
import type { VisDeps } from './vis-deps';
import { VisitService } from './visit-service';
import { VitalsService } from './vitals-service';

export interface VisServices {
  deps: VisDeps;
  visits: VisitService;
  vitals: VitalsService;
  diagnoses: DiagnosisService;
  notes: NoteService;
}

/** Composition of repositories and services for one module instance. */
export function BuildServices(ctx: ModuleContext, ports: ExternalPorts): VisServices {
  const { cipher } = ctx.crypto;
  const deps: VisDeps = {
    ctx,
    ports,
    visits: new VisitRepository(ctx.db, cipher),
    vitals: new VitalsRepository(ctx.db),
    diagnoses: new DiagnosisRepository(ctx.db, cipher),
    icd10: new Icd10Repository(ctx.db),
    notes: new NoteRepository(ctx.db, cipher),
    addenda: new AddendumRepository(ctx.db, cipher),
  };
  return {
    deps,
    visits: new VisitService(deps),
    vitals: new VitalsService(deps),
    diagnoses: new DiagnosisService(deps),
    notes: new NoteService(deps),
  };
}
