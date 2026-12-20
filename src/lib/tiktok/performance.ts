export type TikTokMetrics = {
  view_count: number;
  like_count: number;
  comment_count: number;
  share_count: number;
};

export function rankTikTokVideos<T extends TikTokMetrics>(videos: T[]) {
  return videos
    .map((video) => {
      const views = video.view_count;
      const discussionRatePerThousandViews =
        views > 0 ? ((video.comment_count + video.share_count) / views) * 1000 : 0;
      const engagementRatePerThousandViews =
        views > 0
          ? ((video.like_count + video.comment_count + video.share_count) / views) * 1000
          : 0;
      return { ...video, discussionRatePerThousandViews, engagementRatePerThousandViews };
    })
    .sort(
      (left, right) =>
        right.discussionRatePerThousandViews - left.discussionRatePerThousandViews ||
        (right.like_count + right.comment_count + right.share_count) -
          (left.like_count + left.comment_count + left.share_count) ||
        right.view_count - left.view_count,
    );
}
