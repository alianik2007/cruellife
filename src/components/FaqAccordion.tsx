"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Locale } from "@/config/site";
import { cn } from "@/lib/utils";

export function FaqAccordion({
  items,
  lang,
}: {
  items: { q: { fr: string; en: string }; a: { fr: string; en: string } }[];
  lang: Locale;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div
            key={idx}
            className="glass-card overflow-hidden rounded-2xl transition-colors"
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="text-sm font-semibold text-white">
                {item.q[lang]}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200",
                  isOpen && "rotate-180 text-rose-400"
                )}
              />
            </button>
            {isOpen && (
              <div className="border-t border-white/[0.06] px-5 pb-4 pt-3 text-sm leading-relaxed text-zinc-300">
                {item.a[lang]}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
