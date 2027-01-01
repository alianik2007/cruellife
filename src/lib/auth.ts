import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, getStaffGrant, type DbUser } from "./db";
import { fetchGuildMemberRoles, resolveStaffTier, type StaffTier } from "./discord";

export const SESSION_COOKIE_NAME = "rp_portal_session";
export const OAUTH_STATE_COOKIE = "rp_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  discordId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  staffTier: StaffTier | null;
  isDemo: boolean;
  exp: number;
}

export interface SessionUser extends SessionPayload {
  whitelisted: boolean;
  roles: string[];
}

function getSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET must be set to a strong random string in production."
    );
  }
  return "dev-only-local-session-secret-change-in-env";
}

function sign(data: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");
}

export function createSessionToken(
  payload: Omit<SessionPayload, "exp">
): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = sign(body);
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expected = sign(body);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.discordId || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isDiscordConfigured(): boolean {
  return Boolean(
    process.env.DISCORD_CLIENT_ID?.trim() &&
      process.env.DISCORD_CLIENT_SECRET?.trim() &&
      process.env.DISCORD_REDIRECT_URI?.trim()
  );
}

export function isDemoLoginEnabled(): boolean {
  return process.env.ALLOW_DEMO_LOGIN === "true";
}

const liveRoleCache = new Map<
  string,
  { roles: string[]; fetchedAt: number }
>();

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  // Reject stale demo cookies if demo login was disabled
  if (payload.isDemo && !isDemoLoginEnabled()) return null;

  const db = getDb();
  let row = db
    .prepare("SELECT * FROM users WHERE discord_id = ?")
    .get(payload.discordId) as DbUser | undefined;

  let roles: string[] = [];
  if (row?.roles_json) {
    try {
      const parsed = JSON.parse(row.roles_json);
      if (Array.isArray(parsed)) roles = parsed.map(String);
    } catch {
      roles = [];
    }
  }

  let whitelisted = row ? row.whitelisted === 1 : false;
  let staffTier = (row?.staff_tier ?? payload.staffTier) as StaffTier | null;

  // Live-sync Discord guild roles (cached 15s) so removing a role in Discord takes effect immediately
  const wlRoleId = process.env.DISCORD_WHITELISTED_ROLE_ID?.trim();
  if (!payload.isDemo && process.env.DISCORD_BOT_TOKEN?.trim() && process.env.DISCORD_GUILD_ID?.trim()) {
    const cached = liveRoleCache.get(payload.discordId);
    let freshRoles: string[] | null = null;
    if (cached && Date.now() - cached.fetchedAt < 15_000) {
      freshRoles = cached.roles;
    } else {
      freshRoles = await fetchGuildMemberRoles(payload.discordId);
      if (freshRoles !== null) {
        liveRoleCache.set(payload.discordId, {
          roles: freshRoles,
          fetchedAt: Date.now(),
        });
      }
    }

    if (freshRoles !== null) {
      roles = freshRoles;
      if (wlRoleId) {
        whitelisted = freshRoles.includes(wlRoleId);
      }
      const tierRank = { staff: 1, moderator: 2, admin: 3 } as const;
      const roleTier = resolveStaffTier(payload.discordId, freshRoles);
      const grantedTier = getStaffGrant(payload.discordId);
      staffTier =
        roleTier && grantedTier
          ? tierRank[roleTier] >= tierRank[grantedTier]
            ? roleTier
            : grantedTier
          : roleTier || grantedTier;

      if (row) {
        db.prepare(
          "UPDATE users SET roles_json = ?, whitelisted = ?, staff_tier = ? WHERE discord_id = ?"
        ).run(
          JSON.stringify(roles),
          whitelisted ? 1 : 0,
          staffTier,
          payload.discordId
        );
      }
    }
  }

  return {
    discordId: payload.discordId,
    username: row?.username || payload.username,
    globalName: row?.global_name ?? payload.globalName,
    avatar: row?.avatar ?? payload.avatar,
    staffTier,
    isDemo: row ? row.is_demo === 1 : payload.isDemo,
    exp: payload.exp,
    whitelisted,
    roles,
  };
}

export function isHttpsRequest(req?: { headers: Headers; nextUrl?: { protocol: string } }): boolean {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").trim().toLowerCase();
  if (appUrl.startsWith("https://")) return true;
  if (req) {
    const fwd = req.headers.get("x-forwarded-proto");
    if (fwd && fwd.split(",")[0].trim().toLowerCase() === "https") return true;
    if (req.nextUrl?.protocol === "https:") return true;
    return false;
  }
  return process.env.NODE_ENV === "production" && !appUrl.startsWith("http://");
}

export function getSessionCookieOptions(secure?: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: secure ?? isHttpsRequest(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function buildDiscordAuthorizeUrl(state: string): string {
  const clientId = process.env.DISCORD_CLIENT_ID || "";
  const redirectUri = process.env.DISCORD_REDIRECT_URI || "";
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identify guilds.members.read",
    state,
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export function createSignedOAuthState(nextPath: string): {
  state: string;
  nonce: string;
} {
  const nonce = crypto.randomBytes(16).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      nonce,
      next: nextPath,
      exp: Math.floor(Date.now() / 1000) + 600,
    }),
    "utf8"
  ).toString("base64url");
  const sig = sign(payload);
  return { state: `${payload}.${sig}`, nonce };
}

export function verifySignedOAuthState(
  stateRaw: string | null,
  cookieNonce: string | undefined
): { valid: boolean; next: string } {
  if (!stateRaw) return { valid: false, next: "/fr/join" };
  const parts = stateRaw.split(".");
  if (parts.length !== 2) return { valid: false, next: "/fr/join" };
  const [payload, sig] = parts;
  if (!payload || !sig) return { valid: false, next: "/fr/join" };

  const expected = sign(payload);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, next: "/fr/join" };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { nonce?: string; next?: string; exp?: number };

    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return { valid: false, next: "/fr/join" };
    }
    // If the cookie is present (same host), verify it matches too
    if (cookieNonce && parsed.nonce) {
      const ca = Buffer.from(cookieNonce, "utf8");
      const cb = Buffer.from(parsed.nonce, "utf8");
      if (ca.length !== cb.length || !crypto.timingSafeEqual(ca, cb)) {
        return { valid: false, next: "/fr/join" };
      }
    }

    const safeNext =
      typeof parsed.next === "string" &&
      parsed.next.startsWith("/") &&
      !parsed.next.startsWith("//")
        ? parsed.next
        : "/fr/join";

    return { valid: true, next: safeNext };
  } catch {
    return { valid: false, next: "/fr/join" };
  }
}
