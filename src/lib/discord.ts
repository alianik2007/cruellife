export type StaffTier = "admin" | "moderator" | "staff";

const DISCORD_API = "https://discord.com/api/v10";

function parseCsvIds(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function resolveStaffTier(
  discordUserId: string,
  roleIds: string[]
): StaffTier | null {
  const adminUsers = parseCsvIds(process.env.DISCORD_ADMIN_USER_IDS);
  if (adminUsers.includes(discordUserId)) return "admin";

  const roleSet = new Set(roleIds);
  const adminRoles = parseCsvIds(process.env.DISCORD_ADMIN_ROLE_IDS);
  const modRoles = parseCsvIds(process.env.DISCORD_MODERATOR_ROLE_IDS);
  const staffRoles = parseCsvIds(process.env.DISCORD_STAFF_ROLE_IDS);

  if (adminRoles.some((r) => roleSet.has(r))) return "admin";
  if (modRoles.some((r) => roleSet.has(r))) return "moderator";
  if (staffRoles.some((r) => roleSet.has(r))) return "staff";

  return null;
}

export async function fetchGuildMemberRoles(
  discordUserId: string
): Promise<string[] | null> {
  const botToken = process.env.DISCORD_BOT_TOKEN;
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!botToken || !guildId) return null;

  try {
    const res = await fetch(
      `${DISCORD_API}/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordUserId)}`,
      {
        headers: { Authorization: `Bot ${botToken}` },
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      }
    );
    if (!res.ok) {
      if (res.status === 404) return [];
      console.error("[discord] guild member fetch failed:", res.status);
      return null;
    }
    const data = (await res.json()) as { roles?: string[] };
    return Array.isArray(data.roles) ? data.roles : [];
  } catch (err) {
    console.error("[discord] guild member fetch error:", err);
    return null;
  }
}

