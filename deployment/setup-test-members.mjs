import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const cohort = "bitkern-leaderboard-test-v1";
const memberSchema = z.object({
  email: z.string().email(),
  username: z.string().regex(/^[a-z0-9_]{3,20}$/),
  name: z.string().min(1).max(100),
  role: z.enum(["alpha", "nano"]),
  badges: z.number().int().min(1).max(10),
  existingOnly: z.boolean().optional(),
});

export function validateSetupEnvironment(env, expectedOrigin) {
  const origin = z.string().url().parse(env.BITKERN_SETUP_URL);
  const url = new URL(origin);
  if (url.protocol !== "https:" || url.origin !== expectedOrigin || origin !== url.origin) {
    throw new Error("Setup must use the independent backend origin from deployment/env/.env.production.");
  }
  if (env.BITKERN_SETUP_CONFIRM !== "ADD_TEN_TEST_MEMBERS") {
    throw new Error("Set BITKERN_SETUP_CONFIRM=ADD_TEN_TEST_MEMBERS to explicitly enable this one-time setup.");
  }
  if (!env.BITKERN_SETUP_ADMIN_KEY) {
    throw new Error("A private destination admin key is required in BITKERN_SETUP_ADMIN_KEY.");
  }
  // Deliberately never fall back to the managed Cloud environment variables.
  return { origin, key: env.BITKERN_SETUP_ADMIN_KEY };
}

function checked(result, step) {
  if (result.error) throw new Error(`${step} failed. Check destination permissions and migrations 0000–0002.`);
  return result.data;
}

export async function setupTestMembers(client, input) {
  const members = z.array(memberSchema).length(10).parse(input);
  if (new Set(members.map((m) => m.email)).size !== 10 ||
      new Set(members.map((m) => m.username)).size !== 10 ||
      members[0]?.email !== "shibapanel@gmail.com" || members[0]?.role !== "alpha" ||
      members[0]?.existingOnly !== true) {
    throw new Error("The ten-member setup must start with the existing Shibapanel Alpha account.");
  }
  // Preflight all collisions before writing anything; never claim an unrelated account.
  const existing = new Map();
  for (let page = 1; ; page++) {
    const data = checked(await client.auth.admin.listUsers({ page, perPage: 1000 }), "Account lookup");
    for (const user of data.users) {
      const member = members.find((m) => m.email === user.email?.toLowerCase());
      if (member) existing.set(member.email, user);
    }
    if (data.users.length < 1000) break;
  }
  if (!existing.has(members[0].email)) {
    throw new Error("Register and confirm shibapanel@gmail.com on your site first; setup never creates or resets that real account.");
  }
  for (const member of members) {
    const user = existing.get(member.email);
    if (user && !member.existingOnly && user.app_metadata?.bitkern_test_cohort !== cohort) {
      throw new Error("A test email is already owned by an unrelated account. No changes made.");
    }
    if (user) {
      const profile = checked(await client.from("profiles").select("id,leaderboard_visible").eq("id", user.id).single(), "Profile preflight");
      if (!profile) throw new Error("Account profile is missing; complete migrations first.");
      const roles = checked(await client.from("user_roles").select("role").eq("user_id", user.id), "Role preflight");
      if (roles.some((r) => r.role === "admin")) throw new Error("Setup will not alter an administrator's role.");
    }
    const collisions = checked(await client.from("profiles").select("id").ilike("username", member.username.replaceAll("_", "\\_")).limit(1), "Username preflight");
    if (collisions.some((p) => p.id !== user?.id)) throw new Error("A setup username is already in use. No changes made.");
  }
  const completed = [];
  for (const member of members) {
    let user = existing.get(member.email);
    if (!user) {
      const data = checked(await client.auth.admin.createUser({
        email: member.email,
        password: randomBytes(48).toString("base64url"),
        email_confirm: true,
        ban_duration: "876000h",
        user_metadata: { display_name: member.name, username: member.username },
        app_metadata: { bitkern_test_cohort: cohort },
      }), "Test account creation");
      user = data.user;
    }
    if (!user) throw new Error("Account creation returned no account.");
    // Preserve the real member's name, username, password and confirmation state.
    const profile = checked(await client.from("profiles").update({ leaderboard_visible: true }).eq("id", user.id).select("id").single(), "Visibility update");
    if (!profile) throw new Error("Profile was not created by the signup trigger.");
    checked(await client.from("user_roles").upsert({ user_id: user.id, role: member.role }, { onConflict: "user_id,role" }), "Role assignment");
    checked(await client.from("user_roles").delete().eq("user_id", user.id).eq("role", member.role === "alpha" ? "nano" : "alpha"), "Previous tier removal");
    const awards = Array.from({ length: member.badges }, (_, i) => ({
      user_id: user.id,
      badge_key: `leaderboard-test-${String(i + 1).padStart(2, "0")}`,
      badge_name: `Leaderboard Test ${i + 1}`,
    }));
    checked(await client.from("user_badges").upsert(awards, { onConflict: "user_id,badge_key", ignoreDuplicates: true }), "Test recognition assignment");
    const stored = checked(await client.from("user_badges").select("badge_key").eq("user_id", user.id), "Award verification");
    const roles = checked(await client.from("user_roles").select("role").eq("user_id", user.id), "Tier verification");
    if (stored.filter((b) => b.badge_key.startsWith("leaderboard-test-")).length !== member.badges ||
        roles.length !== 1 || roles[0]?.role !== member.role) throw new Error("Stored setup results did not match the requested tier and test awards.");
    completed.push({ id: user.id, email: member.email, tier: member.role, badges: stored.length });
  }
  // Ranking remains the app's normal awarded-badge ranking; no forced rank field.
  if (completed.slice(1).some((m) => m.badges >= completed[0].badges)) {
    throw new Error("Existing awards changed the test group's order; no real awards were removed. Review rankings manually.");
  }
  return completed;
}

async function main() {
  const settings = await readFile(new URL("./env/.env.production", import.meta.url), "utf8");
  const expectedOrigin = settings.match(/^VITE_SUPABASE_URL=(.+)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, "");
  if (!expectedOrigin) throw new Error("Independent destination configuration is missing.");
  const { origin, key } = validateSetupEnvironment(process.env, expectedOrigin);
  const members = JSON.parse(await readFile(new URL("./test-members.json", import.meta.url), "utf8"));
  const client = createClient(origin, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const results = await setupTestMembers(client, members);
  console.log(`Verified ${results.length} members: Shibapanel is Alpha and leads this test group. No financial records created.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    // Never print provider responses, environment values or credentials.
    console.error(error instanceof z.ZodError ? "Invalid member setup configuration." : error.message);
    process.exitCode = 1;
  });
}