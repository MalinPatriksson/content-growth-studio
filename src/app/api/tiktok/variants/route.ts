import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { NextResponse } from "next/server";
import { z } from "zod";
import { generatedProjectsSchema } from "@/lib/ai/content-schema";
import { buildTikTokVariantPrompt } from "@/lib/ai/prompts";
import { getStudioContext } from "@/lib/data/studio";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "OpenAI är inte konfigurerat." }, { status: 503 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ogiltig förfrågan." }, { status: 400 });
  }
  const parsed = z.object({ tiktokVideoId: z.uuid() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Välj en länkad TikTok-video." }, { status: 400 });

  const context = await getStudioContext();
  if (!context) return NextResponse.json({ error: "Inloggning krävs." }, { status: 401 });
  if (context.role === "reviewer") return NextResponse.json({ error: "Behörighet saknas." }, { status: 403 });

  const db = await createClient();
  const { data: publication, error: publicationError } = await db
    .from("publications")
    .select("id,project_id,tiktok_video_id")
    .match({ workspace_id: context.workspaceId, tiktok_video_id: parsed.data.tiktokVideoId, platform: "tiktok" })
    .maybeSingle();
  if (publicationError) return NextResponse.json({ error: "Kunde inte verifiera projektkopplingen." }, { status: 500 });
  if (!publication?.tiktok_video_id) {
    return NextResponse.json({ error: "Endast TikTok-videor som är länkade till ett Studio-projekt kan skalas." }, { status: 409 });
  }

  const [{ data: source, error: sourceError }, { data: video, error: videoError }] = await Promise.all([
    db.from("video_projects")
      .select("id,brand_id,creator_profile_id,title,concept,hook,screen_text,voiceover_script,media_direction,caption,hashtags")
      .match({ id: publication.project_id, workspace_id: context.workspaceId })
      .maybeSingle(),
    db.from("tiktok_videos")
      .select("id,title,description,published_at,view_count,like_count,comment_count,share_count,metrics_synced_at")
      .match({ id: publication.tiktok_video_id, workspace_id: context.workspaceId })
      .maybeSingle(),
  ]);
  if (sourceError || videoError) return NextResponse.json({ error: "Kunde inte läsa originalprojektets underlag." }, { status: 500 });
  if (!source || !video) return NextResponse.json({ error: "Originalprojektet eller TikTok-videon hittades inte." }, { status: 404 });

  const [{ data: brand, error: brandError }, creatorResult] = await Promise.all([
    db.from("brands").select("name,facts").match({ id: source.brand_id, workspace_id: context.workspaceId }).maybeSingle(),
    source.creator_profile_id
      ? db.from("creator_profiles").select("name").match({ id: source.creator_profile_id, workspace_id: context.workspaceId }).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (brandError || creatorResult.error) return NextResponse.json({ error: "Kunde inte läsa varumärkesprofilen." }, { status: 500 });
  if (!brand) return NextResponse.json({ error: "Varumärket för originalprojektet saknas." }, { status: 404 });

  const openai = new OpenAI({ apiKey, maxRetries: 0 });
  const response = await openai.responses.parse({
    store: false,
    model: process.env.OPENAI_MODEL ?? "gpt-6-luna",
    input: buildTikTokVariantPrompt({
      brandName: brand.name,
      brandFacts: (brand.facts ?? {}) as Record<string, unknown>,
      creatorName: creatorResult.data?.name,
      source: {
        title: source.title,
        concept: source.concept,
        hook: source.hook,
        screenText: source.screen_text,
        voiceoverScript: source.voiceover_script,
        mediaDirection: source.media_direction,
        caption: source.caption,
        hashtags: source.hashtags,
      },
      metrics: {
        views: video.view_count,
        likes: video.like_count,
        comments: video.comment_count,
        shares: video.share_count,
        syncedAt: video.metrics_synced_at,
      },
    }),
    text: { format: zodTextFormat(generatedProjectsSchema, "tiktok_variants") },
  }).catch(() => null);

  if (response?.output_parsed?.projects.length !== 3) {
    return NextResponse.json({ error: "Variantförslagen kunde inte valideras. Försök igen." }, { status: 502 });
  }

  const rows = response.output_parsed.projects.map((project) => ({
    workspace_id: context.workspaceId,
    brand_id: source.brand_id,
    creator_profile_id: source.creator_profile_id,
    created_by: context.userId,
    source_tiktok_video_id: video.id,
    title: project.title,
    concept: project.concept,
    hook: project.hook,
    screen_text: project.screenText,
    voiceover_script: project.voiceoverScript,
    target_duration_ms: project.durationSeconds * 1000,
    media_direction: project.mediaDirection,
    caption: project.caption,
    hashtags: project.hashtags,
    cover_suggestion: project.coverSuggestion,
    brief: `Variantutkast baserat på TikTok-video ${video.id} och Studio-projektet ${source.id}.`,
  }));
  const { data: saved, error: saveError } = await db.from("video_projects").insert(rows).select("id");
  if (saveError) return NextResponse.json({ error: "Varianterna skapades men kunde inte sparas som utkast." }, { status: 500 });
  return NextResponse.json({ created: saved.length });
}
