import { z } from "zod";

export const voiceoverRegistrationSchema = z.object({
  assetId: z.uuid(),
  transcript: z.string().max(2000),
});
