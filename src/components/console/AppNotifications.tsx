import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LocalizedText } from "@/components/LanguageProvider";

export function AppNotifications() {
  return <Popover>
    <PopoverTrigger asChild><Button variant="ghost" size="icon" aria-label="Notifications" title="Notifications" className="shrink-0 text-muted-foreground"><Bell className="h-5 w-5" /></Button></PopoverTrigger>
    <PopoverContent align="end" className="max-w-[calc(100vw-2rem)]">
      <h2 className="font-semibold"><LocalizedText>Notifications</LocalizedText></h2>
      <p className="mt-2 text-sm text-muted-foreground"><LocalizedText>No new notifications</LocalizedText></p>
    </PopoverContent>
  </Popover>;
}