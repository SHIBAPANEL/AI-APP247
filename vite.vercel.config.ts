import { defineConfig } from 'vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import { HOSTING_KEYS, readEnvFiles, resolveHostingEnv, validateHostingEnvironment } from './deployment/validate-environment.mjs';
import { localizeUi } from './deployment/localize-ui.mjs';

// Intentionally separate from the managed Lovable/Cloudflare preview config.
export default defineConfig(({ mode }) => {
  // Vite prioritises process.env over .env files, so the destination settings
  // from deployment/env are written back into process.env before the build
  // starts. Anything else the build environment exports under VITE_ (the
  // preview backend's own project id and key, for example) is dropped so it can
  // never be baked into a public bundle. A disagreement between the destination
  // settings and the build environment is reported instead of shipping silently.
  const fileEnv = readEnvFiles('./deployment/env', mode);
  const resolved = resolveHostingEnv({ fileEnv, processEnv: process.env });
  validateHostingEnvironment(resolved, { managedUrl: readEnvFiles('.', mode).VITE_SUPABASE_URL });
  for (const key of HOSTING_KEYS) {
    if (resolved[key]) process.env[key] = resolved[key];
    else delete process.env[key];
  }
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('VITE_') && !(key in fileEnv)) delete process.env[key];
  }
  // The server checks every signed-in request against SUPABASE_URL at runtime.
  // If the hosting dashboard holds a different backend than the one baked into
  // the browser bundle, every token is rejected ("Unauthorized: Invalid token").
  // Pin the server to the same public backend settings the browser uses.
  const hostingBackend = {
    url: resolved.VITE_SUPABASE_URL ?? resolved.SUPABASE_URL ?? null,
    publishableKey: resolved.VITE_SUPABASE_PUBLISHABLE_KEY ?? resolved.SUPABASE_PUBLISHABLE_KEY ?? null,
  };
  return {
    envDir: './deployment/env',
    define: { __HOSTING_BACKEND__: JSON.stringify(hostingBackend) },
    plugins: [
      localizeUi(),
      tailwindcss(),
      tsconfigPaths({ projects: ['./tsconfig.json'] }),
      tanstackStart({ server: { entry: 'server' } }),
      nitro({ preset: 'vercel' }),
      react(),
    ],
  };
});
