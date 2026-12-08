import { cn } from "@/lib/utils";

/** Deterministic hash so the same member always gets the same bot. */
function hash(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const tones = ["var(--primary)", "var(--accent)", "var(--chart-3, var(--primary))", "var(--chart-4, var(--accent))"];

export function BotAvatar({ seed, className }: { seed: string; className?: string }) {
  const h = hash(seed || "bitkern");
  const tone = tones[h % tones.length];
  const second = tones[(h >> 3) % tones.length];
  const head = (h >> 5) % 3; // 0 rounded, 1 square, 2 hex
  const eyes = (h >> 7) % 3; // 0 round, 1 visor, 2 slits
  const antenna = (h >> 9) % 3; // 0 single, 1 double, 2 none
  const mouth = (h >> 11) % 3;
  const id = `ba-${h.toString(36)}`;

  return (
    <svg viewBox="0 0 64 64" className={cn("h-8 w-8 rounded-full", className)} role="img" aria-label="Member avatar">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tone} stopOpacity="0.35" />
          <stop offset="1" stopColor={second} stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill="var(--surface, var(--card))" />
      <rect width="64" height="64" fill={`url(#${id}-bg)`} />
      {antenna === 0 && (
        <>
          <line x1="32" y1="10" x2="32" y2="18" stroke={tone} strokeWidth="2" />
          <circle cx="32" cy="9" r="3" fill={second} />
        </>
      )}
      {antenna === 1 && (
        <>
          <line x1="24" y1="11" x2="26" y2="19" stroke={tone} strokeWidth="2" />
          <line x1="40" y1="11" x2="38" y2="19" stroke={tone} strokeWidth="2" />
          <circle cx="24" cy="10" r="2.5" fill={second} />
          <circle cx="40" cy="10" r="2.5" fill={second} />
        </>
      )}
      {head === 0 && <rect x="14" y="18" width="36" height="32" rx="12" fill="var(--card)" stroke={tone} strokeWidth="2.5" />}
      {head === 1 && <rect x="15" y="18" width="34" height="32" rx="5" fill="var(--card)" stroke={tone} strokeWidth="2.5" />}
      {head === 2 && (
        <polygon points="32,16 50,25 50,43 32,52 14,43 14,25" fill="var(--card)" stroke={tone} strokeWidth="2.5" />
      )}
      <rect x="10" y="29" width="4" height="10" rx="2" fill={second} />
      <rect x="50" y="29" width="4" height="10" rx="2" fill={second} />
      {eyes === 0 && (
        <>
          <circle cx="25" cy="32" r="3.5" fill={tone} />
          <circle cx="39" cy="32" r="3.5" fill={tone} />
        </>
      )}
      {eyes === 1 && <rect x="20" y="28" width="24" height="7" rx="3.5" fill={tone} />}
      {eyes === 2 && (
        <>
          <rect x="21" y="31" width="8" height="3" rx="1.5" fill={tone} />
          <rect x="35" y="31" width="8" height="3" rx="1.5" fill={tone} />
        </>
      )}
      {mouth === 0 && <rect x="26" y="41" width="12" height="2.5" rx="1.25" fill={second} />}
      {mouth === 1 && (
        <path d="M25 40 q7 5 14 0" fill="none" stroke={second} strokeWidth="2.5" strokeLinecap="round" />
      )}
      {mouth === 2 && (
        <g fill={second}>
          <rect x="24" y="41" width="3" height="3" rx="1" />
          <rect x="30.5" y="41" width="3" height="3" rx="1" />
          <rect x="37" y="41" width="3" height="3" rx="1" />
        </g>
      )}
    </svg>
  );
}
