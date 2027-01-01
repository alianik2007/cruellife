import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type { StaffTier } from "./discord";

export type ApplicationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "needs_info";

export interface DbUser {
  id: string;
  discord_id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
  roles_json: string;
  staff_tier: StaffTier | null;
  whitelisted: number;
  is_demo: number;
  last_login_at: string;
  created_at: string;
}

export interface DbWhitelistApp {
  id: string;
  user_discord_id: string;
  discord_username: string;
  discord_avatar: string | null;
  character_name: string;
  character_age: number;
  rp_experience: string;
  rp_path: "legal" | "illegal";
  backstory: string;
  scenario_rdm_vdm: string;
  scenario_fearrp: string;
  scenario_metagaming: string;
  scenario_nlr: string;
  motivation: string;
  referral: string | null;
  status: ApplicationStatus;
  staff_note: string | null;
  reviewed_by_id: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  discord_channel_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbFactionApp {
  id: string;
  user_discord_id: string;
  discord_username: string;
  discord_avatar: string | null;
  faction_slug: string;
  character_name: string;
  experience: string;
  motivation: string;
  availability: string;
  status: ApplicationStatus;
  staff_note: string | null;
  reviewed_by_id: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  discord_channel_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbBan {
  id: string;
  target_discord_id: string;
  target_username: string;
  fivem_identifier: string | null;
  reason: string;
  duration: string;
  active: number;
  issued_by_id: string;
  issued_by_name: string;
  revoked_by_name: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface DbAnnouncement {
  id: string;
  title_fr: string;
  title_en: string;
  body_fr: string;
  body_en: string;
  category: string;
  pinned: number;
  author_name: string;
  created_at: string;
}

export interface DbAuditLog {
  id: string;
  actor_discord_id: string;
  actor_name: string;
  actor_tier: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

export interface ServerSettings {
  server_status: "online" | "maintenance" | "restarting" | "offline";
  max_players: number;
  player_override: number;
  whitelist_open: boolean;
  status_message_fr: string;
  status_message_en: string;
}

const DEFAULT_DB_PATH = path.join(process.cwd(), "data", "portal.db");

declare global {
  // eslint-disable-next-line no-var
  var __rpPortalDb: DatabaseSync | undefined;
}

function getDbPath(): string {
  return process.env.DATABASE_PATH?.trim() || DEFAULT_DB_PATH;
}

export function newId(prefix = ""): string {
  return `${prefix}${crypto.randomBytes(8).toString("hex")}`;
}

export function getDb(): DatabaseSync {
  if (global.__rpPortalDb) return global.__rpPortalDb;

  const dbPath = getDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      discord_id TEXT UNIQUE NOT NULL,
      username TEXT NOT NULL,
      global_name TEXT,
      avatar TEXT,
      roles_json TEXT NOT NULL DEFAULT '[]',
      staff_tier TEXT,
      whitelisted INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      last_login_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS whitelist_applications (
      id TEXT PRIMARY KEY,
      user_discord_id TEXT NOT NULL,
      discord_username TEXT NOT NULL,
      discord_avatar TEXT,
      character_name TEXT NOT NULL,
      character_age INTEGER NOT NULL,
      rp_experience TEXT NOT NULL,
      rp_path TEXT NOT NULL DEFAULT 'legal',
      backstory TEXT NOT NULL,
      scenario_rdm_vdm TEXT NOT NULL,
      scenario_fearrp TEXT NOT NULL,
      scenario_metagaming TEXT NOT NULL,
      scenario_nlr TEXT NOT NULL,
      motivation TEXT NOT NULL,
      referral TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      staff_note TEXT,
      reviewed_by_id TEXT,
      reviewed_by_name TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS faction_applications (
      id TEXT PRIMARY KEY,
      user_discord_id TEXT NOT NULL,
      discord_username TEXT NOT NULL,
      discord_avatar TEXT,
      faction_slug TEXT NOT NULL,
      character_name TEXT NOT NULL,
      experience TEXT NOT NULL,
      motivation TEXT NOT NULL,
      availability TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      staff_note TEXT,
      reviewed_by_id TEXT,
      reviewed_by_name TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bans (
      id TEXT PRIMARY KEY,
      target_discord_id TEXT NOT NULL,
      target_username TEXT NOT NULL,
      fivem_identifier TEXT,
      reason TEXT NOT NULL,
      duration TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      issued_by_id TEXT NOT NULL,
      issued_by_name TEXT NOT NULL,
      revoked_by_name TEXT,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title_fr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      body_fr TEXT NOT NULL,
      body_en TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'update',
      pinned INTEGER NOT NULL DEFAULT 0,
      author_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS server_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      updated_by TEXT
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_discord_id TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      actor_tier TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff_grants (
      discord_id TEXT PRIMARY KEY,
      staff_tier TEXT NOT NULL,
      granted_by_id TEXT NOT NULL,
      granted_by_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_wl_user ON whitelist_applications(user_discord_id);
    CREATE INDEX IF NOT EXISTS idx_wl_status ON whitelist_applications(status);
    CREATE INDEX IF NOT EXISTS idx_fac_user ON faction_applications(user_discord_id);
    CREATE INDEX IF NOT EXISTS idx_fac_status ON faction_applications(status);
  `);

  try {
    db.exec(
      "ALTER TABLE whitelist_applications ADD COLUMN rp_path TEXT NOT NULL DEFAULT 'legal';"
    );
  } catch {
    // Column already exists
  }
  try {
    db.exec(
      "ALTER TABLE whitelist_applications ADD COLUMN discord_channel_id TEXT;"
    );
  } catch {
    // Column already exists
  }

  seedIfEmpty(db);
  global.__rpPortalDb = db;
  return db;
}

function seedIfEmpty(db: DatabaseSync) {
  const now = new Date().toISOString();
  const earlier = (hours: number) =>
    new Date(Date.now() - hours * 3600_000).toISOString();

  const settingsCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM server_settings")
    .get() as { cnt: number };

  if (Number(settingsCount.cnt) === 0) {
    const ins = db.prepare(
      "INSERT INTO server_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)"
    );
    ins.run("server_status", "online", now, "System");
    ins.run("max_players", "128", now, "System");
    ins.run("player_override", "74", now, "System");
    ins.run("whitelist_open", "true", now, "System");
    ins.run(
      "status_message_fr",
      "Saison 2 active — Nouvelles entreprises et système judiciaire ouverts.",
      now,
      "System"
    );
    ins.run(
      "status_message_en",
      "Season 2 is live — New player businesses and DOJ court system now open.",
      now,
      "System"
    );
  }

  const annCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM announcements")
    .get() as { cnt: number };

  if (Number(annCount.cnt) === 0) {
    const ins = db.prepare(`
      INSERT INTO announcements (id, title_fr, title_en, body_fr, body_en, category, pinned, author_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    ins.run(
      newId("ann_"),
      "Ouverture des candidatures Saison 2",
      "Season 2 Whitelist Applications Open",
      "Notre nouveau portail lié à Discord est en ligne. Déposez votre candidature whitelist, suivez sa validation en temps réel et rejoignez la ville dès votre acceptation.",
      "Our new Discord-linked portal is live. Submit your whitelist application, track review progress in real time, and connect to the city as soon as you're approved.",
      "announcement",
      1,
      "Admin Team",
      earlier(4)
    );
    ins.run(
      newId("ann_"),
      "Recrutement LSPD, EMS & DOJ",
      "LSPD, EMS & DOJ Recruitment Wave",
      "Les institutions recrutent pour renforcer la présence RP en ville. Consultez la page Factions pour envoyer votre dossier.",
      "City departments are expanding their rosters to support evening RP scenes. Visit the Factions page to submit your application.",
      "faction",
      0,
      "Admin Team",
      earlier(28)
    );
    ins.run(
      newId("ann_"),
      "Patchnote 2.4 — Économie & Garages",
      "Patch 2.4 — Economy & Custom Shops",
      "Rééquilibrage des salaires légaux, nouvelles pièces de personnalisation et amélioration des performances client.",
      "Rebalanced legal job payouts, added new custom shop parts, and shipped major client performance improvements.",
      "update",
      0,
      "Dev Team",
      earlier(72)
    );
  }

  const wlCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM whitelist_applications")
    .get() as { cnt: number };

  if (Number(wlCount.cnt) === 0) {
    const ins = db.prepare(`
      INSERT INTO whitelist_applications (
        id, user_discord_id, discord_username, discord_avatar,
        character_name, character_age, rp_experience, backstory,
        scenario_rdm_vdm, scenario_fearrp, scenario_metagaming, scenario_nlr,
        motivation, referral, status, staff_note, reviewed_by_id, reviewed_by_name,
        reviewed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    ins.run(
      newId("wl_"),
      "100000000000000101",
      "karim_rp",
      null,
      "Karim Benali",
      27,
      "experienced",
      "Ancien mécanicien ayant quitté son atelier après la fermeture du quartier industriel, Karim arrive à Los Santos pour repartir de zéro et bâtir un garage honnête avec son frère.",
      "RDM = tuer un joueur sans interaction RP. VDM = utiliser un véhicule comme arme sans raison RP valable.",
      "Je lève les mains, je coopère calmement et je privilégie le dialogue RP plutôt que de sortir une arme.",
      "Utiliser une information obtenue hors RP (stream, Discord) dans le jeu.",
      "Après un coma complet à l'hôpital, mon personnage oublie les circonstances exactes de sa mort.",
      "Je cherche un serveur sérieux avec une vraie économie et des scènes civiles immersives.",
      "Discord ami",
      "pending",
      null,
      null,
      null,
      null,
      earlier(2),
      earlier(2)
    );

    ins.run(
      newId("wl_"),
      "100000000000000102",
      "sarah_m",
      null,
      "Sarah Moreau",
      25,
      "veteran",
      "Infirmière urgentiste formée en milieu urbain, Sarah souhaite rejoindre le service médical de la ville pour créer des scènes médicales réalistes et humaines.",
      "Attaquer ou écraser un joueur sans contexte RP établi.",
      "Je respecte la supériorité numérique et joue la peur de manière crédible.",
      "Prendre des infos hors jeu pour avantager mon personnage en jeu.",
      "Oublier la scène menant à l'inconscience définitive et ne pas y retourner pour se venger.",
      "Participer activement au RP légal et médical.",
      "TikTok",
      "approved",
      "Excellent background et réponses très claires. Bienvenue !",
      "900000000000000001",
      "demo_admin",
      earlier(12),
      earlier(18),
      earlier(12)
    );
  }

  const facCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM faction_applications")
    .get() as { cnt: number };

  if (Number(facCount.cnt) === 0) {
    db.prepare(`
      INSERT INTO faction_applications (
        id, user_discord_id, discord_username, discord_avatar,
        faction_slug, character_name, experience, motivation, availability,
        status, staff_note, reviewed_by_id, reviewed_by_name, reviewed_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId("fac_"),
      "100000000000000102",
      "sarah_m",
      null,
      "ems",
      "Sarah Moreau",
      "2 ans de RP EMS sur serveurs whitelist français.",
      "Développer un suivi médical réaliste, des formations premiers secours et une vraie cohésion d'équipe.",
      "Lundi au vendredi 19h–23h, week-end variable.",
      "pending",
      null,
      null,
      null,
      null,
      earlier(5),
      earlier(5)
    );
  }

  const banCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM bans")
    .get() as { cnt: number };

  if (Number(banCount.cnt) === 0) {
    db.prepare(`
      INSERT INTO bans (
        id, target_discord_id, target_username, fivem_identifier, reason, duration,
        active, issued_by_id, issued_by_name, revoked_by_name, revoked_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId("ban_"),
      "444555666777888999",
      "troll_user99",
      "license:example000000000001",
      "RDM répété + Combat Logging en scène LSPD",
      "Permanent",
      1,
      "900000000000000001",
      "demo_admin",
      null,
      null,
      earlier(36)
    );
  }
}

export function getServerSettings(): ServerSettings {
  const db = getDb();
  const rows = db
    .prepare("SELECT key, value FROM server_settings")
    .all() as { key: string; value: string }[];
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const statusRaw = map.get("server_status") || "online";
  const server_status = (
    ["online", "maintenance", "restarting", "offline"].includes(statusRaw)
      ? statusRaw
      : "online"
  ) as ServerSettings["server_status"];

  return {
    server_status,
    max_players: Number.parseInt(map.get("max_players") || "128", 10) || 128,
    player_override:
      Number.parseInt(map.get("player_override") || "0", 10) || 0,
    whitelist_open: map.get("whitelist_open") !== "false",
    status_message_fr: map.get("status_message_fr") || "",
    status_message_en: map.get("status_message_en") || "",
  };
}

export function setServerSetting(
  key: string,
  value: string,
  updatedBy: string
) {
  const db = getDb();
  db.prepare(`
    INSERT INTO server_settings (key, value, updated_at, updated_by)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = excluded.updated_at,
      updated_by = excluded.updated_by
  `).run(key, value, new Date().toISOString(), updatedBy);
}

export function getStaffGrant(discordId: string): StaffTier | null {
  const db = getDb();
  const row = db
    .prepare("SELECT staff_tier FROM staff_grants WHERE discord_id = ?")
    .get(discordId) as { staff_tier?: string } | undefined;
  if (
    row?.staff_tier === "admin" ||
    row?.staff_tier === "moderator" ||
    row?.staff_tier === "staff"
  ) {
    return row.staff_tier;
  }
  return null;
}

export function writeAuditLog(entry: {
  actorDiscordId: string;
  actorName: string;
  actorTier: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}) {
  const db = getDb();
  db.prepare(`
    INSERT INTO audit_logs (id, actor_discord_id, actor_name, actor_tier, action, target_type, target_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    newId("log_"),
    entry.actorDiscordId,
    entry.actorName,
    entry.actorTier,
    entry.action,
    entry.targetType,
    entry.targetId,
    entry.details,
    new Date().toISOString()
  );
}

export function upsertUser(input: {
  discordId: string;
  username: string;
  globalName?: string | null;
  avatar?: string | null;
  roles: string[];
  staffTier: StaffTier | null;
  isDemo?: boolean;
}): DbUser {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = db
    .prepare("SELECT * FROM users WHERE discord_id = ?")
    .get(input.discordId) as DbUser | undefined;

  if (existing) {
    db.prepare(`
      UPDATE users
      SET username = ?, global_name = ?, avatar = ?, roles_json = ?, staff_tier = ?, is_demo = ?, last_login_at = ?
      WHERE discord_id = ?
    `).run(
      input.username,
      input.globalName ?? null,
      input.avatar ?? null,
      JSON.stringify(input.roles),
      input.staffTier,
      input.isDemo ? 1 : 0,
      now,
      input.discordId
    );
  } else {
    db.prepare(`
      INSERT INTO users (id, discord_id, username, global_name, avatar, roles_json, staff_tier, whitelisted, is_demo, last_login_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
    `).run(
      newId("usr_"),
      input.discordId,
      input.username,
      input.globalName ?? null,
      input.avatar ?? null,
      JSON.stringify(input.roles),
      input.staffTier,
      input.isDemo ? 1 : 0,
      now,
      now
    );
  }

  return db
    .prepare("SELECT * FROM users WHERE discord_id = ?")
    .get(input.discordId) as unknown as DbUser;
}
