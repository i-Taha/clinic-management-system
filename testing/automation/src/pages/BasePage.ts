import { expect, type Page } from '@playwright/test';
import { DataProvider } from '../data/DataProvider';

/** Shared behaviour of every page object. Pages are addressed by their name in data.json pages.list. */
export abstract class BasePage {
  protected readonly data = DataProvider.Instance();

  constructor(protected readonly page: Page) {}

  protected abstract get pageName(): string;

  GetPath(): string {
    return this.data.GetPagePath(this.pageName);
  }

  async Open(): Promise<void> {
    await this.page.goto(this.GetPath());
  }

  async ExpectOnPage(): Promise<void> {
    const expectedPath = this.GetPath();
    await expect(this.page).toHaveURL((url) => url.pathname === expectedPath);
  }
}
