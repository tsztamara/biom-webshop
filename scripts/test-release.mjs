import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const { include } = JSON.parse(readFileSync('tsconfig.release.spec.json', 'utf8'));
const result = spawnSync(process.execPath, [
  'node_modules/@angular/cli/bin/ng.js', 'test', '--watch=false',
  '--build-target=biom-webshop:build:production', '--ts-config=tsconfig.release.spec.json',
  ...include.filter(path => path.endsWith('.spec.ts')).map(path => `--include=${path}`),
], {
  stdio: 'inherit',
  env: { ...process.env, CI: 'true', NG_BUILD_MAX_WORKERS: process.env.NG_BUILD_MAX_WORKERS || '2' },
});

if (result.error) throw result.error;
if (result.signal) throw new Error(`Release tests stopped with ${result.signal}.`);
process.exit(result.status ?? 1);
