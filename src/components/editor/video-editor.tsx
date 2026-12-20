"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, Mic2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { VideoProject } from "@/lib/types";

type Asset = { id: string; path: string; bucket?: "media-originals" | "media-derivatives"; type: string; name: string };
type Props = {
  project: VideoProject;
  assets: Asset[];
  version?: string;
  clip?: string;
  audio?: string;
  demo?: boolean;
};

function usePreview(path?: string, bucket: "media-originals" | "media-derivatives" = "media-originals") {
  const [preview, setPreview] = useState<{ path: string; url?: string }>();
  useEffect(() => {
    if (!path) return;
    let active = true;
    createClient().storage.from(bucket).createSignedUrl(path, 1800).then(({ data }) => {
      if (active) setPreview({ path, url: data?.signedUrl });
    });
    return () => { active = false; };
  }, [path, bucket]);
  return preview?.path === path ? preview?.url : undefined;
}

const field = "mt-2 block w-full rounded-xl border border-black/15 bg-white p-3 text-sm font-normal";
function parseHashtags(value: string) {
  return value.split(/[,\s]+/).map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean);
}

export function VideoEditor({ project, assets, version, clip, audio, demo }: Props) {
  const [title, setTitle] = useState(project.title);
  const [caption, setCaption] = useState(project.caption);
  const [hashtagsText, setHashtagsText] = useState(project.hashtags.join(", "));
  const [firstComment, setFirstComment] = useState(project.firstComment);
  const [screenText, setText] = useState(project.screenText);
  const [voiceoverScript, setScript] = useState(project.voiceoverScript);
  const [durationSeconds, setDuration] = useState(project.durationSeconds);
  const [clipId, setClip] = useState(clip ?? "");
  const [sound, setSound] = useState(audio ?? "mute");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [exportVersion, setExportVersion] = useState(version);
  const [url, setUrl] = useState("");
  const voice = useRef<HTMLAudioElement>(null);
  const videoAsset = assets.find(a => a.id === clipId);
  const audioAsset = assets.find(a => a.id === sound);
  const videoUrl = usePreview(videoAsset?.path, videoAsset?.bucket);
  const audioUrl = usePreview(audioAsset?.path, audioAsset?.bucket);
  const endpoint = `/api/projects/${project.id}`;

  useEffect(() => {
    if (!exportVersion) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const response = await fetch(`${endpoint}?version=${exportVersion}`);
        const result = await response.json();
        if (!active || result.status === "idle") return;
        if (!response.ok) throw new Error();
        if (result.url) {
          setUrl(result.url);
          setMessage("Exporten är klar.");
          timer = setTimeout(check, 240000);
        } else if (["failed", "cancelled"].includes(result.status)) {
          setMessage("Exporten avbröts. Kontrollera filerna och försök med en ny version.");
        } else {
          setMessage(result.status === "queued" ? "I kö. Den lokala renderingsworkern behöver vara igång." : "Renderar video…");
          timer = setTimeout(check, 4000);
        }
      } catch {
        if (active) setMessage("Kunde inte läsa exporten. Ladda om sidan.");
      }
    }
    void check();
    return () => { active = false; clearTimeout(timer); };
  }, [endpoint, exportVersion]);

  async function save(enqueue: boolean) {
    setBusy(true);
    setMessage("Sparar…");
    setExportVersion(undefined);
    setUrl("");
    try {
      const response = await fetch(endpoint, {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          caption,
          hashtags: parseHashtags(hashtagsText),
          firstComment,
          screenText,
          voiceoverScript,
          durationSeconds,
          clipId: clipId || null,
          audio: sound,
          enqueue,
        }),
      });
      const result = await response.json();
      setMessage(response.ok ? "Sparat" : result.error);
      if (response.ok) setExportVersion(result.versionId);
    } catch {
      setMessage("Kunde inte bekräfta att projektet sparats. Försök igen.");
    } finally {
      setBusy(false);
    }
  }

  return <div>
    <Link href="/projects" className="text-xs font-bold">← Alla projekt</Link>
    <h1 className="editorial-title my-5 text-4xl">{title}</h1>
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="grid place-items-center rounded-3xl bg-[#232620] p-5 text-white">
        <div className="relative aspect-[9/16] w-full max-w-[330px] overflow-hidden rounded-2xl bg-black">
          {videoUrl ? <video key={videoUrl} src={videoUrl} className="size-full object-cover" controls playsInline muted={sound !== "original"}
            onPlay={e => {
              if (e.currentTarget.currentTime >= durationSeconds) e.currentTarget.currentTime = 0;
              if (voice.current) {
                voice.current.currentTime = e.currentTarget.currentTime;
                void voice.current.play().catch(() => setMessage("Ljudet kunde inte spelas upp."));
              }
            }}
            onPause={() => voice.current?.pause()}
            onSeeked={e => { if (voice.current) voice.current.currentTime = e.currentTarget.currentTime; }}
            onTimeUpdate={e => { if (e.currentTarget.currentTime >= durationSeconds) e.currentTarget.pause(); }}
          /> : <p className="absolute inset-x-5 top-1/2 text-center text-sm">{clipId ? "Hämtar klipp…" : "Välj en video från biblioteket."}</p>}
          {audioUrl && <audio ref={voice} src={audioUrl} />}
          {screenText.trim() && <div className="pointer-events-none absolute inset-x-[7%] top-[18%] rounded-lg bg-black/75 p-2 text-center text-lg font-bold leading-tight break-words">{screenText}</div>}
        </div>
        <p className="mt-3 text-xs">Förhandsvisning · 9:16</p>
      </section>
      <fieldset disabled={busy} className="surface min-w-0 space-y-5 rounded-3xl p-6 text-xs font-bold"
        onChange={() => { setMessage("Osparade ändringar"); setUrl(""); setExportVersion(undefined); }}>
        <label className="block">Titel<input className={field} maxLength={120} value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label className="block">Beskrivning för publicering<textarea className={field} rows={3} maxLength={2200} value={caption} onChange={e => setCaption(e.target.value)} /></label>
        <label className="block">Hashtags<input className={field} maxLength={600} value={hashtagsText} onChange={e => setHashtagsText(e.target.value)} placeholder="vardag, ekonomi, Spendly" /><span className="mt-1 block font-normal">Separera med kommatecken eller mellanslag. Skriv utan #.</span></label>
        <label className="block">Första kommentar<textarea className={field} rows={2} maxLength={500} value={firstComment} onChange={e => setFirstComment(e.target.value)} placeholder="Skriv kommentaren du vill lägga upp när videon är publicerad." /><span className="mt-1 block font-normal">Sparas som utkast. Du kopierar och publicerar den själv; appen lägger inte upp kommentarer automatiskt.</span></label>
        <label className="block">Video<select className={field} value={clipId} onChange={e => setClip(e.target.value)}>
          <option value="">Välj klipp</option>
          {assets.filter(a => a.type.startsWith("video/")).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select></label>
        <Link className="block underline" href="/media">Ladda upp video eller egen röst i mediabiblioteket</Link>
        <p className="font-normal">Ett matchat klipp är ljudlöst som standard. Skriv en ny voiceover och välj en mänskligt inspelad ljudfil om du vill ge videon en ny riktning.</p>
        <label className="block">Extra text på skärmen (valfritt)<textarea placeholder="Lämna tomt om klippet redan har text" className={field} maxLength={300} value={screenText} onChange={e => setText(e.target.value)} /></label>
        <label className="block">Manus för mänsklig voiceover<textarea className={field} rows={4} maxLength={2000} value={voiceoverScript} onChange={e => setScript(e.target.value)} /></label>
        <Link className="inline-flex items-center gap-2 underline" href={`/recording?project=${project.id}`}><Mic2 size={14} /> Spela in detta manus <span className="font-normal no-underline">(spara ändringar först)</span></Link>
        <label className="block">Ljud<select className={field} disabled={!clipId} value={sound} onChange={e => setSound(e.target.value)}>
          <option value="mute">Utan ljud</option><option value="original">Videons originalljud</option>
          {assets.filter(a => a.type.startsWith("audio/")).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select></label>
        <label className="block">Längd i sekunder<input className={field} type="number" min={1} max={600} value={durationSeconds || ""} onChange={e => setDuration(Number(e.target.value))} /></label>
        <p className="font-normal">Om klippet är kortare visas sista bildrutan resten av tiden.</p>
        <div className="flex flex-wrap gap-2">
          <Button disabled={demo} variant="secondary" onClick={() => save(false)}><Save size={16}/> Spara</Button>
          <Button disabled={demo || !clipId} onClick={() => save(true)}><Download size={16}/> Spara och exportera</Button>
        </div>
        <p className="font-normal">Exporten körs på Macens FFmpeg-worker. Starta den i projektmappen med <code className="font-bold">npm run worker</code>; Macen måste vara igång medan kön bearbetas.</p>
        <p role="status">{demo ? "Demoläge · sparande och export är avstängda." : message}</p>
        {url && <a className="block rounded-full bg-[#d9ff5b] p-4 text-center" href={url}>Ladda ned MP4 · 1080 × 1920</a>}
      </fieldset>
    </div>
  </div>;
}
