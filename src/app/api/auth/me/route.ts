import { NextResponse } from "next/server";
import {
  getSessionUser,
  isDemoLoginEnabled,
  isDiscordConfigured,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  return NextResponse.json(
    {
      user,
      discordConfigured: isDiscordConfigured(),
      demoLoginEnabled: isDemoLoginEnabled(),
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}
