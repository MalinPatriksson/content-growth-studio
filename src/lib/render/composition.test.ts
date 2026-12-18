import { describe, expect, it } from "vitest";
import { renderCompositionSchema } from "@/lib/render/composition";

describe("render composition", () => {
  it("rejects a trim range that runs backwards", () => {
    const result = renderCompositionSchema.safeParse({
      width: 1080,
      height: 1920,
      fps: 30,
      durationMs: 8000,
      clips: [{ assetId: crypto.randomUUID(), storageBucket: "media-originals", storagePath: "a/b.mp4", trimStartMs: 4000, trimEndMs: 2000, playbackRate: 1, volume: 0 }],
      overlay: null,
      audio: { mode: "mute" },
    });
    expect(result.success).toBe(false);
  });
});

import { isOriginal } from "@/lib/render/composition";

it("limits worker reads to canonical originals in the claimed workspace", () => {
  const workspace = crypto.randomUUID();
  const path = `${workspace}/${crypto.randomUUID()}/original.mp4`;
  expect(isOriginal(workspace, "media-originals", path)).toBe(true);
  expect(isOriginal(crypto.randomUUID(), "media-originals", path)).toBe(false);
  expect(isOriginal(workspace, "media-derivatives", path)).toBe(false);
  for (const suffix of ["/../secret", "%2Fother", "?token=x", "/extra"]) {
    expect(isOriginal(workspace, "media-originals", path + suffix)).toBe(false);
  }
});
