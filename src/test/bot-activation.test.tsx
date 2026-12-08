import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BotLibrary } from "@/components/console/BotLibrary";
import { plans } from "@/lib/site-data";

const fixture = vi.hoisted(() => ({ activate: vi.fn(), invalidate: vi.fn(), workspace: {
  ready: true, wallet: 100, eligible: true, trialClaimed: false,
  plans: [{ slug: "nexus-dual-net", name: "Nexus Dual Net", min: 20, max: 14999, lockDays: 360, fee: 9, rate: .01, trialDays: 30, enabled: true }],
} }));
vi.mock("@/lib/staking.functions", () => ({ stakingOptions: {}, activateBot: {} }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => fixture.activate }));
vi.mock("@tanstack/react-query", () => ({ useSuspenseQuery: () => ({ data: fixture.workspace }), useQueryClient: () => ({ invalidateQueries: fixture.invalidate }) }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => <a href={to} {...props}>{children}</a> }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

beforeEach(() => { vi.clearAllMocks(); fixture.invalidate.mockResolvedValue(undefined); });
afterEach(cleanup);

function reviewStake() {
  render(<BotLibrary plans={plans.slice(0, 1)} acceptedTeam />);
  fireEvent.click(screen.getByRole("button", { name: "Select bot" }));
  fireEvent.change(screen.getByLabelText("Allocation amount (USD equivalent)"), { target: { value: "20" } });
  fireEvent.click(screen.getByRole("button", { name: "Review selection" }));
  fireEvent.click(screen.getByRole("button", { name: "Activate bot" }));
}

describe("Confirmed activation dialog lifecycle", () => {
  it("replaces selection only when the protected activation succeeds", async () => {
    fixture.activate.mockResolvedValue({ ok: true, message: "Activated" });
    reviewStake();
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Nexus Dual Net is activated" })).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: "Activate bot" })).not.toBeInTheDocument();
    expect(fixture.activate).toHaveBeenCalledWith({ data: { id: expect.any(String), slug: "nexus-dual-net", amount: 20, mode: "simple", trial: true } });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps selection available after a rejected activation", async () => {
    fixture.activate.mockResolvedValue({ ok: false, message: "Reserve required" });
    reviewStake();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Reserve required"));
    expect(screen.getByRole("button", { name: "Activate bot" })).toBeEnabled();
    expect(screen.queryByRole("dialog", { name: "Nexus Dual Net is activated" })).not.toBeInTheDocument();
  });

  it("does not turn a confirmed activation into a failure when refresh fails", async () => {
    fixture.activate.mockResolvedValue({ ok: true, message: "Activated" });
    fixture.invalidate.mockRejectedValue(new Error("offline"));
    reviewStake();
    await waitFor(() => expect(screen.getByRole("dialog", { name: "Nexus Dual Net is activated" })).toBeInTheDocument());
    expect(fixture.activate).toHaveBeenCalledTimes(1);
  });
});