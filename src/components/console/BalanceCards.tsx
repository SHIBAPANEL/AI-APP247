import { Link } from "@tanstack/react-router";
import { ArrowDownToLine, ArrowUpFromLine, Layers, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canStartStaking } from "@/lib/balance";
import { dashboardAmount } from "@/lib/dashboard-currency";
import { LocalizedText } from "@/components/LanguageProvider";

type BalanceCardsProps = {
  staked: number;
  earned: number;
  wallet: number;
  available: number | null;
  activePositions: number;
};

function Amount({ value }: { value: number | null }) {
  return <p className="mt-4 flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1 tabular-nums">
    <span className="balance-amount min-w-0 break-all text-2xl font-semibold leading-tight sm:text-3xl">{value === null ? "—" : `$${dashboardAmount(value)}`}</span>
    <span className="text-[10px] font-medium text-muted-foreground sm:text-xs">USD</span>
  </p>;
}

export function BalanceCards({ staked, earned, wallet, available, activePositions }: BalanceCardsProps) {
  const canStake = canStartStaking(wallet);
  return <div aria-label="Account balances" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
    <article className="balance-card flex min-w-0 flex-col rounded-lg border p-3.5 sm:p-5">
      <span className="mb-4 grid h-9 w-9 place-items-center rounded-lg bg-cyan/10 text-cyan"><Layers className="h-4 w-4" /></span>
      <h2 className="min-h-10 text-xs font-medium leading-5 text-muted-foreground sm:min-h-5 sm:text-sm"><LocalizedText>Total staked</LocalizedText></h2>
      <Amount value={staked} />
      <p className="mt-auto pt-5 text-[11px] text-muted-foreground sm:text-xs">{activePositions} {activePositions === 1 ? "active position" : "active positions"}</p>
    </article>
    <article className="balance-card flex min-w-0 flex-col rounded-lg border p-3.5 sm:p-5">
      <span className="mb-4 grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary"><TrendingUp className="h-4 w-4" /></span>
      <h2 className="min-h-10 text-xs font-medium leading-5 text-muted-foreground sm:min-h-5 sm:text-sm"><LocalizedText>Total earned</LocalizedText></h2>
      <Amount value={earned} />
      <p className="mt-auto pt-5 text-[11px] text-muted-foreground sm:text-xs"><LocalizedText>Credited rewards</LocalizedText></p>
    </article>
    <article className="balance-card balance-card-wallet flex min-w-0 flex-col rounded-lg border border-primary/30 p-3.5 sm:p-5">
      <span className="mb-4 grid h-9 w-9 place-items-center rounded-lg bg-primary/15 text-primary"><Wallet className="h-4 w-4" /></span>
      <h2 className="min-h-10 text-xs font-medium leading-5 text-muted-foreground sm:min-h-5 sm:text-sm"><LocalizedText>Wallet balance</LocalizedText></h2>
      <Amount value={wallet} />
      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        <Button asChild size="sm" className="balance-action"><Link to="/console/funding"><ArrowDownToLine /><LocalizedText>Deposit</LocalizedText></Link></Button>
        {canStake ? <Button asChild size="sm" variant="outline" className="balance-action"><Link to="/console/bots"><Layers /><LocalizedText>Stake now</LocalizedText></Link></Button> : <Button size="sm" variant="outline" className="balance-action" disabled><Layers /><LocalizedText>Stake now</LocalizedText></Button>}
      </div>
      {!canStake && <p role="status" className="mt-2 text-[10px] leading-relaxed text-warning sm:text-xs"><LocalizedText>Insufficient funds, fund your wallet to continue.</LocalizedText></p>}
    </article>
    <article className="balance-card flex min-w-0 flex-col rounded-lg border p-3.5 sm:p-5">
      <span className="mb-4 grid h-9 w-9 place-items-center rounded-lg bg-cyan/10 text-cyan"><ArrowUpFromLine className="h-4 w-4" /></span>
      <h2 className="min-h-10 text-xs font-medium leading-5 text-muted-foreground sm:min-h-5 sm:text-sm"><LocalizedText>Available for withdrawal</LocalizedText></h2>
      <Amount value={available} />
      <div className="mt-auto pt-5"><Button asChild size="sm" variant="outline" className="balance-action"><Link to="/console/funding" hash="withdrawals"><ArrowUpFromLine /><LocalizedText>Withdraw</LocalizedText></Link></Button></div>
      <p className="mt-2 text-[10px] text-muted-foreground sm:text-xs"><LocalizedText>Withdraw in USDT</LocalizedText></p>
    </article>
  </div>;
}