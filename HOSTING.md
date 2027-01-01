# Global Hosting Guide — Cruellife Roleplay

Your website + Discord bot share a single SQLite database (`data/portal.db`) and run together via `npm run start:all` (or the included `Dockerfile`).

---

## Option 1: 24/7 Cloud Host with Start / Stop Dashboard (Recommended: Railway or Render / VPS)

Because your project runs **both** the Next.js website and the 24/7 Discord bot (`bot/index.mjs`) with a persistent SQLite database (`data/portal.db`), **Railway** or a **Linux/Windows VPS** is the best fit (serverless hosts like Vercel cannot keep a Discord bot or local SQLite file running).

### Deploy to Railway (with Start / Stop / Restart buttons)
1. Push this folder (`rp-server-portal`) to a private GitHub repository.
2. Create a new project on [Railway](https://railway.app) → **Deploy from GitHub repo** (it will auto-detect the `Dockerfile`).
3. Add a **Volume** mounted at `/app/data` (so your whitelist applications, bans, and staff grants are saved across restarts).
4. In Railway **Variables**, copy all values from `.env.local` and update these 3 for your public URL:
   - `NEXT_PUBLIC_APP_URL=https://your-app-name.up.railway.app`
   - `DISCORD_REDIRECT_URI=https://your-app-name.up.railway.app/api/auth/discord/callback`
   - `DATABASE_PATH=/app/data/portal.db`
5. In the [Discord Developer Portal](https://discord.com/developers/applications) → **OAuth2 → General → Redirects**, add:
   `https://your-app-name.up.railway.app/api/auth/discord/callback`
6. You can **Start / Stop / Restart** the service anytime from the Railway dashboard.

---

## Option 2: Host Globally from Your Own PC / FiveM Windows Server

If you want to run it on your own machine (or your FiveM Windows VPS `88.214.57.201`) with full Start/Stop control:
1. Double-click **`start-cruellife.bat`** to start both the Website and Discord Bot, and **`stop-cruellife.bat`** to stop them anytime.
2. To give it a public `https://` URL without opening router ports, install **Cloudflare Tunnel (`cloudflared`)**:
   ```powershell
   winget install Cloudflare.cloudflared
   cloudflared tunnel --url http://127.0.0.1:3000
   ```
   *(Or bind a permanent free subdomain with a Cloudflare Tunnel token.)*
3. Update `NEXT_PUBLIC_APP_URL` and `DISCORD_REDIRECT_URI` in `.env.local` to your public `https://` URL, add that callback URL in Discord Developer Portal, and restart using `stop-cruellife.bat` → `start-cruellife.bat`.
