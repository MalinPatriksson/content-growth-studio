import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getStudioContext } from "@/lib/data/studio";
import { isOriginal, renderCompositionSchema } from "@/lib/render/composition";

type Route = { params: Promise<{ id: string }> };
const updateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  caption: z.string().max(2200).optional(),
  hashtags: z.array(z.string().regex(/^[A-Za-z0-9_ÅÄÖåäö]+$/).max(60)).max(8).optional(),
  firstComment: z.string().max(500).optional(),
  screenText: z.string().trim().max(300),
  voiceoverScript: z.string().max(2000),
  durationSeconds: z.number().int().min(1).max(600),
  clipId: z.uuid().nullable(),
  audio: z.union([z.literal("mute"), z.literal("original"), z.uuid()]),
  enqueue: z.boolean(),
});
const deleteSchema = z.object({ reason: z.string().trim().max(500).optional().default("") });

function fail(error: string, status = 400) {
  return Response.json({ error }, { status });
}

export async function PATCH(request: Request, { params }: Route) {
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  const { id } = await params;
  if (!parsed.success || !z.uuid().safeParse(id).success) return fail("Kontrollera projektfälten.");
  const context = await getStudioContext();
  if (!context || context.role === "reviewer") return fail("Behörighet saknas.", 403);
  const { workspaceId: workspace_id, userId } = context;
  const db = await createClient();
  const { data: project } = await db.from("video_projects").select("current_version_id")
    .match({ workspace_id, id }).is("archived_at", null).single();
  if (!project) return fail("Projektet hittades inte.", 404);

  const { title, caption, hashtags, firstComment, screenText, voiceoverScript, durationSeconds, clipId, audio, enqueue } = parsed.data;
  const durationMs = durationSeconds * 1000;
  let versionId = null;
  if (!clipId && enqueue) return fail("Välj en video först.");
  if (clipId) {
    const ids = audio === "mute" || audio === "original" ? [clipId] : [clipId, audio];
    const { data } = await db.from("media_assets").select("id,storage_bucket,storage_path,mime_type")
      .eq("workspace_id", workspace_id).in("id", ids).is("deleted_at", null);
    const assets = data?.filter(a => isOriginal(workspace_id, a.storage_bucket, a.storage_path));
    const clip = assets?.find(a => a.id === clipId && a.mime_type.startsWith("video/"));
    const voice = assets?.find(a => a.id === audio && a.mime_type.startsWith("audio/"));
    if (!clip || (ids.length === 2 && !voice)) return fail("Materialet saknas i arbetsytan.");
    const composition = renderCompositionSchema.parse({
      width: 1080, height: 1920, durationMs,
      clips: [{ assetId: clipId, storageBucket: clip.storage_bucket, storagePath: clip.storage_path, trimStartMs: 0, trimEndMs: durationMs }],
      overlay: screenText ? { text: screenText, x: 0.5, y: 0.18, fontSize: 64, textColor: "#ffffff", backgroundColor: "#000000bb" } : null,
      audio: voice ? { mode: "voiceover", storageBucket: voice.storage_bucket, storagePath: voice.storage_path } : { mode: audio },
    });
    const { data: latest, error } = await db.from("video_versions").select("id,version_number,composition")
      .match({ workspace_id, project_id: id }).order("version_number", { ascending: false }).limit(1).maybeSingle();
    if (error) return fail("Kunde inte läsa versionen.", 500);
    const previous = renderCompositionSchema.safeParse(latest?.composition);
    if (latest && previous.success && JSON.stringify(previous.data) === JSON.stringify(composition)) {
      versionId = latest.id;
    } else {
      const { data: version } = await db.from("video_versions").insert({
        workspace_id, project_id: id, created_by: userId, composition, version_number: (latest?.version_number ?? 0) + 1,
      }).select("id").single();
      if (!version) return fail("Kunde inte skapa en version. Försök igen.", 409);
      versionId = version.id;
    }
  }
  const { error } = await db.from("video_projects").update({
    screen_text: screenText, voiceover_script: voiceoverScript, target_duration_ms: durationMs, current_version_id: versionId,
    ...(title !== undefined ? { title } : {}),
    ...(caption !== undefined ? { caption } : {}),
    ...(hashtags !== undefined ? { hashtags } : {}),
    ...(firstComment !== undefined ? { first_comment: firstComment } : {}),
  }).match({ workspace_id, id }).select("id").single();
  if (error) return fail("Projektet kunde inte sparas.", 403);
  if (enqueue && versionId) {
    const key = { workspace_id, idempotency_key: `mp4:${versionId}` };
    const { data: existing } = await db.from("render_jobs").select("status").match(key).maybeSingle();
    if (!existing) {
      const { error } = await db.from("render_jobs").insert({
        ...key, project_id: id, video_version_id: versionId, requested_by: userId,
      });
      if (error && error.code !== "23505") return fail("Sparat, men exporten kunde inte köas.", 500);
    }
  }
  return Response.json({ saved: true, versionId });
}

export async function GET(request: Request, { params }: Route) {
  const { id } = await params;
  const version = new URL(request.url).searchParams.get("version");
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(version).success) return fail("Ogiltig version.");
  const context = await getStudioContext();
  if (!context) return fail("Behörighet saknas.", 403);
  const db = await createClient();
  const { data: job, error } = await db.from("render_jobs").select("id,status,output_path")
    .match({ workspace_id: context.workspaceId, project_id: id, video_version_id: version, idempotency_key: `mp4:${version}` }).maybeSingle();
  if (error) return fail("Kunde inte läsa exporten.", 500);
  if (job?.status !== "completed") return Response.json({ status: job?.status ?? "idle" });
  const path = `${context.workspaceId}/renders/${job.id}.mp4`;
  if (job.output_path !== path) return fail("Ogiltig export.", 500);
  const { data } = await db.storage.from("media-derivatives").createSignedUrl(path, 300, { download: "studio.mp4" });
  if (!data) return fail("Kunde inte skapa nedladdningslänken.", 500);
  return Response.json({ status: job.status, url: data.signedUrl });
}

export async function DELETE(request: Request, { params }: Route) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return fail("Ogiltigt projekt-ID.");
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("Ogiltig borttagningsbegäran.");
  }
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) return fail("Anledningen får vara högst 500 tecken.");

  const context = await getStudioContext();
  if (!context || context.role === "reviewer") return fail("Behörighet saknas.", 403);
  const db = await createClient();
  const { error } = await db.rpc("remove_unpublished_project", {
    target_project_id: id,
    target_workspace_id: context.workspaceId,
    feedback_reason: parsed.data.reason || null,
  });
  if (error) {
    if (error.message.includes("PROJECT_NOT_FOUND")) return fail("Projektet hittades inte.", 404);
    if (error.message.includes("PROJECT_DELETE_FORBIDDEN")) return fail("Behörighet saknas.", 403);
    if (error.message.includes("PROJECT_DELETE_PROTECTED")) return fail("Exporterade eller publicerade projekt lämnas kvar.", 409);
    if (error.message.includes("PROJECT_EXPORT_IN_PROGRESS")) return fail("Vänta tills exporten är klar innan projektet tas bort.", 409);
    return fail("Projektet kunde inte tas bort.", 500);
  }
  return Response.json({ deleted: true });
}
