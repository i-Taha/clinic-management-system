import { expect, type Locator, type Page } from '@playwright/test';

/** Toast region of the UI kit (role=status, aria-live=polite). */
export class Toast {
  private readonly region: Locator;

  constructor(page: Page) {
    this.region = page.locator('.cms-toast-region');
  }

  async ExpectMessage(message: string): Promise<void> {
    await expect(this.region.getByText(message)).toBeVisible();
  }

  async ExpectNoMessages(): Promise<void> {
    await expect(this.region.locator('.cms-toast')).toHaveCount(0);
  }
}
