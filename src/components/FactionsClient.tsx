"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Send,
  X,
  AlertCircle,
  Briefcase,
} from "lucide-react";
import { FACTIONS, type FactionDef, type Locale } from "@/config/site";
import { getDict } from "@/lib/i18n";
import type { DbFactionApp } from "@/lib/db";
import { cn, formatDate } from "@/lib/utils";
import { StatusBadge } from "./StatusBadge";
import { DiscordLoginButtons } from "./DiscordLoginButtons";

export function FactionsClient({
  lang,
  user,
  initialApps,
  discordConfigured,
  demoLoginEnabled,
}: {
  lang: Locale;
  user: { discordId: string; username: string } | null;
  initialApps: DbFactionApp[];
  discordConfigured: boolean;
  demoLoginEnabled: boolean;
}) {
  const t = getDict(lang);
  const router = useRouter();
  const [apps, setApps] = useState<DbFactionApp[]>(initialApps);

  useEffect(() => {
    if (!user) return;
    const sync = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/applications/factions", {
          cache: "no-store",
        });
        if (res.ok) {
          const j = await res.json();
          if (Array.isArray(j.applications)) setApps(j.applications);
        }
      } catch {
        // ignore
      }
    };
    const timer = setInterval(sync, 15000);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, [user]);
  const [activeFaction, setActiveFaction] = useState<FactionDef | null>(null);
  const [characterName, setCharacterName] = useState("");
  const [experience, setExperience] = useState("");
  const [motivation, setMotivation] = useState("");
  const [availability, setAvailability] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  async function submitFactionApp(e: React.FormEvent) {
    e.preventDefault();
    if (!activeFaction) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/applications/factions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          factionSlug: activeFaction.slug,
          characterName,
          experience,
          motivation,
          availability,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to submit");
        return;
      }
      setApps((prev) => [json.application, ...prev]);
      setActiveFaction(null);
      setCharacterName("");
      setExperience("");
      setMotivation("");
      setAvailability("");
      setToast(t.factions.success);
      setTimeout(() => setToast(null), 4000);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/25 bg-sky-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-sky-300">
          <Briefcase className="h-3.5 w-3.5" />
          Departments & Careers
        </div>
        <h1 className="mt-4 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
          {t.factions.title}
        </h1>
        <p className="mt-3 text-base text-zinc-300 sm:text-lg">
          {t.factions.subtitle}
        </p>
      </div>

      {toast && (
        <div className="mt-6 flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      )}

      {!user && (
        <div className="mt-8 glass-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-zinc-300">{t.factions.loginToApply}</p>
          <DiscordLoginButtons
            lang={lang}
            nextPath={`/${lang}/factions`}
            discordConfigured={discordConfigured}
            demoLoginEnabled={demoLoginEnabled}
            showDemoNote={false}
          />
        </div>
      )}

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {FACTIONS.map((fac) => {
          const existingApp = apps.find((a) => a.faction_slug === fac.slug);
          return (
          <div
            key={fac.slug}
            className={cn(
              "rounded-3xl border bg-gradient-to-br p-6 sm:p-7 flex flex-col justify-between",
              fac.accent
            )}
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-lg bg-black/35 px-2.5 py-1 text-xs font-bold tracking-widest">
                  {fac.badge}
                </span>
                <span className="rounded-full bg-black/30 px-2.5 py-0.5 text-xs font-semibold text-white">
                  {fac.open ? t.factions.open : t.factions.closed}
                </span>
              </div>
              <h2 className="mt-4 font-display text-3xl font-bold uppercase text-white">
                {fac.name[lang]}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-200/90">
                {fac.description[lang]}
              </p>

              <div className="mt-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-zinc-300/80">
                  {t.factions.requirements}
                </div>
                <ul className="mt-2 space-y-1.5 text-sm text-zinc-100/90">
                  {fac.requirements[lang].map((req, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 opacity-80" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6">
              <button
                type="button"
                disabled={!user || !fac.open || Boolean(existingApp)}
                onClick={() => {
                  setError(null);
                  setActiveFaction(fac);
                }}
                className="btn-primary w-full"
              >
                {existingApp
                  ? `${t.factions.alreadyApplied} (${t.status[existingApp.status]})`
                  : `${t.factions.applyFor} ${fac.badge}`}
              </button>
            </div>
          </div>
          );
        })}
      </div>

      {/* My faction applications */}
      {user && (
        <section className="mt-14">
          <h2 className="font-display text-3xl font-bold uppercase text-white">
            {t.factions.yourApps}
          </h2>
          {apps.length === 0 ? (
            <div className="mt-4 glass-card rounded-2xl p-6 text-sm text-zinc-400">
              {t.factions.emptyApps}
            </div>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {apps.map((app) => {
                const fac = FACTIONS.find((f) => f.slug === app.faction_slug);
                return (
                  <div key={app.id} className="glass-card rounded-2xl p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                          {fac?.badge || app.faction_slug}
                        </span>
                        <h3 className="text-base font-semibold text-white">
                          {app.character_name}
                        </h3>
                      </div>
                      <StatusBadge status={app.status} lang={lang} />
                    </div>
                    <p className="mt-2 text-xs text-zinc-500">
                      {formatDate(app.created_at, lang)}
                    </p>
                    {app.staff_note && (
                      <div className="mt-3 rounded-xl border border-white/[0.08] bg-black/30 p-3 text-xs text-zinc-300">
                        <strong className="text-white">Staff: </strong>
                        {app.staff_note}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Application Modal */}
      {activeFaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={submitFactionApp}
            className="glass-card w-full max-w-lg rounded-3xl p-6 sm:p-7 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-rose-300">
                  {activeFaction.badge}
                </div>
                <h3 className="font-display text-2xl font-bold uppercase text-white">
                  {activeFaction.name[lang]}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveFaction(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/15 p-3 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                {t.factions.charName} *
              </label>
              <input
                required
                minLength={3}
                value={characterName}
                onChange={(e) => setCharacterName(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                {t.factions.experience} *
              </label>
              <textarea
                required
                minLength={15}
                rows={3}
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                {t.factions.motivation} *
              </label>
              <textarea
                required
                minLength={20}
                rows={3}
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                {t.factions.availability} *
              </label>
              <input
                required
                minLength={5}
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                placeholder="e.g. Mon–Fri 19:00–23:00"
                className="input-field"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveFaction(null)}
                className="btn-secondary"
              >
                {t.factions.cancel}
              </button>
              <button type="submit" disabled={submitting} className="btn-primary">
                <Send className="h-4 w-4" />
                {t.factions.submit}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
