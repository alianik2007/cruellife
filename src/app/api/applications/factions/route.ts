import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { FACTIONS } from "@/config/site";
import { getSessionUser } from "@/lib/auth";
import { getDb, newId, type DbFactionApp } from "@/lib/db";
import { sendDiscordWebhook } from "@/lib/discord";

const factionAppSchema = z.object({
  factionSlug: z.string().trim().min(2).max(40),
  characterName: z.string().trim().min(3).max(80),
  experience: z.string().trim().min(15).max(1500),
  motivation: z.string().trim().min(20).max(1500),
  availability: z.string().trim().min(5).max(400),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const applications = db
    .prepare(
      "SELECT * FROM faction_applications WHERE user_discord_id = ? ORDER BY created_at DESC"
    )
    .all(user.discordId) as unknown as DbFactionApp[];

  return NextResponse.json({ applications });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = factionAppSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const faction = FACTIONS.find((f) => f.slug === parsed.data.factionSlug);
  if (!faction) {
    return NextResponse.json({ error: "Unknown faction" }, { status: 404 });
  }
  if (!faction.open) {
    return NextResponse.json(
      { error: "Recruitment is closed for this faction." },
      { status: 403 }
    );
  }

  const db = getDb();
  const dup = db
    .prepare(
      "SELECT id FROM faction_applications WHERE user_discord_id = ? AND faction_slug = ? LIMIT 1"
    )
    .get(user.discordId, faction.slug);

  if (dup) {
    return NextResponse.json(
      { error: "You have already applied to this faction." },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  const id = newId("fac_");
  const d = parsed.data;

  db.prepare(`
    INSERT INTO faction_applications (
      id, user_discord_id, discord_username, discord_avatar,
      faction_slug, character_name, experience, motivation, availability,
      status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
  `).run(
    id,
    user.discordId,
    user.username,
    user.avatar,
    faction.slug,
    d.characterName,
    d.experience,
    d.motivation,
    d.availability,
    now,
    now
  );

  void sendDiscordWebhook(process.env.DISCORD_WEBHOOK_APPLICATIONS, {
    title: `New Faction Application — ${faction.badge}`,
    color: 0x38bdf8,
    fields: [
      { name: "Discord", value: `${user.username} (${user.discordId})`, inline: true },
      { name: "Faction", value: faction.name.en, inline: true },
      { name: "Character", value: d.characterName, inline: true },
      { name: "Availability", value: d.availability.slice(0, 200) },
    ],
    footer: { text: `Application ID: ${id}` },
  });

  const created = db
    .prepare("SELECT * FROM faction_applications WHERE id = ?")
    .get(id) as unknown as DbFactionApp;

  return NextResponse.json({ application: created }, { status: 201 });
}
