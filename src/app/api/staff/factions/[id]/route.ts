import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getDb, writeAuditLog, type DbFactionApp } from "@/lib/db";
import {
  assignFactionRole,
  removeFactionRole,
  sendDiscordWebhook,
} from "@/lib/discord";

const schema = z.object({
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

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM faction_applications WHERE id = ?")
    .get(id) as unknown as DbFactionApp | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE faction_applications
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

  let roleSync: {
    assigned?: boolean;
    removed?: boolean;
    roleId?: string;
    reason?: string;
  } | null = null;
  if (parsed.data.status === "approved") {
    roleSync = await assignFactionRole(
      existing.user_discord_id,
      existing.faction_slug
    );
  } else if (parsed.data.status === "rejected") {
    roleSync = await removeFactionRole(
      existing.user_discord_id,
      existing.faction_slug
    );
  }

  writeAuditLog({
    actorDiscordId: user.discordId,
    actorName: user.username,
    actorTier: user.staffTier,
    action: `faction.${parsed.data.status}`,
    targetType: "faction_application",
    targetId: id,
    details: `${existing.discord_username} [${existing.faction_slug}] → ${parsed.data.status}`,
  });

  void sendDiscordWebhook(process.env.DISCORD_WEBHOOK_STAFF_LOG, {
    title: `Faction App (${existing.faction_slug.toUpperCase()}) ${parsed.data.status.toUpperCase()}`,
    color: parsed.data.status === "approved" ? 0x10b981 : 0xef4444,
    fields: [
      { name: "Player", value: `${existing.discord_username} (${existing.character_name})`, inline: true },
      { name: "Staff", value: user.username, inline: true },
    ],
  });

  const updated = db
    .prepare("SELECT * FROM faction_applications WHERE id = ?")
    .get(id) as unknown as DbFactionApp;

  return NextResponse.json({ application: updated, roleSync });
}
