import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getStudioContext } from "@/lib/data/studio";
import { getTikTokConfigStatus, requireTikTokConfig } from "@/lib/tiktok/config";
import { isWorkspaceAdmin } from "@/lib/tiktok/server";

const stateCookie = "tiktok_oauth_state";

export async function GET(request: Request) {
  const context = await getStudioContext();
  if (!context) return Response.json({ error: "Inloggning krävs." }, { status: 401 });
  if (!isWorkspaceAdmin(context.role)) return Response.json({ error: "Ägarbehörighet krävs." }, { status: 403 });

  const status = getTikTokConfigStatus();
  if (!status.configured) {
    return Response.json(
      { error: status.error ?? `TikTok är inte konfigurerat. Saknas: ${status.missing.join(", ")}.` },
      { status: 503 },
    );
  }
  const config = requireTikTokConfig();
  if (new URL(request.url).origin !== new URL(config.redirectUri).origin) {
    return Response.json(
      { error: "Starta TikTok-anslutningen från den registrerade HTTPS-adressen." },
      { status: 400 },
    );
  }

  const state = randomBytes(32).toString("base64url");
  const cookieStore = await cookies();
  cookieStore.set(stateCookie, state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });

  const authorizeUrl = new URL("https://www.tiktok.com/v2/auth/authorize/");
  authorizeUrl.search = new URLSearchParams({
    client_key: config.clientKey,
    response_type: "code",
    scope: "user.info.basic,user.info.stats,video.list",
    redirect_uri: config.redirectUri,
    state,
  }).toString();

  return NextResponse.redirect(authorizeUrl);
}
