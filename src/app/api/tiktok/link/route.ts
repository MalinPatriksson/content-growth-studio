import { z } from "zod";
import { getStudioContext } from "@/lib/data/studio";
import { createClient } from "@/lib/supabase/server";
import { isWorkspaceAdmin } from "@/lib/tiktok/server";

const linkSchema = z.object({
  tiktokVideoId: z.uuid(),
  projectId: z.uuid(),
});

function fail(error: string, status = 400) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("Ogiltig förfrågan.", 400);
  }
  const parsed = linkSchema.safeParse(body);
  if (!parsed.success) return fail("Välj en TikTok-video och ett Studio-projekt.");

  const context = await getStudioContext();
  if (!context) return fail("Inloggning krävs.", 401);
  if (!isWorkspaceAdmin(context.role)) return fail("Ägarbehörighet krävs.", 403);

  const db = await createClient();
  const [{ data: video, error: videoError }, { data: project, error: projectError }] = await Promise.all([
    db.from("tiktok_videos")
      .select("id,external_id,share_url,published_at,view_count,like_count,comment_count,share_count,metrics_synced_at")
      .match({ id: parsed.data.tiktokVideoId, workspace_id: context.workspaceId })
      .maybeSingle(),
    db.from("video_projects")
      .select("id,title,caption")
      .match({ id: parsed.data.projectId, workspace_id: context.workspaceId })
      .is("archived_at", null)
      .maybeSingle(),
  ]);
  if (videoError || projectError) return fail("Kunde inte kontrollera videon eller projektet.", 500);
  if (!video) return fail("TikTok-videon hittades inte i arbetsytan.", 404);
  if (!project) return fail("Studio-projektet hittades inte i arbetsytan.", 404);

  const { data: existing, error: existingError } = await db
    .from("publications")
    .select("id,project_id")
    .match({ workspace_id: context.workspaceId, tiktok_video_id: video.id })
    .maybeSingle();
  if (existingError) return fail("Kunde inte kontrollera om videon redan är länkad.", 500);

  if (existing) {
    if (existing.project_id === project.id) return Response.json({ linked: true, alreadyLinked: true });
    const { error: relinkError } = await db
      .from("publications")
      .update({
        project_id: project.id,
        caption: project.caption,
        confirmed_by: context.userId,
      })
      .eq("id", existing.id)
      .eq("workspace_id", context.workspaceId);
    if (relinkError) return fail("TikTok-videon kunde inte kopplas om till projektet.", 500);
    return Response.json({ linked: true, relinked: true, projectTitle: project.title });
  }

  const { data: publication, error: publicationError } = await db.from("publications").insert({
    workspace_id: context.workspaceId,
    project_id: project.id,
    tiktok_video_id: video.id,
    platform: "tiktok",
    status: "published",
    caption: project.caption,
    external_id: video.external_id,
    external_url: video.share_url,
    verification_source: "api",
    published_at: video.published_at,
    confirmed_by: context.userId,
  }).select("id").single();
  if (publicationError) {
    return fail(
      publicationError.code === "23505"
        ? "TikTok-videon hann redan länkas. Uppdatera sidan."
        : "Kunde inte länka TikTok-videon till projektet.",
      publicationError.code === "23505" ? 409 : 500,
    );
  }

  const { error: metricsError } = await db.from("video_metrics").upsert({
    workspace_id: context.workspaceId,
    publication_id: publication.id,
    captured_at: video.metrics_synced_at,
    source: "platform_api",
    is_verified: true,
    views: video.view_count,
    likes: video.like_count,
    comments: video.comment_count,
    shares: video.share_count,
  }, { onConflict: "publication_id,captured_at,source" });
  if (metricsError) return fail("Videon länkades, men statistiken kunde inte sparas. Synka TikTok igen.", 500);

  return Response.json({ linked: true, projectTitle: project.title });
}
