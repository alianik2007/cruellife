import { notFound } from "next/navigation";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import type { Locale } from "@/config/site";
import { getDict, isValidLocale } from "@/lib/i18n";
import {
  getSessionUser,
  isDemoLoginEnabled,
  isDiscordConfigured,
} from "@/lib/auth";
import { DiscordLoginButtons } from "@/components/DiscordLoginButtons";
import { StaffPanelClient } from "@/components/StaffPanelClient";

export const dynamic = "force-dynamic";

export default async function StaffPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();
  const locale: Locale = lang;
  const t = getDict(locale);

  const user = await getSessionUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20">
        <div className="glass-card rounded-3xl p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="mt-5 font-display text-3xl font-bold uppercase text-white">
            {t.staff.title}
          </h1>
          <p className="mt-2 text-sm text-zinc-300">
            {t.staff.notLoggedInDesc}
          </p>
          <div className="mt-6 flex justify-center">
            <DiscordLoginButtons
              lang={locale}
              nextPath={`/${locale}/staff`}
              discordConfigured={isDiscordConfigured()}
              demoLoginEnabled={isDemoLoginEnabled()}
            />
          </div>
        </div>
      </div>
    );
  }

  if (!user.staffTier) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20">
        <div className="glass-card rounded-3xl border-rose-500/30 p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-5 font-display text-3xl font-bold uppercase text-white">
            {t.staff.deniedTitle}
          </h1>
          <p className="mt-2 text-sm text-zinc-300">{t.staff.deniedDesc}</p>
          <div className="mt-5 rounded-xl border border-white/10 bg-black/30 p-3 font-mono text-xs text-zinc-400">
            {user.username} — ID: {user.discordId}
          </div>
        </div>
      </div>
    );
  }

  return (
    <StaffPanelClient
      lang={locale}
      staffUser={{
        discordId: user.discordId,
        username: user.username,
        globalName: user.globalName,
        staffTier: user.staffTier,
        isDemo: user.isDemo,
      }}
    />
  );
}
