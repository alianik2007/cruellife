import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, writeAuditLog, type DbAnnouncement } from "@/lib/db";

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
    .prepare("SELECT * FROM announcements WHERE id = ?")
    .get(id) as unknown as DbAnnouncement | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  db.prepare("DELETE FROM announcements WHERE id = ?").run(id);
  writeAuditLog({
    actorDiscordId: user.discordId,
    actorName: user.username,
    actorTier: user.staffTier || "staff",
    action: "announcement.delete",
    targetType: "announcement",
    targetId: id,
    details: `Deleted announcement "${existing.title_en}"`,
  });

  return NextResponse.json({ ok: true });
}
