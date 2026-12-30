// Runs the visual project inside the official Playwright image, so that local and CI renderings
// share the same fonts and browser build. Extra arguments go to Playwright, for example
// `npm run test:visual -- --update-snapshots`.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { docker, isWsl } from './docker.mjs';

const { version } = JSON.parse(readFileSync('node_modules/@playwright/test/package.json', 'utf8'));

const hostPath = isWsl
  ? spawnSync('wsl', ['--exec', 'wslpath', '-a', process.cwd().replaceAll('\\', '/')], {
      encoding: 'utf8',
    }).stdout.trim()
  : process.cwd();

docker([
  'run',
  '--rm',
  '--init',
  '--ipc=host',
  '--network=host',
  '--volume',
  `${hostPath}:/work`,
  '--workdir',
  '/work',
  '--env',
  'VISUAL=1',
  ...(process.env.CI
    ? ['CI', 'BLOB_REPORT', 'PLAYWRIGHT_BLOB_OUTPUT_NAME'].flatMap((name) => [
        '--env',
        `${name}=${process.env[name] ?? ''}`,
      ])
    : []),
  `mcr.microsoft.com/playwright:v${version}-noble`,
  'npx',
  'playwright',
  'test',
  '--project=visual',
  ...process.argv.slice(2),
]);
