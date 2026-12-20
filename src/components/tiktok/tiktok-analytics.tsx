"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  Heart,
  Link2,
  LoaderCircle,
  MessageCircle,
  RefreshCw,
  Share2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { rankTikTokVideos } from "@/lib/tiktok/performance";
import type {
  TikTokConnectionSummary,
  TikTokDashboardVideo,
  TikTokOriginalMediaOption,
  TikTokProjectOption,
} from "@/lib/data/tiktok";

type Props = {
  connection: TikTokConnectionSummary | null;
  videos: TikTokDashboardVideo[];
  projects: TikTokProjectOption[];
  mediaOptions: TikTokOriginalMediaOption[];
  storageReady: boolean;
  canManage: boolean;
};

type InsightResult = {
  analyzedVideoCount: number;
  syncedAt: string;
  performance: ReturnType<typeof import("@/lib/tiktok/insights").summarizeTikTokCreativePerformance>;
  testHypotheses: Array<{
    hypothesis: string;
    rationale: string;
    basedOnVideoIds: string[];
    estimated: true;
  }>;
};

const numberFormat = new Intl.NumberFormat("sv-SE");
const dateFormat = new Intl.DateTimeFormat("sv-SE", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Stockholm",
});

async function postJson(url: string, body?: object) {
  const response = await fetch(url, {
    method: "POST",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error ?? "Begäran kunde inte genomföras.");
  return result;
}

export function TikTokAnalytics({ connection, videos, projects, mediaOptions, storageReady, canManage }: Props) {
  const router = useRouter();
  const [selectedProjects, setSelectedProjects] = useState<Record<string, string>>({});
  const [selectedMedia, setSelectedMedia] = useState<Record<string, string>>({});
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [insights, setInsights] = useState<InsightResult | null>(null);
  const [visibleVideoCount, setVisibleVideoCount] = useState(30);

  const ranked = rankTikTokVideos(videos.map((video) => ({
    ...video,
    view_count: video.viewCount,
    like_count: video.likeCount,
    comment_count: video.commentCount,
    share_count: video.shareCount,
  })));
  const linkedRanked = ranked.filter((video) => video.linkedProject);
  const totalViews = videos.reduce((sum, video) => sum + video.viewCount, 0);

  async function sync() {
    setBusyAction("sync");
    setMessage(null);
    let syncedVideos = 0;
    let linkedVideos = 0;
    let batch = 0;
    try {
      let result: { syncedVideos: number; linkedVideos: number; truncated: boolean };
      do {
        result = await postJson("/api/tiktok/sync");
        syncedVideos += result.syncedVideos;
        linkedVideos += result.linkedVideos;
        batch += 1;
        if (result.truncated) {
          setMessage({
            text: `Importerade ${numberFormat.format(syncedVideos)} videor hittills. Hämtar nästa del av arkivet…`,
            error: false,
          });
        }
      } while (result.truncated);
      setMessage({
        text: `Synken är klar: ${numberFormat.format(syncedVideos)} videor i ${numberFormat.format(batch)} omgångar och ${numberFormat.format(linkedVideos)} länkade mätvärden.`,
        error: false,
      });
      router.refresh();
    } catch (error) {
      setMessage({
        text: `${error instanceof Error ? error.message : "TikTok kunde inte synkas."} ${syncedVideos > 0 ? `Hittills har ${numberFormat.format(syncedVideos)} videor synkats. Klicka igen för att fortsätta där importen pausade.` : ""}`,
        error: true,
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function analyze() {
    setBusyAction("insights");
    setMessage(null);
    try {
      const result = await postJson("/api/tiktok/insights");
      setInsights(result);
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "AI-analysen kunde inte genomföras.", error: true });
    } finally {
      setBusyAction(null);
    }
  }

  async function saveOriginal(videoId: string) {
    setBusyAction("media-" + videoId);
    setMessage(null);
    try {
      const mediaAssetId = selectedMedia[videoId] || null;
      await postJson("/api/tiktok/media-link", { tiktokVideoId: videoId, mediaAssetId });
      setMessage({ text: mediaAssetId ? "Originalklippet har kopplats." : "Kopplingen har tagits bort.", error: false });
      router.refresh();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Kopplingen kunde inte sparas.", error: true });
    } finally {
      setBusyAction(null);
    }
  }

  async function linkVideo(videoId: string) {
    const video = videos.find((candidate) => candidate.id === videoId);
    const projectId = selectedProjects[videoId] ?? video?.linkedProject?.id ?? projects[0]?.id;
    if (!projectId) return;
    setBusyAction(`link-${videoId}`);
    setMessage(null);
    try {
      await postJson("/api/tiktok/link", { tiktokVideoId: videoId, projectId });
      setMessage({ text: "Projektkopplingen har sparats. Kontrollera själv att TikTok-inlägget motsvarar originalprojektet.", error: false });
      router.refresh();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Videon kunde inte länkas.", error: true });
    } finally {
      setBusyAction(null);
    }
  }

  async function createVariants(videoId: string) {
    setBusyAction(`variants-${videoId}`);
    setMessage(null);
    try {
      const result = await postJson("/api/tiktok/variants", { tiktokVideoId: videoId });
      setMessage({ text: `${numberFormat.format(result.created)} variantutkast har skapats i projektlistan. Inget har publicerats.`, error: false });
      router.refresh();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Variantutkasten kunde inte skapas.", error: true });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="surface rounded-[24px] p-6 md:p-8">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">TikTok · verifierad organisk data</p>
            <h1 className="editorial-title mt-3 text-[42px] leading-[.98] md:text-[56px]">Lär av det som fungerar.</h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-[#6d716a]">
              Importera offentliga Spendly-videor och analysera kontots mönster. Länkning till Studio-projekt görs manuellt och krävs för att skapa variantutkast.
            </p>
            <p className="mt-2 max-w-2xl text-[11px] leading-5 text-[#777b73]">
              TikTok bekräftar inlägget och mätvärdena, inte att videons innehåll matchar projektet. Kontrollera kopplingen själv; du kan ändra den senare.
            </p>
          </div>
          {canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={sync} disabled={!connection || busyAction !== null} className="shrink-0">
                {busyAction === "sync" ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                Synka TikTok
              </Button>
              <Button onClick={analyze} disabled={!connection || busyAction !== null} variant="secondary" className="shrink-0">
                {busyAction === "insights" ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
                AI-analysera mönster{videos.length > 200 ? " (200 senaste)" : ""}
              </Button>
            </div>
          ) : null}
        </div>

        {connection ? (
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-[#f0f0eb] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-2 font-bold text-[#26714c]"><CheckCircle2 size={15} /> Ansluten: {connection.displayName}</span>
            <span className="text-[#777b73]">
              {connection.lastSyncedAt
                ? `Senast synkad ${dateFormat.format(new Date(connection.lastSyncedAt))}`
                : "Kontot är anslutet men ännu inte synkat"}
            </span>
          </div>
        ) : storageReady ? (
          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#e5d8b8] bg-[#fff9eb] p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[#6f5b32]">TikTok-konto saknas. Anslut Spendly i Inställningar för att importera verifierad statistik.</p>
            <a href="/settings" className="inline-flex shrink-0 items-center gap-1 font-bold text-[#171916]">Öppna inställningar <ArrowUpRight size={14} /></a>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-[#e5d8b8] bg-[#fff9eb] p-4 text-xs leading-5 text-[#6f5b32]">
            TikTok-databasen är inte förberedd. Administratören behöver först konfigurera och godkänna TikTok-appen och sedan tillämpa migrationen innan anslutningen kan aktiveras.
          </div>
        )}

        {message ? (
          <p role="status" className={`mt-4 rounded-xl px-4 py-3 text-xs ${message.error ? "bg-[#fff0ed] text-[#9b3c2b]" : "bg-[#eff7dd] text-[#45651b]"}`}>
            {message.text}
          </p>
        ) : null}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricSummary icon={<Eye size={16} />} label="Importerade videor" value={numberFormat.format(videos.length)} />
          <MetricSummary icon={<Link2 size={16} />} label="Länkade till Studio" value={numberFormat.format(linkedRanked.length)} />
          <MetricSummary icon={<Sparkles size={16} />} label="Visningar i importen" value={numberFormat.format(totalViews)} />
          <MetricSummary
            icon={<CheckCircle2 size={16} />}
            label="Följare · verifierat"
            value={connection?.followerCount === null || connection?.followerCount === undefined
              ? "—"
              : numberFormat.format(connection.followerCount)}
          />
        </div>
        {connection?.followerHistory.length ? (
          <FollowerHistory connection={connection} />
        ) : null}

        {insights ? <InsightReport insights={insights} /> : null}
      </section>

      <section className="rounded-[24px] bg-[#171916] p-6 text-white md:p-8">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#d9ff5b] text-[#171916]"><Sparkles size={18} /></span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-white/45">Möjliga betalda tester</p>
            <h2 className="editorial-title mt-2 text-3xl leading-tight">Organiska signaler, inte annonslöften.</h2>
            <p className="mt-3 max-w-3xl text-xs leading-5 text-white/60">
              Kandidaterna rangordnas efter kommentarer + delningar per 1 000 visningar. Det visar respons, inte konvertering eller ROI. Tittartid och retention saknas. Ett eventuellt test måste beslutas och startas manuellt.
            </p>
          </div>
        </div>
        {linkedRanked.length > 0 ? (
          <ol className="mt-6 divide-y divide-white/10">
            {linkedRanked.slice(0, 3).map((video, index) => (
              <li key={video.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold">{index + 1}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{video.linkedProject?.title}</p>
                    <p className="mt-1 text-[11px] text-white/50">{numberFormat.format(video.comment_count)} kommentarer · {numberFormat.format(video.share_count)} delningar · {numberFormat.format(video.view_count)} visningar</p>
                  </div>
                </div>
                <span className="shrink-0 text-xs font-bold text-[#d9ff5b]">
                  {video.discussionRatePerThousandViews.toFixed(1)} kommentarer + delningar / 1 000 visningar
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-6 rounded-xl bg-white/7 px-4 py-3 text-xs text-white/65">Länka först en importerad TikTok-video till Studio-projektet som den kommer från.</p>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">Senaste offentliga inlägg</p>
            <h2 className="editorial-title mt-2 text-3xl">Länkning och resultat</h2>
          </div>
          <p className="hidden text-[11px] text-[#777b73] sm:block">Sorterat efter kommentarer + delningar per visning</p>
        </div>

        {ranked.length === 0 ? (
          <div className="surface rounded-[20px] p-8 text-center">
            <p className="text-sm font-bold">Inga TikTok-videor importerade ännu</p>
            <p className="mt-2 text-xs text-[#777b73]">Anslut kontot och synka för att läsa offentliga videor och deras tillgängliga statistik.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {ranked.slice(0, visibleVideoCount).map((video) => (
              <article key={video.id} className="surface rounded-[20px] p-5 md:p-6">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="max-w-2xl truncate text-sm font-bold">{video.title || video.description || "TikTok-video utan titel"}</h3>
                      {video.linkedProject ? (
                        <span className="rounded-full bg-[#edf6cc] px-2.5 py-1 text-[10px] font-bold text-[#4c6523]">Länkad</span>
                      ) : (
                        <span className="rounded-full bg-[#f0f0eb] px-2.5 py-1 text-[10px] font-bold text-[#777b73]">Inte länkad</span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-[#8b8e87]">Publicerad {dateFormat.format(new Date(video.publishedAt))} · statistik synkad {dateFormat.format(new Date(video.metricsSyncedAt))}</p>
                    {video.linkedProject ? (
                      <p className="mt-3 text-xs text-[#555950]">Studio-projekt: <span className="font-bold">{video.linkedProject.title}</span></p>
                    ) : null}
                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-[#5e625a]">
                      <Metric icon={<Eye size={13} />} value={video.view_count} label="visningar" />
                      <Metric icon={<Heart size={13} />} value={video.like_count} label="likes" />
                      <Metric icon={<MessageCircle size={13} />} value={video.comment_count} label="kommentarer" />
                      <Metric icon={<Share2 size={13} />} value={video.share_count} label="delningar" />
                    </div>
                    {video.metricsChange ? (
                      <p className="mt-2 text-[10px] text-[#777b73]">
                        Sedan föregående synk: {formatDelta(video.metricsChange.views)} visningar · {formatDelta(video.metricsChange.likes)} likes · {formatDelta(video.metricsChange.comments)} kommentarer · {formatDelta(video.metricsChange.shares)} delningar
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-col gap-2 lg:w-[290px] lg:shrink-0">
                    <a href={video.shareUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#d6d8d0] px-4 text-xs font-semibold hover:bg-[#f4f4ef]">
                      Öppna på TikTok <ExternalLink size={14} />
                    </a>
                    {video.linkedProject ? (
                      canManage ? (
                        <>
                          {projects.length > 0 ? (
                            <>
                              <label className="sr-only" htmlFor={`project-${video.id}`}>Ändra Studio-projekt</label>
                              <select
                                id={`project-${video.id}`}
                                value={selectedProjects[video.id] ?? video.linkedProject.id}
                                onChange={(event) => setSelectedProjects((current) => ({ ...current, [video.id]: event.target.value }))}
                                className="min-h-10 rounded-xl border border-[#d6d8d0] bg-white px-3 text-xs"
                              >
                                {!projects.some((project) => project.id === video.linkedProject?.id) ? (
                                  <option value={video.linkedProject.id}>{video.linkedProject.title}</option>
                                ) : null}
                                {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
                              </select>
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={busyAction !== null || (selectedProjects[video.id] ?? video.linkedProject.id) === video.linkedProject.id}
                                onClick={() => linkVideo(video.id)}
                              >
                                {busyAction === `link-${video.id}` ? <LoaderCircle size={14} className="animate-spin" /> : <Link2 size={14} />}
                                Uppdatera koppling
                              </Button>
                            </>
                          ) : null}
                          <Button
                            size="sm"
                            variant="dark"
                            disabled={busyAction !== null}
                            onClick={() => createVariants(video.id)}
                          >
                            {busyAction === `variants-${video.id}` ? <LoaderCircle size={14} className="animate-spin" /> : <Sparkles size={14} />}
                            Skapa 3 variantutkast
                          </Button>
                        </>
                      ) : null
                    ) : canManage ? (
                      projects.length > 0 ? (
                        <>
                          <label className="sr-only" htmlFor={`project-${video.id}`}>Välj Studio-projekt</label>
                          <select
                            id={`project-${video.id}`}
                            value={selectedProjects[video.id] ?? projects[0].id}
                            onChange={(event) => setSelectedProjects((current) => ({ ...current, [video.id]: event.target.value }))}
                            className="min-h-10 rounded-xl border border-[#d6d8d0] bg-white px-3 text-xs"
                          >
                            {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
                          </select>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busyAction !== null}
                            onClick={() => linkVideo(video.id)}
                          >
                            {busyAction === `link-${video.id}` ? <LoaderCircle size={14} className="animate-spin" /> : <Link2 size={14} />}
                            Länka till projekt
                          </Button>
                        </>
                      ) : (
                        <p className="rounded-xl bg-[#f0f0eb] px-3 py-2 text-center text-[11px] text-[#777b73]">Skapa ett Studio-projekt innan du länkar videon.</p>
                      )
                    ) : null}
                    {video.linkedProject && canManage ? (
                      <p className="text-center text-[10px] leading-4 text-[#777b73]">Skapar opublicerade utkast. Du granskar och godkänner dem i projektlistan.</p>
                    ) : null}
                    <div className="grid gap-2 border-t border-[#d6d8d0] pt-3 text-xs">
                      <p className="font-semibold">Originalklipp · {video.originalMedia?.name ?? "Ej kopplat"}</p>
                      {video.originalMedia?.summary && <p>AI-sammanfattning av originalet · {video.originalMedia.summary}</p>}
                      {canManage && (mediaOptions.length ? <>
                        <select
                          className="w-full rounded-xl border border-[#d6d8d0] p-2"
                          aria-label={`Originalklipp för ${video.title || video.externalId}`}
                          value={selectedMedia[video.id] ?? video.originalMedia?.id ?? ""}
                          disabled={busyAction !== null}
                          onChange={(event) => setSelectedMedia({ ...selectedMedia, [video.id]: event.target.value })}
                        >
                          <option value="">Inget originalklipp</option>
                          {mediaOptions.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}</option>)}
                        </select>
                        <Button size="sm" variant="secondary"
                          disabled={busyAction !== null || selectedMedia[video.id] === undefined || selectedMedia[video.id] === (video.originalMedia?.id ?? "")}
                          onClick={() => saveOriginal(video.id)}>
                          {selectedMedia[video.id] === "" ? "Ta bort koppling" : "Koppla originalklipp"}
                        </Button>
                      </> : <p>Ladda upp ett videoklipp i mediebiblioteket för att koppla det här.</p>)}
                    </div>
                  </div>
                </div>
              </article>
            ))}
            {visibleVideoCount < ranked.length && (
              <Button variant="secondary" onClick={() => setVisibleVideoCount((count) => count + 30)}>
                Visa fler videor ({visibleVideoCount} av {ranked.length})
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function MetricSummary({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[#f0f0eb] p-4">
      <div className="flex items-center gap-2 text-[10px] font-semibold text-[#777b73]">{icon}{label}</div>
      <p className="mt-2 text-2xl font-black tracking-tight">{value}</p>
    </div>
  );
}

function Metric({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return <span className="inline-flex items-center gap-1.5">{icon}{numberFormat.format(value)} {label}</span>;
}

function formatDelta(value: number) {
  return `${value > 0 ? "+" : ""}${numberFormat.format(value)}`;
}

function FollowerHistory({ connection }: { connection: NonNullable<Props["connection"]> }) {
  const history = connection.followerHistory;
  const values = history.map((point) => point.followerCount);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values.map((value, index) => {
    const x = values.length === 1 ? 50 : 8 + (index / (values.length - 1)) * 84;
    const y = 34 - ((value - min) / range) * 26;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-2xl bg-[#f0f0eb] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-[10px] font-semibold text-[#777b73]">Följarutveckling · mätpunkter från TikTok</p>
        <p className="mt-1 text-xs font-bold">
          {connection.followerChange === null
            ? "Historik byggs upp vid kommande synkar"
            : `${formatDelta(connection.followerChange)} sedan den äldsta visade mätpunkten`}
        </p>
      </div>
      <svg viewBox="0 0 100 40" role="img" aria-label="Historisk följarkurva från sparade TikTok-synkar" className="h-10 w-40 text-[#4c6523]">
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

function InsightReport({ insights }: { insights: InsightResult }) {
  const dimensionNames: Record<string, string> = {
    hooks: "Hookmönster",
    ämnen: "Ämnen",
    format: "Videoformat",
    hashtags: "Hashtaggar",
    publiceringstid: "Publiceringstid i Sverige",
  };

  return (
    <section className="mt-5 rounded-2xl border border-[#d6d8d0] p-4 md:p-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
        <div>
          <h2 className="text-sm font-bold">Kreativa mönster</h2>
          <p className="mt-1 text-[10px] leading-4 text-[#777b73]">
            {insights.analyzedVideoCount} importerade videor · mätvärden hämtade {dateFormat.format(new Date(insights.syncedAt))}
          </p>
        </div>
        <span className="w-fit rounded-full bg-[#edf6cc] px-2.5 py-1 text-[10px] font-bold text-[#4c6523]">
          TikTok-statistik + AI-tolkningar
        </span>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {insights.performance.dimensions.map((dimension) => (
          <div key={dimension.dimension}>
            <h3 className="text-xs font-bold">{dimensionNames[dimension.dimension] ?? dimension.dimension}</h3>
            {dimension.groups.length === 0 ? (
              <p className="mt-2 text-[10px] text-[#777b73]">Inga grupper kunde jämföras.</p>
            ) : (
              <ol className="mt-2 space-y-2">
                {dimension.groups.slice(0, 3).map((group) => (
                  <li key={group.label} className="rounded-xl bg-[#f0f0eb] p-3">
                    <p className="text-[11px] font-bold">{group.label}</p>
                    <p className="mt-1 text-[10px] leading-4 text-[#6d716a]">
                      {group.videoCount} {group.videoCount === 1 ? "video" : "videor"} · {numberFormat.format(group.views)} visningar
                    </p>
                    <p className="mt-1 text-[10px] leading-4 text-[#6d716a]">
                      {numberFormat.format(group.likes)} likes · {numberFormat.format(group.comments)} kommentarer · {numberFormat.format(group.shares)} delningar
                    </p>
                    <p className="mt-1 text-[10px] font-semibold text-[#4c6523]">
                      {group.discussionRatePerThousandViews.toFixed(1)} kommentarer + delningar / 1 000 visningar
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ))}
      </div>
      <p className="mt-3 text-[10px] leading-4 text-[#777b73]">
        Mätvärdena ovan är faktiska TikTok-värden. Hook-, ämnes- och formatgrupper är AI-uppskattningar från TikTok-text, videolängd och eventuella länkade projektanteckningar; videobilder analyseras inte. Små urval ger osäkra jämförelser; samband bevisar inte orsak, retention eller affärsresultat.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {(["bestVideos", "weakestVideos"] as const).map((key) => (
          <div key={key}>
            <h3 className="text-xs font-bold">{key === "bestVideos" ? "Högst" : "Lägst"} engagemang per 1 000 visningar</h3>
            <ol className="mt-2 space-y-2 text-xs">
              {insights.performance[key].map((video) => (
                <li key={video.id} className="flex justify-between gap-3">
                  <span className="truncate">{video.title || "Video utan titel"}</span>
                  <strong>{numberFormat.format(video.engagementRatePerThousandViews)}</strong>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs">Engagemang räknas som gilla-markeringar, kommentarer och delningar. Samma video kan förekomma i båda listorna vid små urval.</p>
      {insights.testHypotheses.length > 0 ? (
        <div className="mt-4 rounded-xl bg-[#fff9eb] p-3">
          <p className="text-[10px] font-bold text-[#6f5b32]">Testhypoteser · uppskattningar, inte statistik</p>
          <ul className="mt-2 space-y-2">
            {insights.testHypotheses.map((hypothesis, index) => (
              <li key={`${hypothesis.hypothesis}-${index}`} className="text-[10px] leading-4 text-[#6f5b32]">
                <span className="font-bold">{hypothesis.hypothesis}</span> {hypothesis.rationale}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
