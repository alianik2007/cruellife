import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Scale,
  Flame,
  ShieldCheck,
  Users,
  Pin,
  Sparkles,
  CheckCircle2,
  Activity,
  Snowflake,
} from "lucide-react";
import { FACTIONS, SITE_CONFIG, type Locale } from "@/config/site";
import { getDict, isValidLocale } from "@/lib/i18n";
import { getDb, type DbAnnouncement } from "@/lib/db";
import { getLiveServerInfo } from "@/lib/fivem";
import { getSessionUser } from "@/lib/auth";
import { cn, formatDate, safeHref } from "@/lib/utils";
import { DiscordIcon } from "@/components/Navbar";
import { AutoRefresh } from "@/components/AutoRefresh";

export const dynamic = "force-dynamic";

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();
  const locale: Locale = lang;
  const t = getDict(locale);

  const [serverInfo, user] = await Promise.all([
    getLiveServerInfo(),
    getSessionUser(),
  ]);
  const canConnect = Boolean(user?.whitelisted || user?.staffTier);
  const db = getDb();

  const announcements = db
    .prepare(
      "SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC LIMIT 3"
    )
    .all() as unknown as DbAnnouncement[];

  const reviewedCount = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM whitelist_applications WHERE status IN ('approved', 'rejected')"
    )
    .get() as { cnt: number };

  const statusBanner =
    locale === "fr" ? serverInfo.statusMessageFr : serverInfo.statusMessageEn;

  const featureIcons = [Briefcase, Scale, Flame, ShieldCheck];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 pt-10 sm:px-6 lg:px-8">
      <AutoRefresh intervalMs={20000} />
      {/* Live Status Banner */}
      {statusBanner && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-yellow-500/25 bg-gradient-to-r from-red-600/15 via-emerald-700/12 to-yellow-500/10 px-4 py-3 text-sm backdrop-blur-md">
          <div className="flex items-center gap-2.5 text-zinc-100">
            <Snowflake className="h-4 w-4 text-sky-100 shrink-0" />
            <span>{statusBanner}</span>
          </div>
          <span
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
              serverInfo.whitelistOpen
                ? "border-green-500/40 bg-green-600/20 text-green-200"
                : "border-red-500/40 bg-red-600/20 text-red-200"
            )}
          >
            {serverInfo.whitelistOpen ? t.status.wlOpen : t.status.wlClosed}
          </span>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-yellow-500/25 bg-gradient-to-br from-[#160a0a]/95 via-[#0a0f0c]/95 to-[#0b150e]/95 p-5 shadow-2xl sm:p-8 lg:p-10">
        <div className="candy-border pointer-events-none absolute inset-x-0 top-0 h-1.5 opacity-90" />
        <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-red-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-20 h-80 w-80 rounded-full bg-green-600/20 blur-3xl" />

        <div className="relative grid items-center gap-8 lg:grid-cols-12 pt-1">
          {/* Unobstructed Official Cruellife Banner */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-yellow-500/25 shadow-2xl shadow-red-950/40">
              <img
                src={SITE_CONFIG.bannerImage}
                alt={SITE_CONFIG.name}
                className="aspect-[16/9] w-full object-cover"
              />
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3.5">
              <Link href={`/${locale}/join`} className="btn-primary !px-6 !py-3.5 !text-sm">
                {t.home.ctaJoin}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={safeHref(SITE_CONFIG.discordInviteUrl)}
                target="_blank"
                rel="noreferrer"
                className="btn-discord !px-6 !py-3.5 !text-sm"
              >
                <DiscordIcon className="h-4 w-4" />
                {t.home.ctaDiscord}
              </a>
              <Link
                href={`/${locale}/rules`}
                className="btn-secondary !px-5 !py-3.5 !text-sm"
              >
                {t.nav.rules}
              </Link>
            </div>
          </div>

          {/* Live Server Card */}
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-500/35 bg-red-600/15 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-widest text-red-200 mb-4">
              <Sparkles className="h-3.5 w-3.5 text-yellow-400" />
              {t.home.eyebrow}
            </div>

            <h1 className="font-display text-4xl font-extrabold uppercase leading-[0.95] tracking-tight text-white sm:text-5xl">
              {SITE_CONFIG.name}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-200 sm:text-base">
              {SITE_CONFIG.tagline[locale]}
            </p>

            <div className="glass-card mt-5 rounded-2xl border-yellow-500/20 p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-yellow-300/80">
                    FiveM Live Server
                  </div>
                  <div className="mt-0.5 font-display text-2xl font-bold uppercase text-white">
                    {t.status[serverInfo.status]}
                  </div>
                </div>
                <div
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-xl border",
                    serverInfo.status === "online"
                      ? "border-green-500/40 bg-green-600/20 text-green-300"
                      : "border-yellow-500/40 bg-yellow-500/20 text-yellow-300"
                  )}
                >
                  <Activity className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-red-500/15 bg-black/35 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                    <Users className="h-3.5 w-3.5 text-red-400" />
                    {t.home.statsPlayers}
                  </div>
                  <div className="mt-1 font-display text-3xl font-bold text-white">
                    {serverInfo.clients}
                    <span className="text-base font-normal text-zinc-500">
                      /{serverInfo.maxClients}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-green-500/15 bg-black/35 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-400" />
                    {t.home.statsApps}
                  </div>
                  <div className="mt-1 font-display text-3xl font-bold text-white">
                    {Number(reviewedCount.cnt)}
                  </div>
                </div>
                <div className="rounded-xl border border-yellow-500/15 bg-black/35 p-3.5">
                  <div className="text-xs text-zinc-300">{t.home.statsFactions}</div>
                  <div className="mt-1 font-display text-3xl font-bold text-yellow-200">
                    {FACTIONS.length}
                  </div>
                </div>
                <div className="rounded-xl border border-green-500/15 bg-black/35 p-3.5">
                  <div className="text-xs text-zinc-300">{t.home.statsUptime}</div>
                  <div className="mt-1 font-display text-3xl font-bold text-green-300">
                    99.9%
                  </div>
                </div>
              </div>

              <div className="mt-4">
                {canConnect ? (
                  <a
                    href={safeHref(serverInfo.connectUrl)}
                    className="btn-secondary w-full !py-3 !text-sm"
                  >
                    {t.home.ctaConnect}
                    <ArrowRight className="h-4 w-4" />
                  </a>
                ) : (
                  <Link
                    href={`/${locale}/join`}
                    className="btn-primary w-full !py-3 !text-sm"
                  >
                    {t.home.ctaJoin}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mt-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
            {t.home.featuresTitle}
          </h2>
          <p className="mt-2 text-zinc-400">{t.home.featuresSub}</p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.home.features.map((feat, idx) => {
            const Icon = featureIcons[idx] || ShieldCheck;
            return (
              <div
                key={idx}
                className="glass-card glass-card-hover rounded-2xl p-6"
              >
                <div
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-xl border",
                    idx % 2 === 0
                      ? "border-red-500/35 bg-gradient-to-br from-red-600/25 to-yellow-500/10 text-red-200"
                      : "border-green-500/35 bg-gradient-to-br from-green-600/25 to-yellow-500/10 text-green-200"
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Announcements + Factions Split */}
      <section className="mt-20 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="font-display text-3xl font-bold uppercase tracking-wide text-white">
            {t.home.newsTitle}
          </h2>
          <div className="mt-6 space-y-4">
            {announcements.length === 0 ? (
              <div className="glass-card rounded-2xl p-6 text-sm text-zinc-400">
                {t.home.newsEmpty}
              </div>
            ) : (
              announcements.map((ann) => (
                <article
                  key={ann.id}
                  className="glass-card rounded-2xl p-5 transition hover:border-white/15"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {ann.pinned === 1 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-200">
                        <Pin className="h-3 w-3" />
                        {t.home.pinned}
                      </span>
                    )}
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 uppercase tracking-wider text-zinc-300">
                      {ann.category}
                    </span>
                    <span className="text-zinc-500">
                      {formatDate(ann.created_at, locale)}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-lg font-semibold text-white">
                    {locale === "fr" ? ann.title_fr : ann.title_en}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                    {locale === "fr" ? ann.body_fr : ann.body_en}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-3xl font-bold uppercase tracking-wide text-white">
                {t.home.factionsTitle}
              </h2>
              <p className="mt-1 text-sm text-zinc-400">{t.home.factionsSub}</p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {FACTIONS.map((fac) => (
              <Link
                key={fac.slug}
                href={`/${locale}/factions`}
                className={cn(
                  "flex items-center justify-between gap-4 rounded-2xl border bg-gradient-to-r p-4 transition hover:-translate-y-0.5",
                  fac.accent
                )}
              >
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest opacity-80">
                    {fac.badge}
                  </span>
                  <div className="font-semibold text-white">
                    {fac.name[locale]}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-black/30 px-3 py-1.5 text-xs font-semibold text-white">
                  {t.home.applyBtn}
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>

          <Link
            href={`/${locale}/factions`}
            className="btn-secondary mt-4 w-full !text-sm"
          >
            {t.home.factionsCta}
          </Link>
        </div>
      </section>
    </div>
  );
}
