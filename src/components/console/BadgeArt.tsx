import { useId } from "react";
import { cn } from "@/lib/utils";

export function BadgeArt({
  variant = 0,
  locked = false,
  className,
}: {
  variant?: number;
  locked?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 240 240"
      aria-hidden="true"
      className={cn(
        "badge-art bot-art",
        `bot-variant-${variant % 4}`,
        locked && "badge-locked",
        className,
      )}
    >
      <defs>
        <linearGradient id={`${id}metal`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--bot-metal-light)" />
          <stop offset=".5" stopColor="var(--bot-metal-dark)" />
          <stop offset="1" stopColor="var(--bot-metal)" />
        </linearGradient>
        <linearGradient id={`${id}tone`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--bot-tone)" />
          <stop offset="1" stopColor="var(--bot-metal-dark)" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="var(--bot-tone)">
        <circle cx="120" cy="112" r="91" opacity=".15" />
        <circle cx="120" cy="112" r="82" opacity=".3" strokeDasharray="2 9" className="bot-orbit" />
        <path d="M33 149Q28 101 54 73M207 149Q212 101 186 73" strokeWidth="3" opacity=".6" />
        {[0, 1, 2, 3, 4].map((n) => (
          <g key={n} transform={`translate(0 ${n * 14})`}>
            <path d="M36 132l-13-11 14-2M204 132l13-11-14-2" strokeWidth="3" />
          </g>
        ))}
      </g>
      <g className="badge-medallion">
        <path
          d="M78 157l-12 62 32-13 21 17 8-61M155 157l16 62-30-13-21 17-7-61"
          fill={`url(#${id}tone)`}
          stroke="var(--bot-tone)"
        />
        <path
          d="M120 27l67 39v78l-67 39-67-39V66z"
          fill={`url(#${id}metal)`}
          stroke="var(--bot-tone)"
          strokeWidth="2"
        />
        <path
          d="M120 40l55 32v65l-55 32-55-32V72z"
          fill="var(--background)"
          stroke="var(--bot-metal-light)"
        />
        <path d="M120 51l45 27v53l-45 26-45-26V78z" fill={`url(#${id}tone)`} opacity=".5" />
        {variant >= 5 ? (
          <>
            <path
              d="M84 110l-6-29 24 16 18-30 18 30 24-16-6 29zM86 119h68v12H86z"
              fill="var(--bot-tone)"
              stroke="var(--bot-metal-light)"
            />
            <circle cx="120" cy="81" r="4" fill="var(--background)" />
          </>
        ) : (
          <path
            d="M120 67l12 25 28 4-20 20 5 28-25-13-25 13 5-28-20-20 28-4z"
            fill="var(--bot-tone)"
            stroke="var(--bot-metal-light)"
            strokeWidth="2"
          />
        )}
        <path
          d="M64 71l56-32 54 31M57 141l63 37 64-37"
          fill="none"
          stroke="var(--bot-metal-light)"
          opacity=".8"
        />
        <circle cx="120" cy="176" r="4" fill="var(--bot-tone)" />
      </g>
    </svg>
  );
}
