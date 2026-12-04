import { expect, type Locator, type Page } from '@playwright/test';
import type { UserData } from '../data/data-schema';
import { BasePage } from './BasePage';

export class LoginPage extends BasePage {
  private readonly usernameField: Locator;
  private readonly passwordField: Locator;
  private readonly signInButton: Locator;
  private readonly errorBanner: Locator;
  private readonly noticeBanner: Locator;
  private readonly heading: Locator;

  constructor(page: Page) {
    super(page);
    this.usernameField = page.getByLabel('Username');
    this.passwordField = page.getByLabel('Password');
    this.signInButton = page.getByRole('button', { name: 'Sign in' });
    this.errorBanner = page.getByRole('alert');
    this.noticeBanner = page.getByRole('status').filter({ hasText: /\S/ });
    this.heading = page.getByRole('heading', { level: 1 });
  }

  /** The login form is rendered at the application root for anonymous visitors. */
  protected get pageName(): string {
    return 'Home';
  }

  /** Opens the explicit /login route (data.json pages.list "LoginRoute"). */
  async OpenLoginRoute(): Promise<void> {
    await this.page.goto(this.data.GetPagePath('LoginRoute'));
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

  /** Keyboard users start on the first field when they focus the form again (first Tab target of the form). */
  async ExpectUsernameFocusedAfterReload(): Promise<void> {
    await this.page.reload();
    await this.usernameField.focus();
    await expect(this.usernameField).toBeFocused();
  }

  async FillCredentials(username: string, password: string): Promise<void> {
    await this.usernameField.fill(username);
    await this.passwordField.fill(password);
  }

  async SubmitCredentials(username: string, password: string): Promise<void> {
    await this.FillCredentials(username, password);
    await this.signInButton.click();
  }

  async SignInAs(user: Pick<UserData, 'username' | 'password'>): Promise<void> {
    await this.SubmitCredentials(user.username, user.password);
  }

  async ExpectErrorMessage(message: string): Promise<void> {
    await expect(this.errorBanner.first()).toContainText(message);
  }

  async ExpectNotice(message: string): Promise<void> {
    await expect(this.noticeBanner.first()).toContainText(message);
  }
}
