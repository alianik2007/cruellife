import { notFound } from "next/navigation";
import type { Locale } from "@/config/site";
import { isValidLocale } from "@/lib/i18n";
import {
  getSessionUser,
  isDemoLoginEnabled,
  isDiscordConfigured,
} from "@/lib/auth";
import { getDb, type DbFactionApp } from "@/lib/db";
import { FactionsClient } from "@/components/FactionsClient";

export const dynamic = "force-dynamic";

export default async function FactionsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();
  const locale: Locale = lang;

  const user = await getSessionUser();
  let apps: DbFactionApp[] = [];
  if (user) {
    const db = getDb();
    const raw = db
      .prepare(
        "SELECT * FROM faction_applications WHERE user_discord_id = ? ORDER BY created_at DESC"
      )
      .all(user.discordId) as unknown as DbFactionApp[];
    apps = raw.map((r) => ({ ...r }));
  }

  return (
    <FactionsClient
      lang={locale}
      user={user ? { discordId: user.discordId, username: user.username } : null}
      initialApps={apps}
      discordConfigured={isDiscordConfigured()}
      demoLoginEnabled={isDemoLoginEnabled()}
    />
  );
}
