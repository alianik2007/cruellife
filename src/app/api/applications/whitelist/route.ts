import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import {
  getDb,
  getServerSettings,
  newId,
  type DbWhitelistApp,
} from "@/lib/db";
import { ensureAndPostWhitelistRoom, sendDiscordWebhook } from "@/lib/discord";

const whitelistSchema = z.object({
  characterName: z.string().trim().min(3).max(80),
  characterAge: z.coerce.number().int().min(16).max(95),
  rpExperience: z.enum(["beginner", "intermediate", "experienced", "veteran"]),
  rpPath: z.enum(["legal", "illegal"]).default("legal"),
  backstory: z.string().trim().min(40).max(2500),
  scenarioRdmVdm: z.string().trim().min(15).max(1000),
  scenarioFearRp: z.string().trim().min(15).max(1000),
  scenarioMetagaming: z.string().trim().min(15).max(1000),
  scenarioNlr: z.string().trim().min(15).max(1000),
  motivation: z.string().trim().min(20).max(1200),
  referral: z.string().trim().max(120).optional().default(""),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const applications = db
    .prepare(
      "SELECT * FROM whitelist_applications WHERE user_discord_id = ? ORDER BY created_at DESC"
    )
    .all(user.discordId) as unknown as DbWhitelistApp[];

  return NextResponse.json({ applications });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = getServerSettings();
  if (!settings.whitelist_open) {
    return NextResponse.json(
      { error: "Whitelist applications are currently closed." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = whitelistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const db = getDb();
  const existingPending = db
    .prepare(
      "SELECT id FROM whitelist_applications WHERE user_discord_id = ? AND status = 'pending' LIMIT 1"
    )
    .get(user.discordId);

  if (existingPending) {
    return NextResponse.json(
      { error: "You already have a pending whitelist application." },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  const id = newId("wl_");
  const d = parsed.data;

  db.prepare(`
    INSERT INTO whitelist_applications (
      id, user_discord_id, discord_username, discord_avatar,
      character_name, character_age, rp_experience, rp_path, backstory,
      scenario_rdm_vdm, scenario_fearrp, scenario_metagaming, scenario_nlr,
      motivation, referral, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
  `).run(
    id,
    user.discordId,
    user.username,
    user.avatar,
    d.characterName,
    d.characterAge,
    d.rpExperience,
    d.rpPath,
    d.backstory,
    d.scenarioRdmVdm,
    d.scenarioFearRp,
    d.scenarioMetagaming,
    d.scenarioNlr,
    d.motivation,
    d.referral || null,
    now,
    now
  );

  // Create private Discord whitelist room in DISCORD_WHITELIST_CATEGORY_ID
  const roomRes = await ensureAndPostWhitelistRoom({
    discordUserId: user.discordId,
    discordUsername: user.username,
    content: `<@${user.discordId}>`,
    embed: {
      title: "New Whitelist Application — Pending Review",
      color: 0xeab308,
      fields: [
        { name: "Character", value: `${d.characterName} (${d.characterAge})`, inline: true },
        { name: "RP Path", value: d.rpPath.toUpperCase(), inline: true },
        { name: "Experience", value: d.rpExperience, inline: true },
        { name: "Motivation", value: d.motivation.slice(0, 400) },
      ],
      footer: { text: `Application ID: ${id}` },
    },
  });
  if (roomRes.channelId) {
    db.prepare(
      "UPDATE whitelist_applications SET discord_channel_id = ? WHERE id = ?"
    ).run(roomRes.channelId, id);
  }

  // Fire-and-forget Discord webhook notification
  void sendDiscordWebhook(process.env.DISCORD_WEBHOOK_APPLICATIONS, {
    title: "New Whitelist Application",
    color: 0xf59e0b,
    fields: [
      { name: "Discord", value: `${user.username} (${user.discordId})`, inline: true },
      { name: "Character", value: `${d.characterName} (${d.characterAge})`, inline: true },
      { name: "RP Path", value: d.rpPath.toUpperCase(), inline: true },
      { name: "Experience", value: d.rpExperience, inline: true },
      { name: "Motivation", value: d.motivation.slice(0, 300) },
    ],
    footer: { text: `Application ID: ${id}` },
  });

  const created = db
    .prepare("SELECT * FROM whitelist_applications WHERE id = ?")
    .get(id) as unknown as DbWhitelistApp;

  return NextResponse.json({ application: created }, { status: 201 });
}
