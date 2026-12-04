import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const BLOCKING_IMPACTS = ['serious', 'critical'];

export interface AxeViolationSummary {
  id: string;
  impact: string;
  help: string;
  nodes: number;
}

/** Runs axe (WCAG 2.1 AA, guardrail G-24) and returns the serious/critical violations. */
export async function RunAxeScan(page: Page): Promise<AxeViolationSummary[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations
    .filter((violation) => BLOCKING_IMPACTS.includes(violation.impact ?? ''))
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact ?? 'unknown',
      help: violation.help,
      nodes: violation.nodes.length,
    }));
}

/** Runs only the named axe rules (any impact), e.g. ['color-contrast'], optionally limited to a CSS selector. */
export async function RunAxeRules(page: Page, rules: string[], include?: string): Promise<AxeViolationSummary[]> {
  let builder = new AxeBuilder({ page }).withRules(rules);
  if (include) builder = builder.include(include);
  const results = await builder.analyze();
  return results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact ?? 'unknown',
    help: violation.help,
    nodes: violation.nodes.length,
  }));
}
