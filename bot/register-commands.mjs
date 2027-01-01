import path from "node:path";
import dotenv from "dotenv";
import { REST, Routes } from "discord.js";
import { buildCommands } from "./commands.mjs";

dotenv.config({ path: path.join(process.cwd(), ".env.local") });
dotenv.config({ path: path.join(process.cwd(), ".env") });

const token = process.env.DISCORD_BOT_TOKEN?.trim();
const clientId = process.env.DISCORD_CLIENT_ID?.trim();
const guildId = process.env.DISCORD_GUILD_ID?.trim();

if (!token || !clientId || !guildId) {
  console.error(
    "[Cruellife Bot] Missing DISCORD_BOT_TOKEN, DISCORD_CLIENT_ID, or DISCORD_GUILD_ID in .env.local"
  );
  process.exit(1);
}

const rest = new REST({ version: "10" }).setToken(token);
const commands = buildCommands();

console.log(`[Cruellife Bot] Registering ${commands.length} guild slash commands...`);
await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
  body: commands,
});
console.log("[Cruellife Bot] Slash commands registered successfully!");
