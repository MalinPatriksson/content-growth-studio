import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { NextResponse } from "next/server";
import { generatedProjectsSchema, generationRequestSchema } from "@/lib/ai/content-schema";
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

  const [{ data: brand, error: brandError }, { data: creator }, { data: recent }] = await Promise.all([
    supabase.from("brands").select("name, facts").eq("id", parsed.data.brandId).eq("workspace_id", parsed.data.workspaceId).single(),
    parsed.data.creatorProfileId
      ? supabase.from("creator_profiles").select("name, preferences").eq("id", parsed.data.creatorProfileId).eq("workspace_id", parsed.data.workspaceId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from("video_projects").select("hook").eq("workspace_id", parsed.data.workspaceId).order("created_at", { ascending: false }).limit(20),
  ]);

  if (brandError || !brand || (parsed.data.creatorProfileId && !creator)) return NextResponse.json({ error: "Varumärket saknas eller är inte tillgängligt." }, { status: 403 });

  const openai = new OpenAI({ apiKey, maxRetries: 0 });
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
    }),
    text: { format: zodTextFormat(generatedProjectsSchema, "content_projects") },
  }).catch(() => null);

  if (response?.output_parsed?.projects.length !== parsed.data.count) return NextResponse.json({ error: "AI-svaret kunde inte valideras." }, { status: 502 });
  const userId = typeof authData.claims.sub === "string" ? authData.claims.sub : null;
  if (!userId) return NextResponse.json({ error: "Inloggning krävs." }, { status: 401 });
  const rows = response.output_parsed.projects.map((project) => ({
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
    brief: parsed.data.brief,
  }));
  const { data: saved, error: saveError } = await supabase.from("video_projects").insert(rows).select("id");
  if (saveError) return NextResponse.json({ error: "Koncepten skapades men kunde inte sparas." }, { status: 500 });
  return NextResponse.json({ ...response.output_parsed, savedIds: saved.map((row) => row.id) });
}
