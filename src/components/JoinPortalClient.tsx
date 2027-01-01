"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Gamepad2,
  Send,
  ShieldCheck,
  Sparkles,
  FileText,
  RefreshCw,
  Lock,
} from "lucide-react";
import { SITE_CONFIG, type Locale } from "@/config/site";
import { getDict } from "@/lib/i18n";
import type { DbWhitelistApp } from "@/lib/db";
import { cn, formatDate, safeHref } from "@/lib/utils";
import { DiscordLoginButtons } from "./DiscordLoginButtons";
import { ServerActionButtons } from "./ServerActionButtons";
import { StatusBadge } from "./StatusBadge";
import { DiscordIcon } from "./Navbar";

interface ClientUser {
  discordId: string;
  username: string;
  globalName: string | null;
  whitelisted: boolean;
  staffAccess?: boolean;
  isDemo: boolean;
}

export function JoinPortalClient({
  lang,
  user,
  initialApps,
  whitelistOpen,
  connectUrl,
  connectCommand,
  discordConfigured,
  demoLoginEnabled,
}: {
  lang: Locale;
  user: ClientUser | null;
  initialApps: DbWhitelistApp[];
  whitelistOpen: boolean;
  connectUrl: string;
  connectCommand: string;
  discordConfigured: boolean;
  demoLoginEnabled: boolean;
}) {
  const t = getDict(lang);
  const router = useRouter();

  const [apps, setApps] = useState<DbWhitelistApp[]>(initialApps);
  const [liveWhitelistOpen, setLiveWhitelistOpen] = useState(whitelistOpen);
  const [liveWhitelisted, setLiveWhitelisted] = useState(
    Boolean(user?.whitelisted)
  );
  const [liveConnectUrl, setLiveConnectUrl] = useState(connectUrl);
  const [liveConnectCommand, setLiveConnectCommand] = useState(connectCommand);
  const [showForm, setShowForm] = useState(
    initialApps.length === 0 ||
      initialApps[0]?.status === "rejected" ||
      initialApps[0]?.status === "needs_info"
  );

  // Auto-poll whitelist application status & server whitelist toggle every 10s
  useEffect(() => {
    if (!user) return;
    const sync = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const [appsRes, stRes, meRes] = await Promise.all([
          fetch("/api/applications/whitelist", { cache: "no-store" }),
          fetch("/api/server/status", { cache: "no-store" }),
          fetch("/api/auth/me", { cache: "no-store" }),
        ]);
        if (appsRes.ok) {
          const j = await appsRes.json();
          if (Array.isArray(j.applications)) setApps(j.applications);
        }
        if (stRes.ok) {
          const st = await stRes.json();
          if (typeof st.whitelistOpen === "boolean") {
            setLiveWhitelistOpen(st.whitelistOpen);
          }
          if (typeof st.connectUrl === "string") {
            setLiveConnectUrl(st.connectUrl);
          } else {
            setLiveConnectUrl("");
          }
          if (typeof st.connectCommand === "string") {
            setLiveConnectCommand(st.connectCommand);
          } else {
            setLiveConnectCommand("");
          }
        }
        if (meRes.ok) {
          const me = await meRes.json();
          if (typeof me.user?.whitelisted === "boolean") {
            setLiveWhitelisted(me.user.whitelisted);
          }
        }
      } catch {
        // ignore transient network errors
      }
    };
    const timer = setInterval(sync, 10000);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, [user]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form fields
  const [characterName, setCharacterName] = useState("");
  const [characterAge, setCharacterAge] = useState("24");
  const [rpExperience, setRpExperience] = useState("intermediate");
  const [rpPath, setRpPath] = useState<"legal" | "illegal">("legal");
  const [referral, setReferral] = useState("");
  const [backstory, setBackstory] = useState("");
  const [motivation, setMotivation] = useState("");
  const [scenarioRdmVdm, setScenarioRdmVdm] = useState("");
  const [scenarioFearRp, setScenarioFearRp] = useState("");
  const [scenarioMetagaming, setScenarioMetagaming] = useState("");
  const [scenarioNlr, setScenarioNlr] = useState("");

  const latestApp = apps[0] ?? null;
  const isApproved = Boolean(liveWhitelisted);
  const hasPending = latestApp?.status === "pending";

  // Progress steps completion
  const stepDone = [
    true, // GTA/FiveM prep step acknowledged
    Boolean(user), // Discord join/auth
    Boolean(user), // Connected
    apps.length > 0, // Submitted WL
    isApproved, // Approved
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/applications/whitelist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterName,
          characterAge: Number(characterAge),
          rpExperience,
          rpPath,
          referral,
          backstory,
          motivation,
          scenarioRdmVdm,
          scenarioFearRp,
          scenarioMetagaming,
          scenarioNlr,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.details) {
          const firstField = Object.entries(json.details)[0];
          setError(
            `${json.error}: ${firstField ? `${firstField[0]} — ${(firstField[1] as string[]).join(", ")}` : ""}`
          );
        } else {
          setError(json.error || "Error submitting application");
        }
        return;
      }

      setApps((prev) => [json.application, ...prev]);
      setShowForm(false);
      setSuccessMsg(
        lang === "fr"
          ? "Candidature envoyée ! Notre équipe staff va l'examiner rapidement."
          : "Application submitted! Our staff team will review it shortly."
      );
      router.refresh();
    } catch {
      setError(
        lang === "fr"
          ? "Erreur réseau lors de l'envoi."
          : "Network error while submitting."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-red-500/35 bg-red-600/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-red-200">
          <Gamepad2 className="h-3.5 w-3.5 text-yellow-400" />
          Whitelist • Onboarding
        </div>
        <h1 className="mt-4 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
          {t.join.title}
        </h1>
        <p className="mt-3 text-base text-zinc-300 sm:text-lg">
          {t.join.subtitle}
        </p>
      </div>

      {/* Onboarding Stepper */}
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {t.join.steps.map((step, idx) => {
          const done = stepDone[idx];
          const isCurrent = !done && (idx === 0 || stepDone[idx - 1]);
          return (
            <div
              key={idx}
              className={cn(
                "rounded-2xl border p-4 transition",
                done
                  ? "border-emerald-500/30 bg-emerald-500/[0.08]"
                  : isCurrent
                    ? "border-red-500/45 bg-red-600/15"
                    : "border-white/[0.07] bg-white/[0.02]"
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold",
                    done
                      ? "bg-emerald-500/25 text-emerald-200"
                      : isCurrent
                        ? "bg-red-600/30 text-red-100"
                        : "bg-white/[0.06] text-zinc-400"
                  )}
                >
                  {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                  {idx === 0 ? "REQ" : idx === 4 ? "PLAY" : `0${idx + 1}`}
                </span>
              </div>
              <h2 className="mt-3 text-sm font-semibold text-white">
                {step.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                {step.desc}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Prep Links */}
      <div className="mt-6 flex flex-wrap gap-3">
        <a
          href={safeHref(SITE_CONFIG.requirements.gtaUrl)}
          target="_blank"
          rel="noreferrer"
          className="btn-secondary !py-2 !px-4 !text-xs"
        >
          {t.join.gtaBtn}
          <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
        </a>
        <a
          href={safeHref(SITE_CONFIG.requirements.fivemUrl)}
          target="_blank"
          rel="noreferrer"
          className="btn-secondary !py-2 !px-4 !text-xs"
        >
          {t.join.fivemBtn}
          <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
        </a>
        <a
          href={safeHref(SITE_CONFIG.discordInviteUrl)}
          target="_blank"
          rel="noreferrer"
          className="btn-discord !py-2 !px-4 !text-xs"
        >
          <DiscordIcon className="h-3.5 w-3.5" />
          {t.join.discordBtn}
        </a>
      </div>

      {/* Main Content + Sidebar */}
      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {successMsg && (
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              {successMsg}
            </div>
          )}

          {/* Not logged in state */}
          {!user ? (
            <div className="glass-card rounded-3xl p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5865f2]/20 text-[#8fa1ff]">
                <DiscordIcon className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-2xl font-bold uppercase text-white">
                {t.join.loginPromptTitle}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-300">
                {t.join.loginPromptDesc}
              </p>
              <div className="mt-6">
                <DiscordLoginButtons
                  lang={lang}
                  nextPath={`/${lang}/join`}
                  discordConfigured={discordConfigured}
                  demoLoginEnabled={demoLoginEnabled}
                />
              </div>
            </div>
          ) : (
            <>
              {/* Approved Banner */}
              {isApproved && (
                <div className="rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/15 to-teal-500/5 p-7">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200">
                        <Sparkles className="h-3.5 w-3.5" />
                        WHITELIST ACTIVE
                      </div>
                      <h2 className="mt-3 font-display text-3xl font-bold uppercase text-white">
                        {t.join.approvedReadyTitle}
                      </h2>
                      <p className="mt-1.5 text-sm text-emerald-100/80">
                        {t.join.approvedReadyDesc}
                      </p>
                    </div>
                    <ServerActionButtons
                      lang={lang}
                      connectUrl={liveConnectUrl}
                      connectCommand={liveConnectCommand}
                    />
                  </div>
                </div>
              )}

              {/* Latest Application Status Tracker */}
              {latestApp && (
                <div className="glass-card rounded-3xl p-6 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
                    <div className="flex items-center gap-2.5">
                      <FileText className="h-5 w-5 text-rose-400" />
                      <h2 className="font-display text-2xl font-bold uppercase text-white">
                        {t.join.trackerTitle}
                      </h2>
                    </div>
                    <StatusBadge status={latestApp.status} lang={lang} />
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-3 text-sm">
                    <div className="rounded-xl border border-white/[0.06] bg-black/25 p-3.5">
                      <div className="text-xs text-zinc-400">{t.join.labels.charName}</div>
                      <div className="mt-1 font-semibold text-white">
                        {latestApp.character_name} ({latestApp.character_age})
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-black/25 p-3.5">
                      <div className="text-xs text-zinc-400">{t.join.submittedAt}</div>
                      <div className="mt-1 font-medium text-zinc-200">
                        {formatDate(latestApp.created_at, lang)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-black/25 p-3.5">
                      <div className="text-xs text-zinc-400">{t.join.reviewedAt}</div>
                      <div className="mt-1 font-medium text-zinc-200">
                        {latestApp.reviewed_at
                          ? formatDate(latestApp.reviewed_at, lang)
                          : "—"}
                      </div>
                    </div>
                  </div>

                  {latestApp.status === "pending" && (
                    <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                      <Clock className="h-4 w-4 shrink-0" />
                      {t.join.pendingNote}
                    </div>
                  )}

                  {latestApp.staff_note && (
                    <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        <ShieldCheck className="h-3.5 w-3.5 text-rose-400" />
                        {t.join.staffFeedback}
                        {latestApp.reviewed_by_name && (
                          <span className="text-zinc-500">
                            • {latestApp.reviewed_by_name}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-sm text-zinc-200">
                        {latestApp.staff_note}
                      </p>
                    </div>
                  )}

                  {(latestApp.status === "rejected" ||
                    latestApp.status === "needs_info" ||
                    (latestApp.status === "approved" && !isApproved)) &&
                    !showForm &&
                    liveWhitelistOpen && (
                      <button
                        type="button"
                        onClick={() => setShowForm(true)}
                        className="btn-primary mt-5"
                      >
                        <RefreshCw className="h-4 w-4" />
                        {t.join.labels.reapply}
                      </button>
                    )}
                </div>
              )}

              {/* Closed Banner */}
              {!liveWhitelistOpen && !isApproved && !hasPending && (
                <div className="flex items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200">
                  <AlertCircle className="h-5 w-5 shrink-0" />
                  {t.join.closedBanner}
                </div>
              )}

              {/* Whitelist Application Form */}
              {liveWhitelistOpen && !hasPending && !isApproved && showForm && (
                <form
                  onSubmit={handleSubmit}
                  className="glass-card rounded-3xl p-6 sm:p-8 space-y-7"
                >
                  <div className="border-b border-white/[0.07] pb-4">
                    <h2 className="font-display text-3xl font-bold uppercase text-white">
                      {t.join.formTitle}
                    </h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      {t.join.formSubtitle}
                    </p>
                  </div>

                  {error && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  {/* Section 1 */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-rose-300">
                      {t.join.sectionIdentity}
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          {t.join.labels.charName} *
                        </label>
                        <input
                          required
                          minLength={3}
                          maxLength={80}
                          value={characterName}
                          onChange={(e) => setCharacterName(e.target.value)}
                          placeholder="e.g. Lucas Martin"
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          {t.join.labels.charAge} *
                        </label>
                        <input
                          required
                          type="number"
                          min={16}
                          max={95}
                          value={characterAge}
                          onChange={(e) => setCharacterAge(e.target.value)}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          {t.join.labels.rpExp} *
                        </label>
                        <select
                          value={rpExperience}
                          onChange={(e) => setRpExperience(e.target.value)}
                          className="input-field"
                        >
                          {t.join.expOptions.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-zinc-900">
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          {t.join.labels.referral}
                        </label>
                        <input
                          maxLength={120}
                          value={referral}
                          onChange={(e) => setReferral(e.target.value)}
                          placeholder="Discord, TikTok, Twitch..."
                          className="input-field"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-medium text-zinc-300">
                        {t.join.labels.rpPath} *
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setRpPath("legal")}
                          className={cn(
                            "rounded-2xl border p-3.5 text-left transition",
                            rpPath === "legal"
                              ? "border-green-500/60 bg-green-600/15 text-white"
                              : "border-white/10 bg-black/30 text-zinc-300 hover:border-white/20"
                          )}
                        >
                          <div className="text-sm font-bold uppercase tracking-wider text-green-300">
                            Legal
                          </div>
                          <div className="mt-1 text-xs text-zinc-300">
                            {t.join.labels.rpPathLegal}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRpPath("illegal")}
                          className={cn(
                            "rounded-2xl border p-3.5 text-left transition",
                            rpPath === "illegal"
                              ? "border-red-500/60 bg-red-600/15 text-white"
                              : "border-white/10 bg-black/30 text-zinc-300 hover:border-white/20"
                          )}
                        >
                          <div className="text-sm font-bold uppercase tracking-wider text-red-300">
                            Illegal
                          </div>
                          <div className="mt-1 text-xs text-zinc-300">
                            {t.join.labels.rpPathIllegal}
                          </div>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Section 2 */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-rose-300">
                      {t.join.sectionBackstory}
                    </h3>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-300">
                        <label>{t.join.labels.backstory} *</label>
                        <span className="text-zinc-500">{backstory.length}/2500 (min 40)</span>
                      </div>
                      <textarea
                        required
                        minLength={40}
                        maxLength={2500}
                        rows={4}
                        value={backstory}
                        onChange={(e) => setBackstory(e.target.value)}
                        className="input-field resize-y"
                      />
                    </div>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-300">
                        <label>{t.join.labels.motivation} *</label>
                        <span className="text-zinc-500">{motivation.length}/1200 (min 20)</span>
                      </div>
                      <textarea
                        required
                        minLength={20}
                        maxLength={1200}
                        rows={3}
                        value={motivation}
                        onChange={(e) => setMotivation(e.target.value)}
                        className="input-field resize-y"
                      />
                    </div>
                  </div>

                  {/* Section 3 */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-rose-300">
                      {t.join.sectionScenarios}
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          {t.join.labels.rdmVdm} *
                        </label>
                        <textarea
                          required
                          minLength={15}
                          maxLength={1000}
                          rows={3}
                          value={scenarioRdmVdm}
                          onChange={(e) => setScenarioRdmVdm(e.target.value)}
                          className="input-field resize-y"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          {t.join.labels.fearRp} *
                        </label>
                        <textarea
                          required
                          minLength={15}
                          maxLength={1000}
                          rows={3}
                          value={scenarioFearRp}
                          onChange={(e) => setScenarioFearRp(e.target.value)}
                          className="input-field resize-y"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          {t.join.labels.metagaming} *
                        </label>
                        <textarea
                          required
                          minLength={15}
                          maxLength={1000}
                          rows={3}
                          value={scenarioMetagaming}
                          onChange={(e) => setScenarioMetagaming(e.target.value)}
                          className="input-field resize-y"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                          {t.join.labels.nlr} *
                        </label>
                        <textarea
                          required
                          minLength={15}
                          maxLength={1000}
                          rows={3}
                          value={scenarioNlr}
                          onChange={(e) => setScenarioNlr(e.target.value)}
                          className="input-field resize-y"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn-primary !px-7 !py-3"
                    >
                      <Send className="h-4 w-4" />
                      {submitting ? t.join.labels.submitting : t.join.labels.submit}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-6 lg:col-span-4">
          {isApproved || user?.staffAccess ? (
            <div className="glass-card rounded-3xl p-6">
              <h3 className="font-display text-2xl font-bold uppercase text-white">
                {t.join.connectBoxTitle}
              </h3>
              <p className="mt-1.5 text-sm text-zinc-400">
                {t.join.connectBoxDesc}
              </p>
              <div className="mt-4 rounded-xl border border-white/[0.06] bg-black/40 px-3.5 py-2.5 font-mono text-xs text-zinc-300">
                {liveConnectCommand}
              </div>
              <div className="mt-4">
                <ServerActionButtons
                  lang={lang}
                  connectUrl={liveConnectUrl}
                  connectCommand={liveConnectCommand}
                  compact
                />
              </div>
            </div>
          ) : (
            <div className="glass-card rounded-3xl border-red-500/20 p-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-red-200">
                <Lock className="h-3.5 w-3.5" />
                Whitelist Required
              </div>
              <h3 className="mt-3 font-display text-2xl font-bold uppercase text-white">
                {t.join.connectBoxTitle}
              </h3>
              <p className="mt-1.5 text-sm text-zinc-400">
                {lang === "fr"
                  ? "L'adresse IP et le bouton de connexion directe FiveM sont réservés aux joueurs Whitelist."
                  : "The server IP and FiveM direct connect link are locked until your Whitelist application is approved."}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
