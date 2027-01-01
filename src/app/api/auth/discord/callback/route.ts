import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  isHttpsRequest,
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE_NAME,
  verifySignedOAuthState,
} from "@/lib/auth";
import { getStaffGrant, upsertUser } from "@/lib/db";
import { fetchGuildMemberRoles, resolveStaffTier } from "@/lib/discord";

const DISCORD_API = "https://discord.com/api/v10";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const stateRaw = req.nextUrl.searchParams.get("state");
  const errorParam = req.nextUrl.searchParams.get("error");

  const cookieNonce = req.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const stateCheck = verifySignedOAuthState(stateRaw, cookieNonce);
  const safeNext = stateCheck.next;

  const redirectError = (reason: string) => {
    const url = new URL(safeNext, req.nextUrl.origin);
    url.searchParams.set("auth_error", reason);
    const res = NextResponse.redirect(url);
    res.cookies.delete(OAUTH_STATE_COOKIE);
    return res;
  };

  if (errorParam) return redirectError("access_denied");
  if (!code || !stateCheck.valid) return redirectError("invalid_state");

  const clientId = process.env.DISCORD_CLIENT_ID || "";
  const clientSecret = process.env.DISCORD_CLIENT_SECRET || "";
  const redirectUri = process.env.DISCORD_REDIRECT_URI || "";

  // Exchange authorization code for OAuth token
  const tokenRes = await fetch(`${DISCORD_API}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    console.error("[discord] token exchange failed:", tokenRes.status, errText);
    return redirectError("token_failed");
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  const accessToken = tokenData.access_token;
  if (!accessToken) return redirectError("token_failed");

  // Fetch Discord user identity
  const userRes = await fetch(`${DISCORD_API}/users/@me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!userRes.ok) return redirectError("user_fetch_failed");

  const discordUser = (await userRes.json()) as {
    id: string;
    username: string;
    global_name?: string | null;
    avatar?: string | null;
  };

  // Resolve guild roles via Bot token first, falling back to user's guilds.members.read scope
  let roles = await fetchGuildMemberRoles(discordUser.id);
  const guildId = process.env.DISCORD_GUILD_ID?.trim();
  if (roles === null && guildId) {
    try {
      const memberRes = await fetch(
        `${DISCORD_API}/users/@me/guilds/${encodeURIComponent(guildId)}/member`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(5000),
        }
      );
      if (memberRes.ok) {
        const memberData = (await memberRes.json()) as { roles?: string[] };
        roles = Array.isArray(memberData.roles) ? memberData.roles : [];
      } else {
        roles = [];
      }
    } catch {
      roles = [];
    }
  }
  const finalRoles = roles ?? [];
  const tierRank = { staff: 1, moderator: 2, admin: 3 } as const;
  const roleTier = resolveStaffTier(discordUser.id, finalRoles);
  const grantedTier = getStaffGrant(discordUser.id);
  const staffTier =
    roleTier && grantedTier
      ? tierRank[roleTier] >= tierRank[grantedTier]
        ? roleTier
        : grantedTier
      : roleTier || grantedTier;

  const dbUser = upsertUser({
    discordId: discordUser.id,
    username: discordUser.username,
    globalName: discordUser.global_name ?? null,
    avatar: discordUser.avatar ?? null,
    roles: finalRoles,
    staffTier,
    isDemo: false,
  });

  const wlRoleId = process.env.DISCORD_WHITELISTED_ROLE_ID?.trim();
  if (wlRoleId) {
    const { getDb } = await import("@/lib/db");
    const hasWl = finalRoles.includes(wlRoleId) ? 1 : 0;
    getDb()
      .prepare("UPDATE users SET whitelisted = ? WHERE discord_id = ?")
      .run(hasWl, discordUser.id);
  }

  const sessionToken = createSessionToken({
    discordId: dbUser.discord_id,
    username: dbUser.username,
    globalName: dbUser.global_name,
    avatar: dbUser.avatar,
    staffTier: dbUser.staff_tier,
    isDemo: false,
  });

  const canonicalOrigin = (
    (process.env.DISCORD_REDIRECT_URI?.trim()
      ? new URL(process.env.DISCORD_REDIRECT_URI.trim()).origin
      : "") ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    req.nextUrl.origin
  ).replace(/\/$/, "");

  const targetUrl = new URL(safeNext, canonicalOrigin).toString();
  const safeJsonUrl = JSON.stringify(targetUrl);
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${targetUrl.replace(/"/g, "&quot;")}"><title>Signing in...</title></head><body style="background:#070a09;color:#f8fafc;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0"><p>Connexion Discord réussie, redirection...</p><script>window.location.replace(${safeJsonUrl});</script></body></html>`;

  const res = new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
  res.cookies.delete(OAUTH_STATE_COOKIE);
  res.cookies.set(
    SESSION_COOKIE_NAME,
    sessionToken,
    getSessionCookieOptions(isHttpsRequest(req))
  );
  return res;
}
