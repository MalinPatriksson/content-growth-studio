import { z } from "zod";

const clipSchema = z.object({
  assetId: z.uuid(),
  storageBucket: z.string().min(1),
  storagePath: z.string().min(1),
  trimStartMs: z.number().int().min(0),
  trimEndMs: z.number().int().positive(),
  playbackRate: z.number().min(0.25).max(4).default(1),
  volume: z.number().min(0).max(2).default(0),
}).refine((clip) => clip.trimEndMs > clip.trimStartMs, "Trimslutet måste ligga efter starten.");

export const renderCompositionSchema = z.object({
  width: z.literal(1080),
  height: z.literal(1920),
  fps: z.number().int().min(24).max(60).default(30),
  durationMs: z.number().int().min(1000).max(600000),
  clips: z.array(clipSchema).min(1).max(20),
  overlay: z.object({
    text: z.string().max(300),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    fontSize: z.number().int().min(20).max(160),
    textColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    backgroundColor: z.string().regex(/^#[0-9a-f]{8}$/i),
  }).nullable(),
  audio: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("mute") }),
    z.object({ mode: z.literal("original"), volume: z.number().min(0).max(2).default(1) }),
    z.object({ mode: z.literal("voiceover"), storageBucket: z.string(), storagePath: z.string(), volume: z.number().min(0).max(2).default(1) }),
  ]),
});

export type RenderComposition = z.infer<typeof renderCompositionSchema>;

export function isOriginal(workspace: string, bucket: string, path: string) {
  const [owner, id, file, ...rest] = path.split("/");
  return bucket === "media-originals" && owner === workspace && z.uuid().safeParse(id).success
    && /^original\.[a-z0-9]+$/.test(file ?? "") && rest.length === 0;
}