async function modifyGuildRole(
  method: "PUT" | "DELETE",
  discordUserId: string,
  roleId: string,
  reason: string
): Promise<{ success: boolean; reason?: string }> {
  const botToken = process.env.DISCORD_BOT_TOKEN;
  const guildId = process.env.DISCORD_GUILD_ID;

  if (!botToken || !guildId || !roleId) {
    return { success: false, reason: "Discord bot/role env not configured" };
  }

  try {
    const res = await fetch(
      `${DISCORD_API}/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordUserId)}/roles/${encodeURIComponent(roleId)}`,
      {
        method,
        headers: {
          Authorization: `Bot ${botToken}`,
          "X-Audit-Log-Reason": reason,
        },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) {
      return { success: false, reason: `HTTP ${res.status}` };
    }
    return { success: true };
  } catch (err) {
    return {
      success: false,
      reason: err instanceof Error ? err.message : "Network error",
    };
  }
}

export async function assignGuildRole(
  discordUserId: string,
  roleId: string,
  reason: string
): Promise<{ assigned: boolean; reason?: string }> {
  const res = await modifyGuildRole("PUT", discordUserId, roleId, reason);
  return { assigned: res.success, reason: res.reason };
}

export async function removeGuildRole(
  discordUserId: string,
  roleId: string,
  reason: string
): Promise<{ removed: boolean; reason?: string }> {
  const res = await modifyGuildRole("DELETE", discordUserId, roleId, reason);
  return { removed: res.success, reason: res.reason };
}

async function resolveRoleIdByEnvOrName(
  envKey: string,
  fallbackName: string
): Promise<string> {
  const fromEnv = process.env[envKey]?.trim();
  if (fromEnv) return fromEnv;

  const botToken = process.env.DISCORD_BOT_TOKEN;
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!botToken || !guildId) return "";

  try {
    const res = await fetch(
      `${DISCORD_API}/guilds/${encodeURIComponent(guildId)}/roles`,
      {
        headers: { Authorization: `Bot ${botToken}` },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (res.ok) {
      const roles = (await res.json()) as { id: string; name: string }[];
      const target = fallbackName.trim().toLowerCase();
      const matched = roles.find((r) => r.name.trim().toLowerCase() === target);
      if (matched) return matched.id;
    }
  } catch {
    // ignore lookup failure
  }
  return "";
}

export async function assignWhitelistedRole(
  discordUserId: string
): Promise<{ assigned: boolean; reason?: string }> {
  const roleId = process.env.DISCORD_WHITELISTED_ROLE_ID?.trim() || "";
  return assignGuildRole(
    discordUserId,
    roleId,
    "Whitelist application approved via Cruellife Portal"
  );
}

export async function removeWhitelistedRole(
  discordUserId: string
): Promise<{ removed: boolean; reason?: string }> {
  const roleId = process.env.DISCORD_WHITELISTED_ROLE_ID?.trim() || "";
  return removeGuildRole(
    discordUserId,
    roleId,
    "Whitelist application rejected via Cruellife Portal"
  );
}

export async function assignFactionRole(
  discordUserId: string,
  factionSlug: string
): Promise<{ assigned: boolean; roleId?: string; reason?: string }> {
  const envKey = `DISCORD_FACTION_ROLE_${factionSlug.toUpperCase()}`;
  const roleId = await resolveRoleIdByEnvOrName(envKey, factionSlug);

  if (!roleId) {
    return {
      assigned: false,
      reason: `No role configured (${envKey}) or named "${factionSlug}"`,
    };
  }

  const res = await assignGuildRole(
    discordUserId,
    roleId,
    `Faction (${factionSlug.toUpperCase()}) approved via Cruellife Portal`
  );
  return { ...res, roleId };
}

export async function removeFactionRole(
  discordUserId: string,
  factionSlug: string
): Promise<{ removed: boolean; roleId?: string; reason?: string }> {
  const envKey = `DISCORD_FACTION_ROLE_${factionSlug.toUpperCase()}`;
  const roleId = await resolveRoleIdByEnvOrName(envKey, factionSlug);

  if (!roleId) {
    return {
      removed: false,
      reason: `No role configured (${envKey}) or named "${factionSlug}"`,
    };
  }

  const res = await removeGuildRole(
    discordUserId,
    roleId,
    `Faction (${factionSlug.toUpperCase()}) rejected via Cruellife Portal`
  );
  return { ...res, roleId };
}

export async function assignRpPathRole(
  discordUserId: string,
  rpPath: "legal" | "illegal"
): Promise<{ assigned: boolean; roleId?: string; reason?: string }> {
  const envKey =
    rpPath === "illegal" ? "DISCORD_ILLEGAL_ROLE_ID" : "DISCORD_LEGAL_ROLE_ID";
  const roleId = await resolveRoleIdByEnvOrName(envKey, rpPath);

  if (!roleId) {
    return {
      assigned: false,
      reason: `No role configured (${envKey}) or named "${rpPath}"`,
    };
  }

  const res = await assignGuildRole(
    discordUserId,
    roleId,
    `Whitelist RP Path (${rpPath.toUpperCase()}) approved via Cruellife Portal`
  );
  return { ...res, roleId };
}

export async function removeRpPathRole(
  discordUserId: string,
  rpPath: "legal" | "illegal"
): Promise<{ removed: boolean; roleId?: string; reason?: string }> {
  const envKey =
    rpPath === "illegal" ? "DISCORD_ILLEGAL_ROLE_ID" : "DISCORD_LEGAL_ROLE_ID";
  const roleId = await resolveRoleIdByEnvOrName(envKey, rpPath);

  if (!roleId) {
    return {
      removed: false,
      reason: `No role configured (${envKey}) or named "${rpPath}"`,
    };
  }

  const res = await removeGuildRole(
    discordUserId,
    roleId,
    `Whitelist RP Path (${rpPath.toUpperCase()}) rejected via Cruellife Portal`
  );
  return { ...res, roleId };
}

export interface WebhookEmbed {
  title: string;
  description?: string;
  color?: number;
  fields?: { name: string; value: string; inline?: boolean }[];
  footer?: { text: string };
}

export async function sendDiscordWebhook(
  url: string | undefined,
  embed: WebhookEmbed
): Promise<void> {
  if (!url || !url.startsWith("https://discord.com/api/webhooks/")) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [
          {
            ...embed,
            timestamp: new Date().toISOString(),
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.error("[discord] webhook failed:", err);
  }
}

function sanitizeChannelName(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `wl-${cleaned || "player"}`;
}

export async function ensureAndPostWhitelistRoom(params: {
  existingChannelId?: string | null;
  discordUserId: string;
  discordUsername: string;
  content?: string;
  embed: WebhookEmbed;
}): Promise<{ channelId: string | null; posted: boolean; reason?: string }> {
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();
  const categoryId = process.env.DISCORD_WHITELIST_CATEGORY_ID?.trim();

  if (!botToken || !guildId || !categoryId) {
    return {
      channelId: params.existingChannelId || null,
      posted: false,
      reason: "DISCORD_WHITELIST_CATEGORY_ID or bot token not configured",
    };
  }

  let channelId = params.existingChannelId || null;

  const postToChannel = async (cid: string) => {
    const res = await fetch(`${DISCORD_API}/channels/${encodeURIComponent(cid)}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        content: params.content,
        embeds: [
          {
            ...params.embed,
            timestamp: new Date().toISOString(),
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    });
    return res;
  };

  if (channelId) {
    try {
      const msgRes = await postToChannel(channelId);
      if (msgRes.ok) {
        return { channelId, posted: true };
      }
      // If channel was deleted (404), recreate it below
      if (msgRes.status !== 404) {
        return { channelId, posted: false, reason: `HTTP ${msgRes.status}` };
      }
      channelId = null;
    } catch {
      channelId = null;
    }
  }

  // Build permission overwrites for the private whitelist room
  const overwrites: { id: string; type: number; allow?: string; deny?: string }[] = [
    // @everyone (id === guildId): deny VIEW_CHANNEL (1024)
    { id: guildId, type: 0, deny: "1024" },
    // Applicant: allow VIEW_CHANNEL (1024) + SEND_MESSAGES (2048) + READ_MESSAGE_HISTORY (65536) = 68608
    { id: params.discordUserId, type: 1, allow: "68608" },
  ];

  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  if (clientId) {
    overwrites.push({ id: clientId, type: 1, allow: "68608" });
  }

  const staffRoleIds = [
    ...parseCsvIds(process.env.DISCORD_ADMIN_ROLE_IDS),
    ...parseCsvIds(process.env.DISCORD_MODERATOR_ROLE_IDS),
    ...parseCsvIds(process.env.DISCORD_STAFF_ROLE_IDS),
  ];
  for (const rId of new Set(staffRoleIds)) {
    overwrites.push({ id: rId, type: 0, allow: "68608" });
  }

  try {
    const createRes = await fetch(
      `${DISCORD_API}/guilds/${encodeURIComponent(guildId)}/channels`,
      {
        method: "POST",
        headers: {
          Authorization: `Bot ${botToken}`,
          "Content-Type": "application/json",
          "X-Audit-Log-Reason": `Cruellife Whitelist room for ${params.discordUsername}`,
        },
        body: JSON.stringify({
          name: sanitizeChannelName(params.discordUsername),
          type: 0,
          parent_id: categoryId,
          topic: `Cruellife Roleplay Whitelist — ${params.discordUsername} (${params.discordUserId})`,
          permission_overwrites: overwrites,
        }),
        signal: AbortSignal.timeout(6000),
      }
    );

    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => "");
      console.error("[discord] create whitelist room failed:", createRes.status, errText);
      return { channelId: null, posted: false, reason: `HTTP ${createRes.status}` };
    }

    const created = (await createRes.json()) as { id: string };
    channelId = created.id;

    const msgRes = await postToChannel(channelId);
    return {
      channelId,
      posted: msgRes.ok,
      reason: msgRes.ok ? undefined : `HTTP ${msgRes.status}`,
    };
  } catch (err) {
    return {
      channelId: null,
      posted: false,
      reason: err instanceof Error ? err.message : "Network error",
    };
  }
}
