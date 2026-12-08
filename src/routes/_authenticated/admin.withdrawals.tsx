import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { adminOptions } from "@/lib/console";
import { WithdrawalReview, adminWithdrawalOptions } from "@/components/console/WithdrawalReview";
export const Route = createFileRoute("/_authenticated/admin/withdrawals")({
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(adminOptions), context.queryClient.ensureQueryData(adminWithdrawalOptions)]); },
  head: () => ({ meta: [{ title: "Withdrawal requests | Bitkern AI Operations" }, { name: "description", content: "Review earnings-only withdrawal requests and record manual USDT payouts." }, { property: "og:title", content: "Withdrawal requests | Bitkern AI Operations" }, { property: "og:description", content: "Earnings withdrawal decisions and payout transaction history." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Withdrawals,
});
function Withdrawals() { const { data } = useSuspenseQuery(adminOptions); return <WithdrawalReview memberName={id => data.members.find(m => m.id === id)?.name ?? "Member"} />; }