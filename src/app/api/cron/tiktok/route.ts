import { timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { getTikTokConfigStatus } from "@/lib/tiktok/config";
import { syncTikTokWorkspace } from "@/lib/tiktok/sync";

export const maxDuration = 300;

function isAuthorized(request: Request, secret: string) {
  const authorization = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "Schemalagd TikTok-synk saknar CRON_SECRET." }, { status: 503 });
  if (!isAuthorized(request, secret)) return Response.json({ error: "Obehörig." }, { status: 401 });
  if (!getTikTokConfigStatus().configured) {
    return Response.json({ error: "TikTok är inte konfigurerat på servern." }, { status: 503 });
  }

  const db = createServiceClient();
  const { data: connections, error } = await db
    .from("tiktok_connections")
    .select("id,workspace_id,connected_by,open_id,display_name,scopes,encrypted_access_token,encrypted_refresh_token,access_token_expires_at,refresh_token_expires_at,last_synced_at,video_sync_cursor");
  if (error) throw new Error("Kunde inte läsa TikTok-anslutningar för schemalagd synk.");

  let syncedWorkspaces = 0;
  let failedWorkspaces = 0;
  for (const row of connections ?? []) {
    try {
      await syncTikTokWorkspace(db, row.workspace_id, row);
      syncedWorkspaces += 1;
    } catch (syncError) {
      failedWorkspaces += 1;
      console.error("Scheduled TikTok sync failed", {
        workspaceId: row.workspace_id,
        code: syncError instanceof Error && "code" in syncError ? syncError.code : undefined,
      });
    }
  }

  return Response.json({
    syncedWorkspaces,
    failedWorkspaces,
  }, { status: failedWorkspaces > 0 ? 500 : 200 });
}
