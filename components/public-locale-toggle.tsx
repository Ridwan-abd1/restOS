"use client";
import { useI18n } from "@/lib/i18n/use-i18n";
import { cn } from "@/lib/utils";
import { Globe } from "lucide-react";

export function PublicLocaleToggle() {
  const { locale, setLocale } = useI18n();
  
  return (
    <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/40 p-1 backdrop-blur-md shadow-lg">
      <Globe className="ml-2 size-4 text-zinc-400" />
      <button
        onClick={() => setLocale("en")}
        className={cn(
          "rounded-full px-3 py-1 text-xs font-bold transition-all",
          locale === "en" ? "bg-white text-black shadow-md" : "text-zinc-400 hover:text-white"
        )}
      >
        English
      </button>
      <button
        onClick={() => setLocale("ar")}
        className={cn(
          "rounded-full px-3 py-1 text-xs font-bold transition-all",
          locale === "ar" ? "bg-white text-black shadow-md" : "text-zinc-400 hover:text-white"
        )}
      >
        العربية
      </button>
    </div>
  );
}