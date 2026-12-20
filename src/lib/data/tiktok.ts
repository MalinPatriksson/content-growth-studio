import "server-only";

import { createClient } from "@/lib/supabase/server";

export type TikTokConnectionSummary = {
  displayName: string;
  lastSyncedAt: string | null;
  scopes: string[];
  followerCount: number | null;
  followerChange: number | null;
  followerHistory: Array<{ capturedAt: string; followerCount: number }>;
};

export type TikTokDashboardVideo = {
  id: string;
  externalId: string;
  title: string;
  description: string;
  shareUrl: string;
  publishedAt: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  metricsSyncedAt: string;
  metricsChange: {
    views: number;
    likes: number;
    comments: number;
    shares: number;
  } | null;
  originalMedia: TikTokOriginalMediaOption | null;
  linkedProject: { id: string; title: string } | null;
};

export type TikTokProjectOption = {
  id: string;
  title: string;
};

export type TikTokOriginalMediaOption = {
  id: string;
  name: string;
  analysisStatus: string;
  topic: string | null;
  summary: string | null;
  opinion: string | null;
  tags: string[];
  audioAnalyzed: boolean;
};

function isTikTokStorageMissing(error: { code?: string } | null) {
  return error?.code === "42703" || error?.code === "42P01" || error?.code === "PGRST205";
}

function makeConnectionSummary(
  connection: { display_name: string; last_synced_at: string | null; scopes: string[] } | null,
  snapshots: Array<{ captured_at: string; follower_count: number }>,
): TikTokConnectionSummary | null {
  if (!connection) return null;
  const latest = snapshots[0];
  const earliest = snapshots.at(-1);
  return {
    displayName: connection.display_name,
    lastSyncedAt: connection.last_synced_at,
    scopes: connection.scopes,
    followerCount: latest?.follower_count ?? null,
    followerChange: latest && earliest && snapshots.length > 1
      ? latest.follower_count - earliest.follower_count
      : null,
    followerHistory: snapshots
      .slice()
      .reverse()
      .map((snapshot) => ({
        capturedAt: snapshot.captured_at,
        followerCount: snapshot.follower_count,
      })),
  };
}

export async function getTikTokConnectionSummary(workspaceId: string) {
  const db = await createClient();
  const [connectionResult, snapshotsResult] = await Promise.all([
    db.from("tiktok_connections")
      .select("display_name,last_synced_at,scopes")
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    db.from("tiktok_account_metric_snapshots")
      .select("captured_at,follower_count")
      .eq("workspace_id", workspaceId)
      .order("captured_at", { ascending: false })
      .limit(30),
  ]);
  if (isTikTokStorageMissing(connectionResult.error) || isTikTokStorageMissing(snapshotsResult.error)) {
    return { connection: null, storageReady: false as const };
  }
  if (connectionResult.error || snapshotsResult.error) throw new Error("Kunde inte läsa TikTok-anslutningens status.");

  return {
    connection: makeConnectionSummary(connectionResult.data, snapshotsResult.data ?? []),
    storageReady: true as const,
  };
}

