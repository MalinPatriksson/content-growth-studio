import "server-only";
import { decryptTikTokToken, encryptTikTokToken } from "@/lib/tiktok/token-crypto";
import { refreshTikTokToken, TikTokApiError } from "@/lib/tiktok/api";
import { requireTikTokConfig } from "@/lib/tiktok/config";

export type TikTokConnectionRow = {
  id: string;
  workspace_id: string;
  connected_by: string;
  open_id: string;
  display_name: string;
  scopes: string[];
  encrypted_access_token: string;
  encrypted_refresh_token: string;
  access_token_expires_at: string;
  refresh_token_expires_at: string;
  last_synced_at: string | null;
  video_sync_cursor: number | null;
};

export async function getTikTokConnection(db: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>, workspaceId: string) {
  const { data, error } = await db
    .from("tiktok_connections")
    .select("id,workspace_id,connected_by,open_id,display_name,scopes,encrypted_access_token,encrypted_refresh_token,access_token_expires_at,refresh_token_expires_at,last_synced_at,video_sync_cursor")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) throw new Error("Kunde inte läsa TikTok-anslutningen.");
  return data as TikTokConnectionRow | null;
}

export async function getValidTikTokAccessToken(
  db: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
  connection: TikTokConnectionRow,
  forceRefresh = false,
) {
  const config = requireTikTokConfig();
  const now = Date.now();
  if (!forceRefresh && Date.parse(connection.access_token_expires_at) > now + 90_000) {
    try {
      return decryptTikTokToken(connection.encrypted_access_token, config.tokenEncryptionKey);
    } catch {
      throw new TikTokApiError("TikTok-tokenen kan inte dekrypteras. Koppla kontot igen.", 409, "token_decryption_failed");
    }
  }

  if (Date.parse(connection.refresh_token_expires_at) <= now) {
    throw new TikTokApiError("TikTok-anslutningen har gått ut. Koppla kontot igen.", 401, "refresh_token_expired");
  }

  let refreshToken: string;
  try {
    refreshToken = decryptTikTokToken(connection.encrypted_refresh_token, config.tokenEncryptionKey);
  } catch {
    throw new TikTokApiError("TikTok-tokenen kan inte dekrypteras. Koppla kontot igen.", 409, "token_decryption_failed");
  }

  const refreshed = await refreshTikTokToken(refreshToken);
  if (refreshed.openId !== connection.open_id) {
    throw new TikTokApiError("TikTok returnerade ett annat konto vid tokenförnyelse.", 502, "account_mismatch");
  }

  const { error } = await db
    .from("tiktok_connections")
    .update({
      encrypted_access_token: encryptTikTokToken(refreshed.accessToken, config.tokenEncryptionKey),
      encrypted_refresh_token: encryptTikTokToken(refreshed.refreshToken, config.tokenEncryptionKey),
      scopes: refreshed.scopes,
      access_token_expires_at: refreshed.accessTokenExpiresAt,
      refresh_token_expires_at: refreshed.refreshTokenExpiresAt,
    })
    .eq("id", connection.id)
    .eq("workspace_id", connection.workspace_id);
  if (error) throw new Error("TikTok-tokenen förnyades men kunde inte sparas säkert.");

  return refreshed.accessToken;
}

export function isWorkspaceAdmin(role: string) {
  return role === "owner" || role === "admin";
}
