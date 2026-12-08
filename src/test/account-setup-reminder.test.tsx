import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AccountSetup } from "@/components/console/AccountSetup";

const fixture = vi.hoisted(() => ({ data: { profile: { id: "member-1" }, roles: ["nano"], isAdmin: false, leader: null as { name: string; username: string } | null, kycStatus: "not_started", deposits: [] }, pathname: "/console" }));
vi.mock("@/lib/console", () => ({ consoleOptions: {} }));
vi.mock("@tanstack/react-query", () => ({ useSuspenseQuery: () => ({ data: fixture.data }) }));
vi.mock("@tanstack/react-router", () => ({
  useRouterState: () => fixture.pathname,
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => <a href={to} {...props}>{children}</a>,
}));

beforeEach(() => { fixture.pathname = "/console"; fixture.data.leader = null; fixture.data.roles = ["nano"]; sessionStorage.clear(); });
afterEach(cleanup);
describe("Account setup reminder lifecycle", () => {
  it("opens for a teamless member even with an old stored dismissal", () => {
    sessionStorage.setItem("bitkern.setup-dismissed:member-1", "1");
    render(<AccountSetup />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
  it("opens for a linked member who has not finished identity verification", () => {
    fixture.data.leader = { name: "Leader", username: "alpha" };
    render(<AccountSetup />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
  it("allows dismissal for this visit and reminds again on a fresh visit", () => {
    const view = render(<AccountSetup />);
    fireEvent.click(screen.getByRole("button", { name: "I'll do this later" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    view.unmount();
    render(<AccountSetup />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
  it("does not interrupt a member already completing KYC", () => {
    fixture.pathname = "/console/kyc";
    render(<AccountSetup />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue setup" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});