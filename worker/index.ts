import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { buildMediaAnalysisPrompt } from "../src/lib/media/analysis-prompt";
import { mediaAnalysisSchema } from "../src/lib/media/analysis-schema";
import { isOriginal, renderCompositionSchema, type RenderComposition } from "../src/lib/render/composition";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const workerId = process.env.RENDER_WORKER_ID ?? "local-mac-mini";
const pollMs = Number(process.env.RENDER_WORKER_POLL_INTERVAL_MS ?? 5000);

if (!url || !serviceKey) throw new Error("NEXT_PUBLIC_SUPABASE_URL och SUPABASE_SERVICE_ROLE_KEY krävs för workern.");
const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

type ClaimedJob = {
  id: string;
  workspace_id: string;
  video_version_id: string;
  attempt_count: number;
  max_attempts: number;
};

function run(command: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", shell: false });
    child.once("error", reject);
    child.once("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} avslutades med kod ${code}`))));
  });
}

function runOutput(command: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"], shell: false });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => { stdout += chunk.toString(); });
    child.stderr.on("data", (chunk: Buffer) => { stderr = `${stderr}${chunk.toString()}`.slice(-4000); });
    child.once("error", reject);
    child.once("exit", (code) => (code === 0 ? resolve(stdout) : reject(new Error(`${command} avslutades med kod ${code}: ${stderr}`))));
  });
}

async function download(bucket: string, path: string, target: string) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 300);
  if (error) throw error;
  const response = await fetch(data.signedUrl);
  if (!response.ok) throw new Error(`Kunde inte hämta ${path}: ${response.status}`);
  await writeFile(target, Buffer.from(await response.arrayBuffer()));
}

type PendingMedia = {
  id: string;
  workspace_id: string;
  uploaded_by: string;
  storage_bucket: string;
  storage_path: string;
  original_filename: string;
  analysis: unknown;
};

async function uploadMediaDerivative(
  asset: PendingMedia,
  derivativeType: "thumbnail" | "browser_proxy",
  path: string,
  filePath: string,
  mimeType: string,
) {
  const { data: existing, error: existingError } = await supabase.from("media_derivatives")
    .select("storage_path")
    .match({ workspace_id: asset.workspace_id, media_asset_id: asset.id, derivative_type: derivativeType })
    .maybeSingle();
  if (existingError) throw existingError;
  const targetPath = existing?.storage_path ?? path;
  const contents = await readFile(filePath);
  const { error: uploadError } = await supabase.storage.from("media-derivatives").upload(targetPath, contents, {
    contentType: mimeType,
    upsert: true,
  });
  if (uploadError) throw uploadError;
  const { error: rowError } = await supabase.from("media_derivatives").upsert({
    workspace_id: asset.workspace_id,
    media_asset_id: asset.id,
    created_by: asset.uploaded_by,
    derivative_type: derivativeType,
    storage_bucket: "media-derivatives",
    storage_path: targetPath,
    mime_type: mimeType,
    bytes: contents.byteLength,
  }, { onConflict: "media_asset_id,derivative_type" });
  if (rowError) throw rowError;
}

