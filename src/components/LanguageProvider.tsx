import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import german from "@/locales/de.json";
import swedish from "@/locales/sv.json";
import { DEFAULT_LANGUAGE, LANGUAGE_KEY, resolveLanguage, RTL_LANGUAGES, type Language } from "@/lib/language";
import { useHydrated } from "@tanstack/react-router";

const dictionaries: Record<string, Record<string, string>> = { de: german, sv: swedish };
const CACHE_PREFIX = "bitkern-ui-translation:";
const translationPromises = new Map<string, Promise<string | null>>();
type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void; translate: (text: string) => string };
const LanguageContext = createContext<LanguageContextValue>({ language: DEFAULT_LANGUAGE, setLanguage: () => {}, translate: text => translateText(text, DEFAULT_LANGUAGE) });

export function translateText(text: string, language: Language): string {
  if (language === "en") return text;
  const normalized = text.replace(/\s+/g, " ").trim();
  if (["AI", "Bitkern", "Bitkern AI", "BITKERN AI", "Nexus Dual Net", "Omnichain Multi", "Apex Synergy", "Delta Whale"].includes(normalized)) return text;
  const translated = dictionaries[language]?.[normalized];
  if (!translated) return text;
  return `${/^\s/.test(text) ? " " : ""}${translated}${/\s$/.test(text) ? " " : ""}`;
}

/**
 * Translate presentation strings only. The build-time JSX transform deliberately
 * leaves form values, account data, transaction data and arbitrary DOM content alone.
 * The public Google web endpoint requires no key; localStorage and an in-memory
 * request map prevent repeat requests. If it is unavailable, the original text
 * remains visible rather than blocking the app.
 */
async function translateUiString(text: string, language: Language): Promise<string | null> {
  const key = `${language}:${text}`;
  try {
    const cached = localStorage.getItem(CACHE_PREFIX + key);
    if (cached) return cached;
  } catch { /* Storage may be disabled. */ }
  const existing = translationPromises.get(key);
  if (existing) return existing;
  const request = (async () => {
    try {
      const params = new URLSearchParams({ client: "gtx", sl: "en", tl: language, dt: "t", q: text });
      const response = await fetch(`https://translate.googleapis.com/translate_a/single?${params.toString()}`);
      if (!response.ok) return null;
      const payload: unknown = await response.json();
      if (!Array.isArray(payload) || !Array.isArray(payload[0])) return null;
      const translated = (payload[0] as unknown[])
        .map(part => Array.isArray(part) && typeof part[0] === "string" ? part[0] : "")
        .join("");
      if (!translated || translated === text) return null;
      try { localStorage.setItem(CACHE_PREFIX + key, translated); } catch { /* Cache is optional. */ }
      return translated;
    } catch {
      return null;
    } finally {
      translationPromises.delete(key);
    }
  })();
  translationPromises.set(key, request);
  return request;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setCurrentLanguage] = useState<Language>(DEFAULT_LANGUAGE);
  useEffect(() => {
    try { setCurrentLanguage(resolveLanguage(localStorage.getItem(LANGUAGE_KEY))); } catch { /* Storage is optional. */ }
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = RTL_LANGUAGES.includes(language) ? "rtl" : "ltr";
  }, [language]);
  const value = useMemo(() => ({
    language,
    setLanguage: (next: Language) => {
      setCurrentLanguage(next);
      try { localStorage.setItem(LANGUAGE_KEY, next); } catch { /* Still switch when storage is unavailable. */ }
    },
    translate: (text: string) => translateText(text, language),
  }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() { return useContext(LanguageContext); }

function TranslatedUiString({ text, language }: { text: string; language: Language }) {
  const dictionaryText = translateText(text, language);
  const [translated, setTranslated] = useState(dictionaryText);
  useEffect(() => {
    let active = true;
    setTranslated(dictionaryText);
    if (language === "en" || dictionaryText !== text || !text.trim() || text.length > 3000) return;
    void translateUiString(text, language).then(result => {
      if (active && result) setTranslated(result);
    });
    return () => { active = false; };
  }, [text, language, dictionaryText]);
  return <>{translated}</>;
}

export function LocalizedText({ children, template, values }: { children?: ReactNode; template?: string; values?: unknown[] }) {
  const { language } = useLanguage();
  const hydrated = useHydrated();
  if (template && values) {
    const text = translateText(template, hydrated ? language : DEFAULT_LANGUAGE);
    return <>{text.replace(/__VAR_(\d+)__/g, (_, index) => String(values[Number(index)] ?? ""))}</>;
  }
  if (typeof children !== "string") return <>{children}</>;
  return <TranslatedUiString text={children} language={hydrated ? language : DEFAULT_LANGUAGE} />;
}
