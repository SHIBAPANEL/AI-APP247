import { describe, expect, it } from "vitest";
import { languages, resolveLanguage, RTL_LANGUAGES } from "@/lib/language";

describe("language selection", () => {
  it("supports the existing languages and all requested additions", () => {
    expect(languages.map(item => item.code)).toEqual([
      "en", "de", "sv", "tr", "so", "es", "ar", "fr", "pt", "zh-CN", "ru", "it",
    ]);
  });
  it("restores every supported choice", () => {
    for (const language of languages) expect(resolveLanguage(language.code)).toBe(language.code);
  });
  it("uses Swedish for an absent or unsupported preference", () => {
    expect(resolveLanguage(null)).toBe("sv");
    expect(resolveLanguage("xx")).toBe("sv");
  });
  it("marks Arabic as right-to-left", () => {
    expect(RTL_LANGUAGES).toContain("ar");
  });
});
