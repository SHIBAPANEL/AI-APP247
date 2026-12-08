import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { consoleOptions } from "@/lib/console";
import { KycSubmission } from "@/components/console/KycSubmission";

export const Route = createFileRoute("/_authenticated/console/kyc")({
  head: () => ({ meta: [
    { title: "Identity verification | Bitkern AI" },
    { name: "description", content: "Submit your identity document securely and track your Bitkern AI verification." },
    { property: "og:title", content: "Identity verification | Bitkern AI" },
    { property: "og:description", content: "Secure identity submission and verification status for your Bitkern AI account." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: IdentityPage,
});

function IdentityPage() {
  const { data } = useSuspenseQuery(consoleOptions);
  return <KycSubmission userId={data.profile.id} status={data.kycStatus} reviewReason={data.kycReviewReason ?? ""} />;
}