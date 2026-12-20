import { describe, expect, it } from "vitest";
import { voiceoverRegistrationSchema } from "@/lib/media/voiceover-registration-schema";

describe("voiceoverRegistrationSchema", () => {
  it("accepts a recorded asset and its script", () => {
    expect(voiceoverRegistrationSchema.safeParse({
      assetId: "4f6b8c2f-69af-44dd-87e2-7228ba84b49a",
      transcript: "Manuset som lästes in.",
    }).success).toBe(true);
  });

  it("rejects an invalid asset ID and oversized script", () => {
    expect(voiceoverRegistrationSchema.safeParse({ assetId: "invalid", transcript: "" }).success).toBe(false);
    expect(voiceoverRegistrationSchema.safeParse({
      assetId: "4f6b8c2f-69af-44dd-87e2-7228ba84b49a",
      transcript: "x".repeat(2001),
    }).success).toBe(false);
  });
});
