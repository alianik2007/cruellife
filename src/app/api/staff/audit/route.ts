import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type DbAuditLog } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !user.staffTier) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();
  const logs = db
    .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100")
    .all() as unknown as DbAuditLog[];

  return NextResponse.json({ logs });
}
