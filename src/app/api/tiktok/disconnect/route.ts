import { getStudioContext } from "@/lib/data/studio";
import { createClient } from "@/lib/supabase/server";
import { revokeTikTokToken, TikTokApiError } from "@/lib/tiktok/api";
import { getTikTokConnection, getValidTikTokAccessToken, isWorkspaceAdmin } from "@/lib/tiktok/server";

function fail(error: string, status = 400) {
  return Response.json({ error }, { status });
}

export async function POST() {
  const context = await getStudioContext();
  if (!context) return fail("Inloggning krävs.", 401);
  if (!isWorkspaceAdmin(context.role)) return fail("Ägarbehörighet krävs.", 403);

  const db = await createClient();
  const connection = await getTikTokConnection(db, context.workspaceId);
  if (!connection) return fail("TikTok-kontot är redan frånkopplat.", 404);

  let remotelyRevoked = false;
  try {
    const accessToken = await getValidTikTokAccessToken(db, connection);
    await revokeTikTokToken(accessToken);
    remotelyRevoked = true;
  } catch (error) {
    console.warn("TikTok remote token revocation failed during local disconnect", {
      code: error instanceof TikTokApiError ? error.code : undefined,
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }

  const { error } = await db
    .from("tiktok_connections")
    .delete()
    .eq("id", connection.id)
    .eq("workspace_id", context.workspaceId);
  if (error) return fail("TikTok-anslutningen kunde inte tas bort.", 500);

  return Response.json({ disconnected: true, remotelyRevoked });
}
