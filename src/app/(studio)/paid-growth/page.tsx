import { ArrowUpRight, CircleDollarSign, MessageCircle, Share2 } from "lucide-react";
import { getStudioContext } from "@/lib/data/studio";
import { getTikTokDashboard } from "@/lib/data/tiktok";
import { rankTikTokVideos } from "@/lib/tiktok/performance";

const numberFormat = new Intl.NumberFormat("sv-SE");

export default async function Page() {
  const context = await getStudioContext();
  if (!context) return <p className="surface rounded-2xl p-6 text-sm text-[#6d716a]">Logga in för att läsa tillväxtförslag.</p>;
  const { connection, videos, storageReady } = await getTikTokDashboard(context.workspaceId);
  const candidates = rankTikTokVideos(videos.map((video) => ({
    ...video,
    view_count: video.viewCount,
    like_count: video.likeCount,
    comment_count: video.commentCount,
    share_count: video.shareCount,
  }))).filter((video) => video.linkedProject).slice(0, 5);

  return (
    <div className="space-y-6">
      <section className="rounded-[24px] bg-[#171916] p-7 text-white md:p-10">
        <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-white/45">Betald tillväxt · rådgivande</p>
        <h1 className="editorial-title mt-3 max-w-3xl text-[44px] leading-[.98] md:text-[58px]">Testa det publiken redan reagerar på.</h1>
        <p className="mt-5 max-w-2xl text-sm leading-6 text-white/60">
          Förslag baserade enbart på länkade Studio-videors organiska kommentarer och delningar. De är testsignaler – inte bevis på konvertering, annonsresultat eller ROI.
        </p>
      </section>

      <section className="surface rounded-[24px] p-6 md:p-8">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#edf6cc] text-[#4c6523]"><CircleDollarSign size={19} /></span>
          <div>
            <h2 className="text-base font-bold">Innan ni lägger annonsbudget</h2>
            <p className="mt-2 max-w-3xl text-xs leading-5 text-[#6d716a]">
              Kontrollera mål, målgrupp, konverteringsmätning och en godkänd testbudget i TikTok Ads. Börja med ett manuellt, begränsat test och jämför mot era egna mål. Studio startar inga kampanjer och anger ingen budget åt er.
            </p>
          </div>
        </div>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <Guideline title="Välj en kreativ hypotes" text="Utgå från hooken eller vinkeln i en länkad video. Skapa och granska varianter innan test." />
          <Guideline title="Sätt en egen gräns" text="Bestäm budget och testperiod i annonskontot innan start; inget belopp föreslås här." />
          <Guideline title="Mät rätt utfall" text="Bedöm affärsresultat med er egen konverteringsdata. Organiska kommentarer och delningar räcker inte för ROI." />
        </div>
      </section>

      <section>
        <div className="mb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">Prioriteringssignal</p>
          <h2 className="editorial-title mt-2 text-3xl">Länkade organiska kandidater</h2>
        </div>
        {!storageReady ? (
          <div className="surface rounded-[20px] p-6 text-sm text-[#6d716a]">TikTok-databasmigrationen saknas. Förbered TikTok Developer-appen och godkända scopes innan den tillämpas.</div>
        ) : !connection ? (
          <div className="surface rounded-[20px] p-6 text-sm text-[#6d716a]">Anslut TikTok i Inställningar för att läsa statistik.</div>
        ) : candidates.length === 0 ? (
          <div className="surface rounded-[20px] p-6 text-sm text-[#6d716a]">Inga videor är länkade till Studio-projekt ännu. Länka dem under Statistik för att få transparenta prioriteringssignaler.</div>
        ) : (
          <div className="space-y-3">
            {candidates.map((video, index) => (
              <article key={video.id} className="surface flex flex-col gap-3 rounded-[20px] p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#f0f0eb] text-xs font-bold">{index + 1}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{video.linkedProject?.title}</p>
                    <a href={video.shareUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#777b73] hover:text-[#171916]">
                      Visa TikTok-inlägg <ArrowUpRight size={12} />
                    </a>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-x-4 gap-y-2 text-[11px] text-[#5e625a]">
                  <span className="font-bold text-[#171916]">{video.discussionRatePerThousandViews.toFixed(1)} / 1 000 visningar</span>
                  <span className="inline-flex items-center gap-1"><MessageCircle size={13} />{numberFormat.format(video.comment_count)}</span>
                  <span className="inline-flex items-center gap-1"><Share2 size={13} />{numberFormat.format(video.share_count)}</span>
                </div>
              </article>
            ))}
          </div>
        )}
        <p className="mt-4 text-[11px] leading-5 text-[#777b73]">Rangordning: kommentarer + delningar per 1 000 visningar, därefter total interaktion och visningar. Retention och tittartid är inte tillgängliga.</p>
      </section>
    </div>
  );
}

function Guideline({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl bg-[#f0f0eb] p-4">
      <p className="text-xs font-bold">{title}</p>
      <p className="mt-2 text-[11px] leading-5 text-[#6d716a]">{text}</p>
    </div>
  );
}
