import { describe, expect, it } from "vitest";
import { buildContentPrompt } from "@/lib/ai/prompts";

describe("buildContentPrompt", () => {
  it("includes analyzed media topics, opinions, and deletion feedback for matching", () => {
    const prompt = buildContentPrompt({
      workspaceId: "31a188dc-4da3-4f4e-9dcf-bca0832e3b24",
      brandId: "884e1a58-f8a9-4bf8-ac0f-1e287a2e8dd8",
      count: 1,
      brief: "",
      brandName: "Spendly",
      brandFacts: {},
      availableMedia: [{
        id: "c2b511d5-ea66-49b0-b43e-28fc28c26e47",
        name: "Häst i hagen",
        category: "vardagsklipp",
        topic: "Att välja lugn framför dyra helgplaner",
        opinion: "En enkel vardag kan vara bättre än en dyr upplevelse",
        summary: "En häst betar i en hage medan talet jämför vardag och konsumtion.",
        tags: ["häst", "vardag"],
      }],
      rejectedIdeas: [{
        title: "Ännu ett kaffetips",
        concept: "Ett generiskt spartips.",
        hook: "Sluta köpa kaffe.",
        reason: "För generiskt, jag vill ha en tydligare vardagsåsikt.",
      }],
    });

    expect(prompt).toContain("Häst i hagen");
    expect(prompt).toContain("En enkel vardag kan vara bättre än en dyr upplevelse");
    expect(prompt).toContain("För generiskt, jag vill ha en tydligare vardagsåsikt.");
    expect(prompt).toContain("originalljud");
    expect(prompt).toContain("Ekonomin behöver inte vara huvudämnet");
  });
});
