import { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { PageHero, Section } from "./SiteShell";

// Uses Google's public web translation endpoint; no API key or paid service is required.
// Translations are cached in memory for the current page session.
const translationCache = new Map<string, string>();

async function translateLegalText(text: string, language: string): Promise<string> {
  if (language === "en" || !text.trim()) return text;

  const cacheKey = `${language}:${text}`;
  const cached = translationCache.get(cacheKey);
  if (cached) return cached;

  const params = new URLSearchParams({
    client: "gtx",
    sl: "en",
    tl: language,
    dt: "t",
    q: text,
  });
  const response = await fetch(
    `https://translate.googleapis.com/translate_a/single?${params.toString()}`
  );
  if (!response.ok) throw new Error("Translation service unavailable");

  const payload = await response.json();
  const translated = Array.isArray(payload?.[0])
    ? payload[0].map((part: unknown[]) => String(part?.[0] ?? "")).join("")
    : "";
  if (!translated) throw new Error("Empty translation");

  translationCache.set(cacheKey, translated);
  return translated;
}

export function LegalPage({ title, sections }: { title: string; sections: [string, string][] }) {
  const { translate, language } = useLanguage();
  const [remoteTranslations, setRemoteTranslations] = useState<Record<string, string>>({});
  const [translationFailed, setTranslationFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setRemoteTranslations({});
    setTranslationFailed(false);

    if (language === "en") {
      return () => { active = false; };
    }

    const texts = [
      title,
      "Legal",
      ...sections.flatMap(([heading, content]) => [heading, content]),
    ];

    Promise.all(texts.map(async (text) => {
      try {
        return [text, await translateLegalText(text, language)] as const;
      } catch {
        if (active) setTranslationFailed(true);
        return [text, translate(text)] as const;
      }
    })).then((entries) => {
      if (active) setRemoteTranslations(Object.fromEntries(entries));
    });

    return () => { active = false; };
  }, [language, title, sections, translate]);

  const localized = (text: string) => remoteTranslations[text] ?? translate(text);

  return (
    <>
      <PageHero eyebrow={localized("Legal")} title={localized(title)} />
      <Section className="max-w-4xl space-y-0">
        {sections.map(([heading, content], i) => (
          <div key={heading} className="grid gap-3 border-b py-8 first:pt-0 md:grid-cols-[60px_1fr]">
            <span className="font-mono text-sm text-primary">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2 className="mb-3 text-xl font-medium">{localized(heading)}</h2>
              <p className="leading-relaxed text-muted-foreground">{localized(content)}</p>
            </div>
          </div>
        ))}
      </Section>
      {translationFailed && language !== "en" && (
        <p className="mx-auto max-w-4xl px-6 pb-6 text-xs text-muted-foreground">
          Some text could not be translated automatically. Please try again later.
        </p>
      )}
    </>
  );
}
