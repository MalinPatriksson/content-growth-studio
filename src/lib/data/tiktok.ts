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
  linkedProject: { id: string; title: string } | null;
};

export type TikTokProjectOption = {
  id: string;
  title: string;
};

function isTikTokStorageMissing(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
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
  const [connectionResult, videosResult, publicationsResult, projectsResult, accountSnapshotsResult] = await Promise.all([
    db.from("tiktok_connections")
      .select("display_name,last_synced_at,scopes")
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    db.from("tiktok_videos")
      .select("id,external_id,title,description,share_url,published_at,view_count,like_count,comment_count,share_count,metrics_synced_at")
      .eq("workspace_id", workspaceId)
      .order("published_at", { ascending: false })
      .limit(200),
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
  ]);
  const queryErrors = [connectionResult.error, videosResult.error, publicationsResult.error, projectsResult.error, accountSnapshotsResult.error];
  if (queryErrors.some(isTikTokStorageMissing)) {
    return { connection: null, videos: [], projects: [], storageReady: false as const };
  }
  if (queryErrors.some(Boolean)) {
    throw new Error("Kunde inte läsa TikTok-analysen.");
  }

  const videoIds = (videosResult.data ?? []).map((video) => video.id);
  const videoSnapshotsResult = videoIds.length > 0
    ? await db.from("tiktok_video_metric_snapshots")
        .select("tiktok_video_id,view_count,like_count,comment_count,share_count,captured_at")
        .eq("workspace_id", workspaceId)
        .in("tiktok_video_id", videoIds)
        .order("captured_at", { ascending: false })
        .limit(1000)
    : { data: [], error: null };
  if (isTikTokStorageMissing(videoSnapshotsResult.error)) {
    return { connection: null, videos: [], projects: [], storageReady: false as const };
  }
  if (videoSnapshotsResult.error) throw new Error("Kunde inte läsa historisk TikTok-videostatistik.");

  const recentSnapshots = new Map<string, {
    latest: (typeof videoSnapshotsResult.data)[number] | null;
    previous: (typeof videoSnapshotsResult.data)[number] | null;
  }>();
  for (const snapshot of videoSnapshotsResult.data ?? []) {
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
  const videos: TikTokDashboardVideo[] = (videosResult.data ?? []).map((video) => {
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
      linkedProject: project ? { id: project.id, title: project.title } : null,
    };
  });
  const connection = makeConnectionSummary(connectionResult.data, accountSnapshotsResult.data ?? []);
  const projects: TikTokProjectOption[] = (projectsResult.data ?? []).map((project) => ({
    id: project.id,
    title: project.title,
  }));

  return { connection, videos, projects, storageReady: true as const };
}
