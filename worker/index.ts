import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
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

async function download(bucket: string, path: string, target: string) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 300);
  if (error) throw error;
  const response = await fetch(data.signedUrl);
  if (!response.ok) throw new Error(`Kunde inte hämta ${path}: ${response.status}`);
  await writeFile(target, Buffer.from(await response.arrayBuffer()));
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
    if (process.argv.includes("--once")) return;
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}

void main();
