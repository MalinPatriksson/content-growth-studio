import { describe, expect, it } from "vitest";
import { generatedIdeaSchema, generatedProjectSchema, generationRequestSchema } from "@/lib/ai/content-schema";

describe("content generation schemas", () => {
  it("accepts a complete short-form project", () => {
    const result = generatedIdeaSchema.safeParse({
      title: "Kaffet är oskyldigt",
      concept: "En rak vinkel om vardagsutgifter och vanor.",
      hook: "Sluta skylla på kaffet.",
      screenText: "Kaffet är inte problemet.",
      voiceoverScript: "Det är utgifterna du slutat ifrågasätta.",
      durationSeconds: 7,
      mediaDirection: "Skärminspelning med lugn scroll.",
      caption: "Vad har du slutat ifrågasätta?",
      hashtags: ["privatekonomi", "spendly"],
      coverSuggestion: "Kaffet är oskyldigt",
      matchedMediaAssetId: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects batches larger than the product limit", () => {
    const result = generationRequestSchema.safeParse({
      workspaceId: "31a188dc-4da3-4f4e-9dcf-bca0832e3b24",
      brandId: "884e1a58-f8a9-4bf8-ac0f-1e287a2e8dd8",
      count: 31,
    });
    expect(result.success).toBe(false);
  });

  it("accepts Swedish hashtag characters but rejects the hash prefix", () => {
    expect(generatedProjectSchema.shape.hashtags.safeParse(["småköp", "privatekonomi_2026"]).success).toBe(true);
    expect(generatedProjectSchema.shape.hashtags.safeParse(["#småköp"]).success).toBe(false);
  });
});
