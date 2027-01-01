import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type DbAnnouncement } from "@/lib/db";
import { getLiveServerInfo } from "@/lib/fivem";

export const dynamic = "force-dynamic";

export async function GET() {
  const [info, user] = await Promise.all([
    getLiveServerInfo(),
    getSessionUser(),
  ]);
  const canConnect = Boolean(user?.whitelisted || user?.staffTier);
  const { connectUrl, connectCommand, ...publicInfo } = info;
  const db = getDb();
  const announcements = db
    .prepare(
      "SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC LIMIT 6"
    )
    .all() as unknown as DbAnnouncement[];

  const approvedCount = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM whitelist_applications WHERE status = 'approved'"
    )
    .get() as { cnt: number };

  const reviewedCount = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM whitelist_applications WHERE status IN ('approved', 'rejected')"
    )
    .get() as { cnt: number };

  return NextResponse.json({
    ...publicInfo,
    ...(canConnect ? { connectUrl, connectCommand } : {}),
    announcements,
    stats: {
      approvedPlayers: Number(approvedCount.cnt),
      reviewedApplications: Number(reviewedCount.cnt),
    },
  });
}
