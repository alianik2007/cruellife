import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  getDb,
  getServerSettings,
  type DbAuditLog,
} from "@/lib/db";
import { getLiveServerInfo } from "@/lib/fivem";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !user.staffTier) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();
  const pendingWl = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM whitelist_applications WHERE status = 'pending'"
    )
    .get() as { cnt: number };
  const approvedWl = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM whitelist_applications WHERE status = 'approved'"
    )
    .get() as { cnt: number };
  const pendingFac = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM faction_applications WHERE status = 'pending'"
    )
    .get() as { cnt: number };
  const activeBans = db
    .prepare("SELECT COUNT(*) AS cnt FROM bans WHERE active = 1")
    .get() as { cnt: number };

  const recentAudit = db
    .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 12")
    .all() as unknown as DbAuditLog[];

  const settings = getServerSettings();
  const liveInfo = await getLiveServerInfo();

  return NextResponse.json({
    kpis: {
      pendingWl: Number(pendingWl.cnt),
      approvedWl: Number(approvedWl.cnt),
      pendingFac: Number(pendingFac.cnt),
      activeBans: Number(activeBans.cnt),
    },
    settings,
    liveInfo,
    recentAudit,
  });
}
