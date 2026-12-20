import { describe, expect, it } from "vitest";
import { rankTikTokVideos } from "@/lib/tiktok/performance";
import { summarizeTikTokCreativePerformance } from "@/lib/tiktok/insights";

describe("TikTok performance ranking", () => {
  it("ranks linked candidates by comments and shares per view", () => {
    const ranked = rankTikTokVideos([
      { id: "b", view_count: 10_000, like_count: 300, comment_count: 40, share_count: 20 },
      { id: "a", view_count: 1_000, like_count: 40, comment_count: 30, share_count: 20 },
    ]);

    expect(ranked[0].id).toBe("a");
    expect(ranked[0].discussionRatePerThousandViews).toBe(50);
  });

  describe("TikTok creative performance summaries", () => {
    it("uses only supplied TikTok metrics to aggregate AI classifications", () => {
      const { dimensions: summaries } = summarizeTikTokCreativePerformance(
        [
          { id: "one", views: 1_000, likes: 30, comments: 10, shares: 5, hashtags: ["ekonomi"] },
          { id: "two", views: 2_000, likes: 60, comments: 20, shares: 10, hashtags: ["ekonomi"] },
        ],
        [
          { videoId: "one", hookPattern: "fråga", topic: "vardag", format: "skärminspelning" },
          { videoId: "two", hookPattern: "fråga", topic: "vardag", format: "skärminspelning" },
        ],
      );

      expect(summaries[0].groups[0]).toMatchObject({
        label: "fråga",
        videoCount: 2,
        views: 3_000,
        comments: 30,
        shares: 15,
        discussionRatePerThousandViews: 15,
      });
      expect(summaries.find((dimension) => dimension.dimension === "hashtags")?.groups[0]).toMatchObject({
        label: "ekonomi",
        videoCount: 2,
        views: 3_000,
      });
    });

    it("does not fabricate a performance rate when there are no views", () => {
      const { dimensions: summaries } = summarizeTikTokCreativePerformance(
        [{ id: "zero", views: 0, likes: 5, comments: 1, shares: 1 }],
        [{ videoId: "zero", hookPattern: "fråga", topic: "vardag", format: "talking head" }],
      );

      expect(summaries[0].groups[0].discussionRatePerThousandViews).toBe(0);
    });
  });

  it("returns zero rates for videos with no views", () => {
    const [ranked] = rankTikTokVideos([
      { id: "empty", view_count: 0, like_count: 0, comment_count: 4, share_count: 2 },
    ]);

    expect(ranked.discussionRatePerThousandViews).toBe(0);
    expect(ranked.engagementRatePerThousandViews).toBe(0);
  });

  it("uses raw total engagement as the tie-breaker after discussion rate", () => {
    const ranked = rankTikTokVideos([
      { id: "more-engagement", view_count: 100_000, like_count: 0, comment_count: 5_000, share_count: 5_000 },
      { id: "more-views-relative", view_count: 1_000, like_count: 5_000, comment_count: 50, share_count: 50 },
    ]);

    expect(ranked[0].id).toBe("more-engagement");
    expect(ranked[0].discussionRatePerThousandViews).toBe(ranked[1].discussionRatePerThousandViews);
  });
});
