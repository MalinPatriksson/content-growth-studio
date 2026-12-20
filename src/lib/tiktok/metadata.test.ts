import { describe, expect, it } from "vitest";
import { extractTikTokHashtags, getTikTokPublishingWindow } from "./metadata";

describe("TikTok metadata", () => {
  it("extracts unique Unicode hashtags from the video description", () => {
    expect(extractTikTokHashtags("Budget #Ekonomi #fyp #ekonomi #sparande_2026")).toEqual([
      "ekonomi",
      "fyp",
      "sparande_2026",
    ]);
  });

  it("groups publication time in Stockholm time, including daylight-saving changes", () => {
    expect(getTikTokPublishingWindow("2026-07-01T10:30:00.000Z")).toEqual({
      weekday: "onsdag",
      hour: 12,
      label: "onsdag, 12–16",
    });
  });
});
