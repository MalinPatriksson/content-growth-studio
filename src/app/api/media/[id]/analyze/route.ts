import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getStudioContext } from "@/lib/data/studio";
import { buildMediaAnalysisPrompt } from "@/lib/media/analysis-prompt";
import { mediaAnalysisSchema } from "@/lib/media/analysis-schema";

type Route = { params: Promise<{ id: string }> };
const maxAudioBytes = 3_500_000;
const audioTypes = new Map([
  ["audio/webm", "webm"],
  ["audio/mp4", "m4a"],
  ["audio/ogg", "ogg"],
  ["audio/wav", "wav"],
]);

function fail(error: string, status = 400) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request, { params }: Route) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return fail("Ogiltigt media-ID.");

  const context = await getStudioContext();
  if (!context || context.role === "reviewer") return fail("Behörighet saknas.", 403);
  const db = await createClient();
  if (request.headers.get("content-type")?.includes("application/json")) {
    const body = await request.json().catch(() => null);
    if (!z.object({ fallback: z.literal("ffmpeg") }).safeParse(body).success) return fail("Ogiltig reservanalys.");
    const { data: asset, error } = await db.from("media_assets")
      .select("id,mime_type,analysis_status,analysis_claimed_by,analysis")
      .match({ id, workspace_id: context.workspaceId })
      .is("deleted_at", null)
      .maybeSingle();
    if (error) return fail("Kunde inte läsa videon.", 500);
    if (!asset) return fail("Videon hittades inte.", 404);
    if (!asset.mime_type.startsWith("video/")) return fail("Endast videofiler kan analyseras.", 400);
    if (asset.analysis_status === "processing" && asset.analysis_claimed_by && asset.analysis_claimed_by !== "browser") {
      return Response.json({ status: "processing" });
    }
    const previousAnalysis = asset.analysis && typeof asset.analysis === "object" && !Array.isArray(asset.analysis)
      ? asset.analysis as Record<string, unknown>
      : {};
    const { error: updateError } = await db.from("media_assets").update({
      analysis_status: "pending",
      analysis_claimed_by: null,
      analysis_claimed_at: null,
      analysis: { ...previousAnalysis, worker_queue: true, worker_error: null },
    }).match({ id, workspace_id: context.workspaceId });
    if (updateError) return fail("Videon kunde inte läggas i kön för reservanalys.", 500);
    return Response.json({ status: "pending", workerQueued: true });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return fail("OpenAI är inte konfigurerat.", 503);
  const form = await request.formData().catch(() => null);
  if (!form) return fail("Analysunderlaget kunde inte läsas.");
  const audioEntry = form.get("audio");
  if (audioEntry !== null && !(audioEntry instanceof File)) return fail("Ogiltigt ljudunderlag.");
  const audioFile = audioEntry instanceof File ? audioEntry : null;
  const audioType = audioFile?.type.split(";")[0] ?? "";
  if (audioFile && (!audioTypes.has(audioType) || audioFile.size > maxAudioBytes || audioFile.size === 0)) {
    return fail("Ljudunderlaget är ogiltigt eller större än gränsen.");
  }
  const truncatedInput = z.enum(["true", "false"]).safeParse(form.get("audioTruncated") ?? "false");
  if (!truncatedInput.success) return fail("Ogiltig ljudlängd.");
  const audioTruncated = truncatedInput.data === "true";

  const { data: asset, error: assetError } = await db
    .from("media_assets")
    .select("id,kind,mime_type,original_filename,analysis")
    .match({ id, workspace_id: context.workspaceId })
    .is("deleted_at", null)
    .maybeSingle();
  if (assetError) return fail("Kunde inte läsa videon.", 500);
  if (!asset || !asset.mime_type.startsWith("video/")) return fail("Videon hittades inte.", 404);

  const { data: derivative, error: derivativeError } = await db
    .from("media_derivatives")
    .select("storage_bucket,storage_path")
    .match({ media_asset_id: id, workspace_id: context.workspaceId, derivative_type: "thumbnail" })
    .maybeSingle();
  if (derivativeError) return fail("Kunde inte läsa videons förhandsbild.", 500);
  if (!derivative) return fail("Videon saknar en förhandsbild. Försök analysera den igen.", 409);

  const { data: image, error: imageError } = await db.storage
    .from(derivative.storage_bucket)
    .download(derivative.storage_path);
  if (imageError || !image) return fail("Videons förhandsbild kunde inte hämtas.", 500);
  if (image.size > 2_000_000) return fail("Videons förhandsbild är för stor.", 413);
  const { error: processingError } = await db.from("media_assets").update({
    analysis_status: "processing",
    analysis_claimed_by: "browser",
    analysis_claimed_at: new Date().toISOString(),
  })
    .match({ id, workspace_id: context.workspaceId });
  if (processingError) return fail("Analysen kunde inte startas.", 500);

  let transcript = "";
  let audioError: string | null = null;
  if (audioFile) {
    try {
      const extension = audioTypes.get(audioType) ?? "webm";
      const audioForApi = new File([await audioFile.arrayBuffer()], `clip.${extension}`, { type: audioType });
      const transcription = await new OpenAI({ apiKey, maxRetries: 0 }).audio.transcriptions.create({
        file: audioForApi,
        model: process.env.OPENAI_TRANSCRIPTION_MODEL || "gpt-transcribe",
      });
      transcript = transcription.text.trim().slice(0, 3_000);
    } catch {
      audioError = "Talet kunde inte transkriberas. Namn och kategori analyserades utifrån bilden.";
    }
  } else {
    audioError = "Ljudet kunde inte läsas i webbläsaren. Namn och kategori analyserades utifrån bilden.";
  }

  let result: ReturnType<typeof mediaAnalysisSchema.parse>;
  try {
    const imageBase64 = Buffer.from(await image.arrayBuffer()).toString("base64");
    const vision = await new OpenAI({ apiKey, maxRetries: 0 }).responses.parse({
      store: false,
      model: process.env.OPENAI_MEDIA_MODEL || process.env.OPENAI_MODEL || "gpt-6-luna",
      input: [{
        role: "user",
        content: [
          { type: "input_text", text: buildMediaAnalysisPrompt(asset.original_filename, transcript) },
          {
            type: "input_image",
            image_url: `data:image/jpeg;base64,${imageBase64}`,
            detail: "low",
          },
        ],
      }],
      text: { format: zodTextFormat(mediaAnalysisSchema, "media_analysis") },
    });
    if (!vision.output_parsed) {
      const { error } = await db.from("media_assets").update({
        analysis_status: "failed",
        analysis_claimed_by: null,
        analysis_claimed_at: null,
      })
        .match({ id, workspace_id: context.workspaceId });
      if (error) return fail("Analysen misslyckades och statusen kunde inte sparas.", 500);
      return fail("OpenAI kunde inte analysera videon. Försök igen.", 502);
    }
    result = vision.output_parsed;
  } catch {
    const { error } = await db.from("media_assets").update({
      analysis_status: "failed",
      analysis_claimed_by: null,
      analysis_claimed_at: null,
    })
      .match({ id, workspace_id: context.workspaceId });
    if (error) return fail("Analysen misslyckades och statusen kunde inte sparas.", 500);
    return fail("OpenAI kunde inte analysera videon. Försök igen.", 502);
  }

  const previousAnalysis = asset.analysis && typeof asset.analysis === "object" && !Array.isArray(asset.analysis)
    ? asset.analysis as Record<string, unknown>
    : {};
  const analysis = {
    ...previousAnalysis,
    topic: result.topic,
    opinion: result.opinion,
    summary: result.summary,
    tags: result.tags,
    audio_analyzed: Boolean(transcript),
    audio_truncated: audioTruncated,
    audio_error: audioError,
    worker_queue: false,
    worker_error: null,
  };
  const { error: updateError } = await db.from("media_assets").update({
    display_name: result.displayName,
    kind: result.kind,
    analysis_status: "completed",
    analysis_claimed_by: null,
    analysis_claimed_at: null,
    analysis,
  }).match({ id, workspace_id: context.workspaceId });
  if (updateError) return fail("Analysen blev klar men kunde inte sparas.", 500);

  return Response.json({
    displayName: result.displayName,
    kind: result.kind,
    topic: result.topic,
    opinion: result.opinion,
    summary: result.summary,
    tags: result.tags,
    audioAnalyzed: Boolean(transcript),
    audioTruncated,
    audioError,
  });
}

