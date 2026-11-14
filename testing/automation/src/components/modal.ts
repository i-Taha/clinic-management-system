import { expect, type Locator, type Page } from '@playwright/test';

/** Accessible dialog of the UI kit (role=dialog). */
export class Modal {
  private readonly dialog: Locator;

  constructor(page: Page, title?: string) {
    this.dialog = title ? page.getByRole('dialog', { name: title }) : page.getByRole('dialog');
  }

  async ExpectOpen(): Promise<void> {
    await expect(this.dialog).toBeVisible();
  }

  async ExpectClosed(): Promise<void> {
    await expect(this.dialog).toBeHidden();
  }

  async ClickAction(name: string): Promise<void> {
    await this.dialog.getByRole('button', { name }).click();
  }

  async CloseWithEscape(): Promise<void> {
    await this.dialog.press('Escape');
  }
}
