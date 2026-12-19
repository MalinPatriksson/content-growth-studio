import { z } from "zod";

export const generatedProjectSchema = z.object({
  title: z.string().min(3).max(120),
  concept: z.string().min(10).max(500),
  hook: z.string().min(3).max(160),
  screenText: z.string().min(3).max(160),
  voiceoverScript: z.string().min(3).max(500),
  durationSeconds: z.number().int().min(5).max(60),
  mediaDirection: z.string().min(3).max(500),
  caption: z.string().min(3).max(1200),
  hashtags: z.array(z.string().regex(/^[A-Za-z0-9_ÅÄÖåäö]+$/)).min(1).max(8),
  coverSuggestion: z.string().min(3).max(120),
});

export const generatedProjectsSchema = z.object({
  projects: z.array(generatedProjectSchema).min(1).max(30),
});

export const generatedIdeaSchema = generatedProjectSchema.extend({
  matchedMediaAssetId: z.uuid().nullable(),
});

export const generatedIdeasSchema = z.object({
  projects: z.array(generatedIdeaSchema).min(1).max(30),
});

export const generatedIdeaResponseSchema = z.object({
  projects: z.array(generatedIdeaSchema.extend({ matchedMediaName: z.string().nullable() })),
  savedIds: z.array(z.uuid()),
});

export const generationRequestSchema = z.object({
  workspaceId: z.uuid(),
  brandId: z.uuid(),
  creatorProfileId: z.uuid().nullable().optional(),
  count: z.number().int().min(1).max(30),
  brief: z.string().max(600).optional().default(""),
});

export type GeneratedProject = z.infer<typeof generatedProjectSchema>;
export type GeneratedIdea = z.infer<typeof generatedIdeaSchema>;
export type GeneratedIdeaResult = z.infer<typeof generatedIdeaResponseSchema>["projects"][number];
