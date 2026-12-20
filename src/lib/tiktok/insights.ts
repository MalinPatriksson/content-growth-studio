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

type PerformanceGroup = {
  label: string;
  videoCount: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  discussionRatePerThousandViews: number;
};

export function summarizeTikTokCreativePerformance(
  videos: Array<TikTokCreativeMetrics & { id: string }>,
  classifications: TikTokCreativeClassification[],
) {
  const metricsByVideo = new Map(videos.map((video) => [video.id, video]));
  const dimensions = [
    ["hookPattern", "hooks"],
    ["topic", "ämnen"],
    ["format", "format"],
  ] as const;

  return dimensions.map(([field, dimension]) => {
    const groups = new Map<string, TikTokCreativeMetrics & { videoCount: number }>();
    for (const classification of classifications) {
      const metrics = metricsByVideo.get(classification.videoId);
      if (!metrics) continue;
      const label = classification[field].trim();
      if (!label) continue;
      const group = groups.get(label) ?? { videoCount: 0, views: 0, likes: 0, comments: 0, shares: 0 };
      group.videoCount += 1;
      group.views += metrics.views;
      group.likes += metrics.likes;
      group.comments += metrics.comments;
      group.shares += metrics.shares;
      groups.set(label, group);
    }

    const results: PerformanceGroup[] = [...groups].map(([label, group]) => ({
      label,
      ...group,
      discussionRatePerThousandViews: group.views > 0
        ? ((group.comments + group.shares) / group.views) * 1000
        : 0,
    }));
    results.sort((left, right) =>
      right.discussionRatePerThousandViews - left.discussionRatePerThousandViews ||
      right.videoCount - left.videoCount,
    );
    return { dimension, groups: results };
  });
}
