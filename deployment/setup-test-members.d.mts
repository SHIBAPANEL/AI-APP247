export type SetupMember = {
  email: string;
  username: string;
  name: string;
  role: string;
  badges: number;
  existingOnly?: boolean;
};
export function validateSetupEnvironment(
  env: Record<string, string | undefined>,
  expectedOrigin: string,
): { origin: string; key: string };
export function setupTestMembers(
  client: unknown,
  members: SetupMember[],
): Promise<{ id: string; email: string; tier: string; badges: number }[]>;