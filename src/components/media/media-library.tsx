"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { z } from "zod";
import { Film, ImageIcon, Mic2, Play, RefreshCw, Search, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/utils";
import type { MediaAsset } from "@/lib/types";
import { mediaAnalysisResponseSchema, mediaAnalysisStatusSchema } from "@/lib/media/analysis-schema";
import { captureVideoPreview, captureVideoThumbnail } from "@/lib/media/video-preview";
import { createClient } from "@/lib/supabase/client";

const filters = [
  ["all", "Allt"],
  ["screen_recording", "Skärminspelningar"],
  ["selfie", "Selfie"],
  ["lifestyle", "Vardag"],
  ["image", "Bilder"],
  ["audio", "Ljud"],
] as const;

type MediaLibraryProps = {
  initialAssets: MediaAsset[];
  context: { workspaceId: string; brandId: string; userId: string } | null;
  fixtureMode: boolean;
};

function assetLabel(kind: MediaAsset["kind"]) {
  if (kind === "audio") return "Voiceover";
  if (kind === "image") return "Bild";
  if (kind === "screen_recording") return "Skärminspelning";
  if (kind === "selfie") return "Selfievideo";
  return "Vardag";
}

function assetStatusLabel(asset: LibraryAsset) {
  if (asset.uploadState === "queued") return "Väntar i kö";
  if (asset.uploadState === "uploading") return "Laddar upp…";
  if (asset.uploadState === "failed") return "Uppladdningen misslyckades";
  if (asset.mimeType?.startsWith("video/")) {
    if (asset.analysisStatus === "pending") return asset.analysisNote?.startsWith("Väntar på videoworkern") ? "Väntar på videoworker" : "Väntar på analys";
    if (asset.analysisStatus === "processing") return "Analyseras";
    if (asset.analysisStatus === "failed") return "Analysen misslyckades";
    if (asset.analysisStatus !== "completed") return "Kategori ej verifierad";
  }
  return asset.label;
}

function normalizeMimeType(file: File) {
  return file.type === "audio/x-m4a" ? "audio/mp4" : file.type === "audio/x-wav" ? "audio/wav" : file.type;
}

function analysisNote(result: { audioError?: string | null; audioAnalyzed?: boolean; audioTruncated?: boolean }) {
  if (result.audioError) return result.audioError;
  if (result.audioTruncated) return "Tal analyserades från videons första två minuter.";
  if (!result.audioAnalyzed) return "Ingen tydlig taltranskribering hittades.";
  return undefined;
}

function MediaPreview({ asset }: { asset: MediaAsset }) {
  const [preview, setPreview] = useState<{ key: string; src: string }>();
  const [failedKey, setFailedKey] = useState<string>();
  const previewKey = `${asset.kind}:${asset.mimeType ?? ""}:${asset.path ?? ""}:${asset.thumbnailPath ?? ""}`;
  const src = preview?.key === previewKey ? preview.src : undefined;
  const loadingFailed = failedKey === previewKey;

  useEffect(() => {
    let active = true;
    let localUrl: string | undefined;
    async function load() {
      if (!asset.path || asset.kind === "audio") return;
      const path = asset.thumbnailPath ?? asset.path;
      const bucket = asset.thumbnailPath ? "media-derivatives" : "media-originals";
      const { data, error } = await createClient().storage.from(bucket).createSignedUrl(path, 1800);
      if (error || !data) throw new Error("Förhandsbilden kunde inte hämtas.");
      if (asset.mimeType?.startsWith("video/") && !asset.thumbnailPath) {
        const thumbnail = await captureVideoThumbnail(data.signedUrl);
        localUrl = URL.createObjectURL(thumbnail);
        if (active) setPreview({ key: previewKey, src: localUrl });
        else URL.revokeObjectURL(localUrl);
      } else if (active) {
        setPreview({ key: previewKey, src: data.signedUrl });
      }
    }

    void load().catch(() => {
      if (active) setFailedKey(previewKey);
    });
    return () => {
      active = false;
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [asset.kind, asset.mimeType, asset.path, asset.thumbnailPath, previewKey]);

  if (src) return <Image src={src} alt={`Förhandsbild: ${asset.name}`} fill unoptimized sizes="(max-width: 768px) 50vw, 25vw" className="object-contain" />;
  if (asset.kind === "audio") {
    return <div className="absolute inset-0 flex items-center justify-center gap-1">{[18, 35, 54, 28, 62, 44, 22, 38, 18].map((height, index) => <span key={index} className="w-1.5 rounded-full bg-[#5b4b84]/55" style={{ height }} />)}</div>;
  }
  return <div className={`absolute inset-0 grid place-items-center ${loadingFailed ? "text-black/35" : "text-black/25"}`}>{asset.kind === "image" ? <ImageIcon size={38} /> : <Film size={44} />}</div>;
}

type AnalysisResult = z.infer<typeof mediaAnalysisResponseSchema>;
type UploadState = "queued" | "uploading" | "failed";
type LibraryAsset = MediaAsset & { uploadState?: UploadState; uploadError?: string };

export function MediaLibrary({ initialAssets, context, fixtureMode }: MediaLibraryProps) {
  const [assetsState, setAssetsState] = useState<LibraryAsset[]>(initialAssets);
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("all");
  const [query, setQuery] = useState("");
  const [showSetup, setShowSetup] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [analyzingIds, setAnalyzingIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const assets = useMemo(
    () => assetsState.filter((asset) => (filter === "all" || asset.kind === filter)
      && (filter === "all" || !asset.mimeType?.startsWith("video/") || asset.analysisStatus === "completed")
      && [asset.name, asset.topic, asset.opinion, asset.summary].some((value) => value?.toLowerCase().includes(query.toLowerCase()))),
    [assetsState, filter, query],
  );
  const pendingAnalysisIds = useMemo(
    () => assetsState.filter((asset) => !asset.uploadState
      && asset.mimeType?.startsWith("video/")
      && ["pending", "processing"].includes(asset.analysisStatus ?? ""))
      .map((asset) => asset.id).join(","),
    [assetsState],
  );

  useEffect(() => {
    if (!pendingAnalysisIds) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const ids = pendingAnalysisIds.split(",");
    async function poll() {
      await Promise.all(ids.map(async (id) => {
        try {
          const response = await fetch(`/api/media/${id}/analyze`);
          const payload = mediaAnalysisStatusSchema.safeParse(await response.json());
          if (!response.ok) throw new Error("Statusen kunde inte hämtas.");
          if (!payload.success) throw new Error("Statusen hade ett ogiltigt format.");
          if (!active) return;
          const result = payload.data;
          setAssetsState((current) => current.map((asset) => asset.id === id ? {
            ...asset,
            name: result.displayName ?? asset.name,
            kind: result.kind ?? asset.kind,
            label: result.kind ? assetLabel(result.kind) : asset.label,
            analysisStatus: result.status,
            topic: result.topic ?? asset.topic,
            opinion: result.opinion ?? asset.opinion,
            summary: result.summary ?? asset.summary,
            analysisNote: result.workerError ?? result.audioError
              ?? (result.workerQueued ? "Väntar på videoworkern på Macen." : undefined),
            thumbnailPath: result.thumbnailPath ?? asset.thumbnailPath,
            browserProxyPath: result.browserProxyPath ?? asset.browserProxyPath,
          } : asset));
        } catch {
          if (active) setUploadError("Analysstatusen kunde inte hämtas. Ladda om sidan för att kontrollera videon.");
        }
      }));
      if (active) timer = setTimeout(poll, 5000);
    }
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pendingAnalysisIds]);

  async function saveThumbnail(supabase: Awaited<ReturnType<typeof createClient>>, assetId: string, thumbnail: Blob) {
    if (!context) throw new Error("Arbetsytan saknas.");
    const path = `${context.workspaceId}/thumbnails/${assetId}/${crypto.randomUUID()}.jpg`;
    const uploaded = await supabase.storage.from("media-derivatives").upload(path, thumbnail, { contentType: "image/jpeg", upsert: false });
    if (uploaded.error) throw new Error(`Förhandsbilden kunde inte sparas: ${uploaded.error.message}`);
    const inserted = await supabase.from("media_derivatives").insert({
      workspace_id: context.workspaceId,
      media_asset_id: assetId,
      created_by: context.userId,
      derivative_type: "thumbnail",
      storage_bucket: "media-derivatives",
      storage_path: path,
      mime_type: "image/jpeg",
      bytes: thumbnail.size,
    });
    if (inserted.error) throw new Error(`Förhandsbilden kunde inte registreras: ${inserted.error.message}`);
    return path;
  }

  async function sendAnalysis(assetId: string, preview: Awaited<ReturnType<typeof captureVideoPreview>>) {
    const form = new FormData();
    if (preview.audio) form.append("audio", preview.audio, preview.audio.type.includes("mp4") ? "voice.m4a" : "voice.webm");
    form.append("audioTruncated", String(preview.audioTruncated));
    const response = await fetch(`/api/media/${assetId}/analyze`, { method: "POST", body: form });
    const payload: unknown = await response.json();
    if (!response.ok) {
      const errorMessage = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : "Analysen misslyckades.";
      throw new Error(errorMessage);
    }
    const parsed = mediaAnalysisResponseSchema.safeParse(payload);
    if (!parsed.success) throw new Error("Analysresultatet kunde inte läsas.");
    return { ...parsed.data, audioError: preview.audioError ?? parsed.data.audioError };
  }

  async function queueWorkerAnalysis(assetId: string) {
    const response = await fetch(`/api/media/${assetId}/analyze`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fallback: "ffmpeg" }),
    });
    const payload: unknown = await response.json();
    if (!response.ok) {
      const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : "Videon kunde inte skickas till reservanalysen.";
      throw new Error(message);
    }
  }

  function needsWorkerFallback(error: unknown) {
    return error instanceof Error && (
      error.message === "Videon kunde inte läsas i webbläsaren."
      || error.message === "Videon saknar en läsbar bildruta."
      || error.message === "Videon tog för lång tid att läsa."
    );
  }

  function applyAnalysis(assetId: string, result: AnalysisResult) {
    setAssetsState((current) => current.map((asset) => asset.id === assetId ? {
      ...asset,
      name: result.displayName,
      kind: result.kind,
      label: assetLabel(result.kind),
      topic: result.topic,
      opinion: result.opinion,
      summary: result.summary,
      analysisStatus: "completed",
      analysisNote: analysisNote(result),
    } : asset));
  }

  async function processVideo(
    assetId: string,
    file: File,
    workspaceId: string,
    supabase: Awaited<ReturnType<typeof createClient>>,
  ) {
    setAnalyzingIds((current) => current.includes(assetId) ? current : [...current, assetId]);
    setAssetsState((current) => current.map((asset) => asset.id === assetId
      ? { ...asset, analysisStatus: "processing" }
      : asset));
    try {
      const { error: claimError } = await supabase.from("media_assets").update({
        analysis_status: "processing",
        analysis_claimed_by: "browser",
        analysis_claimed_at: new Date().toISOString(),
      }).match({ id: assetId, workspace_id: workspaceId });
      if (claimError) throw new Error("Analysen kunde inte startas.");
      const preview = await captureVideoPreview(file);
      const thumbnailPath = await saveThumbnail(supabase, assetId, preview.thumbnail);
      setAssetsState((current) => current.map((asset) => asset.id === assetId ? { ...asset, thumbnailPath } : asset));
      const result = await sendAnalysis(assetId, preview);
      applyAnalysis(assetId, result);
      if (result.audioError) setUploadError(`${result.displayName} sparades. ${result.audioError}`);
    } catch (error) {
      let message = error instanceof Error ? error.message : "Analysen misslyckades.";
      if (needsWorkerFallback(error)) {
        try {
          await queueWorkerAnalysis(assetId);
          setAssetsState((current) => current.map((asset) => asset.id === assetId
            ? { ...asset, analysisStatus: "pending", analysisNote: "Väntar på videoworkern på Macen." }
            : asset));
          return;
        } catch (queueError) {
          message = queueError instanceof Error ? queueError.message : message;
        }
      }
      const { error: statusError } = await supabase.from("media_assets").update({
        analysis_status: "failed",
        analysis_claimed_by: null,
        analysis_claimed_at: null,
      })
        .match({ id: assetId, workspace_id: workspaceId });
      if (statusError) message = `${message} Analysstatusen kunde inte sparas: ${statusError.message}`;
      setAssetsState((current) => current.map((asset) => asset.id === assetId
        ? { ...asset, analysisStatus: "failed", analysisNote: message }
        : asset));
      setUploadError(`Analysen av ${file.name} blev inte klar: ${message}`);
    } finally {
      setAnalyzingIds((current) => current.filter((id) => id !== assetId));
    }
  }

  async function uploadFile(file: File, assetId: string, supabase: Awaited<ReturnType<typeof createClient>>) {
    if (!context) throw new Error("Arbetsytan saknas.");
    const mime = normalizeMimeType(file);
    if (!file.size) throw new Error("Filen är tom.");
    if (file.size > 50 * 1024 * 1024) throw new Error("Filen är större än projektets nuvarande gräns på 50 MB.");
    if (!z.enum(["video/mp4","video/quicktime","video/webm","image/jpeg","image/png","image/webp","audio/mpeg","audio/mp4","audio/wav","audio/webm"]).safeParse(mime).success) {
      throw new Error("Välj MP4, MOV, WebM, JPG, PNG, WebP, MP3, M4A eller WAV.");
    }

    const isVideo = mime.startsWith("video/");
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
    const storagePath = `${context.workspaceId}/${assetId}/original.${extension}`;
    const kind = mime.startsWith("audio/") ? "audio" : mime.startsWith("image/") ? "image" : "lifestyle";
    const displayName = file.name.replace(/\.[^.]+$/, "").trim() || file.name;

    const uploaded = await supabase.storage.from("media-originals").upload(storagePath, file, { contentType: mime, upsert: false });
    if (uploaded.error) throw new Error(uploaded.error.message);
    const inserted = await supabase.from("media_assets").insert({
      id: assetId,
      workspace_id: context.workspaceId,
      brand_id: context.brandId,
      uploaded_by: context.userId,
      kind,
      storage_bucket: "media-originals",
      storage_path: storagePath,
      original_filename: file.name,
      display_name: displayName,
      mime_type: mime,
      bytes: file.size,
      analysis_status: isVideo ? "processing" : "skipped",
      ...(isVideo ? {
        analysis_claimed_by: "browser",
        analysis_claimed_at: new Date().toISOString(),
      } : {}),
    });
    if (inserted.error) throw new Error(`Filen laddades upp men kunde inte registreras: ${inserted.error.message}`);

    const asset: LibraryAsset = {
      id: assetId,
      path: storagePath,
      name: displayName,
      kind,
      usedCount: 0,
      color: "#e8e9e2",
      label: assetLabel(kind),
      mimeType: mime,
      analysisStatus: isVideo ? "processing" : "skipped",
    };
    setAssetsState((current) => current.map((item) => item.id === assetId ? asset : item));
    if (isVideo) void processVideo(assetId, file, context.workspaceId, supabase);
  }

  async function uploadFiles(files: File[]) {
    if (!context) {
      setShowSetup(true);
      return;
    }
    const queuedAssets: LibraryAsset[] = files.map((file) => {
      const id = crypto.randomUUID();
      const mime = normalizeMimeType(file);
      const kind = mime.startsWith("audio/") ? "audio" : mime.startsWith("image/") ? "image" : "lifestyle";
      return {
        id,
        name: file.name.replace(/\.[^.]+$/, "").trim() || file.name,
        kind,
        usedCount: 0,
        color: "#e8e9e2",
        label: assetLabel(kind),
        mimeType: mime,
        analysisStatus: mime.startsWith("video/") ? "pending" : "skipped",
        uploadState: "queued",
      };
    });
    setFilter("all");
    setQuery("");
    setAssetsState((current) => [...queuedAssets, ...current]);
    setUploading(true);
    setUploadError(null);
    const supabase = createClient();
    const errors: string[] = [];
    for (const [index, file] of files.entries()) {
      const queuedAsset = queuedAssets[index];
      setAssetsState((current) => current.map((asset) => asset.id === queuedAsset.id
        ? { ...asset, uploadState: "uploading" }
        : asset));
      setUploadStage(`Laddar upp ${index + 1}/${files.length}…`);
      try {
        await uploadFile(file, queuedAsset.id, supabase);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Uppladdningen misslyckades.";
        errors.push(`${file.name}: ${message}`);
        setAssetsState((current) => current.map((asset) => asset.id === queuedAsset.id
          ? { ...asset, uploadState: "failed", uploadError: message }
          : asset));
      }
    }
    if (errors.length) setUploadError(`Kunde inte ladda upp ${errors.length} av ${files.length} filer:\n${errors.join("\n")}`);
    setUploading(false);
    setUploadStage("");
  }

  async function retryAnalysis(asset: MediaAsset) {
    if (!context || !asset.path || !asset.mimeType?.startsWith("video/")) return;
    setAnalyzingIds((current) => [...current, asset.id]);
    setUploadError(null);
    setAssetsState((current) => current.map((item) => item.id === asset.id
      ? { ...item, analysisStatus: "processing", analysisNote: undefined }
      : item));
    try {
      const supabase = createClient();
      const { error: claimError } = await supabase.from("media_assets").update({
        analysis_status: "processing",
        analysis_claimed_by: "browser",
        analysis_claimed_at: new Date().toISOString(),
      }).match({ id: asset.id, workspace_id: context.workspaceId });
      if (claimError) throw new Error("Analysen kunde inte startas.");
      const original = await supabase.storage.from("media-originals").createSignedUrl(asset.path, 300);
      if (original.error || !original.data) throw new Error("Originalvideon kunde inte hämtas.");
      const preview = await captureVideoPreview(original.data.signedUrl);
      let thumbnailPath = asset.thumbnailPath;
      if (!thumbnailPath) {
        thumbnailPath = await saveThumbnail(supabase, asset.id, preview.thumbnail);
        setAssetsState((current) => current.map((item) => item.id === asset.id ? { ...item, thumbnailPath } : item));
      }
      const result = await sendAnalysis(asset.id, preview);
      applyAnalysis(asset.id, result);
      if (result.audioError) setUploadError(`${result.displayName} analyserades utifrån bilden. ${result.audioError}`);
    } catch (error) {
      let message = error instanceof Error ? error.message : "Analysen misslyckades.";
      if (needsWorkerFallback(error)) {
        try {
          await queueWorkerAnalysis(asset.id);
          setAssetsState((current) => current.map((item) => item.id === asset.id
            ? { ...item, analysisStatus: "pending", analysisNote: "Väntar på videoworkern på Macen." }
            : item));
          return;
        } catch (queueError) {
          message = queueError instanceof Error ? queueError.message : message;
        }
      }
      const { error: statusError } = await createClient().from("media_assets").update({
        analysis_status: "failed",
        analysis_claimed_by: null,
        analysis_claimed_at: null,
      }).match({ id: asset.id, workspace_id: context.workspaceId });
      if (statusError) message = `${message} Analysstatusen kunde inte sparas: ${statusError.message}`;
      setUploadError(message);
      setAssetsState((current) => current.map((item) => item.id === asset.id
        ? { ...item, analysisStatus: "failed", analysisNote: message }
        : item));
    } finally {
      setAnalyzingIds((current) => current.filter((id) => id !== asset.id));
    }
  }

  async function openAsset(asset: MediaAsset) {
    if (!asset.path) return;
    const bucket = asset.browserProxyPath ? "media-derivatives" : "media-originals";
    const path = asset.browserProxyPath ?? asset.path;
    const { data, error } = await createClient().storage.from(bucket).createSignedUrl(path, 300);
    if (error || !data) {
      setUploadError("Kunde inte öppna originalfilen.");
      return;
    }
    window.location.assign(data.signedUrl);
  }

  async function deleteVideo(asset: MediaAsset) {
    if (!window.confirm(`Radera "${asset.name}" permanent? Det går inte att ångra.`)) return;
    setDeletingId(asset.id);
    setUploadError(null);
    setAssetsState((current) => current.filter((item) => item.id !== asset.id));
    try {
      const response = await fetch(`/api/media/${asset.id}`, { method: "DELETE" });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "Videon kunde inte raderas.";
        throw new Error(message);
      }
    } catch (error) {
      setAssetsState((current) => current.some((item) => item.id === asset.id) ? current : [asset, ...current]);
      setUploadError(error instanceof Error ? error.message : "Videon kunde inte raderas.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <div className="surface rounded-[20px] p-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-1 overflow-x-auto pb-1 md:pb-0">
            <span className="flex shrink-0 items-center px-2 text-[10px] font-semibold text-[#898d85]">{assetsState.length} objekt</span>
            {filters.map(([value, label]) => (
              <button key={value} onClick={() => setFilter(value)} className={`shrink-0 rounded-full px-3 py-2 text-[11px] font-semibold ${filter === value ? "bg-[#171916] text-white" : "text-[#696d65] hover:bg-black/5"}`}>{label}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <label className="relative min-w-0 flex-1 md:w-56 md:flex-none">
              <Search size={14} className="absolute left-3 top-3 text-[#92968e]" />
              <span className="sr-only">Sök i mediabiblioteket</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Sök media" className="h-10 w-full rounded-full border border-[#dcddd7] bg-[#f7f7f3] pl-9 pr-3 text-xs outline-none focus:ring-2 focus:ring-[#d9ff5b]" />
            </label>
            <input ref={fileInput} type="file" multiple accept="video/*,image/*,audio/*" className="hidden" onChange={(event) => { const files = Array.from(event.currentTarget.files ?? []); if (files.length) void uploadFiles(files); event.currentTarget.value = ""; }} />
            <Button size="sm" disabled={uploading} onClick={() => fixtureMode ? setShowSetup(true) : fileInput.current?.click()}><Upload size={14} /> <span>{uploading ? uploadStage || "Laddar upp…" : "Ladda upp flera"}</span></Button>
          </div>
        </div>
        {uploadError ? <p role="alert" className="mt-3 whitespace-pre-line rounded-xl bg-[#fff0e8] px-3 py-2 text-xs text-[#8d4228]">{uploadError}</p> : null}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {assets.map((asset) => (
          <article key={asset.id} className="group surface overflow-hidden rounded-[18px]">
            <div className="relative aspect-[4/5] overflow-hidden bg-[#ebece6]">
              {fixtureMode ? <>
              <div className="absolute inset-3 rounded-[14px] border border-black/5 bg-white/18" />
              {asset.kind === "screen_recording" ? <div className="absolute inset-x-[27%] inset-y-[12%] rounded-[15px] border-[3px] border-[#1d201b] bg-[#f8f8f4] p-1.5 shadow-xl"><div className="h-1.5 w-1/2 rounded-full bg-[#1d201b]/15" /><div className="mt-2 h-8 rounded-md bg-[#d9ff5b]" /><div className="mt-1 h-3 rounded bg-black/8" /><div className="mt-1 h-3 rounded bg-black/5" /></div> : null}
              {asset.kind === "selfie" ? <div className="absolute inset-x-[23%] bottom-0 top-[18%] rounded-t-full bg-[#9f9b91]"><div className="mx-auto mt-5 size-10 rounded-full bg-[#ded9cf]" /></div> : null}
              {asset.kind === "lifestyle" ? <div className="absolute bottom-[18%] left-[12%] right-[12%] h-[28%] rotate-[-4deg] rounded-[50%] bg-[#7c6347]/22" /> : null}
              {asset.kind === "audio" ? <div className="absolute inset-0 flex items-center justify-center gap-1">{[18, 35, 54, 28, 62, 44, 22, 38, 18].map((height, index) => <span key={index} className="w-1.5 rounded-full bg-[#5b4b84]/55" style={{ height }} />)}</div> : null}
              </> : <MediaPreview asset={asset} />}
              <div className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-[#171916]/75 px-2 py-1 text-[9px] font-semibold text-white backdrop-blur">{asset.kind === "audio" ? <Mic2 size={10} /> : asset.kind === "image" ? <ImageIcon size={10} /> : <Film size={10} />}{assetStatusLabel(asset)}</div>
              {asset.durationSeconds ? <span className="absolute bottom-3 right-3 rounded-full bg-[#171916]/75 px-2 py-1 text-[9px] font-bold text-white">{formatDuration(asset.durationSeconds)}</span> : null}
              {asset.path && <button aria-label={`Öppna ${asset.name}`} className="absolute inset-0 grid place-items-center" onClick={() => void openAsset(asset)}><span className="rounded-full bg-white p-3"><Play size={16} /></span></button>}
            </div>
            <div className="p-3">
              <h2 className="truncate text-xs font-bold">{asset.name}</h2>
              <p className="mt-1 text-[9px] text-[#898d85]">{asset.dimensions ?? (asset.mimeType?.startsWith("video/") && asset.analysisStatus !== "completed" ? "Kategori ej fastställd" : asset.label)}</p>
              {asset.uploadState === "queued" ? <p role="status" className="mt-2 text-[10px] text-[#7b7f77]">Väntar på uppladdning…</p> : null}
              {asset.uploadState === "uploading" ? <p role="status" className="mt-2 text-[10px] text-[#7b7f77]">Laddar upp…</p> : null}
              {asset.uploadState === "failed" ? <p role="alert" className="mt-2 text-[10px] text-[#8d4228]">{asset.uploadError}</p> : null}
              {!asset.uploadState && asset.mimeType?.startsWith("video/") && asset.analysisStatus === "pending" ? <p className="mt-2 text-[9px] text-[#7b7f77]">Väntar på analys…</p> : null}
              {!asset.uploadState && asset.mimeType?.startsWith("video/") && asset.analysisStatus === "processing" ? <p className="mt-2 text-[9px] text-[#7b7f77]">Analyseras i bakgrunden…</p> : null}
              {asset.topic ? <p className="mt-2 line-clamp-2 text-[10px] leading-4 text-[#5f635c]"><strong>Ämne:</strong> {asset.topic}</p> : null}
              {asset.opinion ? <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-[#5f635c]"><strong>Åsikt:</strong> {asset.opinion}</p> : null}
              {asset.analysisNote ? <p className="mt-2 text-[9px] leading-4 text-[#8d4228]">{asset.analysisNote}</p> : null}
              {asset.mimeType?.startsWith("video/") && !asset.uploadState ? (
                <div className="mt-3 flex items-center justify-between gap-2">
                  {asset.analysisStatus !== "completed" || asset.analysisNote ? (
                    <button className="flex items-center gap-1.5 text-[10px] font-semibold text-[#505748] disabled:opacity-50" disabled={analyzingIds.includes(asset.id) || asset.analysisStatus === "processing" || deletingId !== null} onClick={() => void retryAnalysis(asset)}>
                      <RefreshCw size={12} className={analyzingIds.includes(asset.id) ? "animate-spin" : ""} />
                      {analyzingIds.includes(asset.id) ? "Analyserar bild och tal…" : "Analysera igen"}
                    </button>
                  ) : <span />}
                  <button
                    className="flex items-center gap-1.5 text-[10px] font-semibold text-[#8d4228] disabled:opacity-50"
                    aria-label={`Ta bort ${asset.name}`}
                    disabled={deletingId !== null || analyzingIds.includes(asset.id)}
                    onClick={() => void deleteVideo(asset)}
                  >
                    <Trash2 size={12} />
                    {deletingId === asset.id ? "Raderar…" : "Ta bort"}
                  </button>
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      {assets.length === 0 ? <div className="py-20 text-center text-sm text-[#7b7f77]">Inget media matchar din sökning.</div> : null}

      {showSetup ? (
        <div role="dialog" aria-modal="true" aria-labelledby="upload-title" className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-5 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[24px] bg-[#fcfcfa] p-6 shadow-2xl">
            <div className="flex items-start justify-between"><span className="grid size-11 place-items-center rounded-full bg-[#fff0d4]"><Upload size={18} /></span><button aria-label="Stäng" onClick={() => setShowSetup(false)} className="grid size-9 place-items-center rounded-full hover:bg-black/5"><X size={17} /></button></div>
            <h2 id="upload-title" className="editorial-title mt-5 text-3xl">Anslut lagringen först.</h2>
            <p className="mt-3 text-sm leading-6 text-[#6d716a]">Uppladdning kräver Supabase-migrationerna och projektets publishable key. Originalfiler kommer sedan att laddas direkt till en privat bucket.</p>
            <div className="mt-5 rounded-2xl bg-[#f0f0eb] p-4 text-xs leading-5 text-[#5f635c]">Lägg nyckeln i <code className="font-bold">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, kör migrationerna och stäng av fixture mode.</div>
            <Button className="mt-5 w-full" variant="dark" onClick={() => setShowSetup(false)}>Jag förstår</Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
