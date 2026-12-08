import { describe, expect, it, vi } from 'vitest';
import {
  auditBuildOutput,
  findBackendOrigins,
  findIgnoredHostingKeys,
  findManagedValueNames,
  managedSettingValues,
  parseEnvFile,
  resolveHostingEnv,
  validateHostingEnvironment,
} from '../../deployment/validate-environment.mjs';

const settings = () => ({
  VITE_SUPABASE_URL: 'https://destination.test',
  SUPABASE_URL: 'https://destination.test',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_only',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_only',
});

describe('independent hosting environment', () => {
  it('accepts matching destination settings', () => expect(() => validateHostingEnvironment(settings())).not.toThrow());
  it('rejects missing settings', () => expect(() => validateHostingEnvironment({})).toThrow('Missing hosting settings'));
  it('rejects mismatched backends', () => expect(() => validateHostingEnvironment({ ...settings(), SUPABASE_URL: 'https://other.test' })).toThrow('same destination'));
  it('rejects mismatched keys', () => expect(() => validateHostingEnvironment({ ...settings(), SUPABASE_PUBLISHABLE_KEY: 'different' })).toThrow('keys must match'));
  it('rejects browser secret keys', () => expect(() => validateHostingEnvironment({ ...settings(), VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test', SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test' })).toThrow('never a secret'));
  it('rejects legacy service-role browser keys', () => {
    const key = `header.${btoa(JSON.stringify({ role: 'service_role' }))}.signature`;
    expect(() => validateHostingEnvironment({ ...settings(), VITE_SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_PUBLISHABLE_KEY: key })).toThrow('anon role');
  });
  it('rejects server credentials with browser prefixes', () => expect(() => validateHostingEnvironment({ ...settings(), VITE_SUPABASE_SERVICE_ROLE_KEY: 'test' })).toThrow('Server-only'));
  it('rejects insecure origins', () => expect(() => validateHostingEnvironment({ ...settings(), SUPABASE_URL: 'http://destination.test' })).toThrow('HTTPS'));
});

describe('destination settings beat the build environment', () => {
  it('uses the destination file when the build environment carries another backend', () => {
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const resolved = resolveHostingEnv({
      fileEnv: settings(),
      processEnv: { VITE_SUPABASE_URL: 'https://managed.supabase.co', SUPABASE_URL: 'https://managed.supabase.co' },
    });
    warnings.mockRestore();
    expect(resolved['VITE_SUPABASE_URL']).toBe('https://destination.test');
    expect(resolved['SUPABASE_URL']).toBe('https://destination.test');
  });
  it('treats a trailing slash as the same backend', () => {
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const resolved = resolveHostingEnv({
      fileEnv: settings(),
      processEnv: { VITE_SUPABASE_URL: 'https://destination.test/' },
    });
    warnings.mockRestore();
    expect(resolved['VITE_SUPABASE_URL']).toBe('https://destination.test');
    expect(warnings).not.toHaveBeenCalled();
  });
  it('names an ignored setting without repeating its value', () => {
    const ignored = findIgnoredHostingKeys({
      fileEnv: settings(),
      processEnv: { SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_leaky' },
    });
    expect(ignored).toEqual(['SUPABASE_PUBLISHABLE_KEY']);
    expect(ignored.join(' ')).not.toContain('sb_publishable_leaky');
  });
  it('keeps a server-only key supplied only by the build environment', () => {
    const resolved = resolveHostingEnv({
      fileEnv: settings(),
      processEnv: { SUPABASE_SERVICE_ROLE_KEY: 'server-only-value' },
    });
    expect(resolved['SUPABASE_SERVICE_ROLE_KEY']).toBe('server-only-value');
  });
});

describe('managed preview backend is refused', () => {
  it('rejects a destination that is really the managed backend', () =>
    expect(() => validateHostingEnvironment(settings(), { managedUrl: 'https://destination.test/' })).toThrow('managed preview backend'));
  it('accepts a destination that differs from the managed backend', () =>
    expect(() => validateHostingEnvironment(settings(), { managedUrl: 'https://managed.supabase.co' })).not.toThrow());
  it('still validates when no managed backend is known', () =>
    expect(() => validateHostingEnvironment(settings(), {})).not.toThrow());
});

describe('preview backend settings never ship', () => {
  const managedEnv = {
    VITE_SUPABASE_URL: 'https://managed.supabase.co',
    VITE_SUPABASE_PROJECT_ID: 'managedref',
    VITE_SUPABASE_ANON_KEY: 'sb_publishable_managed',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_managed',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_managed',
  };
  const destinationEnv = {
    VITE_SUPABASE_URL: 'https://own.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_own',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_own',
  };
  const expectedNames = ['SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY', 'VITE_SUPABASE_PROJECT_ID', 'VITE_SUPABASE_PUBLISHABLE_KEY'];

  it('lists preview values the destination does not share', () => {
    expect(managedSettingValues(managedEnv, destinationEnv).map((entry) => entry.name).sort()).toEqual(expectedNames.sort());
  });
  it('does not list a value the destination also uses', () => {
    expect(managedSettingValues({ VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_own' }, destinationEnv)).toEqual([]);
  });
  it('detects preview values baked into a built file', () => {
    const forbidden = managedSettingValues(managedEnv, destinationEnv);
    const text = 'const k="sb_publishable_managed"; const p="managedref";';
    expect([...findManagedValueNames(text, forbidden)].sort()).toEqual(expectedNames.sort());
  });
  it('reports leaked preview settings as build problems', () => {
    const problems = auditBuildOutput({
      origins: findBackendOrigins('const u="https://own.supabase.co";'),
      destinationUrl: 'https://own.supabase.co',
      managedUrl: 'https://managed.supabase.co',
      leakedManagedSettings: ['VITE_SUPABASE_ANON_KEY'],
    });
    expect(problems.join('\n')).toContain('VITE_SUPABASE_ANON_KEY');
  });
});

describe('built output audit', () => {
  const managed = 'https://grodkzabnlrxdxbgiugl.supabase.co';
  const own = 'https://lspiatingtwpjhffhoqr.supabase.co';

  it('collects backend origins mentioned in a built file', () => {
    expect([...findBackendOrigins(`const u="${managed}"; const v="${own}/auth/v1";`)].sort()).toEqual([managed, own].sort());
  });
  it('flags an output that still mentions the managed backend', () => {
    const problems = auditBuildOutput({
      origins: findBackendOrigins(`const u="${managed}";`),
      destinationUrl: own,
      managedUrl: managed,
    });
    expect(problems.join('\n')).toContain('managed preview backend');
    expect(problems.join('\n')).toContain('never mentions the destination backend');
  });
  it('passes when only the destination backend is baked in', () => {
    expect(
      auditBuildOutput({ origins: findBackendOrigins(`const u="${own}";`), destinationUrl: own, managedUrl: managed }),
    ).toEqual([]);
  });
  it('reports a missing destination configuration', () => {
    expect(auditBuildOutput({ origins: new Set<string>(), destinationUrl: undefined, managedUrl: managed })).toEqual(
      expect.arrayContaining([expect.stringContaining('No destination backend')]),
    );
  });
});

describe('env file parsing', () => {
  it('reads quoted values, strips trailing comments and skips blank lines', () => {
    expect(
      parseEnvFile('# note\n\nA="https://x.supabase.co"\nB=raw # trailing\nC=\'kept # inside\'\n'),
    ).toEqual({ A: 'https://x.supabase.co', B: 'raw', C: 'kept # inside' });
  });
  it('ignores lines without a key', () => expect(parseEnvFile('=nope\nnokey\n')).toEqual({}));
});
