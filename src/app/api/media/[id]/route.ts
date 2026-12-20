import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getStudioContext } from "@/lib/data/studio";
import { isOriginal } from "@/lib/render/composition";

type Route = { params: Promise<{ id: string }> };

function fail(error: string, status = 400) {
  return Response.json({ error }, { status });
}

function isMissingStorageObject(error: { statusCode?: string | null; message: string }) {
  return error.statusCode === "404" || /not found/i.test(error.message);
}

export async function DELETE(_request: Request, { params }: Route) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return fail("Ogiltigt media-ID.");

  const context = await getStudioContext();
  if (!context || context.role === "reviewer") return fail("Behörighet saknas.", 403);
  const { workspaceId } = context;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) return fail("Säker radering är inte konfigurerad.", 503);

  const admin = createSupabaseClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: asset, error: assetError } = await admin.from("media_assets")
    .select("id,storage_bucket,storage_path,mime_type,analysis_status,deleted_at")
    .match({ id, workspace_id: workspaceId })
    .maybeSingle();
  if (assetError) return fail("Videon kunde inte läsas.", 500);
  if (!asset || !asset.mime_type.startsWith("video/")) return fail("Videon hittades inte.", 404);
  if (!isOriginal(workspaceId, asset.storage_bucket, asset.storage_path)) {
    return fail("Videons lagringssökväg är ogiltig.", 409);
  }
  if (asset.analysis_status === "processing") return fail("Vänta tills analysen är klar innan videon tas bort.", 409);

  const claimAgeMs = asset.deleted_at ? Date.now() - Date.parse(asset.deleted_at) : null;
  if (claimAgeMs !== null && (!Number.isFinite(claimAgeMs) || claimAgeMs < 5 * 60 * 1000)) {
    return fail("Videon håller redan på att tas bort. Vänta en stund och försök igen.", 409);
  }
  const claimTimestamp = new Date().toISOString();
  let claimQuery = admin.from("media_assets").update({ deleted_at: claimTimestamp })
    .match({ id, workspace_id: workspaceId });
  claimQuery = asset.deleted_at ? claimQuery.eq("deleted_at", asset.deleted_at) : claimQuery.is("deleted_at", null);
  const { data: claimed, error: claimError } = await claimQuery.select("id").maybeSingle();
  if (claimError) return fail("Videon kunde inte reserveras för radering.", 500);
  if (!claimed) return fail("Videon håller redan på att tas bort.", 409);

  async function restoreVisibility() {
    const { data, error } = await admin.from("media_assets").update({ deleted_at: null })
      .match({ id, workspace_id: workspaceId })
      .eq("deleted_at", claimTimestamp)
      .select("id")
      .maybeSingle();
    return !error && Boolean(data);
  }

  const [versions, voiceovers, recordingTasks] = await Promise.all([
    admin.from("video_versions").select("id").eq("workspace_id", workspaceId)
      .contains("composition", { clips: [{ assetId: id }] }).limit(1).maybeSingle(),
    admin.from("voiceovers").select("id").match({ workspace_id: workspaceId, media_asset_id: id }).limit(1).maybeSingle(),
    admin.from("recording_tasks").select("id").match({ workspace_id: workspaceId, completed_asset_id: id }).limit(1).maybeSingle(),
  ]);
  if (versions.error || voiceovers.error || recordingTasks.error) {
    const restored = await restoreVisibility();
    return fail(restored ? "Kunde inte kontrollera om videon används." : "Videon kunde inte kontrolleras eller återställas i biblioteket.", 500);
  }
  if (versions.data || voiceovers.data || recordingTasks.data) {
    const restored = await restoreVisibility();
    return fail(restored ? "Videon används av ett projekt och kan inte tas bort." : "Videon används och kunde inte återställas i biblioteket.", restored ? 409 : 500);
  }

  const { data: derivatives, error: derivativesError } = await admin.from("media_derivatives")
    .select("storage_path")
    .match({ workspace_id: workspaceId, media_asset_id: id });
  if (derivativesError) {
    const restored = await restoreVisibility();
    return fail(restored ? "Videons förhandsbild kunde inte läsas." : "Förhandsbilden kunde inte läsas eller videon återställas i biblioteket.", 500);
  }

  const derivativePaths = (derivatives ?? []).map((derivative) => derivative.storage_path);
  const safePrefixes = [`${workspaceId}/thumbnails/`, `${workspaceId}/browser-proxies/`];
  if (derivativePaths.some((path) => !safePrefixes.some((prefix) => path.startsWith(prefix)))) {
    const restored = await restoreVisibility();
    return fail(restored ? "Förhandsbildens sökväg är ogiltig." : "Förhandsbildens sökväg är ogiltig och videon kunde inte återställas.", 500);
  }

  if (derivativePaths.length) {
    const { error } = await admin.storage.from("media-derivatives").remove(derivativePaths);
    if (error && !isMissingStorageObject(error)) {
      const restored = await restoreVisibility();
      return fail(restored ? "Videons förhandsbilder kunde inte raderas." : "Förhandsbilderna kunde inte raderas eller videon återställas.", 500);
    }
  }

  const { error: originalError } = await admin.storage.from(asset.storage_bucket).remove([asset.storage_path]);
  if (originalError && !isMissingStorageObject(originalError)) {
    const restored = await restoreVisibility();
    return fail(restored ? "Originalvideon kunde inte raderas." : "Originalvideon kunde inte raderas eller återställas i biblioteket.", 500);
  }

  const { data: deleted, error: deleteError } = await admin.from("media_assets").delete()
    .match({ id, workspace_id: workspaceId })
    .select("id")
    .maybeSingle();
  if (deleteError || !deleted) {
    const restored = await restoreVisibility();
    return fail(restored ? "Videon raderades från lagringen men kunde inte rensas ur biblioteket. Försök igen." : "Videon raderades från lagringen men kunde inte återställas i biblioteket.", 500);
  }

  return Response.json({ deleted: true });
}
