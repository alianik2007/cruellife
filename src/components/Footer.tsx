import Link from "next/link";
import { SITE_CONFIG, type Locale } from "@/config/site";
import { getDict } from "@/lib/i18n";
import { safeHref } from "@/lib/utils";

export function Footer({
  lang,
  showStaffLink = false,
  canConnect = false,
}: {
  lang: Locale;
  showStaffLink?: boolean;
  canConnect?: boolean;
}) {
  const t = getDict(lang);
  return (
    <footer className="mt-20 border-t border-white/[0.08] bg-[#060908]/95">
      <div className="xmas-ribbon w-full opacity-75" aria-hidden="true" />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <img
                src={SITE_CONFIG.logoImage}
                alt={SITE_CONFIG.name}
                className="h-10 w-10 rounded-xl border border-white/10 bg-black object-cover"
              />
              <span className="font-display text-2xl font-bold uppercase tracking-wider text-white">
                {SITE_CONFIG.name}
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm text-zinc-400">
              {SITE_CONFIG.tagline[lang]}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
              {t.footer.links}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-zinc-300">
              <li>
                <Link href={`/${lang}`} className="hover:text-white transition">
                  {t.nav.home}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/join`} className="hover:text-white transition">
                  {t.nav.join}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/factions`} className="hover:text-white transition">
                  {t.nav.factions}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/rules`} className="hover:text-white transition">
                  {t.nav.rules}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
              {t.footer.community}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-zinc-300">
              <li>
                <a
                  href={safeHref(SITE_CONFIG.discordInviteUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white transition"
                >
                  Discord
                </a>
              </li>
              {canConnect && (
                <li>
                  <a
                    href={safeHref(SITE_CONFIG.connectUrl)}
                    className="hover:text-white transition"
                  >
                    FiveM Direct Connect
                  </a>
                </li>
              )}
              {showStaffLink && (
                <li>
                  <Link href={`/${lang}/staff`} className="hover:text-rose-300 transition">
                    {t.nav.staff}
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/[0.06] pt-6 text-center text-xs text-zinc-500">
          © {new Date().getFullYear()} {SITE_CONFIG.name}. {t.footer.rights}
        </div>
      </div>
    </footer>
  );
}
