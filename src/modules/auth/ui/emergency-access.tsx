import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, Banner, Button, TextField, api } from '../../../shared/ui-kit';

const MIN_REASON = 15;

interface MeInfo {
  permissions: string[];
  breakGlass: { breakGlassId: string; patientId: string; expiresAt: string } | null;
}

/** US-AUT-006: request or end time-boxed emergency access. Hidden for roles without `breakglass.use`. */
export function EmergencyAccess() {
  const [me, setMe] = useState<MeInfo | null>(null);
  const [patientId, setPatientId] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ kind: 'error' | 'info' | 'success'; text: string } | null>(null);

  const Load = useCallback(async () => {
    try {
      setMe((await api.Get<MeInfo>('/auth/me')).data);
    } catch {
      setMe(null);
    }
  }, []);

  useEffect(() => {
    void Load();
  }, [Load]);

  if (!me?.permissions.includes('breakglass.use')) return null;

  const Submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setNotice(null);
    const found: Record<string, string> = {};
    if (!patientId.trim()) found.patientId = 'Enter the patient ID.';
    if (reason.trim().length < MIN_REASON)
      found.reason = `A reason of at least ${MIN_REASON} characters is required.`;
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    try {
      await api.Post('/break-glass', { patientId: patientId.trim(), reason: reason.trim() });
      setNotice({ kind: 'success', text: 'Emergency access started. Every access is logged and reviewed.' });
      setReason('');
      await Load();
    } catch (caught) {
      const disabled = caught instanceof ApiError && caught.code === 'BREAK_GLASS_DISABLED';
      setNotice({
        kind: disabled ? 'info' : 'error',
        text: caught instanceof ApiError ? caught.message : 'Could not start emergency access.',
      });
    }
  };

  const End = async (): Promise<void> => {
    if (!me.breakGlass) return;
    await api.Post(`/break-glass/${me.breakGlass.breakGlassId}/end`);
    await Load();
  };

  return (
    <div className="aut-emergency">
      <h2>Emergency access</h2>
      <p className="aut-hint">
        Use only when delay would harm care. A reason is mandatory, access lasts a limited time and the
        request is reviewed by an Admin. This feature is switched off unless the clinic enables it.
      </p>
      {notice ? <Banner kind={notice.kind}>{notice.text}</Banner> : null}
      {me.breakGlass ? (
        <Banner kind="warning" title="Emergency access active">
          Patient {me.breakGlass.patientId} until {new Date(me.breakGlass.expiresAt).toLocaleTimeString()}.{' '}
          <Button variant="secondary" onClick={() => void End()}>
            End emergency access
          </Button>
        </Banner>
      ) : null}
      <form className="aut-form" onSubmit={(event) => void Submit(event)} noValidate>
        <TextField
          label="Patient ID"
          value={patientId}
          error={errors.patientId}
          onChange={(e) => setPatientId(e.target.value)}
        />
        <TextField
          label="Reason"
          hint={`At least ${MIN_REASON} characters`}
          value={reason}
          error={errors.reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="aut-actions">
          <Button type="submit" variant="danger">
            Start emergency access
          </Button>
        </div>
      </form>
    </div>
  );
}