export async function GET(_request: Request, { params }: Route) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return fail("Ogiltigt media-ID.");
  const context = await getStudioContext();
  if (!context) return fail("Behörighet saknas.", 403);
  const db = await createClient();
  const [{ data: asset, error: assetError }, { data: derivatives, error: derivativeError }] = await Promise.all([
  db.from("media_assets").select("display_name,kind,mime_type,analysis_status,analysis")
      .match({ id, workspace_id: context.workspaceId }).is("deleted_at", null).maybeSingle(),
    db.from("media_derivatives").select("derivative_type,storage_path")
      .match({ media_asset_id: id, workspace_id: context.workspaceId })
      .in("derivative_type", ["thumbnail", "browser_proxy"]),
  ]);
  if (assetError || derivativeError) return fail("Kunde inte läsa analysstatusen.", 500);
  if (!asset) return fail("Videon hittades inte.", 404);
  if (!asset.mime_type.startsWith("video/")) return fail("Endast videofiler har analysstatus.", 400);
  const analysis = asset.analysis && typeof asset.analysis === "object" && !Array.isArray(asset.analysis)
    ? asset.analysis as Record<string, unknown>
    : {};
  const derivative = (type: string) => derivatives?.find((item) => item.derivative_type === type)?.storage_path ?? null;
  return Response.json({
    status: asset.analysis_status,
    displayName: asset.display_name,
    kind: asset.kind,
    topic: typeof analysis.topic === "string" ? analysis.topic : undefined,
    opinion: typeof analysis.opinion === "string" ? analysis.opinion : undefined,
    summary: typeof analysis.summary === "string" ? analysis.summary : undefined,
    audioError: typeof analysis.audio_error === "string" ? analysis.audio_error : null,
    workerError: typeof analysis.worker_error === "string" ? analysis.worker_error : null,
    workerQueued: analysis.worker_queue === true,
    thumbnailPath: derivative("thumbnail"),
    browserProxyPath: derivative("browser_proxy"),
  });
}
