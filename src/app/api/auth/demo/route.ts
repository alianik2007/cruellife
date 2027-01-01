import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  getSessionCookieOptions,
  isDemoLoginEnabled,
  isHttpsRequest,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { upsertUser } from "@/lib/db";

const demoSchema = z.object({
  mode: z.enum(["player", "staff"]),
});

export async function POST(req: NextRequest) {
  if (!isDemoLoginEnabled()) {
    return NextResponse.json(
      { error: "Demo login is disabled" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = demoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
  }

  const isStaff = parsed.data.mode === "staff";
  const dbUser = upsertUser({
    discordId: isStaff ? "900000000000000001" : "900000000000000002",
    username: isStaff ? "demo_admin" : "demo_player",
    globalName: isStaff ? "Admin Démo" : "Alex Rivera",
    avatar: null,
    roles: isStaff ? ["demo_admin_role", "demo_staff_role"] : [],
    staffTier: isStaff ? "admin" : null,
    isDemo: true,
  });

  const token = createSessionToken({
    discordId: dbUser.discord_id,
    username: dbUser.username,
    globalName: dbUser.global_name,
    avatar: dbUser.avatar,
    staffTier: dbUser.staff_tier,
    isDemo: true,
  });

  const res = NextResponse.json({
    ok: true,
    user: {
      discordId: dbUser.discord_id,
      username: dbUser.username,
      globalName: dbUser.global_name,
      staffTier: dbUser.staff_tier,
      whitelisted: dbUser.whitelisted === 1,
      isDemo: true,
    },
  });
  res.cookies.set(
    SESSION_COOKIE_NAME,
    token,
    getSessionCookieOptions(isHttpsRequest(req))
  );
  return res;
}