export async function getTikTokDashboard(workspaceId: string) {
  const db = await createClient();
  const [connectionResult, publicationsResult, projectsResult, accountSnapshotsResult, mediaResult] = await Promise.all([
    db.from("tiktok_connections")
      .select("display_name,last_synced_at,scopes")
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    db.from("publications")
      .select("tiktok_video_id,project_id")
      .eq("workspace_id", workspaceId)
      .not("tiktok_video_id", "is", null),
    db.from("video_projects")
      .select("id,title")
      .eq("workspace_id", workspaceId)
      .is("archived_at", null)
      .order("updated_at", { ascending: false })
      .limit(200),
    db.from("tiktok_account_metric_snapshots")
      .select("captured_at,follower_count")
      .eq("workspace_id", workspaceId)
      .order("captured_at", { ascending: false })
      .limit(30),
    db.from("media_assets")
      .select("id,display_name,analysis_status,analysis")
      .eq("workspace_id", workspaceId)
      .eq("storage_bucket", "media-originals")
      .like("mime_type", "video/%")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(1000),
  ]);
  const queryErrors = [connectionResult.error, publicationsResult.error, projectsResult.error, accountSnapshotsResult.error, mediaResult.error];
  if (queryErrors.some(isTikTokStorageMissing)) {
    return { connection: null, videos: [], projects: [], mediaOptions: [], storageReady: false as const };
  }
  if (queryErrors.some(Boolean)) {
    throw new Error("Kunde inte läsa TikTok-analysen.");
  }

  const videoRows: Array<{
    id: string;
    external_id: string;
    title: string;
    description: string;
    share_url: string;
    published_at: string;
    view_count: number;
    like_count: number;
    comment_count: number;
    share_count: number;
    metrics_synced_at: string;
    original_media_asset_id: string | null;
  }> = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await db.from("tiktok_videos")
      .select("id,external_id,title,description,share_url,published_at,view_count,like_count,comment_count,share_count,metrics_synced_at,original_media_asset_id")
      .eq("workspace_id", workspaceId)
      .order("published_at", { ascending: false })
      .order("id").range(start, start + 999);
    if (isTikTokStorageMissing(error)) return { connection: null, videos: [], projects: [], mediaOptions: [], storageReady: false as const };
    if (error) throw new Error("Kunde inte läsa importerade TikTok-videor.");
    videoRows.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }

  const mediaOptions: TikTokOriginalMediaOption[] = (mediaResult.data ?? []).map((asset) => {
    const analysis = asset.analysis && typeof asset.analysis === "object" && !Array.isArray(asset.analysis)
      ? asset.analysis as Record<string, unknown>
      : {};
    return {
      id: asset.id,
      name: asset.display_name,
      analysisStatus: asset.analysis_status,
      topic: typeof analysis.topic === "string" ? analysis.topic : null,
      summary: typeof analysis.summary === "string" ? analysis.summary : null,
      opinion: typeof analysis.opinion === "string" ? analysis.opinion : null,
      tags: Array.isArray(analysis.tags) ? analysis.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 12) : [],
      audioAnalyzed: analysis.audio_analyzed === true,
    };
  });
  const mediaById = new Map(mediaOptions.map((asset) => [asset.id, asset]));

  const videoSnapshots: Array<{
    tiktok_video_id: string;
    view_count: number;
    like_count: number;
    comment_count: number;
    share_count: number;
    captured_at: string;
  }> = [];
  const snapshotLimit = Math.max(1000, Math.min(videoRows.length * 2, 5000));
  for (let start = 0; start < snapshotLimit; start += 1000) {
    const { data, error } = await db.from("tiktok_video_metric_snapshots")
      .select("tiktok_video_id,view_count,like_count,comment_count,share_count,captured_at")
      .eq("workspace_id", workspaceId)
      .order("captured_at", { ascending: false })
      .range(start, Math.min(start + 999, snapshotLimit - 1));
    if (isTikTokStorageMissing(error)) return { connection: null, videos: [], projects: [], mediaOptions: [], storageReady: false as const };
    if (error) throw new Error("Kunde inte läsa historisk TikTok-videostatistik.");
    videoSnapshots.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }

  const recentSnapshots = new Map<string, {
    latest: (typeof videoSnapshots)[number] | null;
    previous: (typeof videoSnapshots)[number] | null;
  }>();
  for (const snapshot of videoSnapshots) {
    const recent = recentSnapshots.get(snapshot.tiktok_video_id);
    if (!recent) recentSnapshots.set(snapshot.tiktok_video_id, { latest: snapshot, previous: null });
    else if (!recent.previous) recent.previous = snapshot;
  }
  const snapshotChanges = new Map(
    [...recentSnapshots].flatMap(([videoId, recent]) => recent.latest && recent.previous
      ? [[videoId, {
          views: recent.latest.view_count - recent.previous.view_count,
          likes: recent.latest.like_count - recent.previous.like_count,
          comments: recent.latest.comment_count - recent.previous.comment_count,
          shares: recent.latest.share_count - recent.previous.share_count,
        }] as const]
      : []),
  );

  const projectIds = [...new Set((publicationsResult.data ?? []).map((row) => row.project_id))];
  const linkedProjectsResult = projectIds.length > 0
    ? await db.from("video_projects").select("id,title").eq("workspace_id", workspaceId).in("id", projectIds)
    : { data: [], error: null };
  if (linkedProjectsResult.error) throw new Error("Kunde inte läsa länkade Studio-projekt.");

  const projectById = new Map((linkedProjectsResult.data ?? []).map((project) => [project.id, project]));
  const projectByVideoId = new Map(
    (publicationsResult.data ?? []).map((publication) => [
      publication.tiktok_video_id,
      projectById.get(publication.project_id) ?? null,
    ]),
  );
  const videos: TikTokDashboardVideo[] = videoRows.map((video) => {
    const project = projectByVideoId.get(video.id);
    return {
      id: video.id,
      externalId: video.external_id,
      title: video.title,
      description: video.description,
      shareUrl: video.share_url,
      publishedAt: video.published_at,
      viewCount: video.view_count,
      likeCount: video.like_count,
      commentCount: video.comment_count,
      shareCount: video.share_count,
      metricsSyncedAt: video.metrics_synced_at,
      metricsChange: snapshotChanges.get(video.id) ?? null,
      originalMedia: video.original_media_asset_id ? mediaById.get(video.original_media_asset_id) ?? null : null,
      linkedProject: project ? { id: project.id, title: project.title } : null,
    };
  });
  const connection = makeConnectionSummary(connectionResult.data, accountSnapshotsResult.data ?? []);
  const projects: TikTokProjectOption[] = (projectsResult.data ?? []).map((project) => ({
    id: project.id,
    title: project.title,
  }));

  return { connection, videos, projects, mediaOptions, storageReady: true as const };
}
