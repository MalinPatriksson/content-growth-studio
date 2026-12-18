import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const env = process.env;
const url = env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(url, "https://cxefwpuxdrufzwiqnrlo.supabase.co");
const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY);
const jar = new Map();
const client = createServerClient(url, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
  cookies: {
    getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
    setAll: entries => entries.forEach(({ name, value }) => jar.set(name, value)),
  },
});
const workspace_id = randomUUID();
const brand_id = randomUUID();
const password = randomUUID() + "Aa1!";
const email = `flow-${workspace_id}@example.com`;
const originals = [];
const outputs = [];
function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}
async function request(path, method = "GET", body) {
  const response = await fetch("http://127.0.0.1:3000" + path, {
    method, redirect: "manual", body: JSON.stringify(body),
    headers: { cookie: Array.from(jar, ([k,v]) => k+"="+v).join("; "), "content-type": "application/json" },
  });
  const result = await response.json().catch(() => null);
  assert(response.ok && result, `${path}: ${response.status} ${result?.error ?? ""}`);
  return result;
}
const source = z.string().regex(/\.mp4$/i).optional().parse(env.STUDIO_TEST_MP4);
const clipFile = source ?? `/tmp/studio-${workspace_id}.mp4`;
const toneFile = `/tmp/studio-${workspace_id}.wav`;
const file = `/tmp/studio-${workspace_id}-output.mp4`;
let seconds = 2;
if (source) {
  const duration = execFileSync("ffprobe", ["-v","error","-show_entries","format=duration","-of","csv=p=0",source]);
  seconds = z.number().int().min(1).max(600).parse(Math.ceil(Number(duration)));
  execFileSync("ffmpeg", ["-loglevel","error","-i",source,"-map","0:a:0","-ac","1","-ar","44100",toneFile]);
} else {
  execFileSync("ffmpeg", ["-loglevel","error","-f","lavfi","-i","testsrc2=size=360x640:rate=30:duration=1","-c:v","libx264",clipFile]);
  execFileSync("ffmpeg", ["-loglevel","error","-f","lavfi","-i","sine=frequency=330:duration=0.6",toneFile]);
}
const user = unwrap(await admin.auth.admin.createUser({ email, password, email_confirm: true })).user;
try {
  unwrap(await admin.from("workspaces").insert({ id: workspace_id, name: "Flow test", slug: workspace_id }));
  unwrap(await admin.from("workspace_members").insert({ workspace_id, user_id: user.id, role: "creator" }));
  unwrap(await admin.from("brands").insert({ workspace_id, id: brand_id, name: "Spendly", slug: "flow-test" }));
  unwrap(await client.auth.signInWithPassword({ email, password }));
  async function upload(file, mime_type, kind) {
    const id = randomUUID();
    const storage_path = `${workspace_id}/${id}/original.${file.split(".").pop()}`;
    const content = await readFile(file);
    unwrap(await client.storage.from("media-originals").upload(storage_path, content, { contentType: mime_type }));
    originals.push(storage_path);
    unwrap(await client.from("media_assets").insert({
      workspace_id, brand_id, id, uploaded_by: user.id, kind, mime_type, storage_path,
      original_filename: file.split("/").pop(), bytes: content.length,
    }));
    return id;
  }
  const clipId = await upload(clipFile, "video/mp4", "screen_recording");
  const audio = await upload(toneFile, "audio/wav", "audio");
  console.log("PASS authenticated uploads");
  let id;
  if (process.argv.includes("--ai")) {
    const generated = await request("/api/ai/generate", "POST", {
      workspaceId: workspace_id, brandId: brand_id, count: 1, brief: "Ett kort test om vardagsekonomi utan produktpåståenden.",
    });
    assert.equal(generated.savedIds.length, 1);
    id = generated.savedIds[0];
    console.log("PASS one AI concept persisted");
  } else {
    id = unwrap(await client.from("video_projects").insert({ workspace_id, brand_id, title: "Flow test", created_by: user.id }).select("id").single()).id;
  }
  const route = "/api/projects/" + id;
  const body = { clipId, audio, durationSeconds: seconds, screenText: source ? "" : "Tekniskt prov", voiceoverScript: source ? "" : "Testton", enqueue: true };
  const { versionId } = await request(route, "PATCH", body);
  assert.equal((await request(route, "PATCH", body)).versionId, versionId);
  for (const [path, marker] of [["/", "Din studio"], ["/media", clipId], ["/projects", "Videoprojekt"], ["/projects/"+id, source ? "Spara och exportera" : "Tekniskt prov"], ["/create", "Kreativ profil"]]) {
    const response = await fetch("http://127.0.0.1:3000"+path, {
      redirect: "manual", headers: { cookie: Array.from(jar, ([k,v]) => k+"="+v).join("; ") },
    });
    const html = await response.text();
    assert(response.ok && html.includes(marker) && !html.includes("NEXT_HTTP_ERROR_FALLBACK"), path+" failed");
  }
  console.log("PASS authenticated studio pages");
  const jobs = unwrap(await admin.from("render_jobs").select("id,workspace_id").in("status", ["queued","claimed","rendering"]));
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].workspace_id, workspace_id);
  outputs.push(`${workspace_id}/renders/${jobs[0].id}.mp4`);
  console.log("PASS edit, version, idempotent enqueue");
  execFileSync(process.execPath, ["--import","tsx","worker/index.ts","--once"], { stdio: ["ignore","ignore","inherit"], timeout: 90000 });
  const result = await request(route + "?version=" + versionId);
  assert.equal(result.status, "completed");
  const response = await fetch(result.url);
  assert(response.ok);

  await writeFile(file, Buffer.from(await response.arrayBuffer()));
  const streams = JSON.parse(execFileSync("ffprobe", ["-v","error","-show_streams","-of","json",file])).streams;
  assert(streams.some(s => s.codec_name === "h264" && s.width === 1080 && s.height === 1920 && Number(s.duration) === seconds));
  assert(streams.some(s => s.codec_name === "aac" && Number(s.duration) >= seconds - 0.05));
  console.log("PASS signed MP4 download, 1080x1920 H.264/AAC", seconds);
  if (source) console.log("Downloaded", file);
} finally {
  await Promise.allSettled((source ? [toneFile] : [clipFile, toneFile, file]).map(path => unlink(path)));
  if (outputs.length) unwrap(await admin.storage.from("media-derivatives").remove(outputs));
  if (originals.length) unwrap(await admin.storage.from("media-originals").remove(originals));
  for (const table of ["render_jobs","video_projects","media_assets"]) {
    unwrap(await admin.from(table).delete().eq("workspace_id", workspace_id));
  }
  unwrap(await admin.from("workspaces").delete().eq("id", workspace_id));
  unwrap(await admin.auth.admin.deleteUser(user.id));
  console.log("PASS temporary workspace and account removed");
}
