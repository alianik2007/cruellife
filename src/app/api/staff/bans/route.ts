import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getDb, newId, writeAuditLog, type DbBan } from "@/lib/db";
import { sendDiscordWebhook } from "@/lib/discord";

const createBanSchema = z.object({
  targetDiscordId: z.string().trim().min(5).max(32),
  targetUsername: z.string().trim().min(2).max(64),
  fivemIdentifier: z.string().trim().max(100).optional().default(""),
  reason: z.string().trim().min(5).max(500),
  duration: z.string().trim().min(2).max(60),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || !user.staffTier) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();
  const bans = db
    .prepare("SELECT * FROM bans ORDER BY active DESC, created_at DESC")
    .all() as unknown as DbBan[];

  return NextResponse.json({ bans });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !["admin", "moderator"].includes(user.staffTier || "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createBanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const db = getDb();
  const id = newId("ban_");
  const now = new Date().toISOString();
  const d = parsed.data;

  db.prepare(`
    INSERT INTO bans (
      id, target_discord_id, target_username, fivem_identifier, reason, duration,
      active, issued_by_id, issued_by_name, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
  `).run(
    id,
    d.targetDiscordId,
    d.targetUsername,
    d.fivemIdentifier || null,
    d.reason,
    d.duration,
    user.discordId,
    user.username,
    now
  );

  writeAuditLog({
    actorDiscordId: user.discordId,
    actorName: user.username,
    actorTier: user.staffTier || "staff",
    action: "ban.create",
    targetType: "ban",
    targetId: id,
    details: `Banned ${d.targetUsername} (${d.targetDiscordId}) [${d.duration}]: ${d.reason}`,
  });

  void sendDiscordWebhook(process.env.DISCORD_WEBHOOK_STAFF_LOG, {
    title: "Player Banned",
    color: 0xef4444,
    fields: [
      { name: "Player", value: `${d.targetUsername} (${d.targetDiscordId})`, inline: true },
      { name: "Duration", value: d.duration, inline: true },
      { name: "Staff", value: user.username, inline: true },
      { name: "Reason", value: d.reason },
    ],
  });

  const created = db
    .prepare("SELECT * FROM bans WHERE id = ?")
    .get(id) as unknown as DbBan;

  return NextResponse.json({ ban: created }, { status: 201 });
}
