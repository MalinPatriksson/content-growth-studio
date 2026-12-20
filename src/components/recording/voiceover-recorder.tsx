"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Mic2, RotateCcw, Square, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

const maxDurationMs = 10 * 60 * 1000;
const maxFileBytes = 50 * 1024 * 1024;
const supportedMimeTypes = ["audio/webm", "audio/mp4", "audio/wav"] as const;

type RecorderProject = { id: string; title: string; voiceoverScript: string };
type Props = {
  projects: RecorderProject[];
  initialProjectId?: string;
  context: { workspaceId: string; brandId: string } | null;
  demo?: boolean;
};

function formatTime(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function fileExtension(mimeType: string) {
  return mimeType === "audio/mp4" ? "m4a" : mimeType === "audio/wav" ? "wav" : "webm";
}

export function VoiceoverRecorder({ projects, initialProjectId, context, demo = false }: Props) {
  const [projectId, setProjectId] = useState(initialProjectId && projects.some((project) => project.id === initialProjectId)
    ? initialProjectId
    : projects[0]?.id ?? "");
  const [recording, setRecording] = useState(false);
  const [requestingMic, setRequestingMic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [savedProjectId, setSavedProjectId] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const previewUrlRef = useRef("");
  const project = projects.find((item) => item.id === projectId);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      const elapsed = Math.min(maxDurationMs, Date.now() - startedAtRef.current);
      setDurationMs(elapsed);
      if (elapsed >= maxDurationMs && recorderRef.current?.state === "recording") recorderRef.current.stop();
    }, 250);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => () => {
    const recorder = recorderRef.current;
    if (recorder?.state === "recording") {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.stop();
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  function releaseStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  }

  function clearRecording() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = "";
    setPreviewUrl("");
    setRecordedBlob(null);
  }

  async function startRecording() {
    setError("");
    setMessage("");
    setSavedProjectId("");
    clearRecording();
    setDurationMs(0);
    if (!project) {
      setError("Välj ett projekt först.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Den här webbläsaren kan inte spela in ljud. Prova en uppdaterad Safari eller Chrome.");
      return;
    }

    let stream: MediaStream | null = null;
    setRequestingMic(true);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = supportedMimeTypes.find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error("Webbläsaren saknar ett kompatibelt ljudformat för inspelning.");
      const recorder = new MediaRecorder(stream, { mimeType });
      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setError("Inspelningen avbröts. Kontrollera mikrofonåtkomsten och försök igen.");
        releaseStream();
        setRecording(false);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType.split(";")[0] });
        const elapsed = Math.min(maxDurationMs, Date.now() - startedAtRef.current);
        setDurationMs(elapsed);
        if (blob.size) {
          previewUrlRef.current = URL.createObjectURL(blob);
          setPreviewUrl(previewUrlRef.current);
          setRecordedBlob(blob);
        } else setError("Ingen ljuddata spelades in. Försök igen.");
        releaseStream();
        setRecording(false);
      };
      startedAtRef.current = Date.now();
      recorder.start(250);
      setRecording(true);
    } catch (reason) {
      stream?.getTracks().forEach((track) => track.stop());
      setError(reason instanceof Error ? reason.message : "Mikrofonen kunde inte starta.");
    } finally {
      setRequestingMic(false);
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  async function saveRecording() {
    if (!project || !context || !recordedBlob) return;
    if (recordedBlob.size > maxFileBytes) {
      setError("Inspelningen är större än projektets gräns på 50 MB.");
      return;
    }
    const mimeType = recordedBlob.type.split(";")[0];
    if (!supportedMimeTypes.includes(mimeType as (typeof supportedMimeTypes)[number])) {
      setError("Inspelningen har ett format som inte stöds.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("Laddar upp inspelningen till privat lagring…");
    const assetId = crypto.randomUUID();
    const extension = fileExtension(mimeType);
    const storagePath = `${context.workspaceId}/${assetId}/original.${extension}`;
    const day = new Date().toLocaleDateString("sv-SE");
    const displayName = `Röst - ${project.title} - ${day}`;
    const originalFilename = `${displayName}.${extension}`;
    try {
      const supabase = createClient();
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Logga in igen innan du sparar inspelningen.");
      const uploaded = await supabase.storage.from("media-originals").upload(storagePath, recordedBlob, {
        contentType: mimeType,
        upsert: false,
      });
      if (uploaded.error) throw new Error(`Ljudfilen kunde inte laddas upp: ${uploaded.error.message}`);
      const inserted = await supabase.from("media_assets").insert({
        id: assetId,
        workspace_id: context.workspaceId,
        brand_id: context.brandId,
        uploaded_by: auth.user.id,
        kind: "audio",
        storage_bucket: "media-originals",
        storage_path: storagePath,
        original_filename: originalFilename,
        display_name: displayName,
        mime_type: mimeType,
        bytes: recordedBlob.size,
        duration_ms: Math.max(1, Math.round(durationMs)),
        has_audio: true,
        analysis_status: "skipped",
        recorded_at: new Date().toISOString(),
      });
      if (inserted.error) throw new Error(`Ljudet laddades upp men kunde inte registreras: ${inserted.error.message}`);

      const response = await fetch(`/api/projects/${project.id}/voiceovers`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ assetId, transcript: project.voiceoverScript }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "Ljudet sparades, men kunde inte kopplas till projektet.";
        throw new Error(message);
      }
      setSavedProjectId(project.id);
      setMessage("Voiceovern är sparad. Öppna projektet och välj den under Ljud.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Inspelningen kunde inte sparas.");
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
      <section className="surface space-y-5 rounded-3xl p-6">
        <label className="block text-xs font-bold">Projekt
          <select className="mt-2 block w-full rounded-xl border border-black/15 bg-white p-3 text-sm font-normal"
            value={projectId} disabled={recording || busy || projects.length === 0}
            onChange={(event) => {
              setProjectId(event.target.value);
              clearRecording();
              setSavedProjectId("");
              setMessage("");
            }}>
            {projects.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>

        <div className="rounded-2xl bg-[#171916] p-6 text-white">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/55">Manus · läs i din egen takt</p>
          <p className="mt-4 max-h-80 overflow-y-auto whitespace-pre-wrap text-xl leading-8">
            {project?.voiceoverScript || "Det finns inget manus ännu. Lägg till ett i projektredigeraren så visas det här."}
          </p>
          {project && !project.voiceoverScript && <Link className="mt-4 inline-block text-xs underline" href={`/projects/${project.id}`}>Öppna projektet och skriv manus</Link>}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!recording
            ? <Button disabled={demo || busy || requestingMic || !project} onClick={() => void startRecording()}><Mic2 size={16} /> {requestingMic ? "Väntar på mikrofon…" : "Spela in röst"}</Button>
            : <Button variant="dark" onClick={stopRecording}><Square size={15} /> Stoppa inspelning</Button>}
          <span className="font-mono text-lg tabular-nums">{formatTime(durationMs)}</span>
          <span className="text-xs font-normal text-[#777b73]">Högst 10 minuter</span>
        </div>
        {recordedBlob && !busy && <Button variant="secondary" onClick={() => { clearRecording(); setDurationMs(0); setMessage(""); setSavedProjectId(""); }}><RotateCcw size={15} /> Spela in igen</Button>}
        {previewUrl && <audio className="w-full" controls src={previewUrl} />}
        {recordedBlob && <Button disabled={demo || busy || !context || Boolean(savedProjectId)} onClick={() => void saveRecording()}><Upload size={15} /> {busy ? "Sparar…" : "Spara voiceover"}</Button>}
        {demo && <p className="text-xs font-normal">Demoläge · mikrofon och uppladdning är avstängda.</p>}
        {projects.length === 0 && <p className="text-xs font-normal">Skapa ett projekt innan du spelar in en voiceover.</p>}
        {error && <p role="alert" className="rounded-xl bg-[#fff0e8] p-3 text-xs text-[#8d4228]">{error}</p>}
        {message && <p role="status" className="text-xs font-normal">{message}</p>}
        {savedProjectId && <Link className="inline-block text-xs font-bold underline" href={`/projects/${savedProjectId}`}>Öppna projektets redigerare</Link>}
      </section>
      <aside className="rounded-3xl border border-black/10 bg-white/70 p-6 text-sm leading-6 text-[#6d716a]">
        <h2 className="editorial-title text-2xl text-[#171916]">Spela in med din egen röst.</h2>
        <p className="mt-3">Tillåt mikrofonen när webbläsaren frågar. Inspelningen laddas direkt till arbetsytans privata lagring; originalfilen ändras inte.</p>
        <p className="mt-3">När den är sparad hittar du den under Ljud i projektredigeraren. Välj den där för att använda den i exporten.</p>
        <p className="mt-3">Inspelningen sparas inte automatiskt i publiceringen. Appen skapar inte AI-röster.</p>
      </aside>
    </div>
  );
}
