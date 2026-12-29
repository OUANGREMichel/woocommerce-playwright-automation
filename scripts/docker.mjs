import { spawnSync } from 'node:child_process';

const available = (command, args) =>
  spawnSync(command, args, { stdio: 'ignore', windowsHide: true }).status === 0;

/** Docker may run natively or, on Windows without Docker Desktop, inside the default WSL distribution. */
const usesWsl = !available('docker', ['info']) && process.platform === 'win32';

if (usesWsl && !available('wsl', ['--exec', 'docker', 'info'])) {
  console.error('Docker was found neither natively nor in the default WSL distribution.');
  process.exit(1);
}

export const isWsl = usesWsl;

/** Runs docker from the repository root and exits the process on failure. */
export function docker(args) {
  const [command, prefix] = usesWsl ? ['wsl', ['--exec', 'docker']] : ['docker', []];
  const { status } = spawnSync(command, [...prefix, ...args], { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}
