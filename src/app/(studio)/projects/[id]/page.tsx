import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { renderCompositionSchema, isOriginal } from "@/lib/render/composition";
import { VideoEditor } from "@/components/editor/video-editor";
import { projectsFixture } from "@/lib/fixtures";
import { getProjects, getStudioContext } from "@/lib/data/studio";
import { isFixtureMode } from "@/lib/env";

type ProjectPageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const { id } = await params;
  const context = isFixtureMode ? null : await getStudioContext();
  const projects = isFixtureMode ? projectsFixture : context ? await getProjects(context.workspaceId) : [];
  const project = projects.find((item) => item.id === id);
  return { title: project?.title ?? "Videoprojekt" };
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { id } = await params;
  const context = isFixtureMode ? null : await getStudioContext();
  const projects = isFixtureMode ? projectsFixture : context ? await getProjects(context.workspaceId) : [];
  const project = projects.find((item) => item.id === id);
  if (!project) notFound();
  if (!context) return <VideoEditor project={project} assets={[]} demo />;
  const db = await createClient();
  const { workspaceId: workspace_id } = context;
  const { data: row, error } = await db.from("video_projects").select("current_version_id,recommended_media_asset_id").match({ workspace_id, id }).single();
  if (error) throw error;
  const { data, error: mediaError } = await db.from("media_assets")
    .select("id,storage_bucket,storage_path,display_name,mime_type").eq("workspace_id", workspace_id).is("deleted_at", null);
  if (mediaError) throw mediaError;
  const { data: derivatives, error: derivativeError } = await db.from("media_derivatives")
    .select("media_asset_id,derivative_type,storage_path").eq("workspace_id", workspace_id)
    .eq("derivative_type", "browser_proxy");
  if (derivativeError) throw derivativeError;
  const proxyByAsset = new Map((derivatives ?? []).map((item) => [item.media_asset_id, item.storage_path]));
  const assets = data.filter(a => isOriginal(workspace_id, a.storage_bucket, a.storage_path))
    .map(a => ({
      id: a.id,
      path: proxyByAsset.get(a.id) ?? a.storage_path,
      bucket: proxyByAsset.has(a.id) ? "media-derivatives" as const : "media-originals" as const,
      name: a.display_name,
      type: a.mime_type,
    }));
  const version = row.current_version_id;
  const saved = version ? await db.from("video_versions").select("composition")
    .match({ workspace_id, project_id: id, id: version }).single() : null;
  if (saved?.error) throw saved.error;
  const composition = saved ? renderCompositionSchema.parse(saved.data.composition) : null;
  const audio = composition?.audio;
  return <VideoEditor project={project} assets={assets} version={version}
    clip={composition?.clips[0].assetId ?? row.recommended_media_asset_id ?? undefined}
    audio={audio?.mode === "voiceover" ? assets.find(a => a.path === audio.storagePath)?.id : audio?.mode} />;
}
