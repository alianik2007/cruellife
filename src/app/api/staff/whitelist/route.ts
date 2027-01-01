import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, type DbWhitelistApp } from "@/lib/db";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !user.staffTier) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const status = req.nextUrl.searchParams.get("status") || "all";
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();

  const db = getDb();
  let rows: DbWhitelistApp[];

  if (["pending", "approved", "rejected", "needs_info"].includes(status)) {
    rows = db
      .prepare(
        "SELECT * FROM whitelist_applications WHERE status = ? ORDER BY created_at DESC"
      )
      .all(status) as unknown as DbWhitelistApp[];
  } else {
    rows = db
      .prepare("SELECT * FROM whitelist_applications ORDER BY created_at DESC")
      .all() as unknown as DbWhitelistApp[];
  }

  if (q) {
    rows = rows.filter(
      (r) =>
        r.discord_username.toLowerCase().includes(q) ||
        r.character_name.toLowerCase().includes(q) ||
        r.user_discord_id.includes(q)
    );
  }

  return NextResponse.json({ applications: rows });
}
