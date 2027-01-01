"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Globe,
  UserCheck,
  Users,
  AlertCircle,
} from "lucide-react";
import { SITE_CONFIG, type Locale } from "@/config/site";
import { getDict } from "@/lib/i18n";
import { cn, discordAvatarUrl, getInitials } from "@/lib/utils";
import type { StaffTier } from "@/lib/discord";

export interface NavUser {
  discordId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  staffTier: StaffTier | null;
  whitelisted: boolean;
  isDemo: boolean;
}

export function Navbar({
  lang,
  user,
  serverStatus,
  clients,
  maxClients,
  discordConfigured,
  demoLoginEnabled,
}: {
  lang: Locale;
  user: NavUser | null;
  serverStatus: "online" | "maintenance" | "restarting" | "offline";
  clients: number;
  maxClients: number;
  discordConfigured: boolean;
  demoLoginEnabled: boolean;
}) {
  const t = getDict(lang);
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [liveUser, setLiveUser] = useState<NavUser | null>(user);
  const [liveStatus, setLiveStatus] = useState(serverStatus);
  const [liveClients, setLiveClients] = useState(clients);
  const [liveMaxClients, setLiveMaxClients] = useState(maxClients);

  useEffect(() => {
    setLiveUser(user);
  }, [user]);

  useEffect(() => {
    setLiveStatus(serverStatus);
    setLiveClients(clients);
    setLiveMaxClients(maxClients);
  }, [serverStatus, clients, maxClients]);

  useEffect(() => {
    const err = new URLSearchParams(window.location.search).get("auth_error");
    setAuthError(err);
  }, [pathname]);

  // Auto-refresh live server status & user role/whitelist status immediately on mount & every 15s
  useEffect(() => {
    const sync = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const [stRes, meRes] = await Promise.all([
          fetch("/api/server/status", { cache: "no-store" }),
          fetch("/api/auth/me", { cache: "no-store" }),
        ]);
        if (stRes.ok) {
          const st = await stRes.json();
          if (st.status) setLiveStatus(st.status);
          if (typeof st.clients === "number") setLiveClients(st.clients);
          if (typeof st.maxClients === "number") setLiveMaxClients(st.maxClients);
        }
        if (meRes.ok) {
          const me = await meRes.json();
          const nextUser: NavUser | null = me.user ?? null;
          setLiveUser(nextUser);
          if ((nextUser?.discordId ?? null) !== (user?.discordId ?? null)) {
            router.refresh();
          }
        }
      } catch {
        // ignore transient network errors
      }
    };
    void sync();
    const timer = setInterval(sync, 15000);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, [router, user?.discordId]);

  const otherLang: Locale = lang === "fr" ? "en" : "fr";
  const switchedPath = pathname.replace(/^\/(fr|en)(?=\/|$)/, `/${otherLang}`) || `/${otherLang}`;

  const links = [
    { href: `/${lang}`, label: t.nav.home, exact: true },
    { href: `/${lang}/join`, label: t.nav.join },
    { href: `/${lang}/factions`, label: t.nav.factions },
    { href: `/${lang}/rules`, label: t.nav.rules },
  ];

  const statusColor =
    liveStatus === "online"
      ? "bg-emerald-400"
      : liveStatus === "maintenance"
        ? "bg-amber-400"
        : liveStatus === "restarting"
          ? "bg-sky-400"
          : "bg-rose-500";

  async function handleLogout() {
    setLoggingOut(true);
    setLiveUser(null);
    await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
    window.location.assign(`/${lang}`);
  }

  async function handleDemo(mode: "player" | "staff") {
    await fetch("/api/auth/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode }),
    });
    setMobileOpen(false);
    router.refresh();
  }

  const activeUser = liveUser;
  const avatar = activeUser ? discordAvatarUrl(activeUser.discordId, activeUser.avatar) : null;

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#070a09]/85 backdrop-blur-xl">
      <div className="xmas-ribbon w-full" aria-hidden="true" />
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href={`/${lang}`} className="flex items-center gap-3 shrink-0 group">
          <img
            src={SITE_CONFIG.logoImage}
            alt={SITE_CONFIG.name}
            className="h-10 w-10 rounded-xl border border-white/10 bg-black object-cover shadow-lg shadow-orange-950/40 group-hover:scale-105 transition-transform"
          />
          <div className="hidden sm:block leading-tight">
            <div className="font-display text-xl font-bold uppercase tracking-wider text-white">
              {SITE_CONFIG.name}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <span className={cn("h-1.5 w-1.5 rounded-full animate-pulse", statusColor)} />
              <span>
                {t.status[liveStatus]} • {liveClients}/{liveMaxClients}
              </span>
            </div>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.03] p-1">
          {links.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {activeUser?.staffTier && (
            <Link
              href={`/${lang}/staff`}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors",
                pathname.startsWith(`/${lang}/staff`)
                  ? "bg-rose-500/20 text-rose-200 border border-rose-500/30"
                  : "text-rose-300 hover:bg-rose-500/10"
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {t.nav.staff}
            </Link>
          )}
        </nav>

        {/* Right Controls */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          <Link
            href={switchedPath}
            className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-semibold uppercase text-zinc-300 hover:bg-white/[0.08] hover:text-white transition"
            title={`Switch to ${otherLang.toUpperCase()}`}
          >
            <Globe className="h-3.5 w-3.5 text-zinc-400" />
            {otherLang}
          </Link>

          {activeUser ? (
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] pl-2 pr-1.5 py-1">
              {avatar ? (
                <img
                  src={avatar}
                  alt={activeUser.username}
                  className="h-7 w-7 rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-rose-500 text-[11px] font-bold text-white">
                  {getInitials(activeUser.globalName || activeUser.username)}
                </div>
              )}
              <div className="leading-tight pr-1">
                <div className="text-xs font-semibold text-white max-w-[110px] truncate">
                  {activeUser.globalName || activeUser.username}
                </div>
                <div className="text-[10px] text-zinc-400 flex items-center gap-1">
                  {activeUser.staffTier ? (
                    <span className="text-rose-300 uppercase font-semibold">
                      {activeUser.staffTier}
                    </span>
                  ) : activeUser.whitelisted ? (
                    <span className="text-emerald-300">WL</span>
                  ) : (
                    <span>Discord</span>
                  )}
                  {activeUser.isDemo && (
                    <span className="rounded bg-amber-500/20 px-1 text-[9px] text-amber-300">
                      DEMO
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition"
                title={t.nav.logout}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : discordConfigured ? (
            <a
              href={`/api/auth/discord?next=${encodeURIComponent(pathname || `/${lang}/join`)}`}
              className="btn-discord !py-2 !px-3.5 !text-xs"
            >
              <DiscordIcon className="h-4 w-4" />
              {t.nav.loginDiscord}
            </a>
          ) : demoLoginEnabled ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleDemo("player")}
                className="btn-secondary !py-1.5 !px-3 !text-xs"
              >
                <Users className="h-3.5 w-3.5 text-sky-400" />
                {t.nav.demoPlayer}
              </button>
              <button
                onClick={() => handleDemo("staff")}
                className="btn-discord !py-1.5 !px-3 !text-xs"
              >
                <UserCheck className="h-3.5 w-3.5" />
                {t.nav.demoStaff}
              </button>
            </div>
          ) : (
            <Link href={`/${lang}/join`} className="btn-primary !py-2 !px-3.5 !text-xs">
              {t.nav.join}
            </Link>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="flex md:hidden items-center gap-2">
          <Link
            href={switchedPath}
            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold uppercase"
          >
            {otherLang}
          </Link>
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-200"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/[0.07] bg-[#0a0a0f]/95 px-4 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/5"
              >
                {item.label}
              </Link>
            ))}
            {activeUser?.staffTier && (
              <Link
                href={`/${lang}/staff`}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-rose-300 hover:bg-rose-500/10"
              >
                <ShieldCheck className="h-4 w-4" />
                {t.nav.staff}
              </Link>
            )}
          </div>
          <div className="mt-4 border-t border-white/[0.08] pt-4">
            {activeUser ? (
              <button
                onClick={handleLogout}
                className="btn-secondary w-full !text-sm"
              >
                <LogOut className="h-4 w-4" />
                {t.nav.logout} ({activeUser.username})
              </button>
            ) : discordConfigured ? (
              <a
                href={`/api/auth/discord?next=${encodeURIComponent(pathname || `/${lang}/join`)}`}
                className="btn-discord w-full"
              >
                <DiscordIcon className="h-4 w-4" />
                {t.nav.loginDiscord}
              </a>
            ) : demoLoginEnabled ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleDemo("player")}
                  className="btn-secondary !text-xs"
                >
                  {t.nav.demoPlayer}
                </button>
                <button
                  onClick={() => handleDemo("staff")}
                  className="btn-discord !text-xs"
                >
                  {t.nav.demoStaff}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {authError && (
        <div className="border-t border-red-500/30 bg-red-950/90 px-4 py-2.5 text-xs text-red-100">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-300" />
              <span>
                {lang === "fr"
                  ? `Échec de connexion Discord (${authError}). Vérifiez DISCORD_CLIENT_SECRET et l'URL de redirection dans .env.local.`
                  : `Discord sign-in failed (${authError}). Check DISCORD_CLIENT_SECRET and the redirect URI in .env.local.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="rounded px-2 py-0.5 text-red-200 hover:bg-red-500/20"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

export function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}
