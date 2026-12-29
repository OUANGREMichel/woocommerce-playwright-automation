// Lifecycle of the system under test: init | up | down | reset | logs
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { docker, isWsl } from './docker.mjs';

const action = process.argv[2];

function init() {
  if (existsSync('.env')) return;
  const content = readFileSync('.env.example', 'utf8').replaceAll('__GENERATE__', () =>
    randomBytes(16).toString('hex'),
  );
  writeFileSync('.env', content, { mode: 0o600 });
  console.log('Created .env with random credentials.');
}

function up() {
  init();
  docker(['compose', 'up', '--build', '--detach', '--wait', '--wait-timeout', '420']);
  if (isWsl) {
    console.log(
      'Docker runs in WSL: keep a WSL terminal open, or Windows stops the distribution when idle.',
    );
  }
}

const actions = {
  init,
  up,
  down: () => docker(['compose', 'down']),
  reset: () => {
    docker(['compose', 'down', '--volumes']);
    up();
  },
  logs: () => docker(['compose', 'logs', '--no-color', '--tail', '300']),
};

if (!actions[action]) {
  console.error(`Usage: node scripts/env.mjs <${Object.keys(actions).join('|')}>`);
  process.exit(1);
}
actions[action]();
