import { expect, type Locator, type Page } from '@playwright/test';

/** Semantic table of the UI kit; located by accessible name (caption). */
export class DataTable {
  private readonly table: Locator;

  constructor(page: Page, caption: string) {
    this.table = page.getByRole('table', { name: caption });
  }

  async ExpectRowCount(count: number): Promise<void> {
    await expect(this.table.locator('tbody tr')).toHaveCount(count);
  }

  async ExpectHeaders(headers: string[]): Promise<void> {
    await expect(this.table.getByRole('columnheader')).toHaveText(headers);
  }

  RowContaining(text: string): Locator {
    return this.table.getByRole('row').filter({ hasText: text });
  }

  async ExpectRowWithText(text: string): Promise<void> {
    await expect(this.RowContaining(text).first()).toBeVisible();
  }
}
