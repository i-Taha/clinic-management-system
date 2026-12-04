import { expect, type Locator, type Page } from '@playwright/test';
import { DataTable } from '../components/data-table';
import { BasePage } from './BasePage';

/** Settings: clinic profile, modules enable/disable, backup & restore. */
export class SettingsPage extends BasePage {
  readonly modules: DataTable;
  readonly backups: DataTable;
  private readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.modules = new DataTable(page, 'Modules and their state');
    this.backups = new DataTable(page, 'Backup and restore history');
    this.dialog = page.getByRole('dialog');
  }

  protected get pageName(): string {
    return 'Settings';
  }

  async OpenTab(name: string): Promise<void> {
    await this.page.getByRole('tab', { name }).click();
    await expect(this.page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
  }

  async ExpectTabs(names: string[]): Promise<void> {
    await expect(this.page.getByRole('tab')).toHaveText(names);
  }

  async SaveClinicName(name: string): Promise<void> {
    await this.Field('Name').fill(name);
    await this.Button('Save changes').click();
  }

  async ExpectClinicName(name: string): Promise<void> {
    await expect(this.Field('Name')).toHaveValue(name);
  }

  async ExpectSettingError(label: string): Promise<void> {
    await expect(this.Field(label)).toHaveAttribute('aria-invalid', 'true');
  }

  async SetNumberSetting(label: string, value: string): Promise<void> {
    await this.Field(label).fill(value);
    await this.Button('Save changes').click();
  }

  async ExpectModuleState(moduleName: string, state: 'Enabled' | 'Disabled'): Promise<void> {
    await expect(this.modules.RowContaining(moduleName).first()).toContainText(state);
  }

  async ExpectCoreModulesLocked(): Promise<void> {
    await expect(this.modules.RowContaining('Authentication & Access')).toContainText('Core - always on');
    await expect(this.modules.RowContaining('Audit & Compliance')).toContainText('Locked');
  }

  async DisableModule(moduleName: string): Promise<void> {
    await this.Button(`Disable ${moduleName}`).click();
    await this.ExpectToast(`${moduleName} disabled.`);
  }

  async EnableModule(moduleName: string): Promise<void> {
    await this.Button(`Enable ${moduleName}`).click();
    await this.ExpectToast(`${moduleName} enabled.`);
  }

  async CreateBackup(passphrase: string): Promise<void> {
    await this.Button('Create backup now').click();
    await this.dialog.getByLabel('Backup passphrase').fill(passphrase);
    await this.dialog.getByRole('button', { name: 'Create backup' }).click();
    await this.ExpectToast('Backup created.');
  }

  async ExpectShortPassphraseBlocked(passphrase: string): Promise<void> {
    await this.Button('Create backup now').click();
    await this.dialog.getByLabel('Backup passphrase').fill(passphrase);
    await expect(this.dialog.getByRole('alert')).toContainText('Use at least 12 characters');
    await expect(this.dialog.getByRole('button', { name: 'Create backup' })).toBeDisabled();
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }

  async ExpectBackupListed(): Promise<void> {
    await expect(this.backups.RowContaining('Backup').first()).toContainText('.cmsbk');
  }

  async VerifyFirstBackup(passphrase: string): Promise<void> {
    await this.backups.RowContaining('.cmsbk').first().getByRole('button', { name: 'Verify' }).click();
    await this.dialog.getByLabel('Backup passphrase').fill(passphrase);
    await this.dialog.getByRole('button', { name: 'Verify', exact: true }).click();
  }

  async ExpectVerifyFailed(): Promise<void> {
    await expect(this.dialog.getByRole('alert')).toBeVisible();
  }

  async CancelDialog(): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
  }

  async ReadNumberSetting(label: string): Promise<string> {
    return this.Field(label).inputValue();
  }
}
