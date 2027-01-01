import { notFound } from "next/navigation";
import { CheckCircle2, Lock } from "lucide-react";
import { SITE_CONFIG, type Locale } from "@/config/site";
import { getDict, isValidLocale } from "@/lib/i18n";
import {
  getSessionUser,
  isDemoLoginEnabled,
  isDiscordConfigured,
} from "@/lib/auth";
import { getDb, type DbWhitelistApp } from "@/lib/db";
import { getLiveServerInfo } from "@/lib/fivem";
import { DiscordLoginButtons } from "@/components/DiscordLoginButtons";
import { JoinPortalClient } from "@/components/JoinPortalClient";

export const dynamic = "force-dynamic";

export default async function JoinPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();
  const locale: Locale = lang;
  const t = getDict(locale);

  const user = await getSessionUser();
  const discordConfigured = isDiscordConfigured();
  const demoLoginEnabled = isDemoLoginEnabled();

  // Strictly gate the entire whitelist page behind Discord sign-in
  if (!user) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center px-4 py-16 sm:px-6">
        <div className="relative w-full overflow-hidden rounded-3xl border border-yellow-500/25 bg-gradient-to-br from-[#160a0a]/95 via-[#0a0f0c]/95 to-[#0b150e]/95 p-8 shadow-2xl sm:p-10">
          <div className="candy-border pointer-events-none absolute inset-x-0 top-0 h-1.5 opacity-90" />
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-red-600/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-green-600/15 blur-3xl" />

          <div className="relative text-center">
            <img
              src={SITE_CONFIG.logoImage}
              alt={SITE_CONFIG.name}
              className="mx-auto h-20 w-20 rounded-2xl border border-yellow-500/30 bg-black object-cover shadow-xl shadow-red-950/40"
            />

            <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-red-500/35 bg-red-600/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-red-200">
              <Lock className="h-3.5 w-3.5 text-yellow-400" />
              {SITE_CONFIG.name} • Whitelist
            </div>

            <h1 className="mt-4 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
              {t.join.gateTitle}
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-zinc-300 sm:text-base">
              {t.join.gateSubtitle}
            </p>

            <ul className="mx-auto mt-6 max-w-md space-y-2.5 rounded-2xl border border-white/[0.08] bg-black/30 p-4 text-left text-sm text-zinc-200">
              {t.join.gateBullets.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-7 flex justify-center">
              <DiscordLoginButtons
                lang={locale}
                nextPath={`/${locale}/join`}
                discordConfigured={discordConfigured}
                demoLoginEnabled={demoLoginEnabled}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const serverInfo = await getLiveServerInfo();
  const db = getDb();
  const rawApps = db
    .prepare(
      "SELECT * FROM whitelist_applications WHERE user_discord_id = ? ORDER BY created_at DESC"
    )
    .all(user.discordId) as unknown as DbWhitelistApp[];
  const apps = rawApps.map((r) => ({ ...r }));
  const canConnect = Boolean(
    user.whitelisted ||
      user.staffTier ||
      apps.some((a) => a.status === "approved")
  );

  return (
    <JoinPortalClient
      lang={locale}
      user={{
        discordId: user.discordId,
        username: user.username,
        globalName: user.globalName,
        whitelisted: user.whitelisted,
        staffAccess: Boolean(user.staffTier),
        isDemo: user.isDemo,
      }}
      initialApps={apps}
      whitelistOpen={serverInfo.whitelistOpen}
      connectUrl={canConnect ? serverInfo.connectUrl : ""}
      connectCommand={canConnect ? serverInfo.connectCommand : ""}
      discordConfigured={discordConfigured}
      demoLoginEnabled={demoLoginEnabled}
    />
  );
}
