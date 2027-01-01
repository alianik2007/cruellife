# CruelLife — FiveM RP Server Portal (Discord-Linked Staff Panel)

A modern, bilingual (**FR / EN**) Next.js Roleplay server website featuring:
- **Home (`/[lang]`)**: Live server status & player count (via FiveM CFX API or Staff Panel fallback), announcements, features, and faction cards.
- **Join / Whitelist (`/[lang]/join`)**: Step-by-step onboarding tracker, Discord OAuth2 sign-in, full Whitelist application with RP scenario questions, live application status tracker, unlocked FiveM direct connect, and FAQ.
- **Factions (`/[lang]/factions`)**: Department showcase (LSPD, EMS, DOJ, Mechanics) with Discord-linked applications.
- **Rules & FAQ (`/[lang]/rules`)**: Searchable, categorized rulebook and FAQ accordion.
- **Staff Panel (`/[lang]/staff`)**: Role-verified dashboard backed directly by your **Discord server roles** (`admin`, `moderator`, `staff`), featuring:
  - Whitelist review queue (approve / reject / request info + optional **auto-assign Discord Whitelisted role**)
  - Faction application review queue
  - Bans & sanctions manager
  - Bilingual announcements manager
  - Server status / slots / whitelist open toggle
  - Full chronological Audit Log

---

## Quick Start (Local Demo Mode)

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). When `DISCORD_CLIENT_ID` is empty in development, **Demo Mode** lets you instantly test both **Demo Player** and **Demo Staff (Admin)** workflows backed by a real SQLite database (`data/portal.db` via Node's built-in `node:sqlite`).

---

## Customizing for Your Server

Edit [`src/config/site.ts`](src/config/site.ts) (and/or `.env.local`) to change:
- Server name, short code, and taglines (FR/EN)
- FiveM direct connect link & CFX join code
- Discord invite URL & social links
- Factions (departments, badges, descriptions, requirements)
- Rules & FAQ entries

---

## Linking Your Discord Server & Staff Access

1. Copy `.env.example` to `.env.local`:
   ```powershell
   Copy-Item .env.example .env.local
   ```
2. Go to the [Discord Developer Portal](https://discord.com/developers/applications) and create a new **Application**.
3. Under **OAuth2 → Redirects**, add:
   - Local: `http://localhost:3000/api/auth/discord/callback`
   - Production: `https://yourdomain.com/api/auth/discord/callback`
4. Copy **Client ID** and **Client Secret** into `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET`.
5. Under **Bot**:
   - Click **Reset Token** and copy it into `DISCORD_BOT_TOKEN`.
   - Invite the bot to your Discord server with the `bot` scope (plus **Manage Roles** permission if you want automatic Whitelist role assignment, and place the bot's role **above** the Whitelisted role).
6. Enable **Developer Mode** in Discord (`User Settings → Advanced → Developer Mode`), then right-click and copy IDs into `.env.local`:
   - `DISCORD_GUILD_ID`: Your Discord server ID
   - `DISCORD_ADMIN_ROLE_IDS`: Comma-separated Admin role ID(s)
   - `DISCORD_MODERATOR_ROLE_IDS`: Comma-separated Moderator role ID(s)
   - `DISCORD_STAFF_ROLE_IDS`: Comma-separated Helper/Staff role ID(s)
   - `DISCORD_WHITELISTED_ROLE_ID` *(optional)*: Role automatically granted on Whitelist approval
   - `DISCORD_ADMIN_USER_IDS` *(optional)*: Specific Discord User IDs that always have Admin access
7. *(Optional)* Create webhooks in your staff channels and paste them into `DISCORD_WEBHOOK_APPLICATIONS` and `DISCORD_WEBHOOK_STAFF_LOG`.
8. Set a strong random `SESSION_SECRET` (at least 32 chars):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
9. Set `ALLOW_DEMO_LOGIN=false` in production!

---

## Production Build

```powershell
npm run build
npm run start
```
