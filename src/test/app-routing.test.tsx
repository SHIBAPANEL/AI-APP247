import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("keeps every operations detail page inside authenticated admin access", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const page of ["verification", "deposits", "stakes", "rewards", "recognition"]) {
      expect(router.matchRoutes(`/admin/${page}`).at(-1)?.routeId).toBe(`/_authenticated/admin/${page}`);
    }
  });
  it("keeps leadership management under the authenticated admin workspace", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/admin/leadership").at(-1)?.routeId).toBe("/_authenticated/admin/leadership");
  });
  it("matches both leaderboard addresses to authenticated routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/leaderboard").at(-1)?.routeId).toBe("/_authenticated/leaderboard");
    expect(router.matchRoutes("/console/leaderboard").at(-1)?.routeId).toBe("/_authenticated/console/leaderboard");
  });
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