async function processPendingMedia(asset: PendingMedia) {
  const directory = await mkdtemp(join(tmpdir(), "content-studio-media-"));
  const source = join(directory, "source");
  const thumbnail = join(directory, "thumbnail.jpg");
  const proxy = join(directory, "browser-compatible.mp4");
  const audio = join(directory, "speech.mp3");
  try {
    if (!isOriginal(asset.workspace_id, asset.storage_bucket, asset.storage_path)) throw new Error("Ogiltig mediesökväg.");
    await download(asset.storage_bucket, asset.storage_path, source);
    const durationValue = await runOutput("ffprobe", [
      "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", source,
    ]);
    const duration = Number.parseFloat(durationValue);
    if (!Number.isFinite(duration) || duration <= 0) throw new Error("Videons längd kunde inte läsas.");
    const seek = Math.max(0, Math.min(duration * 0.4, duration - 0.1));

    await run("ffmpeg", [
      "-y", "-ss", seek.toFixed(3), "-i", source, "-frames:v", "1",
      "-vf", "scale=640:640:force_original_aspect_ratio=decrease", "-q:v", "3", thumbnail,
    ]);
    await run("ffmpeg", [
      "-y", "-i", source, "-map", "0:v:0", "-map", "0:a?",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", proxy,
    ]);

    const thumbnailPath = `${asset.workspace_id}/thumbnails/${asset.id}/worker.jpg`;
    const proxyPath = `${asset.workspace_id}/browser-proxies/${asset.id}/compatible.mp4`;
    await uploadMediaDerivative(asset, "thumbnail", thumbnailPath, thumbnail, "image/jpeg");
    await uploadMediaDerivative(asset, "browser_proxy", proxyPath, proxy, "video/mp4");

    let audioBuffer: Buffer | null = null;
    let audioError: string | null = null;
    try {
      await run("ffmpeg", [
        "-y", "-i", source, "-t", "120", "-map", "0:a:0", "-vn",
        "-ac", "1", "-ar", "16000", "-c:a", "libmp3lame", "-b:a", "64k", audio,
      ]);
      audioBuffer = await readFile(audio);
      if (!audioBuffer.byteLength || audioBuffer.byteLength > 3_500_000) {
        audioBuffer = null;
        audioError = "Ljudspåret kunde inte förberedas för transkribering.";
      }
    } catch {
      audioError = "Videons ljudspår kunde inte läsas.";
    }

    let transcript = "";
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY saknas i worker-miljön.");
    const openai = new OpenAI({ apiKey, maxRetries: 0 });
    if (audioBuffer) {
      try {
        const audioFile = new File([new Uint8Array(audioBuffer)], "speech.mp3", { type: "audio/mpeg" });
        const result = await openai.audio.transcriptions.create({
          file: audioFile,
          model: process.env.OPENAI_TRANSCRIPTION_MODEL || "gpt-transcribe",
        });
        transcript = result.text.trim().slice(0, 3_000);
      } catch {
        audioError = "Talet kunde inte transkriberas. Videon analyserades utifrån bilden.";
      }
    } else {
      audioError ??= "Inget ljud kunde läsas från videon. Videon analyserades utifrån bilden.";
    }

    const image = await readFile(thumbnail);
    if (image.byteLength > 2_000_000) throw new Error("Videons förhandsbild är för stor.");
    const imageBase64 = image.toString("base64");
    const vision = await openai.responses.parse({
      store: false,
      model: process.env.OPENAI_MEDIA_MODEL || process.env.OPENAI_MODEL || "gpt-6-luna",
      input: [{
        role: "user",
        content: [
          { type: "input_text", text: buildMediaAnalysisPrompt(asset.original_filename, transcript) },
          { type: "input_image", image_url: `data:image/jpeg;base64,${imageBase64}`, detail: "low" },
        ],
      }],
      text: { format: zodTextFormat(mediaAnalysisSchema, "media_analysis") },
    });
    if (!vision.output_parsed) throw new Error("OpenAI kunde inte analysera videon.");

    const previous = asset.analysis && typeof asset.analysis === "object" && !Array.isArray(asset.analysis)
      ? asset.analysis as Record<string, unknown>
      : {};
    const result = vision.output_parsed;
    const { error } = await supabase.from("media_assets").update({
      display_name: result.displayName,
      kind: result.kind,
      analysis_status: "completed",
      analysis_claimed_by: null,
      analysis_claimed_at: null,
      analysis: {
        ...previous,
        topic: result.topic,
        opinion: result.opinion,
        summary: result.summary,
        tags: result.tags,
        audio_analyzed: Boolean(transcript),
        audio_truncated: duration > 120,
        audio_error: audioError,
        worker_queue: false,
        worker_error: null,
      },
    }).match({ id: asset.id, workspace_id: asset.workspace_id });
    if (error) throw error;
    console.log(`Videomedia ${asset.id} analyserad och proxy skapad.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Okänt videoanalysfel";
    const previous = asset.analysis && typeof asset.analysis === "object" && !Array.isArray(asset.analysis)
      ? asset.analysis as Record<string, unknown>
      : {};
    const { error: updateError } = await supabase.from("media_assets").update({
      analysis_status: "failed",
      analysis_claimed_by: null,
      analysis_claimed_at: null,
      analysis: { ...previous, worker_queue: false, worker_error: message.slice(0, 500) },
    }).match({ id: asset.id, workspace_id: asset.workspace_id });
    if (updateError) throw updateError;
    console.error(`Reservanalysen av ${asset.id} misslyckades: ${message}`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function tickMediaAnalysis() {
  const staleBefore = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { error: resetError } = await supabase.from("media_assets").update({
    analysis_status: "pending",
    analysis_claimed_by: null,
    analysis_claimed_at: null,
  }).eq("analysis_status", "processing").lt("analysis_claimed_at", staleBefore);
  if (resetError) throw resetError;

  const { data: candidates, error } = await supabase.from("media_assets")
    .select("id,workspace_id,uploaded_by,storage_bucket,storage_path,original_filename,analysis")
    .eq("analysis_status", "pending")
    .like("mime_type", "video/%")
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) throw error;
  const candidate = candidates?.[0] as PendingMedia | undefined;
  if (!candidate) return;

  const { data: claimed, error: claimError } = await supabase.from("media_assets")
    .update({
      analysis_status: "processing",
      analysis_claimed_by: workerId,
      analysis_claimed_at: new Date().toISOString(),
    })
    .match({ id: candidate.id, workspace_id: candidate.workspace_id, analysis_status: "pending" })
    .select("id,workspace_id,uploaded_by,storage_bucket,storage_path,original_filename,analysis")
    .maybeSingle();
  if (claimError) throw claimError;
  if (claimed) await processPendingMedia(claimed as PendingMedia);
}

function escapeXml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function wrapOverlayText(text: string, fontSize: number) {
  const maxCharacters = Math.max(8, Math.floor(850 / (fontSize * 0.58)));
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxCharacters || !line) line = candidate;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 6);
}

async function createOverlay(composition: RenderComposition, target: string) {
  if (!composition.overlay) return null;
  const overlay = composition.overlay;
  const lines = wrapOverlayText(overlay.text, overlay.fontSize);
  const lineHeight = Math.round(overlay.fontSize * 1.12);
  const boxHeight = lines.length * lineHeight + 56;
  const y = Math.round((composition.height - boxHeight) * overlay.y);
  const textStart = y + 28 + overlay.fontSize;
  const tspans = lines.map((line, index) => `<tspan x="540" y="${textStart + index * lineHeight}">${escapeXml(line)}</tspan>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">
    <rect x="70" y="${y}" width="940" height="${boxHeight}" rx="28" fill="${overlay.backgroundColor}" />
    <text text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${overlay.fontSize}" font-weight="700" fill="${overlay.textColor}">${tspans}</text>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(target);
  return target;
}

function buildFilter(composition: RenderComposition, overlayInputIndex: number | null) {
  const clips = composition.clips.map((clip, index) => {
    const start = clip.trimStartMs / 1000;
    const end = clip.trimEndMs / 1000;
    return `[${index}:v]trim=start=${start}:end=${end},setpts=(PTS-STARTPTS)/${clip.playbackRate},scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=${composition.fps},setsar=1[v${index}]`;
  });
  const streams = composition.clips.map((_, index) => `[v${index}]`).join("");
  const concat = `${streams}concat=n=${composition.clips.length}:v=1:a=0,tpad=stop_mode=clone:stop_duration=${composition.durationMs / 1000}[base]`;
  if (overlayInputIndex === null) return [...clips, concat, "[base]null[vout]"].join(";");
  const overlay = `[${overlayInputIndex}:v]format=rgba[overlay];[base][overlay]overlay=0:0:format=auto:shortest=1[vout]`;
  return [...clips, concat, overlay].join(";");
}

async function render(job: ClaimedJob, directory: string) {
  const { data: version, error } = await supabase.from("video_versions").select("composition").eq("id", job.video_version_id).eq("workspace_id", job.workspace_id).single();
  if (error) throw error;
  const composition = renderCompositionSchema.parse(version.composition);
  const sources = [...composition.clips];
  const inputs = composition.audio.mode === "voiceover" ? [...sources, composition.audio] : sources;
  for (const input of inputs) {
    if (!isOriginal(job.workspace_id, input.storageBucket, input.storagePath)) throw new Error("Ogiltig mediesökväg.");
  }

  const clipFiles: string[] = [];
  for (const [index, clip] of composition.clips.entries()) {
    const target = join(directory, `clip-${index}.source`);
    await download(clip.storageBucket, clip.storagePath, target);
    clipFiles.push(target);
  }
  const overlayFile = composition.overlay ? join(directory, "overlay.png") : null;
  if (overlayFile) await createOverlay(composition, overlayFile);

  let voiceoverFile: string | null = null;
  if (composition.audio.mode === "voiceover") {
    voiceoverFile = join(directory, "voiceover.source");
    await download(composition.audio.storageBucket, composition.audio.storagePath, voiceoverFile);
  }

  const output = join(directory, "output.mp4");
  const inputArgs = clipFiles.flatMap((file) => ["-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm,mp3,wav,aac", "-i", file]);
  const overlayInputIndex = overlayFile ? clipFiles.length : null;
  if (overlayFile) inputArgs.push("-loop", "1", "-i", overlayFile);
  const voiceoverInputIndex = clipFiles.length + (overlayFile ? 1 : 0);
  if (voiceoverFile) inputArgs.push("-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm,mp3,wav,aac", "-i", voiceoverFile);
  const args = ["-y", ...inputArgs, "-filter_complex", buildFilter(composition, overlayInputIndex), "-map", "[vout]"];
  if (voiceoverFile) args.push("-map", `${voiceoverInputIndex}:a`, "-c:a", "aac", "-b:a", "192k", "-af", "apad");
  else if (composition.audio.mode === "original") args.push("-map", "0:a?", "-c:a", "aac", "-b:a", "192k");
  else args.push("-an");
  args.push("-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-t", String(composition.durationMs / 1000), output);

  await run("ffmpeg", args);
  const outputPath = `${job.workspace_id}/renders/${job.id}.mp4`;
  const file = await import("node:fs/promises").then((fs) => fs.readFile(output));
  const { error: uploadError } = await supabase.storage.from("media-derivatives").upload(outputPath, file, { contentType: "video/mp4", upsert: false });
  if (uploadError) {
    // An earlier attempt may have uploaded successfully before losing its lease.
    const { data: exists } = await supabase.storage.from("media-derivatives").exists(outputPath);
    if (!exists) throw uploadError;
  }
  return outputPath;
}

async function tick() {
  const { data, error } = await supabase.rpc("claim_render_job", { worker_name: workerId, lease_seconds: 300 });
  if (error) throw error;
  const job = data?.[0] as ClaimedJob | undefined;
  if (!job) return;
  const directory = await mkdtemp(join(tmpdir(), "content-studio-"));
  const lease = { id: job.id, locked_by: workerId, attempt_count: job.attempt_count, status: "claimed" };
  try {
    const outputPath = await render(job, directory);
    await supabase.from("render_jobs").update({ status: "completed", progress: 100, error_message: null, locked_by: null, output_bucket: "media-derivatives", output_path: outputPath, completed_at: new Date().toISOString(), locked_until: null }).match(lease).throwOnError();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Okänt renderingsfel";
    await supabase.from("render_jobs").update({ status: job.attempt_count >= job.max_attempts ? "failed" : "queued", error_message: message.slice(0, 2000), locked_by: null, locked_until: null }).match(lease).throwOnError();
    if (process.argv.includes("--once")) throw error;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function main() {
  await run("ffmpeg", ["-version"]);
  console.log(`Renderingsworker ${workerId} startad.`);
  for (;;) {
    await tick();
    await tickMediaAnalysis();
    if (process.argv.includes("--once")) return;
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}

void main();
