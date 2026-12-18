import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { generatedProjectsSchema } from "../src/lib/ai/content-schema";
import { buildContentPrompt } from "../src/lib/ai/prompts";

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) throw new Error("OPENAI_API_KEY saknas.");

const model = process.env.OPENAI_MODEL ?? "gpt-6-luna";
const client = new OpenAI({ apiKey });
const response = await client.responses.parse({
  model,
  store: false,
  input: buildContentPrompt({
    workspaceId: "31a188dc-4da3-4f4e-9dcf-bca0832e3b24",
    brandId: "884e1a58-f8a9-4bf8-ac0f-1e287a2e8dd8",
    count: 1,
    brief: "En vardagsnära, diskussionsskapande vinkel om att småköp ofta får för mycket skuld.",
    brandName: "Spendly",
    brandFacts: { verification_required: true, allowed_claims: [] },
    creatorName: "Malin",
    learnedPreferences: [],
    recentHooks: [],
  }),
  text: { format: zodTextFormat(generatedProjectsSchema, "content_projects") },
});

if (!response.output_parsed) throw new Error(`OpenAI-svaret saknade validerat innehåll (status ${response.status}).`);
const project = response.output_parsed.projects[0];
console.log(JSON.stringify({
  verified: true,
  model: response.model,
  status: response.status,
  inputTokens: response.usage?.input_tokens,
  outputTokens: response.usage?.output_tokens,
  project,
}, null, 2));
