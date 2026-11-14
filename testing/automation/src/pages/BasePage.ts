import { expect, type Locator, type Page } from '@playwright/test';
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

  /** Text field / select / textarea by its visible label (exact match). */
  protected Field(label: string, scope: Page | Locator = this.page): Locator {
    return scope.getByLabel(label, { exact: true });
  }

  protected Button(name: string | RegExp, scope: Page | Locator = this.page): Locator {
    return scope.getByRole('button', { name });
  }

  protected Heading(name: string | RegExp, level?: number): Locator {
    return this.page.getByRole('heading', { name, ...(level ? { level } : {}) });
  }

  async ExpectHeading(name: string | RegExp): Promise<void> {
    await expect(this.Heading(name).first()).toBeVisible();
  }

  /** Any alert/status banner or field error on the page containing the text. */
  async ExpectMessage(text: string | RegExp): Promise<void> {
    await expect(this.page.getByRole('main').getByText(text).first()).toBeVisible();
  }

  /** Toast region message of the UI kit. */
  async ExpectToast(text: string | RegExp): Promise<void> {
    await expect(this.page.locator('.cms-toast-region').getByText(text).first()).toBeVisible();
  }
}
