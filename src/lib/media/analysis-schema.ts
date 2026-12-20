import { z } from "zod";

export const mediaAnalysisSchema = z.object({
  displayName: z.string().trim().min(2).max(100),
  kind: z.enum(["screen_recording", "selfie", "lifestyle"]),
  topic: z.string().trim().min(2).max(160),
  opinion: z.string().trim().min(2).max(240),
  summary: z.string().trim().min(3).max(500),
  tags: z.array(z.string().trim().min(1).max(60)).max(12),
});

export const mediaAnalysisResponseSchema = mediaAnalysisSchema.extend({
  audioAnalyzed: z.boolean(),
  audioTruncated: z.boolean(),
  audioError: z.string().nullable(),
});

export const mediaAnalysisStatusSchema = z.object({
  status: z.enum(["pending", "processing", "completed", "failed"]),
  displayName: z.string().optional(),
  kind: mediaAnalysisSchema.shape.kind.optional(),
  topic: z.string().optional(),
  opinion: z.string().optional(),
  summary: z.string().optional(),
  audioError: z.string().nullable().optional(),
  workerError: z.string().nullable().optional(),
  workerQueued: z.boolean().optional(),
  thumbnailPath: z.string().nullable().optional(),
  browserProxyPath: z.string().nullable().optional(),
});
