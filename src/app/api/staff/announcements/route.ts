import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import {
  getDb,
  newId,
  writeAuditLog,
  type DbAnnouncement,
} from "@/lib/db";

const createSchema = z.object({
  titleFr: z.string().trim().min(3).max(140),
  titleEn: z.string().trim().min(3).max(140),
  bodyFr: z.string().trim().min(10).max(2000),
  bodyEn: z.string().trim().min(10).max(2000),
  category: z.enum(["announcement", "update", "faction", "event"]),
  pinned: z.boolean().optional().default(false),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || !user.staffTier) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();
  const announcements = db
    .prepare("SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC")
    .all() as unknown as DbAnnouncement[];

  return NextResponse.json({ announcements });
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

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const db = getDb();
  const id = newId("ann_");
  const d = parsed.data;

  db.prepare(`
    INSERT INTO announcements (
      id, title_fr, title_en, body_fr, body_en, category, pinned, author_name, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    d.titleFr,
    d.titleEn,
    d.bodyFr,
    d.bodyEn,
    d.category,
    d.pinned ? 1 : 0,
    user.username,
    new Date().toISOString()
  );

  writeAuditLog({
    actorDiscordId: user.discordId,
    actorName: user.username,
    actorTier: user.staffTier || "staff",
    action: "announcement.create",
    targetType: "announcement",
    targetId: id,
    details: `Published "${d.titleEn}" (${d.category})`,
  });

  const created = db
    .prepare("SELECT * FROM announcements WHERE id = ?")
    .get(id) as unknown as DbAnnouncement;

  return NextResponse.json({ announcement: created }, { status: 201 });
}
