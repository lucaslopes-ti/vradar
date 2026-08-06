// Runs the E2E suites with a visible browser (E2E_HEADED=1).
// Cross-platform: sets the env var and spawns the local Jest binary directly.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.env.E2E_HEADED = '1';

const jestCli = path.join(root, 'node_modules', 'jest', 'bin', 'jest.js');
const result = spawnSync(process.execPath, [jestCli, '--config', 'e2e/jest.config.ts', '--runInBand'], {
  cwd: root,
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
