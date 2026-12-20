import { z } from "zod";
import { getStudioContext } from "@/lib/data/studio";
import { voiceoverRegistrationSchema } from "@/lib/media/voiceover-registration-schema";
import { createClient } from "@/lib/supabase/server";

type Route = { params: Promise<{ id: string }> };
const extensions = new Map([
  ["audio/webm", "webm"],
  ["audio/mp4", "m4a"],
  ["audio/wav", "wav"],
]);

function fail(error: string, status = 400) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request, { params }: Route) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = voiceoverRegistrationSchema.safeParse(body);
  if (!z.uuid().safeParse(id).success || !parsed.success) return fail("Kontrollera inspelningen och försök igen.");

  const context = await getStudioContext();
  if (!context || context.role === "reviewer") return fail("Behörighet saknas.", 403);
  const db = await createClient();
  const { workspaceId: workspace_id, userId } = context;
  const { data: project, error: projectError } = await db.from("video_projects").select("id")
    .match({ id, workspace_id }).is("archived_at", null).maybeSingle();
  if (projectError) return fail("Projektet kunde inte läsas.", 500);
  if (!project) return fail("Projektet hittades inte.", 404);

  const { data: asset, error: assetError } = await db.from("media_assets")
    .select("id,storage_bucket,storage_path,original_filename,mime_type,bytes,duration_ms,uploaded_by,kind,deleted_at")
    .match({ id: parsed.data.assetId, workspace_id })
    .maybeSingle();
  if (assetError) return fail("Ljudfilen kunde inte läsas.", 500);
  if (!asset || asset.deleted_at || asset.kind !== "audio" || asset.uploaded_by !== userId
    || asset.storage_bucket !== "media-originals" || !asset.duration_ms || asset.duration_ms < 1) {
    return fail("Inspelningen finns inte i arbetsytans privata bibliotek.", 404);
  }
  const extension = extensions.get(asset.mime_type);
  if (!extension || asset.storage_path !== `${workspace_id}/${asset.id}/original.${extension}`) {
    return fail("Inspelningens lagringssökväg är ogiltig.", 409);
  }
  const { data: signedUrl, error: storageError } = await db.storage
    .from("media-originals").createSignedUrl(asset.storage_path, 60);
  if (storageError || !signedUrl) return fail("Inspelningen kunde inte hittas i privat lagring.", 404);

  const { data: existing, error: existingError } = await db.from("voiceovers").select("id")
    .match({ workspace_id, project_id: id, media_asset_id: asset.id }).maybeSingle();
  if (existingError) return fail("Inspelningens projektkoppling kunde inte läsas.", 500);
  if (existing) return Response.json({ voiceoverId: existing.id, assetId: asset.id });

  const { data: voiceover, error: voiceoverError } = await db.from("voiceovers").insert({
    workspace_id,
    project_id: id,
    media_asset_id: asset.id,
    recorded_by: userId,
    transcript: parsed.data.transcript,
    duration_ms: asset.duration_ms,
  }).select("id").single();
  if (voiceoverError || !voiceover) {
    return fail("Ljudet finns i biblioteket men kunde inte kopplas till projektet.", 500);
  }
  return Response.json({ voiceoverId: voiceover.id, assetId: asset.id });
}
