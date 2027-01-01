import path from "node:path";
import dotenv from "dotenv";
import {
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  MessageFlags,
  PermissionsBitField,
  REST,
  Routes,
} from "discord.js";
import { buildCommands } from "./commands.mjs";
import {
  db,
  newId,
  parseCsv,
  resolveEffectiveTier,
  syncMemberRecord,
  writeAuditLog,
} from "./db.mjs";

// Load .env.local first (same as Next.js)
dotenv.config({ path: path.join(process.cwd(), ".env.local") });
dotenv.config({ path: path.join(process.cwd(), ".env") });

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN?.trim();
const CLIENT_ID = process.env.DISCORD_CLIENT_ID?.trim();
const GUILD_ID = process.env.DISCORD_GUILD_ID?.trim();
const WHITELISTED_ROLE_ID = process.env.DISCORD_WHITELISTED_ROLE_ID?.trim();
const WHITELIST_CATEGORY_ID = process.env.DISCORD_WHITELIST_CATEGORY_ID?.trim();
const PORTAL_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3000"
).replace(/\/$/, "");

if (!BOT_TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error(`
[Cruellife Bot] Configuration incomplete!
Fill these values in .env.local before starting the bot:
  - DISCORD_CLIENT_ID   (from Discord Developer Portal → General Info)
  - DISCORD_BOT_TOKEN   (from Discord Developer Portal → Bot → Reset Token)
  - DISCORD_GUILD_ID    (Right-click your Discord server → Copy Server ID)

See bot/README.md for the full step-by-step setup guide.
`);
  process.exit(1);
}

const ROLE_IDS_BY_TIER = {
  admin: parseCsv(process.env.DISCORD_ADMIN_ROLE_IDS),
  moderator: parseCsv(process.env.DISCORD_MODERATOR_ROLE_IDS),
  staff: parseCsv(process.env.DISCORD_STAFF_ROLE_IDS),
};

const ALL_MANAGED_STAFF_ROLES = [
  ...new Set([
    ...ROLE_IDS_BY_TIER.admin,
    ...ROLE_IDS_BY_TIER.moderator,
    ...ROLE_IDS_BY_TIER.staff,
  ]),
];

function getCallerTier(interaction) {
  const member = interaction.member;
  const roleIds = member?.roles?.cache
    ? [...member.roles.cache.keys()]
    : Array.isArray(member?.roles)
      ? member.roles
      : [];

  // Discord Server Administrators always count as Admin
  if (member?.permissions?.has?.(PermissionsBitField.Flags.Administrator)) {
    return "admin";
  }
  return resolveEffectiveTier(interaction.user.id, roleIds);
}

async function sendStaffLogWebhook(embed) {
  const url = process.env.DISCORD_WEBHOOK_STAFF_LOG?.trim();
  if (!url || !url.startsWith("https://discord.com/api/webhooks/")) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed.toJSON()] }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.error("[Cruellife Bot] webhook error:", err.message);
  }
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

client.once("ready", async (c) => {
  console.log(`[Cruellife Bot] Logged in as ${c.user.tag}`);

  // Auto-register guild slash commands for instant availability
  try {
    const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);
    const cmds = buildCommands();
    await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
      body: cmds,
    });
    console.log(`[Cruellife Bot] Synced ${cmds.length} slash commands to guild ${GUILD_ID}`);
  } catch (err) {
    console.error("[Cruellife Bot] Failed to register slash commands:", err);
  }

  // Initial sync of guild members' staff roles into the website DB
  try {
    const guild = await client.guilds.fetch(GUILD_ID);
    const members = await guild.members.fetch();
    let staffCount = 0;
    for (const member of members.values()) {
      if (member.user.bot) continue;
      const roles = [...member.roles.cache.keys()];
      const { effectiveTier } = syncMemberRecord({
        discordId: member.id,
        username: member.user.username,
        globalName: member.user.globalName,
        avatar: member.user.avatar,
        roles,
      });
      if (effectiveTier) staffCount++;
    }
    console.log(
      `[Cruellife Bot] Synced ${members.size} members (${staffCount} with website Staff access).`
    );
  } catch (err) {
    console.warn(
      "[Cruellife Bot] Member sync skipped (enable Server Members Intent in Developer Portal):",
      err.message
    );
  }
});

