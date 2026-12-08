#!/usr/bin/env node
// Fail loudly if the built Vercel output talks to the managed preview backend
// instead of the destination backend configured for the independent build.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  auditBuildOutput,
  findBackendOrigins,
  findManagedValueNames,
  managedSettingValues,
  readEnvFiles,
} from './validate-environment.mjs';

const root = join(import.meta.dirname, '..');
const outputDir = join(root, '.vercel', 'output');
const READABLE = new Set(['.js', '.mjs', '.cjs', '.css', '.html', '.json', '.txt']);
const MAX_FILE_BYTES = 8 * 1024 * 1024;

function textFiles(dir, found = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) textFiles(path, found);
    else if (READABLE.has(entry.name.slice(entry.name.lastIndexOf('.'))) && statSync(path).size <= MAX_FILE_BYTES) found.push(path);
  }
  return found;
}

if (!existsSync(outputDir)) {
  console.error(`Build output check: ${outputDir} does not exist. Run "bun run build:vercel" first.`);
  process.exit(1);
}

const destinationEnv = readEnvFiles(join(root, 'deployment', 'env'));
const managedEnv = readEnvFiles(root);
const forbidden = managedSettingValues(managedEnv, destinationEnv);

const origins = new Set();
const leaked = new Set();
for (const file of textFiles(outputDir)) {
  const text = readFileSync(file, 'utf8');
  for (const origin of findBackendOrigins(text)) origins.add(origin);
  for (const name of findManagedValueNames(text, forbidden)) leaked.add(name);
}

const problems = auditBuildOutput({
  origins,
  destinationUrl: destinationEnv.VITE_SUPABASE_URL,
  managedUrl: managedEnv.VITE_SUPABASE_URL,
  leakedManagedSettings: [...leaked],
});
if (problems.length) {
  console.error(`Build output check failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('Build output check passed: the deployed site uses your own destination backend only.');
