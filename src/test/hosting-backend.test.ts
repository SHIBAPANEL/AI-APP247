import { describe, expect, it } from "vitest";
import { applyHostingBackend } from "@/lib/hosting-backend";

type Env = { SUPABASE_URL?: string; SUPABASE_PUBLISHABLE_KEY?: string };

const backend = { url: "https://destination.test", publishableKey: "sb_publishable_dest" };

describe("hosting backend pin", () => {
  it("replaces a wrong runtime backend with the build's backend", () => {
    const env: Env = { SUPABASE_URL: "https://other.test", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_other" };
    expect(applyHostingBackend(env, backend)).toBe(true);
    expect(env.SUPABASE_URL).toBe("https://destination.test");
    expect(env.SUPABASE_PUBLISHABLE_KEY).toBe("sb_publishable_dest");
  });
  it("fills in missing runtime settings", () => {
    const env: Env = {};
    applyHostingBackend(env, backend);
    expect(env.SUPABASE_URL).toBe("https://destination.test");
  });
  it("leaves the preview untouched when no hosting backend is built in", () => {
    const env: Env = { SUPABASE_URL: "https://preview.test" };
    expect(applyHostingBackend(env, undefined)).toBe(false);
    expect(env.SUPABASE_URL).toBe("https://preview.test");
  });
});
