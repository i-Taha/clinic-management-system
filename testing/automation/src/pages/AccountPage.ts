import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';

/** "My account": change own password. */
export class AccountPage extends BasePage {
  private readonly currentPassword: Locator;
  private readonly newPassword: Locator;
  private readonly confirmPassword: Locator;
  private readonly submitButton: Locator;

  constructor(page: Page) {
    super(page);
    this.currentPassword = this.Field('Current password');
    this.newPassword = this.Field('New password');
    this.confirmPassword = this.Field('Confirm new password');
    this.submitButton = this.Button('Change password');
  }

  protected get pageName(): string {
    return 'Account';
  }

  async ChangePassword(current: string, next: string, confirm: string = next): Promise<void> {
    await this.currentPassword.fill(current);
    await this.newPassword.fill(next);
    await this.confirmPassword.fill(confirm);
    await this.submitButton.click();
  }

  async ExpectPasswordChanged(): Promise<void> {
    await expect(this.page.getByText('Your password was changed')).toBeVisible();
  }

  async ExpectFieldError(text: string | RegExp): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: text }).first()).toBeVisible();
  }
}
