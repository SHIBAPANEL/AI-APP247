import { describe, expect, it } from "vitest";
import members from "../../deployment/test-members.json";
import { setupTestMembers, validateSetupEnvironment } from "../../deployment/setup-test-members.mjs";

function destinationMock() {
  const users = [{ id: "owner", email: "shibapanel@gmail.com", app_metadata: {} }];
  const profiles = new Map<string, Record<string, unknown>>([["owner", { id: "owner", username: "shibapanel", leaderboard_visible: false }]]);
  const roles = new Map<string, string[]>([["owner", ["nano"]]]);
  const awards = new Map<string, { badge_key: string }[]>();
  const touched = new Set<string>();
  let created = 0;
  const client = {
    auth: { admin: {
      listUsers: async () => ({ data: { users }, error: null }),
      createUser: async (input: { email: string; ban_duration: string; app_metadata: object; user_metadata: { username: string } }) => {
        expect(input.ban_duration).toBe("876000h");
        const id = `test-${++created}`;
        const user = { id, email: input.email, app_metadata: input.app_metadata };
        users.push(user);
        profiles.set(id, { id, username: input.user_metadata.username, leaderboard_visible: false });
        roles.set(id, ["nano"]);
        return { data: { user }, error: null };
      },
    } },
    from(table: string) {
      touched.add(table);
      let action = "select", payload: any, id = "", role = "", username = "", single = false;
      const query: any = {
        select: () => query,
        eq: (key: string, value: string) => { if (key === "id" || key === "user_id") id = value; if (key === "role") role = value; return query; },
        ilike: (_key: string, value: string) => { username = value.replaceAll("\\_", "_"); return query; },
        limit: () => query,
        single: () => { single = true; return query; },
        update: (value: object) => { action = "update"; payload = value; return query; },
        upsert: (value: object) => { action = "upsert"; payload = value; return query; },
        delete: () => { action = "delete"; return query; },
        then(resolve: (value: object) => void) {
          let data: unknown = [];
          if (table === "profiles") {
            if (action === "update") profiles.set(id, { ...profiles.get(id), ...payload });
            data = single ? profiles.get(id) : [...profiles.values()].filter((p) => p['username'] === username);
          } else if (table === "user_roles") {
            if (action === "upsert") roles.set(payload.user_id, [...new Set([...(roles.get(payload.user_id) ?? []), payload.role])]);
            if (action === "delete") roles.set(id, (roles.get(id) ?? []).filter((r) => r !== role));
            data = (roles.get(id) ?? []).map((r) => ({ role: r }));
          } else if (table === "user_badges") {
            if (action === "upsert") for (const badge of payload) {
              const stored = awards.get(badge.user_id) ?? [];
              if (!stored.some((b) => b.badge_key === badge.badge_key)) stored.push(badge);
              awards.set(badge.user_id, stored);
            }
            data = awards.get(id) ?? [];
          }
          resolve({ data, error: null });
        },
      };
      return query;
    },
  };
  return { client, users, roles, awards, profiles, touched, created: () => created };
}

describe("independent ten-member setup", () => {
  it("prepares exactly ten unique emails with Alpha and Nano tiers", () => {
    expect(members).toHaveLength(10);
    expect(new Set(members.map((m) => m.email)).size).toBe(10);
    expect(members.filter((m) => m.role === "alpha")).toHaveLength(4);
    expect(members.filter((m) => m.role === "nano")).toHaveLength(6);
  });
  it("makes the existing Shibapanel account Alpha and first in the test group", async () => {
    const mock = destinationMock();
    const result = await setupTestMembers(mock.client, members);
    expect(mock.roles.get("owner")).toEqual(["alpha"]);
    expect(result[0]).toMatchObject({ email: "shibapanel@gmail.com", tier: "alpha", badges: 10 });
    const leader = result[0];
    if (!leader) throw new Error("Expected the Shibapanel leader result");
    expect(result.slice(1).every((r: { badges: number }) => r.badges < leader.badges)).toBe(true);
    expect(mock.profiles.get("owner")?.['leaderboard_visible']).toBe(true);
  });
  it("is repeatable without duplicate accounts or awards and never touches financial records", async () => {
    const mock = destinationMock();
    await setupTestMembers(mock.client, members);
    await setupTestMembers(mock.client, members);
    expect(mock.created()).toBe(9);
    expect(mock.awards.get("owner")).toHaveLength(10);
    expect([...mock.touched].sort()).toEqual(["profiles", "user_badges", "user_roles"]);
  });
  it("does not create or take over the real Shibapanel email", async () => {
    const mock = destinationMock();
    mock.users.length = 0;
    await expect(setupTestMembers(mock.client, members)).rejects.toThrow("Register and confirm");
    expect(mock.created()).toBe(0);
  });
  it("refuses to change an admin tier", async () => {
    const mock = destinationMock();
    mock.roles.set("owner", ["admin"]);
    await expect(setupTestMembers(mock.client, members)).rejects.toThrow("administrator");
    expect(mock.created()).toBe(0);
  });
  it("rejects managed credentials and a missing explicit setup confirmation", () => {
    const origin = "https://independent.example.com";
    expect(() => validateSetupEnvironment({ SUPABASE_SERVICE_ROLE_KEY: "unused" }, origin)).toThrow();
    expect(() => validateSetupEnvironment({ BITKERN_SETUP_URL: origin }, origin)).toThrow("explicitly enable");
    expect(() => validateSetupEnvironment({ BITKERN_SETUP_URL: "https://other.example.com" }, origin)).toThrow("independent backend");
  });
});