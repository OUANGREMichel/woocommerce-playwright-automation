// Turns reports/results.json into Markdown metrics: totals, then a breakdown by project and risk.
// Every figure is computed from the run. Usage: node scripts/summary.mjs [results.json]
import { appendFileSync, readFileSync } from 'node:fs';
import { risks } from './risks.mjs';

const report = JSON.parse(readFileSync(process.argv[2] ?? 'reports/results.json', 'utf8'));

const runs = [];
const collect = (suite) => {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests) {
      if (test.projectName === 'setup') continue;
      runs.push({
        id: `${spec.file} › ${spec.title}`,
        title: spec.title,
        tags: spec.tags,
        project: test.projectName,
        knownDefect: test.expectedStatus === 'failed',
        status: test.status, // expected | unexpected | flaky | skipped
        duration: test.results.reduce((total, result) => total + result.duration, 0),
      });
    }
  }
  suite.suites?.forEach(collect);
};
report.suites.forEach(collect);

const table = (headers, rows) =>
  [headers, headers.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n');

const count = (list, status) => list.filter((run) => run.status === status).length;
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
const counts = (list) => [
  list.length,
  count(list, 'expected'),
  count(list, 'unexpected'),
  count(list, 'flaky'),
  count(list, 'skipped'),
];

const executed = runs.length - count(runs, 'skipped');
const passRate = executed ? ((count(runs, 'expected') / executed) * 100).toFixed(1) : '0.0';
const columns = ['Executions', 'Passed', 'Failed', 'Flaky', 'Skipped'];
const projects = [...new Set(runs.map((run) => run.project))];
const slowest = runs.toSorted((a, b) => b.duration - a.duration).slice(0, 5);
const knownDefects = new Set(runs.filter((run) => run.knownDefect).map((run) => run.id));
const broken = runs.filter((run) => ['unexpected', 'flaky'].includes(run.status));

const markdown = [
  `**Pass rate: ${passRate} %** (first attempt) over ${executed} executions, ` +
    `${new Set(runs.map((run) => run.id)).size} distinct tests, wall time ${seconds(report.stats.duration)}, ` +
    `started ${report.stats.startTime}.`,
  table(columns, [counts(runs)]),
  ...(knownDefects.size
    ? [
        `"Passed" includes ${knownDefects.size} tests that fail as expected because of a known defect ` +
          '(see docs/defects.md).',
      ]
    : []),
  '### By project',
  table(
    ['Project', ...columns],
    projects.map((name) => [name, ...counts(runs.filter((run) => run.project === name))]),
  ),
  '### By business risk',
  table(
    ['Risk', ...columns],
    Object.entries(risks)
      .map(([id, { title }]) => [id, title, runs.filter((run) => run.tags.includes(id))])
      .filter(([, , list]) => list.length > 0)
      .map(([id, title, list]) => [`${id} ${title}`, ...counts(list)]),
  ),
  ...(broken.length
    ? [
        '### Failed or flaky',
        broken.map((run) => `- \`${run.project}\` ${run.id} (${run.status})`).join('\n'),
      ]
    : []),
  '### Slowest tests',
  table(
    ['Test', 'Project', 'Duration'],
    slowest.map((run) => [run.title, run.project, seconds(run.duration)]),
  ),
].join('\n\n');

console.log(markdown);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
