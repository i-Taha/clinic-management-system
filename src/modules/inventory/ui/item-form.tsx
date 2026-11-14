import { useContext, useState, type FormEvent } from 'react';
import { Banner, Button, Modal, SelectField, TextField, ToastContext } from '../../../shared/ui-kit';
import { ToFieldMessages, ToMessage, ToWholeNumber } from './form-errors';
import { CreateItem, UpdateItem, type Item, type ItemCategory } from './inventory-api';

interface ItemFormProps {
  /** Item being edited; null creates a new one. */
  item: Item | null;
  onClose: () => void;
  onSaved: () => void;
}

interface FormValues {
  sku: string;
  name: string;
  category: ItemCategory;
  unit: string;
  reorderLevel: string;
}

const CATEGORY_OPTIONS = [
  { value: 'medicine', label: 'Medicine' },
  { value: 'supply', label: 'Supply' },
];

function InitialValues(item: Item | null): FormValues {
  if (!item) return { sku: '', name: '', category: 'medicine', unit: '', reorderLevel: '0' };
  return { sku: item.sku, name: item.name, category: item.category, unit: item.unit, reorderLevel: String(item.reorderLevel) };
}

function ValidateValues(values: FormValues, isNew: boolean): Record<string, string> {
  const found: Record<string, string> = {};
  if (isNew && !values.sku.trim()) found.sku = 'SKU is required';
  if (!values.name.trim()) found.name = 'Name is required';
  if (!values.unit.trim()) found.unit = 'Unit is required';
  const level = ToWholeNumber(values.reorderLevel);
  if (!Number.isInteger(level) || level < 0) found.reorderLevel = 'Enter a whole number, 0 or more';
  return found;
}

/** Create / edit dialog for an inventory item (US-INV-001). The SKU is fixed after creation. */
export function ItemForm({ item, onClose, onSaved }: ItemFormProps) {
  const toast = useContext(ToastContext);
  const [values, setValues] = useState<FormValues>(InitialValues(item));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const Bind = (field: keyof FormValues) => (e: { target: { value: string } }) =>
    setValues({ ...values, [field]: e.target.value });

  async function Submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const found = ValidateValues(values, item === null);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      const body = {
        name: values.name.trim(),
        category: values.category,
        unit: values.unit.trim(),
        reorderLevel: Number(values.reorderLevel),
      };
      if (item) await UpdateItem(item.id, body);
      else await CreateItem({ ...body, sku: values.sku.trim() });
      toast.Show(item ? 'Item updated' : 'Item added', 'success');
      onSaved();
    } catch (cause) {
      setErrors(ToFieldMessages(cause));
      setFormError(ToMessage(cause, 'Could not save the item'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={item ? 'Edit item' : 'New item'} onClose={onClose}>
      <form onSubmit={(event) => void Submit(event)} className="inv-form" noValidate>
        {formError ? <Banner kind="error">{formError}</Banner> : null}
        <TextField label="SKU" value={values.sku} disabled={item !== null} error={errors.sku} onChange={Bind('sku')} />
        <TextField label="Name" value={values.name} error={errors.name} onChange={Bind('name')} />
        <SelectField label="Category" value={values.category} options={CATEGORY_OPTIONS} error={errors.category} onChange={Bind('category')} />
        <TextField label="Unit" hint="For example tablet, ml, box" value={values.unit} error={errors.unit} onChange={Bind('unit')} />
        <TextField
          label="Reorder level"
          hint="0 turns the low-stock alert off for this item"
          inputMode="numeric"
          value={values.reorderLevel}
          error={errors.reorderLevel}
          onChange={Bind('reorderLevel')}
        />
        <div className="inv-form__actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
