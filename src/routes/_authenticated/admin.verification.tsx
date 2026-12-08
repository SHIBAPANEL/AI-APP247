import { createFileRoute } from "@tanstack/react-router";
import { IdentityReview } from "@/components/console/IdentityReview";
import { adminOptions } from "@/lib/console";
export const Route = createFileRoute("/_authenticated/admin/verification")({
 loader: ({ context }) => context.queryClient.ensureQueryData(adminOptions),
 head: () => ({ meta: [{ title: "Verification & activation | Bitkern AI Operations" }, { name: "description", content: "Review private identity submissions and member account readiness." }, { property: "og:title", content: "Verification & activation | Bitkern AI Operations" }, { property: "og:description", content: "Identity review and account access management." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
 component: IdentityReview,
});