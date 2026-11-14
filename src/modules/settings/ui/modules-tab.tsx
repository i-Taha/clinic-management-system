import { useContext, useState } from 'react';
import { api, Badge, Banner, Button, DataTable, Skeleton, ToastContext } from '../../../shared/ui-kit';
import type { ModuleStateItem } from '../service/module-state-service';
import { ErrorMessage, useApiResource } from './use-api-resource';

/** US-SET-002: enable or disable optional modules. Core modules show a locked state; data is never deleted. */
export function ModulesTab() {
  const toast = useContext(ToastContext);
  const resource = useApiResource<{ items: ModuleStateItem[] }>('/modules');
  const [busyCode, setBusyCode] = useState<string | null>(null);

  async function Toggle(item: ModuleStateItem): Promise<void> {
    setBusyCode(item.code);
    try {
      await api.Put(`/modules/${item.code}`, { enabled: !item.enabled });
      toast.Show(`${item.name} ${item.enabled ? 'disabled' : 'enabled'}.`, 'success');
      resource.Reload();
    } catch (failure) {
      toast.Show(ErrorMessage(failure, 'The module could not be changed.'), 'error');
    } finally {
      setBusyCode(null);
    }
  }

  if (resource.loading && !resource.data) return <Skeleton lines={6} />;
  if (resource.error) return <Banner kind="error">{resource.error}</Banner>;

  return (
    <div>
      <h2 className="set-section-title">Modules</h2>
      <Banner kind="info">
        Disabling a module hides its menu items and blocks its pages. Its data is kept and returns when you
        enable it again. Core modules cannot be disabled. The menu updates after the next page reload.
      </Banner>
      <DataTable
        caption="Modules and their state"
        rows={resource.data?.items ?? []}
        RowKey={(item) => item.code}
        columns={[
          { key: 'name', header: 'Module', Cell: (item) => `${item.name} (${item.code})` },
          { key: 'description', header: 'What it does', Cell: (item) => item.description },
          {
            key: 'state',
            header: 'State',
            Cell: (item) =>
              item.core ? (
                <Badge kind="info">Core - always on</Badge>
              ) : (
                <Badge kind={item.enabled ? 'success' : 'warning'}>
                  {item.enabled ? 'Enabled' : 'Disabled'}
                </Badge>
              ),
          },
          {
            key: 'action',
            header: 'Action',
            Cell: (item) =>
              item.core ? (
                <span className="cms-field__hint">Locked</span>
              ) : (
                <Button
                  variant={item.enabled ? 'secondary' : 'primary'}
                  disabled={busyCode === item.code}
                  onClick={() => void Toggle(item)}
                  aria-label={`${item.enabled ? 'Disable' : 'Enable'} ${item.name}`}
                >
                  {item.enabled ? 'Disable' : 'Enable'}
                </Button>
              ),
          },
        ]}
      />
    </div>
  );
}