// Live automatic sync whenever a member's Discord roles change
client.on("guildMemberUpdate", async (_oldMember, newMember) => {
  if (newMember.guild.id !== GUILD_ID || newMember.user.bot) return;
  const roles = [...newMember.roles.cache.keys()];
  const { previousTier, effectiveTier } = syncMemberRecord({
    discordId: newMember.id,
    username: newMember.user.username,
    globalName: newMember.user.globalName,
    avatar: newMember.user.avatar,
    roles,
  });

  if (previousTier !== effectiveTier) {
    writeAuditLog({
      actorId: "bot",
      actorName: "Cruellife Bot",
      actorTier: "system",
      action: "staff.role_sync",
      targetType: "user",
      targetId: newMember.id,
      details: `${newMember.user.username}: ${previousTier || "player"} → ${effectiveTier || "player"}`,
    });

    const embed = new EmbedBuilder()
      .setTitle("Staff Role Synced")
      .setColor(effectiveTier ? 0x16a34a : 0xdc2626)
      .setDescription(
        `<@${newMember.id}> (**${newMember.user.username}**)\n\`${previousTier || "player"}\` → \`${effectiveTier || "player"}\``
      )
      .setTimestamp();
    void sendStaffLogWebhook(embed);
  }
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const callerTier = getCallerTier(interaction);
  const sub = interaction.options.getSubcommand();

  try {
    // ================= /staff =================
    if (interaction.commandName === "staff") {
      if (sub === "list") {
        if (!callerTier) {
          return interaction.reply({
            content: "You need Staff access to view the staff roster.",
            flags: MessageFlags.Ephemeral,
          });
        }
        const rows = db
          .prepare(
            "SELECT discord_id, username, staff_tier FROM users WHERE staff_tier IS NOT NULL ORDER BY staff_tier, username"
          )
          .all();

        const adminEnvIds = parseCsv(process.env.DISCORD_ADMIN_USER_IDS);
        const byId = new Map(rows.map((r) => [r.discord_id, r]));
        for (const id of adminEnvIds) {
          if (!byId.has(id)) {
            byId.set(id, {
              discord_id: id,
              username: "Configured Admin",
              staff_tier: "admin",
            });
          }
        }

        const list = [...byId.values()];
        const lines = list.map(
          (r) => `• <@${r.discord_id}> — **${r.staff_tier.toUpperCase()}** (\`${r.discord_id}\`)`
        );

      const embed = new EmbedBuilder()
          .setTitle("Cruellife Roleplay — Website Staff Access")
          .setColor(0xeab308)
          .setDescription(lines.length ? lines.join("\n") : "No staff configured yet.")
          .setFooter({ text: `Staff Panel: ${PORTAL_URL}/fr/staff` })
          .setTimestamp();

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      }

      // Admin-only subcommands
      if (callerTier !== "admin") {
        return interaction.reply({
          content: "Only **Admins** can manage website staff access.",
          flags: MessageFlags.Ephemeral,
        });
      }

      if (sub === "add") {
        const targetUser = interaction.options.getUser("user", true);
        const tier = interaction.options.getString("tier", true);
        const now = new Date().toISOString();

        // Store persistent grant in SQLite so website immediately recognizes it
        db.prepare(`
          INSERT INTO staff_grants (discord_id, staff_tier, granted_by_id, granted_by_name, created_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(discord_id) DO UPDATE SET
            staff_tier = excluded.staff_tier,
            granted_by_id = excluded.granted_by_id,
            granted_by_name = excluded.granted_by_name,
            created_at = excluded.created_at
        `).run(targetUser.id, tier, interaction.user.id, interaction.user.username, now);

        // Fetch guild member & optionally assign mapped Discord role
        let roleNote = "";
        let memberRoles = [];
        try {
          const member = await interaction.guild.members.fetch(targetUser.id);
          memberRoles = [...member.roles.cache.keys()];
          const targetRoleId = ROLE_IDS_BY_TIER[tier]?.[0];
          if (targetRoleId) {
            await member.roles.add(targetRoleId, `Granted ${tier} via Cruellife Bot`);
            memberRoles.push(targetRoleId);
            roleNote = `\nDiscord role <@&${targetRoleId}> assigned.`;
          }
        } catch (err) {
          roleNote = `\n*(Could not assign Discord role automatically: ${err.message})*`;
        }

        syncMemberRecord({
          discordId: targetUser.id,
          username: targetUser.username,
          globalName: targetUser.globalName,
          avatar: targetUser.avatar,
          roles: memberRoles,
        });

        writeAuditLog({
          actorId: interaction.user.id,
          actorName: interaction.user.username,
          actorTier: "admin",
          action: "staff.grant",
          targetType: "user",
          targetId: targetUser.id,
          details: `Granted ${tier} access to ${targetUser.username}`,
        });

      const embed = new EmbedBuilder()
          .setTitle("Staff Access Granted")
          .setColor(0x16a34a)
          .setDescription(
            `<@${targetUser.id}> now has **${tier.toUpperCase()}** access to the Cruellife Staff Panel.${roleNote}\n\nPanel: ${PORTAL_URL}/fr/staff`
          )
          .setTimestamp();

        void sendStaffLogWebhook(embed);
        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      }

      if (sub === "remove") {
        const targetUser = interaction.options.getUser("user", true);
        db.prepare("DELETE FROM staff_grants WHERE discord_id = ?").run(targetUser.id);

        let roleNote = "";
        let memberRoles = [];
        try {
          const member = await interaction.guild.members.fetch(targetUser.id);
          const toRemove = ALL_MANAGED_STAFF_ROLES.filter((id) =>
            member.roles.cache.has(id)
          );
          if (toRemove.length > 0) {
            await member.roles.remove(toRemove, "Revoked via Cruellife Bot");
            roleNote = `\nRemoved ${toRemove.length} staff Discord role(s).`;
          }
          memberRoles = [...member.roles.cache.keys()].filter(
            (id) => !toRemove.includes(id)
          );
        } catch (err) {
          roleNote = `\n*(Could not remove Discord roles: ${err.message})*`;
        }

        const { effectiveTier } = syncMemberRecord({
          discordId: targetUser.id,
          username: targetUser.username,
          globalName: targetUser.globalName,
          avatar: targetUser.avatar,
          roles: memberRoles,
        });

        writeAuditLog({
          actorId: interaction.user.id,
          actorName: interaction.user.username,
          actorTier: "admin",
          action: "staff.revoke",
          targetType: "user",
          targetId: targetUser.id,
          details: `Revoked website staff grant from ${targetUser.username} (remaining tier: ${effectiveTier || "none"})`,
        });

        const warning = effectiveTier
          ? `\n*(Note: still has **${effectiveTier}** via \`DISCORD_ADMIN_USER_IDS\` or another role in .env.local)*`
          : "";

      const embed = new EmbedBuilder()
          .setTitle("Staff Access Revoked")
          .setColor(0xdc2626)
          .setDescription(
            `Removed website staff grant from <@${targetUser.id}>.${roleNote}${warning}`
          )
          .setTimestamp();

        void sendStaffLogWebhook(embed);
        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      }

      if (sub === "sync") {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const single = interaction.options.getUser("user");
        if (single) {
          const member = await interaction.guild.members.fetch(single.id);
          const { effectiveTier } = syncMemberRecord({
            discordId: member.id,
            username: member.user.username,
            globalName: member.user.globalName,
            avatar: member.user.avatar,
            roles: [...member.roles.cache.keys()],
          });
          return interaction.editReply(
            `Synced <@${single.id}> → website tier: **${effectiveTier || "player"}**`
          );
        }

        const members = await interaction.guild.members.fetch();
        let staffCount = 0;
        for (const member of members.values()) {
          if (member.user.bot) continue;
          const { effectiveTier } = syncMemberRecord({
            discordId: member.id,
            username: member.user.username,
            globalName: member.user.globalName,
            avatar: member.user.avatar,
            roles: [...member.roles.cache.keys()],
          });
          if (effectiveTier) staffCount++;
        }
        return interaction.editReply(
          `Synced **${members.size}** members (**${staffCount}** with website Staff access).`
        );
      }
    }

    // ================= /whitelist =================
    if (interaction.commandName === "whitelist") {
      if (!callerTier) {
        return interaction.reply({
          content: "You don't have Staff access to review whitelist applications.",
          flags: MessageFlags.Ephemeral,
        });
      }

      if (sub === "pending") {
        const rows = db
          .prepare(
            "SELECT id, discord_username, character_name, character_age, rp_experience, created_at FROM whitelist_applications WHERE status = 'pending' ORDER BY created_at ASC LIMIT 15"
          )
          .all();

      const embed = new EmbedBuilder()
          .setTitle(`Pending Whitelist Applications (${rows.length})`)
          .setColor(0xeab308)
          .setDescription(
            rows.length
              ? rows
                  .map(
                    (r) =>
                      `• \`${r.id}\` — **${r.character_name}** (${r.character_age}) • ${r.discord_username} (${r.rp_experience})`
                  )
                  .join("\n")
              : "All caught up! No pending applications."
          )
          .setFooter({ text: `Use /whitelist info <id> or visit ${PORTAL_URL}/fr/staff` });

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      }

      const appId = interaction.options.getString("id", true).trim();
      const app = db
        .prepare("SELECT * FROM whitelist_applications WHERE id = ?")
        .get(appId);

      if (!app) {
        return interaction.reply({
          content: `Application \`${appId}\` not found.`,
          flags: MessageFlags.Ephemeral,
        });
      }

      if (sub === "info") {
      const embed = new EmbedBuilder()
          .setTitle(`${app.character_name} (${app.character_age})`)
          .setColor(app.status === "approved" ? 0x16a34a : app.status === "rejected" ? 0xdc2626 : 0xeab308)
          .addFields(
            { name: "ID", value: `\`${app.id}\``, inline: true },
            { name: "Discord", value: `<@${app.user_discord_id}> (${app.discord_username})`, inline: true },
            { name: "Status", value: app.status.toUpperCase(), inline: true },
            { name: "RP Path", value: String(app.rp_path || "legal").toUpperCase(), inline: true },
            { name: "Backstory", value: String(app.backstory).slice(0, 1000) },
            { name: "RDM / VDM", value: String(app.scenario_rdm_vdm).slice(0, 500), inline: true },
            { name: "Fear RP", value: String(app.scenario_fearrp).slice(0, 500), inline: true },
            { name: "MetaGaming", value: String(app.scenario_metagaming).slice(0, 500), inline: true },
            { name: "NLR", value: String(app.scenario_nlr).slice(0, 500), inline: true }
          );
        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      }

      const status = sub === "approve" ? "approved" : "rejected";
      const note = interaction.options.getString("note") || "";
      const now = new Date().toISOString();

      db.prepare(`
        UPDATE whitelist_applications
        SET status = ?, staff_note = ?, reviewed_by_id = ?, reviewed_by_name = ?, reviewed_at = ?, updated_at = ?
        WHERE id = ?
      `).run(
        status,
        note || null,
        interaction.user.id,
        interaction.user.username,
        now,
        now,
        app.id
      );

      let roleMsg = "";
      if (status === "approved") {
        db.prepare("UPDATE users SET whitelisted = 1 WHERE discord_id = ?").run(
          app.user_discord_id
        );
        try {
          const member = await interaction.guild.members.fetch(app.user_discord_id);
          if (WHITELISTED_ROLE_ID) {
            await member.roles.add(WHITELISTED_ROLE_ID, "Cruellife Whitelist Approved");
            roleMsg += `\nAssigned <@&${WHITELISTED_ROLE_ID}>!`;
          }
          const rpPath = app.rp_path === "illegal" ? "illegal" : "legal";
          const pathEnvKey =
            rpPath === "illegal"
              ? "DISCORD_ILLEGAL_ROLE_ID"
              : "DISCORD_LEGAL_ROLE_ID";
          let pathRoleId = process.env[pathEnvKey]?.trim() || "";
          if (!pathRoleId) {
            const roles = await interaction.guild.roles.fetch();
            const matched = roles.find(
              (r) => r.name.trim().toLowerCase() === rpPath
            );
            if (matched) pathRoleId = matched.id;
          }
          if (pathRoleId) {
            await member.roles.add(
              pathRoleId,
              `Cruellife Whitelist RP Path (${rpPath.toUpperCase()})`
            );
            roleMsg += `\nAssigned <@&${pathRoleId}> (${rpPath.toUpperCase()})!`;
          }
        } catch (err) {
          roleMsg += `\n*(Could not assign Discord role(s): ${err.message})*`;
        }
      } else {
        db.prepare("UPDATE users SET whitelisted = 0 WHERE discord_id = ?").run(
          app.user_discord_id
        );
        try {
          const member = await interaction.guild.members.fetch(app.user_discord_id);
          if (WHITELISTED_ROLE_ID && member.roles.cache.has(WHITELISTED_ROLE_ID)) {
            await member.roles.remove(WHITELISTED_ROLE_ID, "Cruellife Whitelist Rejected");
            roleMsg += `\nRemoved <@&${WHITELISTED_ROLE_ID}>.`;
          }
          const rpPath = app.rp_path === "illegal" ? "illegal" : "legal";
          const pathEnvKey =
            rpPath === "illegal"
              ? "DISCORD_ILLEGAL_ROLE_ID"
              : "DISCORD_LEGAL_ROLE_ID";
          let pathRoleId = process.env[pathEnvKey]?.trim() || "";
          if (!pathRoleId) {
            const roles = await interaction.guild.roles.fetch();
            const matched = roles.find(
              (r) => r.name.trim().toLowerCase() === rpPath
            );
            if (matched) pathRoleId = matched.id;
          }
          if (pathRoleId && member.roles.cache.has(pathRoleId)) {
            await member.roles.remove(
              pathRoleId,
              `Cruellife Whitelist RP Path (${rpPath.toUpperCase()}) Rejected`
            );
            roleMsg += `\nRemoved <@&${pathRoleId}>.`;
          }
        } catch (err) {
          roleMsg += `\n*(Could not remove Discord role(s): ${err.message})*`;
        }
      }

      writeAuditLog({
        actorId: interaction.user.id,
        actorName: interaction.user.username,
        actorTier: callerTier,
        action: `whitelist.${status}`,
        targetType: "whitelist_application",
        targetId: app.id,
        details: `${app.discord_username} (${app.character_name}) → ${status} via Discord Bot`,
      });

      // Notify applicant via DM (best effort)
      try {
        const applicant = await client.users.fetch(app.user_discord_id);
        await applicant.send(
          status === "approved"
            ? `Congratulations! Your **Cruellife Roleplay** whitelist for **${app.character_name}** has been **APPROVED**!${note ? `\nStaff note: ${note}` : ""}\nConnect: \`connect 88.214.57.201:30120\``
            : `Your **Cruellife Roleplay** whitelist for **${app.character_name}** was **rejected**.${note ? `\nStaff feedback: ${note}` : ""}\nYou can reapply at ${PORTAL_URL}/fr/join`
        );
      } catch {
        // User has DMs closed
      }

      // Post status embed into the applicant's private room in DISCORD_WHITELIST_CATEGORY_ID
      if (WHITELIST_CATEGORY_ID) {
        try {
          let roomChannel = app.discord_channel_id
            ? await interaction.guild.channels
                .fetch(app.discord_channel_id)
                .catch(() => null)
            : null;

          if (!roomChannel) {
            const safeName = `wl-${String(app.discord_username)
              .toLowerCase()
              .replace(/[^a-z0-9-_]/g, "-")
              .replace(/-+/g, "-")
              .replace(/^-|-$/g, "")
              .slice(0, 60) || "player"}`;
            const overwrites = [
              {
                id: interaction.guild.id,
                deny: [PermissionsBitField.Flags.ViewChannel],
              },
              {
                id: app.user_discord_id,
                allow: [
                  PermissionsBitField.Flags.ViewChannel,
                  PermissionsBitField.Flags.SendMessages,
                  PermissionsBitField.Flags.ReadMessageHistory,
                ],
              },
              {
                id: CLIENT_ID,
                allow: [
                  PermissionsBitField.Flags.ViewChannel,
                  PermissionsBitField.Flags.SendMessages,
                  PermissionsBitField.Flags.ReadMessageHistory,
                ],
              },
              ...ALL_MANAGED_STAFF_ROLES.map((rId) => ({
                id: rId,
                allow: [
                  PermissionsBitField.Flags.ViewChannel,
                  PermissionsBitField.Flags.SendMessages,
                  PermissionsBitField.Flags.ReadMessageHistory,
                ],
              })),
            ];
            roomChannel = await interaction.guild.channels.create({
              name: safeName,
              type: ChannelType.GuildText,
              parent: WHITELIST_CATEGORY_ID,
              topic: `Cruellife Roleplay Whitelist — ${app.discord_username} (${app.user_discord_id})`,
              permissionOverwrites: overwrites,
              reason: `Cruellife Whitelist room for ${app.discord_username}`,
            });
            db.prepare(
              "UPDATE whitelist_applications SET discord_channel_id = ? WHERE id = ?"
            ).run(roomChannel.id, app.id);
          }

          const roomEmbed = new EmbedBuilder()
            .setTitle(`Whitelist ${status.toUpperCase()} — ${app.character_name}`)
            .setColor(status === "approved" ? 0x16a34a : 0xdc2626)
            .setDescription(
              status === "approved"
                ? `Félicitations ! Votre candidature Whitelist est **APPROUVÉE**.\nConnect FiveM: \`connect 88.214.57.201:30120\``
                : `Votre candidature Whitelist pour **${app.character_name}** a été **refusée**.`
            )
            .addFields(
              { name: "Staff", value: `<@${interaction.user.id}>`, inline: true },
              { name: "RP Path", value: String(app.rp_path || "legal").toUpperCase(), inline: true },
              ...(note ? [{ name: "Note du Staff", value: note.slice(0, 600) }] : [])
            )
            .setFooter({ text: `App ID: ${app.id}` })
            .setTimestamp();

          await roomChannel.send({
            content: `<@${app.user_discord_id}>`,
            embeds: [roomEmbed],
          });
        } catch (roomErr) {
          roleMsg += `\n*(Could not post to whitelist room: ${roomErr.message})*`;
        }
      }

      const embed = new EmbedBuilder()
        .setTitle(`Whitelist ${status.toUpperCase()} — ${app.character_name}`)
        .setColor(status === "approved" ? 0x16a34a : 0xdc2626)
        .setDescription(
          `Applicant: <@${app.user_discord_id}> (${app.discord_username})\nReviewed by: <@${interaction.user.id}>${note ? `\nNote: ${note}` : ""}${roleMsg}`
        )
        .setTimestamp();

      void sendStaffLogWebhook(embed);
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    // ================= /faction =================
    if (interaction.commandName === "faction") {
      if (!callerTier) {
        return interaction.reply({
          content: "You don't have Staff access to review faction applications.",
          flags: MessageFlags.Ephemeral,
        });
      }

      if (sub === "pending") {
        const rows = db
          .prepare(
            "SELECT id, faction_slug, discord_username, character_name, created_at FROM faction_applications WHERE status = 'pending' ORDER BY created_at ASC LIMIT 15"
          )
          .all();

      const embed = new EmbedBuilder()
          .setTitle(`Pending Faction Applications (${rows.length})`)
          .setColor(0xeab308)
          .setDescription(
            rows.length
              ? rows
                  .map(
                    (r) =>
                      `• \`${r.id}\` — **[${String(r.faction_slug).toUpperCase()}]** **${r.character_name}** (${r.discord_username})`
                  )
                  .join("\n")
              : "All caught up! No pending faction applications."
          )
          .setFooter({ text: `Use /faction info <id> or visit ${PORTAL_URL}/fr/staff` });

        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      }

      const appId = interaction.options.getString("id", true).trim();
      const app = db
        .prepare("SELECT * FROM faction_applications WHERE id = ?")
        .get(appId);

      if (!app) {
        return interaction.reply({
          content: `Faction application \`${appId}\` not found.`,
          flags: MessageFlags.Ephemeral,
        });
      }

      if (sub === "info") {
      const embed = new EmbedBuilder()
          .setTitle(`[${String(app.faction_slug).toUpperCase()}] ${app.character_name}`)
          .setColor(app.status === "approved" ? 0x16a34a : app.status === "rejected" ? 0xdc2626 : 0xeab308)
          .addFields(
            { name: "ID", value: `\`${app.id}\``, inline: true },
            { name: "Discord", value: `<@${app.user_discord_id}> (${app.discord_username})`, inline: true },
            { name: "Status", value: app.status.toUpperCase(), inline: true },
            { name: "RP Path", value: String(app.rp_path || "legal").toUpperCase(), inline: true },
            { name: "Experience", value: String(app.experience).slice(0, 1000) },
            { name: "Motivation", value: String(app.motivation).slice(0, 1000) },
            { name: "Availability", value: String(app.availability).slice(0, 400) }
          );
        return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      }

      const status = sub === "approve" ? "approved" : "rejected";
      const note = interaction.options.getString("note") || "";
      const now = new Date().toISOString();

      db.prepare(`
        UPDATE faction_applications
        SET status = ?, staff_note = ?, reviewed_by_id = ?, reviewed_by_name = ?, reviewed_at = ?, updated_at = ?
        WHERE id = ?
      `).run(
        status,
        note || null,
        interaction.user.id,
        interaction.user.username,
        now,
        now,
        app.id
      );

      let roleMsg = "";
      const slugUpper = String(app.faction_slug).toUpperCase();
      const envRoleId = process.env[`DISCORD_FACTION_ROLE_${slugUpper}`]?.trim();
      try {
        const guild = interaction.guild;
        let targetRoleId = envRoleId;
        if (!targetRoleId) {
          const roles = await guild.roles.fetch();
          const matched = roles.find(
            (r) => r.name.trim().toLowerCase() === String(app.faction_slug).toLowerCase()
          );
          if (matched) targetRoleId = matched.id;
        }
        if (targetRoleId) {
          const member = await guild.members.fetch(app.user_discord_id);
          if (status === "approved") {
            await member.roles.add(
              targetRoleId,
              `Cruellife Faction (${slugUpper}) Approved`
            );
            roleMsg = `\nAssigned <@&${targetRoleId}>!`;
          } else if (member.roles.cache.has(targetRoleId)) {
            await member.roles.remove(
              targetRoleId,
              `Cruellife Faction (${slugUpper}) Rejected`
            );
            roleMsg = `\nRemoved <@&${targetRoleId}>.`;
          }
        } else if (status === "approved") {
          roleMsg = `\n*(No Discord role configured for \`DISCORD_FACTION_ROLE_${slugUpper}\` or named "${app.faction_slug}")*`;
        }
      } catch (err) {
        roleMsg = `\n*(Could not update faction role: ${err.message})*`;
      }

      writeAuditLog({
        actorId: interaction.user.id,
        actorName: interaction.user.username,
        actorTier: callerTier,
        action: `faction.${status}`,
        targetType: "faction_application",
        targetId: app.id,
        details: `${app.discord_username} [${app.faction_slug}] → ${status} via Discord Bot`,
      });

      try {
        const applicant = await client.users.fetch(app.user_discord_id);
        await applicant.send(
          status === "approved"
            ? `Congratulations! Your **${String(app.faction_slug).toUpperCase()}** application for **${app.character_name}** on **Cruellife Roleplay** has been **APPROVED**!${note ? `\nStaff note: ${note}` : ""}`
            : `Your **${String(app.faction_slug).toUpperCase()}** application for **${app.character_name}** was **rejected**.${note ? `\nStaff feedback: ${note}` : ""}`
        );
      } catch {
        // DMs closed
      }

      const embed = new EmbedBuilder()
        .setTitle(`Faction ${status.toUpperCase()} — [${String(app.faction_slug).toUpperCase()}] ${app.character_name}`)
        .setColor(status === "approved" ? 0x16a34a : 0xdc2626)
        .setDescription(
          `Applicant: <@${app.user_discord_id}> (${app.discord_username})\nReviewed by: <@${interaction.user.id}>${note ? `\nNote: ${note}` : ""}${roleMsg}`
        )
        .setTimestamp();

      void sendStaffLogWebhook(embed);
      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    // ================= /server =================
    if (interaction.commandName === "server" && sub === "status") {
      if (callerTier !== "admin") {
        return interaction.reply({
          content: "Only **Admins** can update the live server status.",
          flags: MessageFlags.Ephemeral,
        });
      }

      const state = interaction.options.getString("state", true);
      const message = interaction.options.getString("message");
      const now = new Date().toISOString();

      const upsert = db.prepare(`
        INSERT INTO server_settings (key, value, updated_at, updated_by)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
          value = excluded.value,
          updated_at = excluded.updated_at,
          updated_by = excluded.updated_by
      `);

      upsert.run("server_status", state, now, interaction.user.username);
      if (message !== null && message !== undefined) {
        upsert.run("status_message_fr", message, now, interaction.user.username);
        upsert.run("status_message_en", message, now, interaction.user.username);
      }

      writeAuditLog({
        actorId: interaction.user.id,
        actorName: interaction.user.username,
        actorTier: "admin",
        action: "settings.status",
        targetType: "server_settings",
        targetId: "server_status",
        details: `Set status=${state}${message ? ` | ${message}` : ""}`,
      });

      return interaction.reply({
        content: `Website status updated to **${state.toUpperCase()}**${message ? ` — "${message}"` : ""}.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  } catch (err) {
    console.error("[Cruellife Bot] command error:", err);
    const msg = "Something went wrong executing that command.";
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(msg).catch(() => {});
    } else {
      await interaction.reply({ content: msg, flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
});

async function startBot() {
  try {
    await client.login(BOT_TOKEN);
  } catch (err) {
    if (String(err?.message || err).includes("disallowed intents")) {
      console.warn(
        "[Cruellife Bot] Server Members Intent is not enabled in Discord Developer Portal; starting with Guilds intent only (slash commands & /staff add/remove still work!)."
      );
      const fallbackClient = new Client({
        intents: [GatewayIntentBits.Guilds],
      });
      fallbackClient.once("ready", async (c) => {
        console.log(`[Cruellife Bot] Logged in as ${c.user.tag} (Guilds-only mode)`);
        try {
          const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);
          const cmds = buildCommands();
          await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
            body: cmds,
          });
          console.log(`[Cruellife Bot] Synced ${cmds.length} slash commands to guild ${GUILD_ID}`);
        } catch (regErr) {
          console.error("[Cruellife Bot] Failed to register slash commands:", regErr);
        }
      });
      for (const listener of client.listeners("interactionCreate")) {
        fallbackClient.on("interactionCreate", listener);
      }
      await fallbackClient.login(BOT_TOKEN);
      return;
    }
    throw err;
  }
}

startBot();
