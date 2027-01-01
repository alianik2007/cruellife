import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getDb, writeAuditLog, type DbBan } from "@/lib/db";

const schema = z.object({
  active: z.boolean(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || !["admin", "moderator"].includes(user.staffTier || "")) {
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
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM bans WHERE id = ?")
    .get(id) as unknown as DbBan | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE bans
    SET active = ?, revoked_by_name = ?, revoked_at = ?
    WHERE id = ?
  `).run(
    parsed.data.active ? 1 : 0,
    parsed.data.active ? null : user.username,
    parsed.data.active ? null : now,
    id
  );

  writeAuditLog({
    actorDiscordId: user.discordId,
    actorName: user.username,
    actorTier: user.staffTier || "staff",
    action: parsed.data.active ? "ban.reactivate" : "ban.revoke",
    targetType: "ban",
    targetId: id,
    details: `${parsed.data.active ? "Reactivated" : "Revoked"} ban for ${existing.target_username}`,
  });

  const updated = db
    .prepare("SELECT * FROM bans WHERE id = ?")
    .get(id) as unknown as DbBan;

  return NextResponse.json({ ban: updated });
}
