"use client";

import { useMemo, useRef, useState } from "react";
import { z } from "zod";
import { Film, ImageIcon, Mic2, Play, Search, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/utils";
import type { MediaAsset } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";

const filters = [
  ["all", "Allt"],
  ["screen_recording", "Skärminspelningar"],
  ["selfie", "Selfie"],
  ["lifestyle", "Vardag"],
  ["audio", "Ljud"],
] as const;

type MediaLibraryProps = {
  initialAssets: MediaAsset[];
  context: { workspaceId: string; brandId: string; userId: string } | null;
  fixtureMode: boolean;
};

export function MediaLibrary({ initialAssets, context, fixtureMode }: MediaLibraryProps) {
  const [assetsState, setAssetsState] = useState(initialAssets);
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("all");
  const [query, setQuery] = useState("");
  const [showSetup, setShowSetup] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const assets = useMemo(
    () => assetsState.filter((asset) => (filter === "all" || asset.kind === filter) && asset.name.toLowerCase().includes(query.toLowerCase())),
    [assetsState, filter, query],
  );

  async function uploadFile(file: File) {
    if (!context) {
      setShowSetup(true);
      return;
    }
    const mime = file.type === "audio/x-m4a" ? "audio/mp4" : file.type === "audio/x-wav" ? "audio/wav" : file.type;
    if (!file.size) { setUploadError("Filen är tom."); return; }
    if (file.size > 50 * 1024 * 1024) {
      setUploadError("Filen är större än projektets nuvarande gräns på 50 MB.");
      return;
    }
    if (!z.enum(["video/mp4","video/quicktime","video/webm","image/jpeg","image/png","image/webp","audio/mpeg","audio/mp4","audio/wav","audio/webm"]).safeParse(mime).success) {
      setUploadError("Välj MP4, MOV, WebM, JPG, PNG, WebP, MP3, M4A eller WAV.");
      return;
    }

    setUploading(true);
    setUploadError(null);
    const supabase = createClient();
    const assetId = crypto.randomUUID();
    const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
    const storagePath = `${context.workspaceId}/${assetId}/original.${extension}`;
    const kind = file.type.startsWith("audio/") ? "audio" : file.type.startsWith("image/") ? "image" : "screen_recording";

    const uploaded = await supabase.storage.from("media-originals").upload(storagePath, file, { contentType: mime, upsert: false });
    if (uploaded.error) {
      setUploadError(uploaded.error.message);
      setUploading(false);
      return;
    }
    const inserted = await supabase.from("media_assets").insert({
      id: assetId,
      workspace_id: context.workspaceId,
      brand_id: context.brandId,
      uploaded_by: context.userId,
      kind,
      storage_bucket: "media-originals",
      storage_path: storagePath,
      original_filename: file.name,
      mime_type: mime,
      bytes: file.size,
      analysis_status: "pending",
    });
    if (inserted.error) {
      setUploadError(`Filen laddades upp men kunde inte registreras: ${inserted.error.message}`);
      setUploading(false);
      return;
    }

    setFilter("all");
    setQuery("");
    setAssetsState((current) => [{
      id: assetId,
      path: storagePath,
      name: file.name,
      kind,
      usedCount: 0,
      color: "#d7e8d2",
      label: kind === "audio" ? "Voiceover" : kind === "image" ? "Bild" : "Skärminspelning",
    }, ...current]);
    setUploading(false);
  }

  return (
    <>
      <div className="surface rounded-[20px] p-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-1 overflow-x-auto pb-1 md:pb-0">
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
            <input ref={fileInput} type="file" accept="video/*,image/*,audio/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadFile(file).catch(() => { setUploading(false); setUploadError("Uppladdningen misslyckades."); }); event.target.value = ""; }} />
            <Button size="sm" disabled={uploading} onClick={() => fixtureMode ? setShowSetup(true) : fileInput.current?.click()}><Upload size={14} /> <span className="hidden sm:inline">{uploading ? "Laddar upp…" : "Ladda upp"}</span></Button>
          </div>
        </div>
        {uploadError ? <p role="alert" className="mt-3 rounded-xl bg-[#fff0e8] px-3 py-2 text-xs text-[#8d4228]">{uploadError}</p> : null}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {assets.map((asset) => (
          <article key={asset.id} className="group surface overflow-hidden rounded-[18px]">
            <div className="relative aspect-[4/5] overflow-hidden p-3" style={{ backgroundColor: asset.color }}>
              <div className="absolute inset-3 rounded-[14px] border border-black/5 bg-white/18" />
              {fixtureMode ? <>
              {asset.kind === "screen_recording" ? <div className="absolute inset-x-[27%] inset-y-[12%] rounded-[15px] border-[3px] border-[#1d201b] bg-[#f8f8f4] p-1.5 shadow-xl"><div className="h-1.5 w-1/2 rounded-full bg-[#1d201b]/15" /><div className="mt-2 h-8 rounded-md bg-[#d9ff5b]" /><div className="mt-1 h-3 rounded bg-black/8" /><div className="mt-1 h-3 rounded bg-black/5" /></div> : null}
              {asset.kind === "selfie" ? <div className="absolute inset-x-[23%] bottom-0 top-[18%] rounded-t-full bg-[#9f9b91]"><div className="mx-auto mt-5 size-10 rounded-full bg-[#ded9cf]" /></div> : null}
              {asset.kind === "lifestyle" ? <div className="absolute bottom-[18%] left-[12%] right-[12%] h-[28%] rotate-[-4deg] rounded-[50%] bg-[#7c6347]/22" /> : null}
              {asset.kind === "audio" ? <div className="absolute inset-0 flex items-center justify-center gap-1">{[18, 35, 54, 28, 62, 44, 22, 38, 18].map((height, index) => <span key={index} className="w-1.5 rounded-full bg-[#5b4b84]/55" style={{ height }} />)}</div> : null}
              </> : <div className="absolute inset-0 grid place-items-center text-black/30"><Film size={44} /></div>}
              <div className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-[#171916]/75 px-2 py-1 text-[9px] font-semibold text-white backdrop-blur">{asset.kind === "audio" ? <Mic2 size={10} /> : asset.kind === "image" ? <ImageIcon size={10} /> : <Film size={10} />}{asset.label}</div>
              {asset.durationSeconds ? <span className="absolute bottom-3 right-3 rounded-full bg-[#171916]/75 px-2 py-1 text-[9px] font-bold text-white">{formatDuration(asset.durationSeconds)}</span> : null}
              {asset.path && <button aria-label={`Öppna ${asset.name}`} className="absolute inset-0 grid place-items-center" onClick={async () => {
                if (!asset.path) return;
                const { data } = await createClient().storage.from("media-originals").createSignedUrl(asset.path, 300);
                if (data) window.location.assign(data.signedUrl);
                else setUploadError("Kunde inte öppna filen.");
              }}><span className="rounded-full bg-white p-3"><Play size={16} /></span></button>}
            </div>
            <div className="p-3"><h2 className="truncate text-xs font-bold">{asset.name}</h2><p className="mt-1 text-[9px] text-[#898d85]">{asset.dimensions ?? asset.label}</p></div>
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
