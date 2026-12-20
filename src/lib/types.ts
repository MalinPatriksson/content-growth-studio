export type ProjectStatus = "draft" | "review" | "approved" | "rendered";

export type VideoProject = {
  id: string;
  title: string;
  concept: string;
  hook: string;
  screenText: string;
  voiceoverScript: string;
  durationSeconds: number;
  mediaDirection: string;
  caption: string;
  hashtags: string[];
  firstComment: string;
  coverSuggestion: string;
  status: ProjectStatus;
  creator: string;
  updatedAt: string;
  accent: string;
};

export type MediaAsset = {
  path?: string;
  thumbnailPath?: string;
  browserProxyPath?: string;
  mimeType?: string;
  analysisStatus?: "pending" | "processing" | "completed" | "failed" | "skipped";
  topic?: string;
  opinion?: string;
  summary?: string;
  analysisNote?: string;
  id: string;
  name: string;
  kind: "screen_recording" | "selfie" | "lifestyle" | "image" | "audio";
  durationSeconds?: number;
  dimensions?: string;
  usedCount: number;
  color: string;
  label: string;
};
