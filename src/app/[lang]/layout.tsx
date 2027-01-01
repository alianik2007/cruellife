import { notFound } from "next/navigation";
import type { Locale } from "@/config/site";
import { isValidLocale } from "@/lib/i18n";
import { getSessionUser, isDemoLoginEnabled, isDiscordConfigured } from "@/lib/auth";
import { getLiveServerInfo } from "@/lib/fivem";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Snowfall } from "@/components/Snowfall";

export const dynamic = "force-dynamic";

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) notFound();
  const locale: Locale = lang;

  const [user, serverInfo] = await Promise.all([
    getSessionUser(),
    getLiveServerInfo(),
  ]);

  return (
    <div className="relative flex min-h-screen flex-col">
      <Snowfall count={36} />
      <Navbar
        lang={locale}
        user={
          user
            ? {
                discordId: user.discordId,
                username: user.username,
                globalName: user.globalName,
                avatar: user.avatar,
                staffTier: user.staffTier,
                whitelisted: user.whitelisted,
                isDemo: user.isDemo,
              }
            : null
        }
        serverStatus={serverInfo.status}
        clients={serverInfo.clients}
        maxClients={serverInfo.maxClients}
        discordConfigured={isDiscordConfigured()}
        demoLoginEnabled={isDemoLoginEnabled()}
      />
      <main className="flex-1">{children}</main>
      <Footer
        lang={locale}
        showStaffLink={Boolean(user?.staffTier)}
        canConnect={Boolean(user?.whitelisted || user?.staffTier)}
      />
    </div>
  );
}
