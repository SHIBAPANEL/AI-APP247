import { Outlet, createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { consoleOptions } from "@/lib/console";
import { ConsoleSection, Empty } from "@/components/console/parts";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminGate,
});

// The endpoints themselves refuse non-admins; this only decides what to render.
function AdminGate() {
  const { data: me } = useSuspenseQuery(consoleOptions);
  if (!me.isAdmin) {
    return (
      <ConsoleSection title="Operations center">
        <Empty>This area is for the Bitkern AI operations team.</Empty>
      </ConsoleSection>
    );
  }
  return <Outlet />;
}
