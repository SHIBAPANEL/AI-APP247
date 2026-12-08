import { createFileRoute } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { PageHero, Section, meta, WhitepaperLanguagePicker } from "@/components/site/SiteShell";

export const Route = createFileRoute("/whitepaper")({
  head: () => meta(
    "Whitepaper — BITKERN AI",
    "Choose and open the BITKERN AI ecosystem whitepaper in any of 13 available languages."
  ),
  component: Whitepaper,
});

function Whitepaper() {
  return (
    <>
      <PageHero
        eyebrow="Documentation"
        title="The BITKERN AI whitepaper."
        intro="Explore the project overview, ecosystem architecture and participation model in your preferred language."
      />
      <Section className="max-w-4xl">
        <div className="mx-auto max-w-2xl rounded-2xl border bg-card/70 p-8 text-center shadow-[0_18px_60px_rgba(0,0,0,0.12)] sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
            <BookOpen className="h-8 w-8" />
          </div>
          <p className="eyebrow mt-6">Official project document</p>
          <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Read the BITKERN AI whitepaper</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">Choose from 13 languages. The selected PDF opens directly in a new browser tab using your browser's built-in PDF viewer.</p>
          <div className="mt-7 flex justify-center">
            <WhitepaperLanguagePicker label="Choose language" className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-md transition-transform hover:scale-[1.02]" />
          </div>
        </div>
      </Section>
    </>
  );
}
