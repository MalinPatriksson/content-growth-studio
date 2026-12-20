import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getStudioContext } from "@/lib/data/studio";
import { exchangeTikTokCode, getTikTokProfile, hasRequiredTikTokScopes, parseTikTokScopes, TikTokApiError } from "@/lib/tiktok/api";
import { getTikTokConfigStatus, requireTikTokConfig } from "@/lib/tiktok/config";
import { encryptTikTokToken } from "@/lib/tiktok/token-crypto";
import { isWorkspaceAdmin } from "@/lib/tiktok/server";

const stateCookie = "tiktok_oauth_state";

function settingsRedirect(redirectUri: string, status: string) {
  const url = new URL("/settings", redirectUri);
  url.searchParams.set("tiktok", status);
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const configStatus = getTikTokConfigStatus();
  if (!configStatus.configured) {
    return Response.json({ error: "TikTok-anslutningen är inte konfigurerad på servern." }, { status: 503 });
  }
  const config = requireTikTokConfig();
  if (new URL(request.url).origin !== new URL(config.redirectUri).origin) {
    return Response.json({ error: "TikTok-callbacken kom till fel domän." }, { status: 400 });
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(stateCookie)?.value;
  cookieStore.delete(stateCookie);
  const callback = new URL(request.url);
  const returnedState = callback.searchParams.get("state");

  if (callback.searchParams.has("error")) return settingsRedirect(config.redirectUri, "denied");
  if (!expectedState || !returnedState || expectedState !== returnedState) {
    return settingsRedirect(config.redirectUri, "state_error");
  }

  const code = callback.searchParams.get("code");
  if (!code) return settingsRedirect(config.redirectUri, "missing_code");

  const context = await getStudioContext();
  if (!context || !isWorkspaceAdmin(context.role)) {
    return settingsRedirect(config.redirectUri, "not_authorized");
  }

  let tokens;
  let profile;
  try {
    tokens = await exchangeTikTokCode(code);
    const grantedScopes = parseTikTokScopes(callback.searchParams.get("scopes") ?? tokens.scopes.join(","));
    if (!hasRequiredTikTokScopes(grantedScopes)) {
      return settingsRedirect(config.redirectUri, "missing_scopes");
    }
    profile = await getTikTokProfile(tokens.accessToken);
  } catch (error) {
    if (!(error instanceof TikTokApiError)) throw error;
    console.error("TikTok OAuth failed", { code: error.code, logId: error.logId });
    return settingsRedirect(
      config.redirectUri,
      error.code === "scope_permission_missed" ? "missing_scopes" : "oauth_error",
    );
  }

  if (profile.open_id !== tokens.openId) {
    return settingsRedirect(config.redirectUri, "account_mismatch");
  }

  const db = await createClient();
  const { error } = await db.from("tiktok_connections").upsert({
    workspace_id: context.workspaceId,
    connected_by: context.userId,
    open_id: tokens.openId,
    display_name: profile.display_name,
    scopes: tokens.scopes,
    encrypted_access_token: encryptTikTokToken(tokens.accessToken, config.tokenEncryptionKey),
    encrypted_refresh_token: encryptTikTokToken(tokens.refreshToken, config.tokenEncryptionKey),
    access_token_expires_at: tokens.accessTokenExpiresAt,
    refresh_token_expires_at: tokens.refreshTokenExpiresAt,
  }, { onConflict: "workspace_id" });
  if (error) return settingsRedirect(config.redirectUri, "save_error");

  return settingsRedirect(config.redirectUri, "connected");
}
