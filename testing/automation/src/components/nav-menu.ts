import { expect, type Locator, type Page } from '@playwright/test';

/** Main navigation landmark of the application shell. */
export class NavMenu {
  private readonly navigation: Locator;

  constructor(page: Page) {
    this.navigation = page.getByRole('navigation', { name: 'Main' });
  }

  async ExpectVisible(): Promise<void> {
    await expect(this.navigation).toBeVisible();
  }

  async ExpectItems(labels: string[]): Promise<void> {
    await expect(this.navigation.getByRole('link')).toHaveText(labels);
  }

  async ExpectContainsItems(labels: string[]): Promise<void> {
    for (const label of labels) {
      await expect(this.navigation.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
  }

  async GoTo(label: string): Promise<void> {
    await this.navigation.getByRole('link', { name: label, exact: true }).click();
  }
}
