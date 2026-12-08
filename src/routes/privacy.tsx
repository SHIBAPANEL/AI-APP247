import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site/LegalPage";
import { meta } from "@/components/site/SiteShell";

export const Route = createFileRoute("/privacy")({
  head: () => meta("Privacy Policy", "How BITKERN AI collects, stores and protects personal and verification data."),
  component: () => (
    <LegalPage title="Privacy policy" sections={[
      ["Data we collect", "Account details, identity verification documents, wallet addresses and activity records."],
      ["How we use it", "To operate your account, meet compliance obligations, prevent fraud and provide support."],
      ["Storage", "Verification documents are kept in private, access-controlled storage."],
      ["Your rights", "You may request access to, correction of or deletion of your data, subject to legal retention requirements."],
    ]} />
  ),
});
