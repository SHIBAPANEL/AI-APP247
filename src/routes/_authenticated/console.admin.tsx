import { createFileRoute, redirect } from "@tanstack/react-router";

// The operations center moved to its own shell at /admin.
export const Route = createFileRoute("/_authenticated/console/admin")({
  beforeLoad: () => {
    throw redirect({ to: "/admin" });
  },
});
