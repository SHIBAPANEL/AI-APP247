import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useLanguage } from "./LanguageProvider";
import { DEFAULT_LANGUAGE, languages, resolveLanguage } from "@/lib/language";
import { useHydrated } from "@tanstack/react-router";

export function LanguageSelector() {
  const { language, setLanguage } = useLanguage();
  const hydrated = useHydrated();
  const visibleLanguage = hydrated ? language : DEFAULT_LANGUAGE;
  const label = visibleLanguage === "de" ? "Sprache wählen" : visibleLanguage === "sv" ? "Välj språk" : "Choose language";
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-9 shrink-0 gap-1.5 px-2" aria-label={label} title={label}><Languages className="h-4 w-4" /><span className="font-mono text-xs uppercase">{visibleLanguage}</span></Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="min-w-40 max-h-80 overflow-y-auto">
      <DropdownMenuRadioGroup value={language} onValueChange={value => setLanguage(resolveLanguage(value))}>
        {languages.map(item => <DropdownMenuRadioItem key={item.code} value={item.code} lang={item.code}>{item.name}</DropdownMenuRadioItem>)}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>;
}
