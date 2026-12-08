import { Send } from "lucide-react";

export function TelegramSupportButton() {
  return (
    <a
      href="https://t.me/bitkern_ai_forum"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contact BITKERN AI support on Telegram (opens in a new tab)"
      title="Support on Telegram"
      className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-4 z-50 inline-flex h-14 w-14 items-center justify-center gap-3 rounded-full border border-white/20 bg-[#229ED9] text-white shadow-[0_8px_28px_rgba(34,158,217,0.38)] transition-all duration-200 hover:scale-105 hover:bg-[#1D91C7] hover:shadow-[0_10px_32px_rgba(34,158,217,0.48)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#229ED9]/30 motion-reduce:transform-none sm:right-6 sm:h-auto sm:w-auto sm:px-5 sm:py-4"
    >
      <Send className="h-6 w-6 shrink-0 fill-current" aria-hidden="true" />
      <span className="hidden text-sm font-semibold sm:inline">Support on Telegram</span>
    </a>
  );
}
