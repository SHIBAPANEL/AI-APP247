import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, Plus } from "lucide-react";
import { PageHero, Section, PageLinks, meta } from "@/components/site/SiteShell";
import { Input } from "@/components/ui/input";
import { catalogOptions } from "@/lib/platform";

export const Route = createFileRoute("/faq")({
  head: () => meta("FAQ & Support", "Answers about Bitkern AI invitations, staking, identity verification and the affiliate program."),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  component: FAQ,
});
function FAQ() {
  const { data } = useSuspenseQuery(catalogOptions);
  const [search, setSearch] = useState("");
  const filtered = data.faqs.filter(f => (f.q + f.a).toLowerCase().includes(search.toLowerCase()));
  return <><PageHero eyebrow="Support" title="Answers, without the guesswork." intro="From your first invitation to understanding staking risk." />
    <Section className="max-w-4xl"><div className="relative mb-8"><Search className="absolute left-4 top-3.5 h-4 w-4 text-muted-foreground" /><Input aria-label="Search questions" placeholder="Search questions" value={search} onChange={e => setSearch(e.target.value)} className="h-11 pl-11" /></div>
    <div className="mb-10">{filtered.map(f => <details key={f.q} className="group border-b py-6"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">{f.q}<Plus className="h-4 w-4 shrink-0 text-primary transition-transform group-open:rotate-45" /></summary><p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">{f.a}</p></details>)}</div>
    {filtered.length === 0 && <p role="status" className="mb-10 text-muted-foreground">No matching questions. Try another search.</p>}<PageLinks /></Section></>;
}
