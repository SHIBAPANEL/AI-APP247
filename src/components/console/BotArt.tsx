import { useId } from "react";
import { cn } from "@/lib/utils";

/** Concept illustrations only: motion is never derived from account or earnings state. */
export function BotArt({ variant = 0, className }: { variant?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <div className={cn("bot-art", `bot-variant-${variant}`, className)} aria-hidden="true">
      <svg viewBox="0 0 360 260" fill="none" className="h-full w-full">
        <defs>
          <linearGradient id={`${id}-metal`} x1="110" y1="60" x2="230" y2="190" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--bot-metal-light)" /><stop offset=".5" stopColor="var(--bot-metal)" /><stop offset="1" stopColor="var(--bot-metal-dark)" />
          </linearGradient>
          <linearGradient id={`${id}-core`} x1="130" y1="90" x2="210" y2="155" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--bot-tone)" /><stop offset="1" stopColor="var(--bot-metal-dark)" />
          </linearGradient>
        </defs>
        <g stroke="var(--border)" strokeWidth=".7" opacity=".55">
          {[0, 1, 2, 3, 4].map(i => <path key={i} d={`M${60 + i * 40} 220 L${180 + i * 40} 150 M${60 + i * 40} 150 L${180 + i * 40} 220`} />)}
        </g>
        <ellipse cx="180" cy="213" rx="98" ry="25" fill="var(--bot-metal-dark)" opacity=".15" />
        <path d="M85 194 180 145 275 194 180 242Z" fill="var(--bot-metal-dark)" stroke="var(--bot-tone)" strokeOpacity=".35" />
        <path d="M85 186 180 137 275 186 180 234Z" fill={`url(#${id}-metal)`} stroke="var(--bot-metal-light)" />
        <path d="M106 186 180 148 254 186 180 224Z" stroke="var(--bot-tone)" strokeWidth="1.4" />
        <g className="bot-machine">
          {variant === 0 ? <>
            <path d="M108 99 148 76 188 99 148 123Z" fill={`url(#${id}-metal)`} stroke="var(--bot-metal-light)" />
            <path d="M108 99V149L148 173V123Z" fill="var(--bot-metal-dark)" stroke="var(--bot-metal)" />
            <path d="M148 123 188 99V149L148 173Z" fill="var(--bot-metal)" />
            <path d="M174 76 214 53 254 76 214 100Z" fill={`url(#${id}-metal)`} stroke="var(--bot-metal-light)" />
            <path d="M174 76V126L214 150V100Z" fill="var(--bot-metal-dark)" />
            <path d="M214 100 254 76V126L214 150Z" fill="var(--bot-metal)" />
            <path d="M148 136 180 117 214 122" stroke="var(--bot-tone)" strokeWidth="4" className="bot-signal" />
            <path d="m120 115 16 9m-16 5 16 9m90-47 16-9m-16 23 16-9" stroke="var(--bot-tone)" strokeWidth="3" />
          </> : <>
            <path d="M135 92 180 66 225 92 180 118Z" fill={`url(#${id}-metal)`} stroke="var(--bot-metal-light)" />
            <path d="M135 92V157L180 183V118Z" fill="var(--bot-metal-dark)" stroke="var(--bot-metal)" />
            <path d="M180 118 225 92V157L180 183Z" fill={`url(#${id}-metal)`} />
            <path d="M151 92 180 75 209 92 180 109Z" fill={`url(#${id}-core)`} stroke="var(--bot-tone)" strokeWidth="2" />
            {[0,1,2,3].map(i => <path key={i} d={`M145 ${110+i*12} 170 ${125+i*12} M190 ${125+i*12} 215 ${110+i*12}`} stroke="var(--bot-tone)" strokeOpacity={1-i*.17} strokeWidth="2" />)}
            {variant === 1 && <g stroke="var(--bot-tone)">
              <path d="M102 105 180 40 258 105 258 166 180 204 102 166Z" strokeOpacity=".5" />
              {([[102,105],[180,40],[258,105],[258,166],[180,204],[102,166]] as const).map(([x,y],i) => <g key={i}><path d={`M${x} ${y-9}l12 7v14l-12 7-12-7v-14Z`} fill="var(--bot-metal-dark)" /><circle cx={x} cy={y+5} r="3" fill="var(--bot-tone)" /></g>)}
            </g>}
            {variant === 2 && <g stroke="var(--bot-tone)" strokeWidth="2"><path d="M180 33 265 171 95 171Z" strokeOpacity=".6" /><path d="M180 45V60M106 162l15-8m134 8-15-8" strokeWidth="4" /><path d="M166 90h28m-14-8v16" /></g>}
            {variant === 3 && <g fill={`url(#${id}-metal)`} stroke="var(--bot-metal-light)"><path d="M95 123 121 108 121 173 95 189 80 180V133Z" /><path d="M239 108 265 123 280 133V180L265 189 239 173Z" /><path d="M95 145v25m170-25v25" stroke="var(--bot-tone)" strokeWidth="4" /></g>}
          </>}
          <g className="bot-orbit" stroke="var(--bot-tone)">
            <ellipse cx="180" cy="122" rx={variant === 3 ? 115 : 105} ry="43" strokeDasharray="5 12" strokeOpacity=".65" />
            <ellipse cx="180" cy="122" rx="118" ry="48" strokeOpacity=".18" />
          </g>
          <path d="M178 184v23m-12-8 12 8 12-8" stroke="var(--bot-tone)" strokeWidth="2" />
        </g>
      </svg>
    </div>
  );
}