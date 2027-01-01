import { SlashCommandBuilder } from "discord.js";

export function buildCommands() {
  return [
    new SlashCommandBuilder()
      .setName("staff")
      .setDescription("Manage Cruellife website Staff Panel access & Discord roles")
      .addSubcommand((sub) =>
        sub
          .setName("add")
          .setDescription("Grant a member Staff Panel access (and matching Discord role if configured)")
          .addUserOption((opt) =>
            opt.setName("user").setDescription("Discord member").setRequired(true)
          )
          .addStringOption((opt) =>
            opt
              .setName("tier")
              .setDescription("Access level on the website Staff Panel")
              .setRequired(true)
              .addChoices(
                { name: "Admin (full access & settings)", value: "admin" },
                { name: "Moderator (reviews, bans, news)", value: "moderator" },
                { name: "Staff / Helper (reviews)", value: "staff" }
              )
          )
      )
      .addSubcommand((sub) =>
        sub
          .setName("remove")
          .setDescription("Revoke a member's Staff Panel access")
          .addUserOption((opt) =>
            opt.setName("user").setDescription("Discord member").setRequired(true)
          )
      )
      .addSubcommand((sub) =>
        sub
          .setName("list")
          .setDescription("List everyone who currently has Staff Panel access")
      )
      .addSubcommand((sub) =>
        sub
          .setName("sync")
          .setDescription("Re-sync Discord roles to the website database")
          .addUserOption((opt) =>
            opt
              .setName("user")
              .setDescription("Optional single member (omit to sync everyone)")
              .setRequired(false)
          )
      ),

    new SlashCommandBuilder()
      .setName("whitelist")
      .setDescription("Review Cruellife Roleplay whitelist applications")
      .addSubcommand((sub) =>
        sub
          .setName("pending")
          .setDescription("List pending whitelist applications")
      )
      .addSubcommand((sub) =>
        sub
          .setName("info")
          .setDescription("View full details of a whitelist application")
          .addStringOption((opt) =>
            opt.setName("id").setDescription("Application ID (e.g. wl_...)").setRequired(true)
          )
      )
      .addSubcommand((sub) =>
        sub
          .setName("approve")
          .setDescription("Approve a whitelist application and assign the Whitelisted role")
          .addStringOption((opt) =>
            opt.setName("id").setDescription("Application ID (e.g. wl_...)").setRequired(true)
          )
          .addStringOption((opt) =>
            opt.setName("note").setDescription("Optional welcome note").setRequired(false)
          )
      )
      .addSubcommand((sub) =>
        sub
          .setName("reject")
          .setDescription("Reject a whitelist application with staff feedback")
          .addStringOption((opt) =>
            opt.setName("id").setDescription("Application ID (e.g. wl_...)").setRequired(true)
          )
          .addStringOption((opt) =>
            opt.setName("note").setDescription("Reason / feedback shown on the website").setRequired(true)
          )
      ),

    new SlashCommandBuilder()
      .setName("faction")
      .setDescription("Review Cruellife faction applications & assign faction Discord roles")
      .addSubcommand((sub) =>
        sub
          .setName("pending")
          .setDescription("List pending faction applications")
      )
      .addSubcommand((sub) =>
        sub
          .setName("info")
          .setDescription("View full details of a faction application")
          .addStringOption((opt) =>
            opt.setName("id").setDescription("Application ID (e.g. fac_...)").setRequired(true)
          )
      )
      .addSubcommand((sub) =>
        sub
          .setName("approve")
          .setDescription("Approve a faction application and assign its Discord role")
          .addStringOption((opt) =>
            opt.setName("id").setDescription("Application ID (e.g. fac_...)").setRequired(true)
          )
          .addStringOption((opt) =>
            opt.setName("note").setDescription("Optional welcome note").setRequired(false)
          )
      )
      .addSubcommand((sub) =>
        sub
          .setName("reject")
          .setDescription("Reject a faction application with feedback")
          .addStringOption((opt) =>
            opt.setName("id").setDescription("Application ID (e.g. fac_...)").setRequired(true)
          )
          .addStringOption((opt) =>
            opt.setName("note").setDescription("Reason / feedback").setRequired(true)
          )
      ),

    new SlashCommandBuilder()
      .setName("server")
      .setDescription("Control the live website server status banner")
      .addSubcommand((sub) =>
        sub
          .setName("status")
          .setDescription("Set the server status displayed on the website")
          .addStringOption((opt) =>
            opt
              .setName("state")
              .setDescription("Current server status")
              .setRequired(true)
              .addChoices(
                { name: "Online", value: "online" },
                { name: "Maintenance", value: "maintenance" },
                { name: "Restarting", value: "restarting" },
                { name: "Offline", value: "offline" }
              )
          )
          .addStringOption((opt) =>
            opt.setName("message").setDescription("Optional banner message (FR/EN)").setRequired(false)
          )
      ),
  ].map((cmd) => cmd.toJSON());
}
