"use client";

import { useMemo, useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { FAQ_ITEMS, RULE_CATEGORIES, type Locale } from "@/config/site";
import { getDict } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FaqAccordion } from "./FaqAccordion";

export function RulesClient({ lang }: { lang: Locale }) {
  const t = getDict(lang);
  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RULE_CATEGORIES.filter(
      (cat) => activeCat === "all" || cat.id === activeCat
    )
      .map((cat) => ({
        ...cat,
        rules: cat.rules.filter(
          (r) =>
            !q ||
            r.code.toLowerCase().includes(q) ||
            r.title[lang].toLowerCase().includes(q) ||
            r.description[lang].toLowerCase().includes(q)
        ),
      }))
      .filter((cat) => cat.rules.length > 0);
  }, [query, activeCat, lang]);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 lg:px-8">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-amber-300">
          <BookOpen className="h-3.5 w-3.5" />
          Rulebook & Guidelines
        </div>
        <h1 className="mt-4 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
          {t.rules.title}
        </h1>
        <p className="mt-3 text-base text-zinc-300 sm:text-lg">
          {t.rules.subtitle}
        </p>
      </div>

      {/* Search & Category Filters */}
      <div className="mt-8 space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.rules.searchPlaceholder}
            className="input-field !pl-11 !py-3"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCat("all")}
            className={cn(
              "rounded-full border px-4 py-1.5 text-xs font-semibold transition",
              activeCat === "all"
                ? "border-rose-500/40 bg-rose-500/20 text-white"
                : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white"
            )}
          >
            {t.rules.allCategories}
          </button>
          {RULE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCat(cat.id)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-xs font-semibold transition",
                activeCat === cat.id
                  ? "border-rose-500/40 bg-rose-500/20 text-white"
                  : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white"
              )}
            >
              {cat.title[lang]}
            </button>
          ))}
        </div>
      </div>

      {/* Rules List */}
      <div className="mt-10 space-y-8">
        {filtered.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-zinc-400">
            {t.rules.noResults}
          </div>
        ) : (
          filtered.map((cat) => (
            <section key={cat.id}>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                {cat.title[lang]}
              </h2>
              <div className="mt-4 space-y-3">
                {cat.rules.map((rule) => (
                  <div
                    key={rule.code}
                    className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-start gap-4"
                  >
                    <span className="inline-flex shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/15 px-2.5 py-1 font-mono text-xs font-bold text-rose-200 w-fit">
                      {rule.code}
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        {rule.title[lang]}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-zinc-300">
                        {rule.description[lang]}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))
        )}
      </div>

      {/* FAQ */}
      <section className="mt-16">
        <h2 className="mb-5 font-display text-3xl font-bold uppercase text-white">
          {t.rules.faqTitle}
        </h2>
        <FaqAccordion items={FAQ_ITEMS} lang={lang} />
      </section>
    </div>
  );
}
