import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Settings the independent build resolves for itself. Vite prioritises
 * process.env over .env files, so these keys are written back into process.env
 * from the destination settings before the build starts.
 */
export const HOSTING_KEYS = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_URL',
  'SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_JWKS_URL',
];

/** Preview-backend settings that must never end up in a public build. */
export const MANAGED_SETTING_NAMES = [
  'VITE_SUPABASE_PROJECT_ID',
  'SUPABASE_PROJECT_ID',
  'VITE_SUPABASE_ANON_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
];

const BACKEND_ORIGIN_PATTERN = /https:\/\/[A-Za-z0-9.-]+\.(?:supabase|lovable)\.(?:co|app)/g;

/** Lowest priority first: a later file overrides an earlier one. */
function envFileNames(mode) {
  return ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`];
}

/** Parse KEY=value lines without pulling in a dotenv dependency. */
export function parseEnvFile(contents) {
  const env = {};
  for (const rawLine of String(contents).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator <= 0) continue;
    const key = line.slice(0, separator).trim().replace(/^export\s+/, '');
    if (!key) continue;
    let value = line.slice(separator + 1).trim();
    const quoted = (value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"));
    value = quoted ? value.slice(1, -1) : value.replace(/\s+#.*$/, '').trim();
    env[key] = value;
  }
  return env;
}

/** Read only this directory's env files; the managed preview settings never leak in. */
export function readEnvFiles(dir, mode = 'production') {
  const merged = {};
  for (const name of envFileNames(mode)) {
    const file = join(dir, name);
    if (!existsSync(file)) continue;
    Object.assign(merged, parseEnvFile(readFileSync(file, 'utf8')));
  }
  return merged;
}

function normalizeOrigin(value) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

function sameValue(key, left, right) {
  if (left === right) return true;
  if (key.endsWith('_URL')) {
    const leftOrigin = normalizeOrigin(left);
    return Boolean(leftOrigin && leftOrigin === normalizeOrigin(right));
  }
  return false;
}

/**
 * deployment/env is the single source of truth for the independent build: its
 * settings beat anything already in the build environment (the managed preview
 * backend is often exported there), and an ambient value only fills a key the
 * destination files leave open.
 */
export function findIgnoredHostingKeys({ fileEnv, processEnv = process.env }) {
  const ignored = [];
  for (const key of HOSTING_KEYS) {
    const fromFile = fileEnv[key] || undefined;
    const fromProcess = processEnv[key] || undefined;
    if (fromFile && fromProcess && !sameValue(key, fromFile, fromProcess)) ignored.push(key);
  }
  return ignored;
}

export function resolveHostingEnv({ fileEnv, processEnv = process.env }) {
  const resolved = {};
  for (const key of HOSTING_KEYS) {
    const value = fileEnv[key] || processEnv[key];
    if (value) resolved[key] = value;
  }
  const ignored = findIgnoredHostingKeys({ fileEnv, processEnv });
  if (ignored.length) {
    console.warn(`Ignoring build-environment hosting settings in favour of deployment/env: ${ignored.join(', ')}`);
  }
  return resolved;
}

/** Validate independent hosting settings without logging credentials. */
export function validateHostingEnvironment(env, options = {}) {
  const required = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'];
  const missing = required.filter((name) => !env[name]);
  if (missing.length) throw new Error(`Missing hosting settings: ${missing.join(', ')}`);
  for (const name of ['VITE_SUPABASE_URL', 'SUPABASE_URL']) {
    let url;
    try { url = new URL(env[name]); } catch { throw new Error(`${name} must be a valid HTTPS URL`); }
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error(`${name} must be an HTTPS backend origin`);
    }
  }
  if (env.VITE_SUPABASE_URL.replace(/\/+$/, '') !== env.SUPABASE_URL.replace(/\/+$/, '')) throw new Error('Browser and server must use the same destination backend');
  if (env.VITE_SUPABASE_PUBLISHABLE_KEY !== env.SUPABASE_PUBLISHABLE_KEY) throw new Error('Browser and server publishable keys must match');
  if (env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_secret_')) throw new Error('Use a publishable key, never a secret key, in browser settings');
  if (!env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_')) {
    let payload;
    try { payload = JSON.parse(atob(env.VITE_SUPABASE_PUBLISHABLE_KEY.split('.')[1] ?? '')); } catch { throw new Error('Use a publishable key or legacy anon key'); }
    if (payload.role !== 'anon') throw new Error('Legacy browser keys must have the anon role');
  }
  for (const name of Object.keys(env)) {
    if (name.startsWith('VITE_') && /SECRET|SERVICE_ROLE|PASSWORD|PRIVATE/i.test(name)) throw new Error(`Server-only credentials cannot use the browser prefix: ${name}`);
  }
  const managed = normalizeOrigin(options.managedUrl);
  if (managed && managed === normalizeOrigin(env.VITE_SUPABASE_URL)) {
    throw new Error('The independent build must not point at the managed preview backend. Set your own destination in deployment/env/.env.production');
  }
}

/** Preview-backend values that are not also the destination's own values. */
export function managedSettingValues(managedEnv, destinationEnv = {}) {
  const shared = new Set(Object.values(destinationEnv).filter(Boolean));
  const forbidden = [];
  for (const name of MANAGED_SETTING_NAMES) {
    const value = managedEnv[name];
    if (!value || shared.has(value)) continue;
    forbidden.push({ name, value });
  }
  return forbidden;
}

/** Names of preview-backend settings mentioned in a built file. */
export function findManagedValueNames(text, forbidden) {
  const found = new Set();
  for (const { name, value } of forbidden) {
    if (value && String(text).includes(value)) found.add(name);
  }
  return found;
}

/** Every backend origin mentioned in a built file. */
export function findBackendOrigins(text) {
  return new Set([...String(text).matchAll(BACKEND_ORIGIN_PATTERN)].map((match) => match[0].replace(/\/+$/, '')));
}

/** Problems with a built output: the destination must be in it, the managed backend must not be. */
export function auditBuildOutput({ origins, destinationUrl, managedUrl, leakedManagedSettings = [] }) {
  const problems = [];
  const destination = normalizeOrigin(destinationUrl);
  const managed = normalizeOrigin(managedUrl);
  if (!destination) problems.push('No destination backend is configured in deployment/env/.env.production');
  if (destination && !origins.has(destination)) problems.push(`Built output never mentions the destination backend (${destination})`);
  if (managed && origins.has(managed)) problems.push(`Built output still contains the managed preview backend (${managed}) — the deployed site would use the wrong database`);
  for (const name of leakedManagedSettings) {
    problems.push(`Built output still contains the preview backend setting ${name} — that value must not ship in a public build`);
  }
  return problems;
}
