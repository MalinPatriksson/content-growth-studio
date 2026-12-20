import { getTikTokPublishingWindow } from "@/lib/tiktok/metadata";

export type TikTokCreativeMetrics = {
  views: number;
  likes: number;
  comments: number;
  shares: number;
};

export type TikTokCreativeClassification = {
  videoId: string;
  hookPattern: string;
  topic: string;
  format: string;
};

export type TikTokInsightVideo = TikTokCreativeMetrics & {
  id: string;
  title?: string;
  description?: string;
  hashtags?: string[];
  durationSeconds?: number;
  publishedAt?: string;
};

type PerformanceGroup = TikTokCreativeMetrics & {
  label: string;
  videoCount: number;
  videoIds: string[];
  engagementRatePerThousandViews: number;
  discussionRatePerThousandViews: number;
};

function rates(metrics: TikTokCreativeMetrics) {
  return {
    engagementRatePerThousandViews: metrics.views > 0
      ? ((metrics.likes + metrics.comments + metrics.shares) / metrics.views) * 1000
      : 0,
    discussionRatePerThousandViews: metrics.views > 0
      ? ((metrics.comments + metrics.shares) / metrics.views) * 1000
      : 0,
  };
}

export function summarizeTikTokCreativePerformance(
  videos: TikTokInsightVideo[],
  classifications: TikTokCreativeClassification[],
) {
  const classificationsByVideo = new Map(classifications.map((classification) => [classification.videoId, classification]));
  const dimensions: Array<{ dimension: string; groups: PerformanceGroup[] }> = [];
  const groupDimensions: Array<{
    dimension: string;
    valueFor: (video: TikTokInsightVideo) => string[];
  }> = [
    { dimension: "hooks", valueFor: (video) => [classificationsByVideo.get(video.id)?.hookPattern ?? ""] },
    { dimension: "ämnen", valueFor: (video) => [classificationsByVideo.get(video.id)?.topic ?? ""] },
    { dimension: "format", valueFor: (video) => [classificationsByVideo.get(video.id)?.format ?? ""] },
    { dimension: "hashtags", valueFor: (video) => video.hashtags ?? [] },
    {
      dimension: "publiceringstid",
      valueFor: (video) => video.publishedAt ? [getTikTokPublishingWindow(video.publishedAt).label] : [],
    },
  ];

  for (const { dimension, valueFor } of groupDimensions) {
    const groups = new Map<string, TikTokCreativeMetrics & { videoCount: number; videoIds: string[] }>();
    for (const video of videos) {
      for (const rawLabel of valueFor(video)) {
        const label = rawLabel.trim();
        if (!label) continue;
        const group = groups.get(label) ?? { videoCount: 0, videoIds: [], views: 0, likes: 0, comments: 0, shares: 0 };
        group.videoCount += 1;
        group.views += video.views;
        group.likes += video.likes;
        group.comments += video.comments;
        group.shares += video.shares;
        if (group.videoIds.length < 20) group.videoIds.push(video.id);
        groups.set(label, group);
      }
    }

    const results: PerformanceGroup[] = [...groups].map(([label, group]) => ({
      label,
      ...group,
      ...rates(group),
    }));
    results.sort((left, right) =>
      right.engagementRatePerThousandViews - left.engagementRatePerThousandViews ||
      right.videoCount - left.videoCount,
    );
    dimensions.push({ dimension, groups: results });
  }

  const rankedVideos = videos.map((video) => {
    const classification = classificationsByVideo.get(video.id);
    return {
      id: video.id,
      title: video.title ?? "",
      views: video.views,
      likes: video.likes,
      comments: video.comments,
      shares: video.shares,
      hashtags: video.hashtags ?? [],
      publishedAt: video.publishedAt ?? null,
      hookPattern: classification?.hookPattern ?? null,
      topic: classification?.topic ?? null,
      ...rates(video),
    };
  });
  const bestVideos = rankedVideos.slice().sort((left, right) =>
    right.engagementRatePerThousandViews - left.engagementRatePerThousandViews ||
    right.views - left.views,
  ).slice(0, 5);
  const weakestVideos = rankedVideos.slice().sort((left, right) =>
    left.engagementRatePerThousandViews - right.engagementRatePerThousandViews ||
    left.views - right.views,
  ).slice(0, 5);

  return { dimensions, bestVideos, weakestVideos };
}
