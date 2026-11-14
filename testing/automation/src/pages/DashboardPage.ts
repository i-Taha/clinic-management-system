import { expect, type Locator, type Page } from '@playwright/test';
import { NavMenu } from '../components/nav-menu';
import { BasePage } from './BasePage';

/** Authenticated application shell + dashboard route. */
export class DashboardPage extends BasePage {
  readonly navMenu: NavMenu;
  private readonly signOutButton: Locator;
  private readonly mainRegion: Locator;
  private readonly skipLink: Locator;

  constructor(page: Page) {
    super(page);
    this.navMenu = new NavMenu(page);
    this.signOutButton = page.getByRole('button', { name: 'Sign out' });
    this.mainRegion = page.getByRole('main');
    this.skipLink = page.getByRole('link', { name: 'Skip to content' });
  }

  protected get pageName(): string {
    return 'Dashboard';
  }

  async ExpectShellVisible(): Promise<void> {
    await expect(this.mainRegion).toBeVisible();
    await this.navMenu.ExpectVisible();
    await expect(this.signOutButton).toBeVisible();
  }

  async ExpectSignedInAs(displayName: string, role: string): Promise<void> {
    const header = this.page.getByRole('banner');
    await expect(header).toContainText(displayName);
    await expect(header).toContainText(role);
  }

  async SignOut(): Promise<void> {
    await this.signOutButton.click();
  }

  async FocusSkipLinkWithKeyboard(): Promise<void> {
    await this.page.keyboard.press('Tab');
    await expect(this.skipLink).toBeFocused();
  }
}
