import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getDb, writeAuditLog, type DbWhitelistApp } from "@/lib/db";
import {
  assignRpPathRole,
  assignWhitelistedRole,
  ensureAndPostWhitelistRoom,
  removeRpPathRole,
  removeWhitelistedRole,
  sendDiscordWebhook,
} from "@/lib/discord";

const reviewSchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "needs_info"]),
  staffNote: z.string().trim().max(1200).optional().default(""),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || !user.staffTier) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM whitelist_applications WHERE id = ?")
    .get(id) as unknown as DbWhitelistApp | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE whitelist_applications
    SET status = ?, staff_note = ?, reviewed_by_id = ?, reviewed_by_name = ?, reviewed_at = ?, updated_at = ?
    WHERE id = ?
  `).run(
    parsed.data.status,
    parsed.data.staffNote || null,
    user.discordId,
    user.username,
    now,
    now,
    id
  );

  let roleSync: { assigned?: boolean; removed?: boolean; reason?: string } | null =
    null;
  let pathRoleSync: {
    assigned?: boolean;
    removed?: boolean;
    roleId?: string;
    reason?: string;
  } | null = null;
  const rpPath = existing.rp_path === "illegal" ? "illegal" : "legal";

  if (parsed.data.status === "approved") {
    db.prepare("UPDATE users SET whitelisted = 1 WHERE discord_id = ?").run(
      existing.user_discord_id
    );
    roleSync = await assignWhitelistedRole(existing.user_discord_id);
    pathRoleSync = await assignRpPathRole(existing.user_discord_id, rpPath);
  } else if (parsed.data.status === "rejected") {
    db.prepare("UPDATE users SET whitelisted = 0 WHERE discord_id = ?").run(
      existing.user_discord_id
    );
    roleSync = await removeWhitelistedRole(existing.user_discord_id);
    pathRoleSync = await removeRpPathRole(existing.user_discord_id, rpPath);
  }

  writeAuditLog({
    actorDiscordId: user.discordId,
    actorName: user.username,
    actorTier: user.staffTier,
    action: `whitelist.${parsed.data.status}`,
    targetType: "whitelist_application",
    targetId: id,
    details: `${existing.discord_username} (${existing.character_name}) → ${parsed.data.status}${parsed.data.staffNote ? ` | Note: ${parsed.data.staffNote.slice(0, 120)}` : ""}`,
  });

  const colorMap: Record<string, number> = {
    approved: 0x16a34a,
    rejected: 0xdc2626,
    needs_info: 0xeab308,
    pending: 0x64748b,
  };

  // Post whitelist status update into the applicant's private room in DISCORD_WHITELIST_CATEGORY_ID
  const connectCmd =
    process.env.NEXT_PUBLIC_FIVEM_CONNECT_COMMAND || "connect 88.214.57.201:30120";
  const roomRes = await ensureAndPostWhitelistRoom({
    existingChannelId: existing.discord_channel_id,
    discordUserId: existing.user_discord_id,
    discordUsername: existing.discord_username,
    content: `<@${existing.user_discord_id}>`,
    embed: {
      title: `Whitelist ${parsed.data.status.toUpperCase()} — ${existing.character_name}`,
      color: colorMap[parsed.data.status] ?? 0x64748b,
      description:
        parsed.data.status === "approved"
          ? `Félicitations ! Votre candidature Whitelist (**${rpPath.toUpperCase()}**) est **APPROUVÉE**.\nConnect FiveM: \`${connectCmd}\``
          : parsed.data.status === "rejected"
            ? `Votre candidature Whitelist pour **${existing.character_name}** a été **refusée**.`
            : `Votre candidature Whitelist est passée en statut **${parsed.data.status.toUpperCase()}**.`,
      fields: [
        { name: "Staff", value: `<@${user.discordId}> (${user.username})`, inline: true },
        { name: "RP Path", value: rpPath.toUpperCase(), inline: true },
        ...(parsed.data.staffNote
          ? [{ name: "Note du Staff", value: parsed.data.staffNote.slice(0, 600) }]
          : []),
      ],
      footer: { text: `App ID: ${id}` },
    },
  });
  if (roomRes.channelId && roomRes.channelId !== existing.discord_channel_id) {
    db.prepare(
      "UPDATE whitelist_applications SET discord_channel_id = ? WHERE id = ?"
    ).run(roomRes.channelId, id);
  }

  void sendDiscordWebhook(process.env.DISCORD_WEBHOOK_STAFF_LOG, {
    title: `Whitelist ${parsed.data.status.toUpperCase()}`,
    color: colorMap[parsed.data.status] ?? 0x64748b,
    fields: [
      { name: "Player", value: `${existing.discord_username} (${existing.character_name})`, inline: true },
      { name: "Staff", value: user.username, inline: true },
      ...(parsed.data.staffNote
        ? [{ name: "Note", value: parsed.data.staffNote.slice(0, 400) }]
        : []),
    ],
    footer: { text: `App ID: ${id}` },
  });

  const updated = db
    .prepare("SELECT * FROM whitelist_applications WHERE id = ?")
    .get(id) as unknown as DbWhitelistApp;

  return NextResponse.json({ application: updated, roleSync, pathRoleSync });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || !["admin", "moderator"].includes(user.staffTier || "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM whitelist_applications WHERE id = ?")
    .get(id) as unknown as DbWhitelistApp | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  db.prepare("DELETE FROM whitelist_applications WHERE id = ?").run(id);
  writeAuditLog({
    actorDiscordId: user.discordId,
    actorName: user.username,
    actorTier: user.staffTier || "staff",
    action: "whitelist.delete",
    targetType: "whitelist_application",
    targetId: id,
    details: `Deleted application of ${existing.discord_username} (${existing.character_name})`,
  });

  return NextResponse.json({ ok: true });
}
