import { describe, expect, it } from "vitest";
import { mediaAnalysisStatusSchema } from "@/lib/media/analysis-schema";

describe("mediaAnalysisStatusSchema", () => {
  it("accepts queued worker analysis status and derivative paths", () => {
    expect(mediaAnalysisStatusSchema.parse({
      status: "pending",
      workerQueued: true,
      thumbnailPath: null,
      browserProxyPath: null,
    })).toMatchObject({ status: "pending", workerQueued: true });
  });

  it("rejects unknown analysis statuses", () => {
    expect(mediaAnalysisStatusSchema.safeParse({ status: "waiting" }).success).toBe(false);
  });
});
