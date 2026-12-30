// Regenerates the test lists of docs/risk-coverage-matrix.md from the tags in the code.
// With --check, fails when the document is out of date or when a risk or a test is orphaned.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { risks } from './risks.mjs';

const document = 'docs/risk-coverage-matrix.md';
const marker = '<!-- generated: npm run docs:coverage -->';

const { stdout, status, stderr } = spawnSync(
  process.execPath,
  ['node_modules/@playwright/test/cli.js', 'test', '--list', '--reporter=json'],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, VISUAL: '1' } },
);
if (status !== 0) throw new Error(stderr || stdout);

const tests = new Map();
const collect = (suite, parents = []) => {
  const path = suite.title === suite.file ? parents : [...parents, suite.title];
  for (const spec of suite.specs ?? []) {
    if (spec.file.startsWith('setup/')) continue;
    tests.set(`${spec.file} ${path.join(' ')} ${spec.title}`, {
      file: spec.file,
      title: spec.title,
      tags: spec.tags,
    });
  }
  suite.suites?.forEach((child) => collect(child, path));
};
JSON.parse(stdout).suites.forEach((suite) => collect(suite));

const all = [...tests.values()];
const orphans = all.filter(({ tags }) => !tags.some((tag) => tag in risks));
if (orphans.length > 0) {
  throw new Error(`Tests without a risk tag:\n${orphans.map((test) => test.title).join('\n')}`);
}

const layers = ['api', 'integration', 'e2e', 'resilience', 'accessibility', 'visual'];
const inLayer = (list, layer) => list.filter(({ file }) => file.startsWith(`${layer}/`)).length;
const rows = Object.entries(risks).map(([id, { priority, title }]) => {
  const covering = all.filter(({ tags }) => tags.includes(id));
  if (covering.length === 0) throw new Error(`Risk ${id} has no test`);
  return { id, priority, title, covering };
});

const generated = [
  marker,
  '',
  `${all.length} distinct tests. A test can cover several risks.`,
  '',
  `| Risk | Priority | ${layers.join(' | ')} | Tests |`,
  `| --- | --- | ${layers.map(() => '---').join(' | ')} | --- |`,
  ...rows.map(
    ({ id, priority, title, covering }) =>
      `| ${id} ${title} | ${priority} | ${layers.map((layer) => inLayer(covering, layer) || '-').join(' | ')} | ${covering.length} |`,
  ),
  `| **Distinct tests** | | ${layers.map((layer) => inLayer(all, layer)).join(' | ')} | ${all.length} |`,
  '',
  ...rows.flatMap(({ id, title, covering }) => [
    `<details><summary>${id} ${title}</summary>`,
    '',
    ...covering.map(({ file, title: name }) => `- \`${file}\` ${name}`),
    '',
    '</details>',
    '',
  ]),
].join('\n');

const current = readFileSync(document, 'utf8');
const updated = await format(current.slice(0, current.indexOf(marker)) + generated, {
  ...(await resolveConfig(document)),
  filepath: document,
});
if (process.argv.includes('--check')) {
  if (updated !== current) {
    console.error(`${document} is out of date: run "npm run docs:coverage".`);
    process.exit(1);
  }
} else {
  writeFileSync(document, updated);
}
console.log(`${all.length} tests, ${rows.length} risks covered.`);
