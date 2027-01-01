import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import {
  getServerSettings,
  setServerSetting,
  writeAuditLog,
} from "@/lib/db";

const settingsSchema = z.object({
  server_status: z.enum(["online", "maintenance", "restarting", "offline"]),
  max_players: z.coerce.number().int().min(1).max(2048),
  player_override: z.coerce.number().int().min(0).max(2048),
  whitelist_open: z.boolean(),
  status_message_fr: z.string().trim().max(300),
  status_message_en: z.string().trim().max(300),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || !user.staffTier) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ settings: getServerSettings() });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.staffTier !== "admin") {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  setServerSetting("server_status", d.server_status, user.username);
  setServerSetting("max_players", String(d.max_players), user.username);
  setServerSetting("player_override", String(d.player_override), user.username);
  setServerSetting("whitelist_open", String(d.whitelist_open), user.username);
  setServerSetting("status_message_fr", d.status_message_fr, user.username);
  setServerSetting("status_message_en", d.status_message_en, user.username);

  writeAuditLog({
    actorDiscordId: user.discordId,
    actorName: user.username,
    actorTier: user.staffTier,
    action: "settings.update",
    targetType: "server_settings",
    targetId: "global",
    details: `status=${d.server_status}, wl_open=${d.whitelist_open}, slots=${d.max_players}`,
  });

  return NextResponse.json({ settings: getServerSettings() });
}
