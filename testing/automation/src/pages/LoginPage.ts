import { expect, type Locator, type Page } from '@playwright/test';
import type { UserData } from '../data/data-schema';
import { BasePage } from './BasePage';

export class LoginPage extends BasePage {
  private readonly usernameField: Locator;
  private readonly passwordField: Locator;
  private readonly signInButton: Locator;
  private readonly errorBanner: Locator;
  private readonly heading: Locator;

  constructor(page: Page) {
    super(page);
    this.usernameField = page.getByLabel('Username');
    this.passwordField = page.getByLabel('Password');
    this.signInButton = page.getByRole('button', { name: 'Sign in' });
    this.errorBanner = page.getByRole('alert');
    this.heading = page.getByRole('heading', { level: 1 });
  }

  protected get pageName(): string {
    return 'Login';
  }

  async ExpectFormVisible(): Promise<void> {
    await expect(this.heading).toBeVisible();
    await expect(this.usernameField).toBeVisible();
    await expect(this.passwordField).toBeVisible();
    await expect(this.signInButton).toBeVisible();
  }

  async ExpectApplicationTitle(): Promise<void> {
    await expect(this.page).toHaveTitle(/Clinic Management System/);
  }

  async ExpectUsernameFocused(): Promise<void> {
    await expect(this.usernameField).toBeFocused();
  }

  async TabThroughForm(): Promise<void> {
    await this.usernameField.focus();
    await this.page.keyboard.press('Tab');
    await expect(this.passwordField).toBeFocused();
    await this.page.keyboard.press('Tab');
    await expect(this.signInButton).toBeFocused();
  }

  async FillCredentials(username: string, password: string): Promise<void> {
    await this.usernameField.fill(username);
    await this.passwordField.fill(password);
  }

  async SubmitCredentials(username: string, password: string): Promise<void> {
    await this.FillCredentials(username, password);
    await this.signInButton.click();
  }

  async SignInAs(user: UserData): Promise<void> {
    await this.SubmitCredentials(user.username, user.password);
  }

  async ExpectErrorMessage(message: string): Promise<void> {
    await expect(this.errorBanner).toContainText(message);
  }
}
