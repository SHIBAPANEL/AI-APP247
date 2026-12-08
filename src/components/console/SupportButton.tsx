import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SupportButton() {
  return (
    <Button
      asChild
      size="icon"
      className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] right-4 z-40 h-14 w-14 rounded-full border border-white/20 bg-[#229ED9] text-white shadow-[0_8px_28px_rgba(34,158,217,0.38)] ring-4 ring-[#229ED9]/20 transition-all duration-200 hover:scale-105 hover:bg-[#1D91C7] hover:shadow-[0_10px_32px_rgba(34,158,217,0.48)] focus-visible:ring-[#229ED9]/30 motion-reduce:transform-none sm:right-6 lg:bottom-6 lg:w-auto lg:gap-3 lg:px-5"
    >
      <a
        href="https://t.me/bitkern_ai_forum"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Support on Telegram (opens in a new tab)"
        title="Support on Telegram"
      >
        <Send className="!h-6 !w-6" aria-hidden="true" />
        <span className="hidden lg:inline">Support</span>
      </a>
    </Button>
  );
}