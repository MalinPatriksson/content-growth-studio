import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { MediaAsset, VideoProject } from "@/lib/types";

export type StudioContext = {
  userId: string;
  displayName: string;
  workspaceId: string;
  workspaceName: string;
  role: string;
  brandId: string;
  brandName: string;
  creators: Array<{ id: string; name: string }>;
};

export async function getStudioContext(): Promise<StudioContext | null> {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const userId = typeof authData?.claims?.sub === "string" ? authData.claims.sub : null;
  if (!userId) return null;

  const { data: membership, error: membershipError } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();
  if (membershipError || !membership) return null;

  const [{ data: profile }, { data: workspace }, { data: brand }, { data: creators }] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
    supabase.from("workspaces").select("name").eq("id", membership.workspace_id).maybeSingle(),
    supabase.from("brands").select("id, name").eq("workspace_id", membership.workspace_id).eq("is_active", true).limit(1).maybeSingle(),
    supabase.from("creator_profiles").select("id, name").eq("workspace_id", membership.workspace_id).eq("is_active", true).order("name"),
  ]);
  if (!workspace || !brand) return null;

  return {
    userId,
    displayName: profile?.display_name ?? "Inbjuden användare",
    workspaceId: membership.workspace_id,
    workspaceName: workspace.name,
    role: membership.role,
    brandId: brand.id,
    brandName: brand.name,
    creators: creators ?? [],
  };
}

const accents = ["#d9ff5b", "#ffc86b", "#a9d8ff", "#d8d1e8"];

export async function getProjects(workspaceId: string): Promise<VideoProject[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("video_projects")
    .select("id, title, concept, hook, screen_text, voiceover_script, target_duration_ms, media_direction, caption, hashtags, first_comment, cover_suggestion, status, updated_at, creator_profiles!video_projects_creator_workspace_fk(name)")
    .eq("workspace_id", workspaceId)
    .is("archived_at", null)
    .order("updated_at", { ascending: false });
  if (error) throw error;

  function creatorName(value: { name: string } | { name: string }[] | null) {
    return (Array.isArray(value) ? value[0] : value)?.name ?? "Spendly";
  }
  return (data ?? []).map((row, index) => ({
    id: row.id,
    title: row.title,
    concept: row.concept,
    hook: row.hook,
    screenText: row.screen_text,
    voiceoverScript: row.voiceover_script,
    durationSeconds: Math.round(row.target_duration_ms / 1000),
    mediaDirection: row.media_direction,
    caption: row.caption,
    hashtags: row.hashtags,
    firstComment: row.first_comment,
    coverSuggestion: row.cover_suggestion,
    status: row.status === "rendering" ? "approved" : row.status === "archived" ? "draft" : row.status,
    creator: creatorName(row.creator_profiles),
    updatedAt: new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short" }).format(new Date(row.updated_at)),
    accent: accents[index % accents.length],
  }));
}

export async function getMediaAssets(workspaceId: string): Promise<MediaAsset[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("media_assets")
    .select("id, display_name, storage_path, kind, mime_type, analysis_status, duration_ms, width, height, analysis")
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;

  const { data: derivatives, error: derivativesError } = await supabase.from("media_derivatives")
    .select("media_asset_id, derivative_type, storage_path")
    .eq("workspace_id", workspaceId)
    .in("derivative_type", ["thumbnail", "browser_proxy"])
    .order("created_at", { ascending: false });
  if (derivativesError) throw derivativesError;
  const thumbnailByAsset = new Map((derivatives ?? []).filter((row) => row.derivative_type === "thumbnail").map((row) => [row.media_asset_id, row.storage_path]));
  const proxyByAsset = new Map((derivatives ?? []).filter((row) => row.derivative_type === "browser_proxy").map((row) => [row.media_asset_id, row.storage_path]));

  return (data ?? []).map((row, index) => {
    const analysis = row.analysis && typeof row.analysis === "object" && !Array.isArray(row.analysis)
      ? row.analysis as Record<string, unknown>
      : {};
    const text = (value: unknown) => typeof value === "string" ? value : undefined;
    const analysisNote = text(analysis.audio_error)
      ?? text(analysis.worker_error)
      ?? (analysis.worker_queue === true ? "Väntar på videoworkern på Macen." : undefined)
      ?? (analysis.audio_truncated === true ? "Tal analyserades från videons första två minuter." : undefined)
      ?? (analysis.audio_analyzed === false ? "Ingen tydlig taltranskribering hittades." : undefined);
    return {
      id: row.id,
      name: row.display_name,
      path: row.storage_path,
      thumbnailPath: thumbnailByAsset.get(row.id),
      browserProxyPath: proxyByAsset.get(row.id),
      mimeType: row.mime_type,
      analysisStatus: row.analysis_status,
      topic: text(analysis.topic),
      opinion: text(analysis.opinion),
      summary: text(analysis.summary),
      analysisNote,
      kind: row.kind === "published_video" ? "lifestyle" : row.kind,
      durationSeconds: row.duration_ms ? row.duration_ms / 1000 : undefined,
      dimensions: row.width && row.height ? `${row.width} × ${row.height}` : undefined,
      usedCount: typeof analysis.used_count === "number" ? analysis.used_count : 0,
      color: accents[index % accents.length],
      label: row.kind === "screen_recording" ? "Skärminspelning" : row.kind === "selfie" ? "Selfievideo" : row.kind === "audio" ? "Voiceover" : row.kind === "image" ? "Bild" : "Vardagsklipp",
    };
  });
}
