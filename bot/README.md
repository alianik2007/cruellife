# Cruellife Roleplay — Linked Discord Bot

This bot runs alongside your website and shares the same SQLite database (`data/portal.db`) to keep Discord roles and Website Staff Panel access synced in real time.

## What It Does
- **Live role sync (`guildMemberUpdate`)**: Giving or removing a configured Discord Staff/Mod/Admin role immediately updates the member's access on `/fr/staff` and `/en/staff`.
- **Slash Commands**:
  - `/staff add @user <admin|moderator|staff>` — Grants Staff Panel access (+ assigns matching Discord role if configured in `.env.local`).
  - `/staff remove @user` — Revokes Staff Panel access (+ removes mapped Discord staff roles).
  - `/staff list` — Shows everyone who currently has Staff Panel access.
  - `/staff sync [@user]` — Re-syncs Discord roles into the website database.
  - `/whitelist pending` — Lists pending whitelist applications.
  - `/whitelist info <id>` — Shows full character story & RP quiz answers.
  - `/whitelist approve <id> [note]` — Approves application, assigns `DISCORD_WHITELISTED_ROLE_ID`, DMs the player, logs to audit log.
  - `/whitelist reject <id> <note>` — Rejects with feedback, DMs the player, logs to audit log.
  - `/server status <online|maintenance|restarting|offline> [message]` — Updates the website status banner live.

## Setup (3 Minutes)
1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) → your application → **Bot**:
   - Enable **SERVER MEMBERS INTENT** (required for live role sync!).
   - Click **Reset Token** and paste it into `DISCORD_BOT_TOKEN` in `.env.local`.
2. Under **OAuth2 → URL Generator**:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions: **Manage Roles**, **Send Messages**, **Embed Links**
   - Open the generated invite link and add the bot to your Cruellife Discord server.
   - Move the bot's role **above** your Staff & Whitelisted roles in **Server Settings → Roles**.
3. Fill in `.env.local`:
   - `DISCORD_CLIENT_ID`
   - `DISCORD_CLIENT_SECRET`
   - `DISCORD_BOT_TOKEN`
   - `DISCORD_GUILD_ID`
   - *(Optional)* `DISCORD_ADMIN_ROLE_IDS`, `DISCORD_MODERATOR_ROLE_IDS`, `DISCORD_STAFF_ROLE_IDS`, `DISCORD_WHITELISTED_ROLE_ID`
   - Your 5 Staff Discord IDs are already pre-filled in `DISCORD_ADMIN_USER_IDS`!
4. Run the bot:
   ```powershell
   npm run bot
   ```

Slash commands register automatically to your Discord server when the bot starts.
