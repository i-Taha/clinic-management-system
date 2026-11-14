import type { Page } from '@playwright/test';
import { DataProvider } from '../data/DataProvider';

/** Collects console errors and uncaught page errors for "no console errors" assertions. */
export class ConsoleCollector {
  private readonly errors: string[] = [];

  constructor(page: Page) {
    page.on('console', (message) => {
      if (
        message.type() !== 'error' ||
        this.IsExpectedUnauthenticatedProbe(message.text(), message.location().url)
      )
        return;
      this.errors.push(`console: ${message.text()}`);
    });
    page.on('pageerror', (error) => this.errors.push(`pageerror: ${error.message}`));
  }

  /** The shell probes the session on load; the browser logs the resulting API 401 as a console error. */
  private IsExpectedUnauthenticatedProbe(text: string, url: string): boolean {
    const apiBase = DataProvider.Instance().GetEnvironment().apiBase;
    return text.includes('401') && url.includes(apiBase);
  }

  GetErrors(): readonly string[] {
    return this.errors;
  }
}
