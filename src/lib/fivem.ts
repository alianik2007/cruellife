import { SITE_CONFIG } from "@/config/site";
import { getServerSettings, type ServerSettings } from "./db";

export interface LiveServerInfo {
  status: ServerSettings["server_status"];
  clients: number;
  maxClients: number;
  whitelistOpen: boolean;
  statusMessageFr: string;
  statusMessageEn: string;
  source: "cfx" | "panel";
  connectUrl: string;
  connectCommand: string;
  cfxCode: string;
}

let cachedCfx: { clients: number; maxClients: number; fetchedAt: number } | null =
  null;

export async function getLiveServerInfo(): Promise<LiveServerInfo> {
  const settings = getServerSettings();
  const cfxCode = SITE_CONFIG.cfxCode;
  const hasRealCfx =
    Boolean(cfxCode) && cfxCode !== "XXXXXX" && /^[a-zA-Z0-9]{4,12}$/.test(cfxCode);

  if (hasRealCfx) {
    const now = Date.now();
    if (cachedCfx && now - cachedCfx.fetchedAt < 30_000) {
      return {
        status: settings.server_status,
        clients: cachedCfx.clients,
        maxClients: cachedCfx.maxClients || settings.max_players,
        whitelistOpen: settings.whitelist_open,
        statusMessageFr: settings.status_message_fr,
        statusMessageEn: settings.status_message_en,
        source: "cfx",
        connectUrl: SITE_CONFIG.connectUrl,
        connectCommand: SITE_CONFIG.connectCommand,
        cfxCode,
      };
    }

    try {
      const res = await fetch(
        `https://servers-frontend.fivem.net/api/servers/single/${encodeURIComponent(cfxCode)}`,
        {
          headers: { "User-Agent": "CruelLifePortal/1.0" },
          signal: AbortSignal.timeout(3000),
          cache: "no-store",
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          Data?: { clients?: number; sv_maxclients?: number };
        };
        const clients = Number(json.Data?.clients ?? 0);
        const maxClients = Number(
          json.Data?.sv_maxclients ?? settings.max_players
        );
        cachedCfx = { clients, maxClients, fetchedAt: now };
        return {
          status: settings.server_status,
          clients,
          maxClients,
          whitelistOpen: settings.whitelist_open,
          statusMessageFr: settings.status_message_fr,
          statusMessageEn: settings.status_message_en,
          source: "cfx",
          connectUrl: SITE_CONFIG.connectUrl,
          connectCommand: SITE_CONFIG.connectCommand,
          cfxCode,
        };
      }
    } catch {
      // Fallback cleanly to panel-configured numbers
    }
  }

  return {
    status: settings.server_status,
    clients: settings.player_override,
    maxClients: settings.max_players,
    whitelistOpen: settings.whitelist_open,
    statusMessageFr: settings.status_message_fr,
    statusMessageEn: settings.status_message_en,
    source: "panel",
    connectUrl: SITE_CONFIG.connectUrl,
    connectCommand: SITE_CONFIG.connectCommand,
    cfxCode,
  };
}
