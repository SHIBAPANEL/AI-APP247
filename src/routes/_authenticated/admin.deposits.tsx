import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { DepositReview } from "@/components/console/DepositReview";
import { adminOptions, depositOptions } from "@/lib/console";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/_authenticated/admin/deposits")({
 loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(adminOptions), context.queryClient.ensureQueryData(depositOptions)]); },
 head: () => ({ meta: [{ title: "Deposit requests | Bitkern AI Operations" }, { name: "description", content: "Inspect private transfer receipts and approve or reject manual USDT funding." }, { property: "og:title", content: "Deposit requests | Bitkern AI Operations" }, { property: "og:description", content: "Manual deposit evidence, decisions and funding history." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
 component: Deposits,
});
function Deposits() { const { data } = useSuspenseQuery(adminOptions); return <div className="space-y-6"><div className="flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/admin/deposit-settings">Receiving accounts</Link></Button><Button asChild variant="outline"><Link to="/admin/finance">Funding ledger</Link></Button></div><DepositReview memberName={id => data.members.find(m => m.id === id)?.name ?? "Member"} /></div>; }