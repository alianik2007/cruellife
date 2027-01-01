import { NextRequest, NextResponse } from "next/server";
import {
  buildDiscordAuthorizeUrl,
  createSignedOAuthState,
  isDiscordConfigured,
  isHttpsRequest,
  OAUTH_STATE_COOKIE,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const nextParam = req.nextUrl.searchParams.get("next") || "/fr/join";
  const safeNext =
    nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/fr/join";

  if (!isDiscordConfigured()) {
    const url = new URL(safeNext, req.nextUrl.origin);
    url.searchParams.set("auth_error", "discord_not_configured");
    return NextResponse.redirect(url);
  }

  const { state, nonce } = createSignedOAuthState(safeNext);

  const res = NextResponse.redirect(buildDiscordAuthorizeUrl(state));
  res.cookies.set(OAUTH_STATE_COOKIE, nonce, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 600,
  });
  return res;
}
