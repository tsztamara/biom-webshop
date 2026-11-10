import { spawnSync } from 'node:child_process';

// CI mode disables the native persistent build cache, which crashes on this Mac.
// Keep the standard Angular compiler/linker and production stylesheet pipeline.
const result = spawnSync(process.execPath, [
  'node_modules/@angular/cli/bin/ng.js',
  'build',
  '--configuration', 'production',
  ...process.argv.slice(2),
], {
  stdio: 'inherit',
  env: { ...process.env, CI: 'true', NG_BUILD_MAX_WORKERS: process.env.NG_BUILD_MAX_WORKERS || '2' },
});

if (result.error) throw result.error;
if (result.signal) throw new Error(`Angular build stopped with ${result.signal}.`);
process.exit(result.status ?? 1);
