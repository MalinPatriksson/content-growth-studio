import { getStudioContext } from "@/lib/data/studio";
import { createClient } from "@/lib/supabase/server";
import { getTikTokConfigStatus } from "@/lib/tiktok/config";
import { TikTokApiError } from "@/lib/tiktok/api";
import { getTikTokConnection, isWorkspaceAdmin } from "@/lib/tiktok/server";
import { syncTikTokWorkspace } from "@/lib/tiktok/sync";

export const maxDuration = 300;

function fail(error: string, status = 400, code?: string, logId?: string) {
  return Response.json({ error, code, logId }, { status });
}

export async function POST() {
  const context = await getStudioContext();
  if (!context) return fail("Inloggning krävs.", 401);
  if (!isWorkspaceAdmin(context.role)) return fail("Ägarbehörighet krävs.", 403);
  if (!getTikTokConfigStatus().configured) return fail("TikTok är inte konfigurerat på servern.", 503);

  const db = await createClient();
  const connection = await getTikTokConnection(db, context.workspaceId);
  if (!connection) return fail("Koppla först Spendlys TikTok-konto.", 409);

  try {
    return Response.json(await syncTikTokWorkspace(db, context.workspaceId, connection));
  } catch (error) {
    if (error instanceof TikTokApiError) {
      return fail(error.message, error.status ?? 502, error.code, error.logId);
    }
    throw error;
  }
}
