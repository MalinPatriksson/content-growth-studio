import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { NextResponse } from "next/server";
import { generatedIdeasSchema, generationRequestSchema } from "@/lib/ai/content-schema";
import { buildContentPrompt } from "@/lib/ai/prompts";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "OpenAI är inte konfigurerat." }, { status: 503 });

  const parsed = generationRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ogiltig brief.", details: parsed.error.flatten() }, { status: 400 });

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  if (!authData?.claims) return NextResponse.json({ error: "Inloggning krävs." }, { status: 401 });

  const { data: membership } = await supabase.from("workspace_members").select("role")
    .match({ workspace_id: parsed.data.workspaceId, user_id: authData.claims.sub }).single();
  if (!membership || membership.role === "reviewer") return NextResponse.json({ error: "Behörighet saknas." }, { status: 403 });

  const [
    { data: brand, error: brandError },
    { data: creator, error: creatorError },
    { data: recent, error: recentError },
    { data: media, error: mediaError },
    { data: rejected, error: rejectedError },
  ] = await Promise.all([
    supabase.from("brands").select("name, facts").eq("id", parsed.data.brandId).eq("workspace_id", parsed.data.workspaceId).single(),
    parsed.data.creatorProfileId
      ? supabase.from("creator_profiles").select("name, preferences").eq("id", parsed.data.creatorProfileId).eq("workspace_id", parsed.data.workspaceId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from("video_projects").select("hook").eq("workspace_id", parsed.data.workspaceId).order("created_at", { ascending: false }).limit(20),
    supabase.from("media_assets").select("id, display_name, kind, mime_type, analysis")
      .eq("workspace_id", parsed.data.workspaceId).eq("storage_bucket", "media-originals")
      .like("mime_type", "video/%").is("deleted_at", null)
      .order("created_at", { ascending: false }).limit(40),
    supabase.from("project_rejection_memory").select("project_title, concept, hook, reason")
      .eq("workspace_id", parsed.data.workspaceId).order("created_at", { ascending: false }).limit(20),
  ]);

  if (brandError || !brand || (parsed.data.creatorProfileId && (creatorError || !creator))) {
    return NextResponse.json({ error: "Varumärket eller den kreativa profilen saknas." }, { status: 403 });
  }
  if (recentError || mediaError || rejectedError) return NextResponse.json({ error: "Kunde inte läsa arbetsytans innehåll." }, { status: 500 });

  const mediaCandidates = (media ?? []).map((asset) => {
    const analysis = asset.analysis && typeof asset.analysis === "object" && !Array.isArray(asset.analysis)
      ? asset.analysis as Record<string, unknown>
      : {};
    const stringValue = (value: unknown) => typeof value === "string" ? value.slice(0, 500) : "";
    const tags = Array.isArray(analysis.tags)
      ? analysis.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 12)
      : [];
    return {
      id: asset.id,
      name: asset.display_name,
      category: asset.kind === "screen_recording" ? "skärminspelning" : asset.kind === "selfie" ? "selfie" : "vardagsklipp",
      topic: stringValue(analysis.topic),
      opinion: stringValue(analysis.opinion),
      summary: stringValue(analysis.summary),
      tags,
    };
  });
  const mediaById = new Map(mediaCandidates.map((asset) => [asset.id, asset]));

  const openai = new OpenAI({ apiKey, maxRetries: 0 });
  let generated: Awaited<ReturnType<typeof generatedIdeasSchema.parse>> | null = null;
  try {
    const response = await openai.responses.parse({
      store: false,
      model: process.env.OPENAI_MODEL ?? "gpt-6-luna",
      input: buildContentPrompt({
        ...parsed.data,
        brandName: brand.name,
        brandFacts: (brand.facts ?? {}) as Record<string, unknown>,
        creatorName: creator?.name,
        learnedPreferences: creator?.preferences ? [JSON.stringify(creator.preferences)] : [],
        recentHooks: recent?.map((row) => row.hook) ?? [],
        availableMedia: mediaCandidates,
        rejectedIdeas: (rejected ?? []).map((item) => ({
          title: item.project_title,
          concept: item.concept,
          hook: item.hook,
          reason: item.reason,
        })),
      }),
      text: { format: zodTextFormat(generatedIdeasSchema, "content_projects") },
    });
    generated = response.output_parsed;
  } catch {
    return NextResponse.json({ error: "OpenAI kunde inte skapa idéer just nu." }, { status: 502 });
  }

  if (!generated || generated.projects.length !== parsed.data.count) return NextResponse.json({ error: "AI-svaret kunde inte valideras." }, { status: 502 });
  const projects = generated.projects.map((project) => {
    const match = project.matchedMediaAssetId ? mediaById.get(project.matchedMediaAssetId) : undefined;
    return {
      ...project,
      matchedMediaAssetId: match?.id ?? null,
      matchedMediaName: match?.name ?? null,
    };
  });
  const userId = typeof authData.claims.sub === "string" ? authData.claims.sub : null;
  if (!userId) return NextResponse.json({ error: "Inloggning krävs." }, { status: 401 });
  const rows = projects.map((project) => ({
    workspace_id: parsed.data.workspaceId,
    brand_id: parsed.data.brandId,
    creator_profile_id: parsed.data.creatorProfileId ?? null,
    created_by: userId,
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
    recommended_media_asset_id: project.matchedMediaAssetId,
    brief: parsed.data.brief,
  }));
  const { data: saved, error: saveError } = await supabase.from("video_projects").insert(rows).select("id");
  if (saveError) return NextResponse.json({ error: "Koncepten skapades men kunde inte sparas." }, { status: 500 });
  return NextResponse.json({ projects, savedIds: saved.map((row) => row.id) });
}
