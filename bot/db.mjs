import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const DB_PATH =
  process.env.DATABASE_PATH?.trim() ||
  path.join(process.cwd(), "data", "portal.db");

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

// Ensure shared tables exist even if bot launches before the website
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

  CREATE TABLE IF NOT EXISTS staff_grants (
    discord_id TEXT PRIMARY KEY,
    staff_tier TEXT NOT NULL,
    granted_by_id TEXT NOT NULL,
    granted_by_name TEXT NOT NULL,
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

export const newId = (prefix = "") =>
  `${prefix}${crypto.randomBytes(8).toString("hex")}`;

export function parseCsv(raw) {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const TIER_RANK = { staff: 1, moderator: 2, admin: 3 };

export function highestTier(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return (TIER_RANK[a] || 0) >= (TIER_RANK[b] || 0) ? a : b;
}

export function resolveTierFromEnv(discordUserId, roleIds = []) {
  if (parseCsv(process.env.DISCORD_ADMIN_USER_IDS).includes(discordUserId)) {
    return "admin";
  }
  const set = new Set(roleIds);
  if (parseCsv(process.env.DISCORD_ADMIN_ROLE_IDS).some((r) => set.has(r))) {
    return "admin";
  }
  if (parseCsv(process.env.DISCORD_MODERATOR_ROLE_IDS).some((r) => set.has(r))) {
    return "moderator";
  }
  if (parseCsv(process.env.DISCORD_STAFF_ROLE_IDS).some((r) => set.has(r))) {
    return "staff";
  }
  return null;
}

export function getStaffGrant(discordId) {
  const row = db
    .prepare("SELECT staff_tier FROM staff_grants WHERE discord_id = ?")
    .get(discordId);
  return row?.staff_tier || null;
}

export function resolveEffectiveTier(discordUserId, roleIds = []) {
  return highestTier(
    resolveTierFromEnv(discordUserId, roleIds),
    getStaffGrant(discordUserId)
  );
}

export function syncMemberRecord({ discordId, username, globalName, avatar, roles }) {
  const now = new Date().toISOString();
  const effectiveTier = resolveEffectiveTier(discordId, roles);
  const wlRoleId = process.env.DISCORD_WHITELISTED_ROLE_ID?.trim();
  const hasWlRole = wlRoleId ? (roles.includes(wlRoleId) ? 1 : 0) : null;
  const existing = db
    .prepare("SELECT id, staff_tier, whitelisted FROM users WHERE discord_id = ?")
    .get(discordId);

  if (existing) {
    db.prepare(`
      UPDATE users
      SET username = ?, global_name = ?, avatar = ?, roles_json = ?, staff_tier = ?, whitelisted = COALESCE(?, whitelisted), last_login_at = ?
      WHERE discord_id = ?
    `).run(
      username,
      globalName ?? null,
      avatar ?? null,
      JSON.stringify(roles),
      effectiveTier,
      hasWlRole,
      now,
      discordId
    );
  } else {
    db.prepare(`
      INSERT INTO users (id, discord_id, username, global_name, avatar, roles_json, staff_tier, whitelisted, is_demo, last_login_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      newId("usr_"),
      discordId,
      username,
      globalName ?? null,
      avatar ?? null,
      JSON.stringify(roles),
      effectiveTier,
      hasWlRole ?? 0,
      now,
      now
    );
  }

  return {
    previousTier: existing?.staff_tier || null,
    effectiveTier,
  };
}

export function writeAuditLog({ actorId, actorName, actorTier, action, targetType, targetId, details }) {
  db.prepare(`
    INSERT INTO audit_logs (id, actor_discord_id, actor_name, actor_tier, action, target_type, target_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    newId("log_"),
    actorId,
    actorName,
    actorTier,
    action,
    targetType,
    targetId,
    details,
    new Date().toISOString()
  );
}
