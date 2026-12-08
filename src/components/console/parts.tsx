import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function ConsoleSection({
  title,
  intro,
  action,
  children,
  className,
}: {
  title: string;
  intro?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-4", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {intro && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{intro}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="panel-ai p-5">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function StatusPill({ value }: { value: string }) {
  const tone =
    ["confirmed", "paid", "approved", "active", "completed", "live"].includes(value)
      ? "text-primary border-primary/40 bg-primary/10"
      : ["rejected", "cancelled", "forfeited", "closed"].includes(value)
        ? "text-destructive border-destructive/40 bg-destructive/10"
        : "text-warning border-warning/40 bg-warning/10";
  return (
    <span className={cn("inline-flex rounded-full border px-2.5 py-0.5 text-xs capitalize", tone)}>
      {(value === "confirmed" ? "completed" : value).replace(/_/g, " ")}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="border-l-2 border-warning pl-3 text-xs text-muted-foreground">{children}</p>;
}

export const money = (n: number, asset = "USDT") =>
  `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${asset}`;

export const shortDate = (isoString: string | null) =>
  isoString ? new Date(isoString).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
