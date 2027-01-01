"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  FileCheck2,
  Briefcase,
  Ban,
  Megaphone,
  Settings,
  ScrollText,
  Search,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Trash2,
  ShieldCheck,
  RefreshCw,
  Pin,
  Plus,
} from "lucide-react";
import { FACTIONS, type Locale } from "@/config/site";
import { getDict } from "@/lib/i18n";
import type {
  ApplicationStatus,
  DbAnnouncement,
  DbAuditLog,
  DbBan,
  DbFactionApp,
  DbWhitelistApp,
  ServerSettings,
} from "@/lib/db";
import type { StaffTier } from "@/lib/discord";
import { cn, formatDate } from "@/lib/utils";
import { StatusBadge } from "./StatusBadge";

type TabId =
  | "overview"
  | "whitelist"
  | "factions"
  | "bans"
  | "announcements"
  | "settings"
  | "audit";

export function StaffPanelClient({
  lang,
  staffUser,
}: {
  lang: Locale;
  staffUser: {
    discordId: string;
    username: string;
    globalName: string | null;
    staffTier: StaffTier;
    isDemo: boolean;
  };
}) {
  const t = getDict(lang);
  const [tab, setTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Data stores
  const [kpis, setKpis] = useState({
    pendingWl: 0,
    approvedWl: 0,
    pendingFac: 0,
    activeBans: 0,
  });
  const [wlApps, setWlApps] = useState<DbWhitelistApp[]>([]);
  const [facApps, setFacApps] = useState<DbFactionApp[]>([]);
  const [bans, setBans] = useState<DbBan[]>([]);
  const [announcements, setAnnouncements] = useState<DbAnnouncement[]>([]);
  const [auditLogs, setAuditLogs] = useState<DbAuditLog[]>([]);
  const [settings, setSettings] = useState<ServerSettings>({
    server_status: "online",
    max_players: 128,
    player_override: 0,
    whitelist_open: true,
    status_message_fr: "",
    status_message_en: "",
  });

  // Filters & notes
  const [wlFilter, setWlFilter] = useState<string>("all");
  const [wlSearch, setWlSearch] = useState("");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // New ban form
  const [banDiscordId, setBanDiscordId] = useState("");
  const [banUsername, setBanUsername] = useState("");
  const [banLicense, setBanLicense] = useState("");
  const [banReason, setBanReason] = useState("");
  const [banDuration, setBanDuration] = useState("7 days");

  // New announcement form
  const [newsTitleFr, setNewsTitleFr] = useState("");
  const [newsTitleEn, setNewsTitleEn] = useState("");
  const [newsBodyFr, setNewsBodyFr] = useState("");
  const [newsBodyEn, setNewsBodyEn] = useState("");
  const [newsCategory, setNewsCategory] = useState("announcement");
  const [newsPinned, setNewsPinned] = useState(false);

  const canModerate =
    staffUser.staffTier === "admin" || staffUser.staffTier === "moderator";
  const isAdmin = staffUser.staffTier === "admin";

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [ovRes, wlRes, facRes, banRes, annRes, audRes] = await Promise.all([
        fetch("/api/staff/overview", { cache: "no-store" }),
        fetch("/api/staff/whitelist", { cache: "no-store" }),
        fetch("/api/staff/factions", { cache: "no-store" }),
        fetch("/api/staff/bans", { cache: "no-store" }),
        fetch("/api/staff/announcements", { cache: "no-store" }),
        fetch("/api/staff/audit", { cache: "no-store" }),
      ]);

      if (ovRes.ok) {
        const ov = await ovRes.json();
        setKpis(ov.kpis);
        if (!silent) setSettings(ov.settings);
      }
      if (wlRes.ok) setWlApps((await wlRes.json()).applications || []);
      if (facRes.ok) setFacApps((await facRes.json()).applications || []);
      if (banRes.ok) setBans((await banRes.json()).bans || []);
      if (annRes.ok) setAnnouncements((await annRes.json()).announcements || []);
      if (audRes.ok) setAuditLogs((await audRes.json()).logs || []);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(false);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadAll(true);
      }
    }, 12000);
    const onFocus = () => void loadAll(true);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadAll]);

  async function reviewWhitelist(id: string, status: ApplicationStatus) {
    const staffNote = noteDrafts[id] ?? "";
    const res = await fetch(`/api/staff/whitelist/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, staffNote }),
    });
    if (!res.ok) {
      showToast("Error updating application");
      return;
    }
    const json = await res.json();
    const roleHint =
      status === "approved" && (json.roleSync?.assigned || json.pathRoleSync?.assigned)
        ? " (+ Discord roles assigned)"
        : status === "rejected" && (json.roleSync?.removed || json.pathRoleSync?.removed)
          ? " (- Discord roles removed)"
          : "";
    showToast(`Whitelist → ${status}${roleHint}`);
    await loadAll();
  }

  async function deleteWhitelist(id: string) {
    const res = await fetch(`/api/staff/whitelist/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Application deleted");
      await loadAll();
    }
  }

  async function reviewFaction(id: string, status: ApplicationStatus) {
    const staffNote = noteDrafts[id] ?? "";
    const res = await fetch(`/api/staff/factions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, staffNote }),
    });
    if (res.ok) {
      const json = await res.json();
      const roleHint =
        status === "approved" && json.roleSync?.assigned
          ? " (+ Discord faction role assigned)"
          : status === "rejected" && json.roleSync?.removed
            ? " (- Discord faction role removed)"
            : "";
      showToast(`Faction application → ${status}${roleHint}`);
      await loadAll();
    }
  }

  async function createBan(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/staff/bans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetDiscordId: banDiscordId,
        targetUsername: banUsername,
        fivemIdentifier: banLicense,
        reason: banReason,
        duration: banDuration,
      }),
    });
    if (res.ok) {
      setBanDiscordId("");
      setBanUsername("");
      setBanLicense("");
      setBanReason("");
      showToast("Ban recorded");
      await loadAll();
    } else {
      showToast("Failed to issue ban");
    }
  }

  async function toggleBan(id: string, active: boolean) {
    const res = await fetch(`/api/staff/bans/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    if (res.ok) {
      showToast(active ? "Ban reactivated" : "Ban revoked");
      await loadAll();
    }
  }

  async function createAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/staff/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titleFr: newsTitleFr,
        titleEn: newsTitleEn,
        bodyFr: newsBodyFr,
        bodyEn: newsBodyEn,
        category: newsCategory,
        pinned: newsPinned,
      }),
    });
    if (res.ok) {
      setNewsTitleFr("");
      setNewsTitleEn("");
      setNewsBodyFr("");
      setNewsBodyEn("");
      setNewsPinned(false);
      showToast("Announcement published");
      await loadAll();
    } else {
      showToast("Failed to publish announcement");
    }
  }

  async function deleteAnnouncement(id: string) {
    const res = await fetch(`/api/staff/announcements/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast("Announcement deleted");
      await loadAll();
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/staff/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      showToast(t.staff.savedToast);
      await loadAll();
    } else {
      showToast("Admin role required to save settings");
    }
  }

  const filteredWl = wlApps.filter((a) => {
    const matchesStatus = wlFilter === "all" || a.status === wlFilter;
    const q = wlSearch.trim().toLowerCase();
    const matchesQ =
      !q ||
      a.discord_username.toLowerCase().includes(q) ||
      a.character_name.toLowerCase().includes(q) ||
      a.user_discord_id.includes(q);
    return matchesStatus && matchesQ;
  });

  const navItems: {
    id: TabId;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: "overview", label: t.staff.tabs.overview, icon: LayoutDashboard },
    {
      id: "whitelist",
      label: t.staff.tabs.whitelist,
      icon: FileCheck2,
      badge: kpis.pendingWl || undefined,
    },
    {
      id: "factions",
      label: t.staff.tabs.factions,
      icon: Briefcase,
      badge: kpis.pendingFac || undefined,
    },
    { id: "bans", label: t.staff.tabs.bans, icon: Ban },
    { id: "announcements", label: t.staff.tabs.announcements, icon: Megaphone },
    { id: "settings", label: t.staff.tabs.settings, icon: Settings },
    { id: "audit", label: t.staff.tabs.audit, icon: ScrollText },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/15 px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-rose-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t.staff.roleLabel}: {staffUser.staffTier}
            </span>
            {staffUser.isDemo && (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                DEMO
              </span>
            )}
          </div>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase text-white">
            {t.staff.title}
          </h1>
          <p className="text-sm text-zinc-400">{t.staff.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          className="btn-secondary !py-2 !px-4 !text-xs"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Refresh
        </button>
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl border border-emerald-500/35 bg-[#0e1513]/95 px-4 py-3 text-sm font-medium text-emerald-200 shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3">
          <nav className="glass-card rounded-2xl p-2 space-y-1 lg:sticky lg:top-24">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                    active
                      ? "bg-gradient-to-r from-rose-500/20 to-amber-500/10 text-white border border-rose-500/25"
                      : "text-zinc-400 hover:bg-white/[0.05] hover:text-white border border-transparent"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-6">
          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <KpiCard label={t.staff.kpis.pendingWl} value={kpis.pendingWl} accent="amber" />
                <KpiCard label={t.staff.kpis.approvedWl} value={kpis.approvedWl} accent="emerald" />
                <KpiCard label={t.staff.kpis.pendingFac} value={kpis.pendingFac} accent="sky" />
                <KpiCard label={t.staff.kpis.activeBans} value={kpis.activeBans} accent="rose" />
              </div>

              <div className="glass-card rounded-2xl p-6">
                <h2 className="font-display text-2xl font-bold uppercase text-white">
                  {t.staff.tabs.audit}
                </h2>
                <div className="mt-4 divide-y divide-white/[0.06]">
                  {auditLogs.length === 0 ? (
                    <p className="py-4 text-sm text-zinc-400">{t.staff.noItems}</p>
                  ) : (
                    auditLogs.slice(0, 8).map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                      >
                        <div>
                          <span className="font-mono text-xs text-rose-300">
                            {log.action}
                          </span>
                          <span className="mx-2 text-zinc-600">•</span>
                          <span className="text-zinc-200">{log.details}</span>
                        </div>
                        <span className="text-xs text-zinc-500">
                          {log.actor_name} • {formatDate(log.created_at, lang)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* WHITELIST */}
          {tab === "whitelist" && (
            <div className="space-y-5">
              <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {["all", "pending", "approved", "rejected", "needs_info"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setWlFilter(st)}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                        wlFilter === st
                          ? "bg-white/15 text-white"
                          : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                      )}
                    >
                      {st === "all"
                        ? t.staff.filterAll
                        : t.status[st as ApplicationStatus]}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    value={wlSearch}
                    onChange={(e) => setWlSearch(e.target.value)}
                    placeholder={t.staff.searchPlaceholder}
                    className="input-field !py-1.5 !pl-9 !text-xs"
                  />
                </div>
              </div>

              {filteredWl.length === 0 ? (
                <div className="glass-card rounded-2xl p-8 text-center text-sm text-zinc-400">
                  {t.staff.noItems}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredWl.map((app) => {
                    const isOpen = expandedId === app.id;
                    return (
                      <div key={app.id} className="glass-card rounded-2xl p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div
                            className="cursor-pointer"
                            onClick={() => setExpandedId(isOpen ? null : app.id)}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-semibold text-white">
                                {app.character_name}{" "}
                                <span className="text-sm font-normal text-zinc-400">
                                  ({app.character_age})
                                </span>
                              </h3>
                              <StatusBadge status={app.status} lang={lang} />
                              <span
                                className={cn(
                                  "rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase",
                                  app.rp_path === "illegal"
                                    ? "border-red-500/35 bg-red-500/15 text-red-200"
                                    : "border-green-500/35 bg-green-500/15 text-green-200"
                                )}
                              >
                                {app.rp_path || "legal"}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-zinc-400">
                              Discord: <strong className="text-zinc-200">{app.discord_username}</strong>{" "}
                              ({app.user_discord_id}) • {app.rp_experience} •{" "}
                              {formatDate(app.created_at, lang)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setExpandedId(isOpen ? null : app.id)}
                            className="btn-secondary !py-1.5 !px-3 !text-xs"
                          >
                            {isOpen ? "Hide" : "Inspect"}
                          </button>
                        </div>

                        {isOpen && (
                          <div className="mt-4 space-y-4 border-t border-white/[0.07] pt-4 text-sm">
                            <Field label="Backstory" value={app.backstory} />
                            <Field label="Motivation" value={app.motivation} />
                            <div className="grid gap-3 md:grid-cols-2">
                              <Field label="RDM / VDM" value={app.scenario_rdm_vdm} />
                              <Field label="Fear RP" value={app.scenario_fearrp} />
                              <Field label="MetaGaming" value={app.scenario_metagaming} />
                              <Field label="New Life Rule (NLR)" value={app.scenario_nlr} />
                            </div>

                            <textarea
                              rows={2}
                              value={noteDrafts[app.id] ?? app.staff_note ?? ""}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [app.id]: e.target.value,
                                }))
                              }
                              placeholder={t.staff.reviewNotePlaceholder}
                              className="input-field !text-xs"
                            />

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => reviewWhitelist(app.id, "approved")}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {t.staff.approve}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => reviewWhitelist(app.id, "needs_info")}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 transition"
                                >
                                  <HelpCircle className="h-3.5 w-3.5" />
                                  {t.staff.needsInfo}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => reviewWhitelist(app.id, "rejected")}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 transition"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  {t.staff.reject}
                                </button>
                              </div>
                              {canModerate && (
                                <button
                                  type="button"
                                  onClick={() => deleteWhitelist(app.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-400 hover:border-rose-500/40 hover:text-rose-300 transition"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  {t.staff.delete}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* FACTIONS */}
          {tab === "factions" && (
            <div className="space-y-4">
              {facApps.length === 0 ? (
                <div className="glass-card rounded-2xl p-8 text-center text-sm text-zinc-400">
                  {t.staff.noItems}
                </div>
              ) : (
                facApps.map((app) => {
                  const fac = FACTIONS.find((f) => f.slug === app.faction_slug);
                  return (
                    <div key={app.id} className="glass-card rounded-2xl p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-widest text-sky-300">
                            {fac?.name[lang] || app.faction_slug}
                          </span>
                          <h3 className="text-lg font-semibold text-white">
                            {app.character_name} — {app.discord_username}
                          </h3>
                        </div>
                        <StatusBadge status={app.status} lang={lang} />
                      </div>
                      <div className="grid gap-3 md:grid-cols-2 text-sm">
                        <Field label="Experience" value={app.experience} />
                        <Field label="Motivation" value={app.motivation} />
                      </div>
                      <p className="text-xs text-zinc-400">
                        Availability: <span className="text-zinc-200">{app.availability}</span>
                      </p>
                      <textarea
                        rows={2}
                        value={noteDrafts[app.id] ?? app.staff_note ?? ""}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [app.id]: e.target.value,
                          }))
                        }
                        placeholder={t.staff.reviewNotePlaceholder}
                        className="input-field !text-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => reviewFaction(app.id, "approved")}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t.staff.approve}
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewFaction(app.id, "rejected")}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {t.staff.reject}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* BANS */}
          {tab === "bans" && (
            <div className="space-y-6">
              {canModerate && (
                <form onSubmit={createBan} className="glass-card rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-2xl font-bold uppercase text-white">
                    {t.staff.addBanTitle}
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <input
                      required
                      value={banDiscordId}
                      onChange={(e) => setBanDiscordId(e.target.value)}
                      placeholder={t.staff.banTargetId}
                      className="input-field !text-xs"
                    />
                    <input
                      required
                      value={banUsername}
                      onChange={(e) => setBanUsername(e.target.value)}
                      placeholder={t.staff.banTargetUser}
                      className="input-field !text-xs"
                    />
                    <input
                      value={banLicense}
                      onChange={(e) => setBanLicense(e.target.value)}
                      placeholder={t.staff.banLicense}
                      className="input-field !text-xs"
                    />
                    <input
                      required
                      value={banDuration}
                      onChange={(e) => setBanDuration(e.target.value)}
                      placeholder={t.staff.banDuration}
                      className="input-field !text-xs"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      required
                      value={banReason}
                      onChange={(e) => setBanReason(e.target.value)}
                      placeholder={t.staff.banReason}
                      className="input-field !text-xs flex-1"
                    />
                    <button type="submit" className="btn-primary !py-2 !px-5 !text-xs shrink-0">
                      <Plus className="h-3.5 w-3.5" />
                      {t.staff.save}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {bans.length === 0 ? (
                  <div className="glass-card rounded-2xl p-8 text-center text-sm text-zinc-400">
                    {t.staff.noItems}
                  </div>
                ) : (
                  bans.map((ban) => (
                    <div
                      key={ban.id}
                      className="glass-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-white">
                            {ban.target_username}
                          </span>
                          <span className="font-mono text-xs text-zinc-400">
                            {ban.target_discord_id}
                          </span>
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                              ban.active === 1
                                ? "border-rose-500/35 bg-rose-500/15 text-rose-200"
                                : "border-zinc-600 bg-zinc-800 text-zinc-400"
                            )}
                          >
                            {ban.active === 1 ? "ACTIVE" : "REVOKED"}
                          </span>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-zinc-200">
                            {ban.duration}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-zinc-300">{ban.reason}</p>
                        <p className="mt-1 text-xs text-zinc-500">
                          By {ban.issued_by_name} • {formatDate(ban.created_at, lang)}
                        </p>
                      </div>

                      {canModerate && (
                        <button
                          type="button"
                          onClick={() => toggleBan(ban.id, ban.active !== 1)}
                          className="btn-secondary !py-1.5 !px-3 !text-xs"
                        >
                          {ban.active === 1 ? t.staff.revoke : "Reactivate"}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ANNOUNCEMENTS */}
          {tab === "announcements" && (
            <div className="space-y-6">
              {canModerate && (
                <form
                  onSubmit={createAnnouncement}
                  className="glass-card rounded-2xl p-6 space-y-4"
                >
                  <h2 className="font-display text-2xl font-bold uppercase text-white">
                    {t.staff.addNewsTitle}
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      required
                      value={newsTitleFr}
                      onChange={(e) => setNewsTitleFr(e.target.value)}
                      placeholder={t.staff.newsTitleFr}
                      className="input-field !text-xs"
                    />
                    <input
                      required
                      value={newsTitleEn}
                      onChange={(e) => setNewsTitleEn(e.target.value)}
                      placeholder={t.staff.newsTitleEn}
                      className="input-field !text-xs"
                    />
                    <textarea
                      required
                      rows={3}
                      value={newsBodyFr}
                      onChange={(e) => setNewsBodyFr(e.target.value)}
                      placeholder={t.staff.newsBodyFr}
                      className="input-field !text-xs"
                    />
                    <textarea
                      required
                      rows={3}
                      value={newsBodyEn}
                      onChange={(e) => setNewsBodyEn(e.target.value)}
                      placeholder={t.staff.newsBodyEn}
                      className="input-field !text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4">
                      <select
                        value={newsCategory}
                        onChange={(e) => setNewsCategory(e.target.value)}
                        className="input-field !w-44 !py-2 !text-xs"
                      >
                        <option value="announcement" className="bg-zinc-900">announcement</option>
                        <option value="update" className="bg-zinc-900">update</option>
                        <option value="faction" className="bg-zinc-900">faction</option>
                        <option value="event" className="bg-zinc-900">event</option>
                      </select>
                      <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newsPinned}
                          onChange={(e) => setNewsPinned(e.target.checked)}
                          className="accent-rose-500"
                        />
                        {t.staff.newsPinned}
                      </label>
                    </div>
                    <button type="submit" className="btn-primary !py-2 !px-5 !text-xs">
                      {t.staff.create}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {announcements.map((ann) => (
                  <div
                    key={ann.id}
                    className="glass-card rounded-2xl p-5 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        {ann.pinned === 1 && (
                          <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                            <Pin className="h-3 w-3" /> PINNED
                          </span>
                        )}
                        <span className="uppercase text-zinc-400">{ann.category}</span>
                        <span className="text-zinc-500">
                          {formatDate(ann.created_at, lang)}
                        </span>
                      </div>
                      <h3 className="mt-1 font-semibold text-white">
                        {lang === "fr" ? ann.title_fr : ann.title_en}
                      </h3>
                      <p className="mt-1 text-sm text-zinc-300">
                        {lang === "fr" ? ann.body_fr : ann.body_en}
                      </p>
                    </div>
                    {canModerate && (
                      <button
                        type="button"
                        onClick={() => deleteAnnouncement(ann.id)}
                        className="rounded-lg border border-white/10 p-2 text-zinc-400 hover:border-rose-500/40 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SERVER SETTINGS */}
          {tab === "settings" && (
            <form onSubmit={saveSettings} className="glass-card rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold uppercase text-white">
                  {t.staff.tabs.settings}
                </h2>
                {!isAdmin && (
                  <span className="text-xs text-amber-300">
                    Read-only (Admin role required)
                  </span>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    {t.staff.serverStatusLabel}
                  </label>
                  <select
                    disabled={!isAdmin}
                    value={settings.server_status}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        server_status: e.target.value as ServerSettings["server_status"],
                      }))
                    }
                    className="input-field"
                  >
                    <option value="online" className="bg-zinc-900">Online</option>
                    <option value="maintenance" className="bg-zinc-900">Maintenance</option>
                    <option value="restarting" className="bg-zinc-900">Restarting</option>
                    <option value="offline" className="bg-zinc-900">Offline</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    {t.staff.maxPlayersLabel}
                  </label>
                  <input
                    disabled={!isAdmin}
                    type="number"
                    min={1}
                    max={2048}
                    value={settings.max_players}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        max_players: Number(e.target.value),
                      }))
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    {t.staff.playerOverrideLabel}
                  </label>
                  <input
                    disabled={!isAdmin}
                    type="number"
                    min={0}
                    max={2048}
                    value={settings.player_override}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        player_override: Number(e.target.value),
                      }))
                    }
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    {t.staff.statusMessageFr}
                  </label>
                  <input
                    disabled={!isAdmin}
                    value={settings.status_message_fr}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, status_message_fr: e.target.value }))
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    {t.staff.statusMessageEn}
                  </label>
                  <input
                    disabled={!isAdmin}
                    value={settings.status_message_en}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, status_message_en: e.target.value }))
                    }
                    className="input-field"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-zinc-200 cursor-pointer">
                <input
                  disabled={!isAdmin}
                  type="checkbox"
                  checked={settings.whitelist_open}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, whitelist_open: e.target.checked }))
                  }
                  className="h-4 w-4 accent-rose-500"
                />
                {t.staff.wlOpenLabel}
              </label>

              {isAdmin && (
                <button type="submit" className="btn-primary">
                  {t.staff.save}
                </button>
              )}
            </form>
          )}

          {/* AUDIT */}
          {tab === "audit" && (
            <div className="glass-card rounded-2xl p-6">
              <h2 className="font-display text-2xl font-bold uppercase text-white">
                {t.staff.tabs.audit}
              </h2>
              <div className="mt-4 divide-y divide-white/[0.06]">
                {auditLogs.length === 0 ? (
                  <p className="py-4 text-sm text-zinc-400">{t.staff.noItems}</p>
                ) : (
                  auditLogs.map((log) => (
                    <div key={log.id} className="py-3 flex flex-wrap justify-between gap-2 text-sm">
                      <div>
                        <span className="rounded bg-rose-500/15 px-2 py-0.5 font-mono text-xs text-rose-200">
                          {log.action}
                        </span>
                        <span className="ml-2.5 text-zinc-200">{log.details}</span>
                      </div>
                      <span className="text-xs text-zinc-500">
                        {log.actor_name} ({log.actor_tier}) • {formatDate(log.created_at, lang)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent: "amber" | "emerald" | "sky" | "rose";
}) {
  const colors = {
    amber: "border-amber-500/25 bg-amber-500/[0.08] text-amber-300",
    emerald: "border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-300",
    sky: "border-sky-500/25 bg-sky-500/[0.08] text-sky-300",
    rose: "border-rose-500/25 bg-rose-500/[0.08] text-rose-300",
  };
  return (
    <div className={cn("rounded-2xl border p-5", colors[accent])}>
      <div className="text-xs font-medium text-zinc-300">{label}</div>
      <div className="mt-2 font-display text-4xl font-extrabold text-white">
        {value}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-black/25 p-3">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
        {label}
      </div>
      <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-200">{value}</p>
    </div>
  );
}
