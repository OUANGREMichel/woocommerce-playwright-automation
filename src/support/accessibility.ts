import { AxeBuilder } from '@axe-core/playwright';
import { type Page, expect } from '@playwright/test';

/** WCAG 2.x levels A and AA, the scope of the European Accessibility Act. */
const standards = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Compares the page with its accepted debt, written as "rule @ element".
 *
 * A violation missing from the baseline is a regression. A baseline entry that no longer occurs
 * also fails, so that the list can only shrink.
 */
export async function expectNoNewViolations(page: Page, baseline: string[] = []): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(standards).analyze();
  const nodes = violations.flatMap(({ id, impact, nodes: found }) =>
    found.map((node) => ({
      key: `${id} @ ${node.target.join(' ')}`,
      detail: `[${impact ?? 'unknown'}] ${node.failureSummary ?? ''}`,
    })),
  );

  const report = nodes.map(({ key, detail }) => `${key}\n  ${detail}`).join('\n');
  expect(
    nodes.map(({ key }) => key).toSorted(),
    `Accessibility violations differ from the baseline:\n${report || '(none found)'}`,
  ).toEqual(baseline.toSorted());
}
