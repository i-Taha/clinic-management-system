import { expect, type Locator, type Page } from '@playwright/test';
import { DataTable } from '../components/data-table';
import { BasePage } from './BasePage';

/** Admin: users list with search and filters. */
export class UsersPage extends BasePage {
  readonly table: DataTable;
  private readonly searchField: Locator;

  constructor(page: Page) {
    super(page);
    this.table = new DataTable(page, 'Users');
    this.searchField = this.Field('Search');
  }

  protected get pageName(): string {
    return 'Users';
  }

  async SearchFor(text: string): Promise<void> {
    await this.searchField.fill(text);
  }

  async ExpectUserListed(username: string, status: 'Active' | 'Deactivated' | 'Locked'): Promise<void> {
    await expect(this.table.RowContaining(username).first()).toContainText(status);
  }

  async OpenUser(username: string): Promise<UserDetailPage> {
    await this.table.RowContaining(username).getByRole('link', { name: username, exact: true }).click();
    return new UserDetailPage(this.page);
  }

  async OpenAddUser(): Promise<UserFormPage> {
    await this.page.getByRole('link', { name: 'Add user' }).click();
    return new UserFormPage(this.page);
  }
}

/** Admin: create-user form. */
export class UserFormPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  protected get pageName(): string {
    return 'NewUser';
  }

  async FillAndSubmit(user: {
    username: string;
    displayName: string;
    role: string;
    password: string;
  }): Promise<void> {
    await this.Field('Username').fill(user.username);
    await this.Field('Display name').fill(user.displayName);
    await this.Field('Role').selectOption({ label: user.role });
    await this.Field('Temporary password').fill(user.password);
    await this.Button('Create user').click();
  }

  async ExpectFieldError(text: string | RegExp): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: text }).first()).toBeVisible();
  }
}

/** Admin: user detail with reset password / deactivate. */
export class UserDetailPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  protected get pageName(): string {
    return 'Users';
  }

  async ExpectUser(displayName: string, username: string): Promise<void> {
    await expect(this.Heading(displayName, 1)).toBeVisible();
    await expect(this.page.getByRole('main').getByText(username, { exact: true })).toBeVisible();
  }

  async ExpectLocked(): Promise<void> {
    await expect(this.page.getByRole('main').getByText('Locked', { exact: true })).toBeVisible();
  }

  async ResetPasswordWith(newPassword: string): Promise<void> {
    await this.Button('Reset password').click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByLabel('New password (optional)').fill(newPassword);
    await dialog.getByRole('button', { name: 'Set this password' }).click();
    await expect(dialog.getByText('The password was changed')).toBeVisible();
    await dialog.getByRole('button', { name: 'Done' }).click();
  }

  async Deactivate(): Promise<void> {
    await this.Button('Deactivate').click();
    await this.page.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click();
    await expect(this.page.getByText('User deactivated.')).toBeVisible();
  }

  async ExpectDeactivated(): Promise<void> {
    await expect(this.page.getByRole('main').getByText('Deactivated', { exact: true })).toBeVisible();
  }
}
