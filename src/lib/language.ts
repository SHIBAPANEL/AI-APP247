export const languages = [
  { code: "en", name: "English" },
  { code: "de", name: "Deutsch" },
  { code: "sv", name: "Svenska" },
  { code: "tr", name: "Türkçe" },
  { code: "so", name: "Soomaali" },
  { code: "es", name: "Español" },
  { code: "ar", name: "العربية" },
  { code: "fr", name: "Français" },
  { code: "pt", name: "Português" },
  { code: "zh-CN", name: "简体中文" },
  { code: "ru", name: "Русский" },
  { code: "it", name: "Italiano" },
] as const;
export type Language = (typeof languages)[number]["code"];
export const LANGUAGE_KEY = "bitkern-language";
export const DEFAULT_LANGUAGE: Language = "sv";
export const RTL_LANGUAGES: readonly Language[] = ["ar"];
export function resolveLanguage(value: unknown): Language {
  return languages.some(item => item.code === value) ? (value as Language) : DEFAULT_LANGUAGE;
}
