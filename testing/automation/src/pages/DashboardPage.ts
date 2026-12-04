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

  async ExpectSignedOut(): Promise<void> {
    await expect(this.page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expect(this.signOutButton).toBeHidden();
  }

  async FocusSkipLinkWithKeyboard(): Promise<void> {
    await this.page.keyboard.press('Tab');
    await expect(this.skipLink).toBeFocused();
  }

  /** Dashboard widget cards are sections labelled by their title. */
  async ExpectWidgets(titles: string[]): Promise<void> {
    for (const title of titles) {
      await expect(this.page.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible();
    }
    await expect(this.page.getByRole('heading', { level: 2 })).toHaveCount(titles.length);
  }

  async ExpectWidgetsAvailable(): Promise<void> {
    await expect(this.page.getByText('Not available')).toHaveCount(0);
  }

  async ExpectAccessRestricted(): Promise<void> {
    await expect(this.page.getByText('Access restricted')).toBeVisible();
    await expect(this.page.getByText(/does not include access/)).toBeVisible();
  }

  async OpenRoute(path: string): Promise<void> {
    await this.page.goto(path);
  }

  /** With print media the main navigation is not rendered on paper. */
  async ExpectNavigationHiddenForPrint(): Promise<void> {
    await expect(this.page.getByRole('navigation', { name: 'Main' })).toBeHidden();
  }
}
