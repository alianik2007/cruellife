import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type DbFactionApp } from "@/lib/db";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !user.staffTier) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const status = req.nextUrl.searchParams.get("status") || "all";
  const db = getDb();
  const rows = ["pending", "approved", "rejected", "needs_info"].includes(status)
    ? (db
        .prepare(
          "SELECT * FROM faction_applications WHERE status = ? ORDER BY created_at DESC"
        )
        .all(status) as unknown as DbFactionApp[])
    : (db
        .prepare("SELECT * FROM faction_applications ORDER BY created_at DESC")
        .all() as unknown as DbFactionApp[]);

  return NextResponse.json({ applications: rows });
}
