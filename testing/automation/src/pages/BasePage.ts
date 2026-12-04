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
  /** Page does not scroll sideways (WCAG reflow); one pixel tolerance for sub-pixel rounding. */
  async ExpectNoHorizontalScroll(): Promise<void> {
    await expect
      .poll(() => this.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBeLessThanOrEqual(1);
  }

  /** Computed transition and animation durations (milliseconds, longest value per element) of every element with a non-zero one. */
  async MotionDurationsMs(kind: 'transition' | 'both' = 'both'): Promise<number[]> {
    return this.page.evaluate((which) => {
      const ToMs = (list: string): number => Math.max(...list.split(',').map((part) => parseFloat(part) * (part.trim().endsWith('ms') ? 1 : 1000)));
      const found: number[] = [];
      for (const element of Array.from(document.querySelectorAll('*'))) {
        const style = getComputedStyle(element);
        for (const value of which === 'transition' ? [style.transitionDuration] : [style.transitionDuration, style.animationDuration]) {
          const milliseconds = ToMs(value);
          if (milliseconds > 0) found.push(Math.round(milliseconds));
        }
      }
      return found;
    }, kind);
  }

  /** Presses Tab `count` times and returns the accessible label (label text, aria-label or text) of each focused control. */
  async FocusOrderLabels(count: number): Promise<string[]> {
    const labels: string[] = [];
    for (let step = 0; step < count; step += 1) {
      await this.page.keyboard.press('Tab');
      labels.push(
        await this.page.evaluate(() => {
          const element = document.activeElement as HTMLInputElement | null;
          if (!element) return '';
          const label = element.labels?.[0]?.textContent ?? element.getAttribute('aria-label') ?? element.textContent ?? '';
          return label.trim().replace(/\s+/g, ' ');
        }),
      );
    }
    return labels;
  }
}
