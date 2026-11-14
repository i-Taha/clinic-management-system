import { useContext, useState, type FormEvent } from 'react';
import { Badge, Banner, Button, ConfirmDialog, DataTable, Modal, Skeleton, TextField, ToastContext } from '../../../shared/ui-kit';
import { CreateService, ListServices, UpdateService, type Service } from './billing-api';
import { ToFieldMessages, ToMessage } from './form-errors';
import { CentsToInput, FormatCents, ParseDollarsToCents } from './money';
import { useLoad } from './use-load';

function ServiceForm({ service, onClose, onSaved }: { service: Service | null; onClose: () => void; onSaved: () => void }) {
  const toast = useContext(ToastContext);
  const [code, setCode] = useState(service?.code ?? '');
  const [name, setName] = useState(service?.name ?? '');
  const [price, setPrice] = useState(service ? CentsToInput(service.priceCents) : '');
  const [taxable, setTaxable] = useState(service?.taxApplicable ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const cents = ParseDollarsToCents(price);
    const found: Record<string, string> = {};
    if (!service && !code.trim()) found.code = 'Code is required';
    if (!name.trim()) found.name = 'Name is required';
    if (Number.isNaN(cents)) found.priceCents = 'Enter a price such as 25 or 25.50';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      if (service) await UpdateService(service.id, { name: name.trim(), priceCents: cents, taxApplicable: taxable });
      else await CreateService({ code: code.trim(), name: name.trim(), priceCents: cents, taxApplicable: taxable });
      toast.Show('Service saved', 'success');
      onSaved();
    } catch (cause) {
      setErrors({ ...ToFieldMessages(cause), form: ToMessage(cause, 'Could not save') });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={service ? `Edit ${service.code}` : 'New service'} onClose={onClose}>
      <form className="bil-form" onSubmit={(event) => void Submit(event)} noValidate>
        {errors.form ? <Banner kind="error">{errors.form}</Banner> : null}
        {service ? null : <TextField label="Code" value={code} error={errors.code} onChange={(e) => setCode(e.target.value)} />}
        <TextField label="Name" value={name} error={errors.name} onChange={(e) => setName(e.target.value)} />
        <TextField
          label="Price (USD)"
          inputMode="decimal"
          hint="Placeholder prices only until the clinic sets its own"
          value={price}
          error={errors.priceCents}
          onChange={(e) => setPrice(e.target.value)}
        />
        <label className="bil-check">
          <input type="checkbox" checked={taxable} onChange={(e) => setTaxable(e.target.checked)} />
          Tax applies to this service
        </label>
        <div className="bil-form__actions">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** US-BIL-001: service and price catalogue. Anyone with billing.read can look; catalogue.manage can change it. */
export function CataloguePanel({ canManage }: { canManage: boolean }) {
  const toast = useContext(ToastContext);
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const [toggling, setToggling] = useState<Service | null>(null);
  const load = useLoad(() => ListServices(false), 'services');

  async function ConfirmToggle(): Promise<void> {
    if (!toggling) return;
    try {
      await UpdateService(toggling.id, { isActive: !toggling.isActive });
      toast.Show(toggling.isActive ? 'Service deactivated' : 'Service reactivated', 'success');
      load.Reload();
    } catch (cause) {
      toast.Show(ToMessage(cause, 'Could not update the service'), 'error');
    } finally {
      setToggling(null);
    }
  }

  const columns = [
    { key: 'code', header: 'Code', Cell: (row: Service) => row.code },
    { key: 'name', header: 'Name', Cell: (row: Service) => row.name },
    { key: 'price', header: 'Price', Cell: (row: Service) => FormatCents(row.priceCents) },
    { key: 'tax', header: 'Tax', Cell: (row: Service) => (row.taxApplicable ? 'Yes' : 'No') },
    { key: 'status', header: 'Status', Cell: (row: Service) => <Badge kind={row.isActive ? 'success' : 'neutral'}>{row.isActive ? 'Active' : 'Inactive'}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      Cell: (row: Service) =>
        canManage ? (
          <span className="bil-row-actions">
            <Button variant="secondary" onClick={() => setEditing(row)}>Edit</Button>
            <Button variant="ghost" onClick={() => setToggling(row)}>{row.isActive ? 'Deactivate' : 'Reactivate'}</Button>
          </span>
        ) : null,
    },
  ];

  return (
    <section aria-label="Service catalogue">
      <div className="bil-toolbar">
        <p className="bil-note">Sample services with placeholder prices. Replace them with the clinic's own price list.</p>
        {canManage ? <Button onClick={() => setEditing('new')}>New service</Button> : null}
      </div>
      {load.error ? <Banner kind="error">{load.error} <Button variant="secondary" onClick={load.Reload}>Retry</Button></Banner> : null}
      {load.loading && !load.data ? (
        <Skeleton lines={4} />
      ) : (
        <DataTable caption="Services" columns={columns} rows={load.data ?? []} RowKey={(row) => row.id} emptyTitle="No services yet" emptyMessage="Add the first service to start invoicing." />
      )}
      {editing ? (
        <ServiceForm
          service={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load.Reload();
          }}
        />
      ) : null}
      {toggling ? (
        <ConfirmDialog
          title={toggling.isActive ? 'Deactivate service?' : 'Reactivate service?'}
          message={toggling.isActive ? `${toggling.name} can no longer be added to new invoices. Past invoices are unchanged.` : `${toggling.name} can be added to invoices again.`}
          confirmLabel={toggling.isActive ? 'Deactivate' : 'Reactivate'}
          destructive={toggling.isActive}
          onConfirm={() => void ConfirmToggle()}
          onCancel={() => setToggling(null)}
        />
      ) : null}
    </section>
  );
}
