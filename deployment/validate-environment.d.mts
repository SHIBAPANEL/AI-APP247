export const HOSTING_KEYS: string[];
export const MANAGED_SETTING_NAMES: string[];
export function parseEnvFile(contents: string): Record<string, string>;
export function readEnvFiles(dir: string, mode?: string): Record<string, string>;
export function findIgnoredHostingKeys(options: {
  fileEnv: Record<string, string | undefined>;
  processEnv?: Record<string, string | undefined>;
}): string[];
export function resolveHostingEnv(options: {
  fileEnv: Record<string, string | undefined>;
  processEnv?: Record<string, string | undefined>;
}): Record<string, string>;
export function validateHostingEnvironment(
  env: Record<string, string | undefined>,
  options?: { managedUrl?: string },
): void;
export function managedSettingValues(
  managedEnv: Record<string, string | undefined>,
  destinationEnv?: Record<string, string | undefined>,
): { name: string; value: string }[];
export function findManagedValueNames(
  text: string,
  forbidden: { name: string; value: string }[],
): Set<string>;
export function findBackendOrigins(text: string): Set<string>;
export function auditBuildOutput(options: {
  origins: Set<string>;
  destinationUrl?: string | undefined;
  managedUrl?: string | undefined;
  leakedManagedSettings?: string[];
}): string[];
