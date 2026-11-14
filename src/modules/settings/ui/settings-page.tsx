import { useState } from 'react';
import { Tabs } from '../../../shared/ui-kit';
import { BackupTab } from './backup-tab';
import { EncryptionTab, RetentionTab } from './insight-tabs';
import { ModulesTab } from './modules-tab';
import { SettingsFormTab } from './settings-form-tab';
import './settings.css';

const TABS = [
  { id: 'clinic', label: 'Clinic profile' },
  { id: 'operations', label: 'Operations' },
  { id: 'security', label: 'Security' },
  { id: 'modules', label: 'Modules' },
  { id: 'backup', label: 'Backup and restore' },
  { id: 'retention', label: 'Retention' },
  { id: 'encryption', label: 'Encryption' },
];

function Panel({ activeId }: { activeId: string }) {
  switch (activeId) {
    case 'operations':
      return <SettingsFormTab groups={['operations', 'billing']} title="Operational settings" />;
    case 'security':
      return <SettingsFormTab groups={['security']} title="Security settings" />;
    case 'modules':
      return <ModulesTab />;
    case 'backup':
      return <BackupTab />;
    case 'retention':
      return <RetentionTab />;
    case 'encryption':
      return <EncryptionTab />;
    default:
      return <SettingsFormTab groups={['clinic']} title="Clinic profile" />;
  }
}

/** Settings and Backup page (M10): one tabbed screen for Admins. */
export function SettingsPage() {
  const [activeId, setActiveId] = useState('clinic');
  return (
    <div className="set-page">
      <h1>Settings</h1>
      <Tabs tabs={TABS} activeId={activeId} onChange={setActiveId}>
        <Panel activeId={activeId} />
      </Tabs>
    </div>
  );
}
