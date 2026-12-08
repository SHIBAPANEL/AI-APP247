#!/usr/bin/env node
// Build the independent Vercel deployment in a scrubbed environment.
//
// The framework reads the repository's own .env (the preview backend's project
// id and key) directly and bakes those values into the public browser bundle,
// ignoring this build's envDir. So the preview settings are moved out of the
// project for the duration of the build and put back afterwards — including
// when the build crashes — and only deployment/env is used.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { HOSTING_KEYS, readEnvFiles, resolveHostingEnv } from './validate-environment.mjs';

const root = join(import.meta.dirname, '..');
const mode = process.argv.includes('--mode') ? process.argv[process.argv.indexOf('--mode') + 1] : 'production';
const previewEnvFile = join(root, '.env');
const hiddenFile = join(tmpdir(), `bitkern-preview-env-${process.pid}`);

const destinationEnv = readEnvFiles(join(root, 'deployment', 'env'), mode);
const resolved = resolveHostingEnv({ fileEnv: destinationEnv, processEnv: process.env });

for (const key of Object.keys(process.env)) {
  const isBackendKey = /^(VITE_)?SUPABASE_/.test(key);
  const kept = HOSTING_KEYS.includes(key) ? Boolean(resolved[key]) : key in destinationEnv;
  if (isBackendKey && !kept) delete process.env[key];
}
for (const [key, value] of Object.entries(resolved)) process.env[key] = value;

let previewHidden = false;
function restorePreviewEnv() {
  if (previewHidden && existsSync(hiddenFile)) {
    copyFileSync(hiddenFile, previewEnvFile);
    rmSync(hiddenFile, { force: true });
    previewHidden = false;
  }
}
process.on('exit', restorePreviewEnv);

if (existsSync(previewEnvFile)) {
  copyFileSync(previewEnvFile, hiddenFile);
  rmSync(previewEnvFile);
  previewHidden = true;
}

try {
  const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  const command = existsSync(viteBin) ? process.execPath : 'npx';
  const args = existsSync(viteBin) ? [viteBin, 'build', '--config', 'vite.vercel.config.ts'] : ['vite', 'build', '--config', 'vite.vercel.config.ts'];
  const build = spawnSync(command, args, { cwd: root, stdio: 'inherit', env: process.env });
  if (build.status !== 0) process.exit(build.status ?? 1);

  const check = spawnSync(process.execPath, [join(root, 'deployment', 'check-build-output.mjs')], { cwd: root, stdio: 'inherit', env: process.env });
  process.exit(check.status ?? 1);
} finally {
  restorePreviewEnv();
}
