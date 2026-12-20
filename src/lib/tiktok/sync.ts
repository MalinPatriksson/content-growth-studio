import "server-only";
import { getTikTokProfile, listTikTokVideos, TikTokApiError } from "@/lib/tiktok/api";
import type { createClient } from "@/lib/supabase/server";
import { getValidTikTokAccessToken, type TikTokConnectionRow } from "@/lib/tiktok/server";

type TikTokDb = Awaited<ReturnType<typeof createClient>>;
const maxPagesPerSync = 10;

export async function syncTikTokWorkspace(
  db: TikTokDb,
  workspaceId: string,
  connection: TikTokConnectionRow,
) {
  let accessToken = await getValidTikTokAccessToken(db, connection);

  async function withValidToken<T>(request: (token: string) => Promise<T>) {
    try {
      return await request(accessToken);
    } catch (error) {
      if (!(error instanceof TikTokApiError) || error.code !== "access_token_invalid") throw error;
      accessToken = await getValidTikTokAccessToken(db, connection, true);
      return request(accessToken);
    }
  }

  const profile = await withValidToken(getTikTokProfile);
  if (profile.open_id !== connection.open_id) {
    throw new TikTokApiError("TikTok returnerade ett annat konto än det som är anslutet.", 502, "account_mismatch");
  }

  const byExternalId = new Map<string, Awaited<ReturnType<typeof listTikTokVideos>>["videos"][number]>();
  const seenCursors = new Set<number>();
  let cursor = connection.video_sync_cursor ?? undefined;
  let hasMore = false;
  let pagesFetched = 0;

  for (let pageNumber = 0; pageNumber < maxPagesPerSync; pageNumber += 1) {
    const page = await withValidToken((token) => listTikTokVideos(token, cursor));
    pagesFetched += 1;
    for (const video of page.videos) byExternalId.set(video.id, video);
    hasMore = page.has_more;
    if (!page.has_more) break;
    if (page.cursor === cursor || seenCursors.has(page.cursor)) {
      throw new TikTokApiError("TikTok återgav en upprepad sidmarkör. Försök synka igen.", 502, "repeated_cursor");
    }
    seenCursors.add(page.cursor);
    cursor = page.cursor;
  }

  const syncedAt = new Date().toISOString();
  const rows = [...byExternalId.values()].map((video) => ({
    workspace_id: workspaceId,
    external_id: video.id,
    title: video.title,
    description: video.video_description,
    share_url: video.share_url,
    duration_seconds: video.duration,
    published_at: new Date(video.create_time * 1000).toISOString(),
    view_count: video.view_count,
    like_count: video.like_count,
    comment_count: video.comment_count,
    share_count: video.share_count,
    metrics_synced_at: syncedAt,
  }));

  const storedVideos: Array<{ id: string; external_id: string }> = [];
  for (let start = 0; start < rows.length; start += 50) {
    const { data, error } = await db
      .from("tiktok_videos")
      .upsert(rows.slice(start, start + 50), { onConflict: "workspace_id,external_id" })
      .select("id,external_id");
    if (error) throw new Error("TikTok-data hämtades men kunde inte sparas.");
    storedVideos.push(...(data ?? []));
  }

  const videoSnapshots = storedVideos.flatMap((stored) => {
    const video = byExternalId.get(stored.external_id);
    if (!video) return [];
    return [{
      workspace_id: workspaceId,
      tiktok_video_id: stored.id,
      captured_at: syncedAt,
      view_count: video.view_count,
      like_count: video.like_count,
      comment_count: video.comment_count,
      share_count: video.share_count,
    }];
  });
  if (videoSnapshots.length > 0) {
    const { error } = await db
      .from("tiktok_video_metric_snapshots")
      .upsert(videoSnapshots, {
        onConflict: "workspace_id,tiktok_video_id,captured_at",
        ignoreDuplicates: true,
      });
    if (error) throw new Error("TikTok synkades men historiska videomätvärden kunde inte sparas.");
  }

  const { error: accountSnapshotError } = await db.from("tiktok_account_metric_snapshots").upsert({
    workspace_id: workspaceId,
    captured_at: syncedAt,
    follower_count: profile.follower_count,
    following_count: profile.following_count,
    likes_count: profile.likes_count,
    video_count: profile.video_count,
  }, { onConflict: "workspace_id,captured_at", ignoreDuplicates: true });
  if (accountSnapshotError) throw new Error("Videor synkades men historiska profilvärden kunde inte sparas.");

  const { error: connectionProfileError } = await db
    .from("tiktok_connections")
    .update({ display_name: profile.display_name })
    .eq("id", connection.id)
    .eq("workspace_id", workspaceId);
  if (connectionProfileError) throw new Error("TikTok-profilen hämtades men kunde inte uppdateras.");

  const importedIds = storedVideos.map((video) => video.id);
  let linkedCount = 0;
  if (importedIds.length > 0) {
    const { data: publications, error } = await db
      .from("publications")
      .select("id,tiktok_video_id")
      .eq("workspace_id", workspaceId)
      .in("tiktok_video_id", importedIds);
    if (error) throw new Error("TikTok-videor sparades men publiceringarnas kopplingar kunde inte läsas.");

    const videoById = new Map(storedVideos.map((video) => [video.id, byExternalId.get(video.external_id)]));
    const metricSnapshots = (publications ?? []).flatMap((publication) => {
      const video = publication.tiktok_video_id ? videoById.get(publication.tiktok_video_id) : undefined;
      if (!video) return [];
      return [{
        workspace_id: workspaceId,
        publication_id: publication.id,
        captured_at: syncedAt,
        source: "platform_api" as const,
        is_verified: true,
        views: video.view_count,
        likes: video.like_count,
        comments: video.comment_count,
        shares: video.share_count,
      }];
    });
    linkedCount = metricSnapshots.length;

    if (metricSnapshots.length > 0) {
      const { error: snapshotError } = await db.from("video_metrics").upsert(metricSnapshots, {
        onConflict: "publication_id,captured_at,source",
      });
      if (snapshotError) throw new Error("TikTok synkades men verifierade mätvärden kunde inte sparas.");
    }
  }

  const { error: connectionError } = await db
    .from("tiktok_connections")
    .update({
      last_synced_at: syncedAt,
      video_sync_cursor: hasMore ? cursor ?? null : null,
    })
    .eq("id", connection.id)
    .eq("workspace_id", workspaceId);
  if (connectionError) throw new Error("TikTok synkades men synktiden och importförloppet kunde inte sparas.");

  return {
    syncedVideos: rows.length,
    linkedVideos: linkedCount,
    truncated: hasMore,
    pagesFetched,
    followerCount: profile.follower_count,
    retentionAvailable: false,
  };
}
