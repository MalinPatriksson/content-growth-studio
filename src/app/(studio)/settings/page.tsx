import { TikTokConnectionPanel } from "@/components/tiktok/tiktok-connection-panel";
import { getStudioContext } from "@/lib/data/studio";
import { getTikTokConnectionSummary } from "@/lib/data/tiktok";
import { getTikTokConfigStatus } from "@/lib/tiktok/config";
import { isWorkspaceAdmin } from "@/lib/tiktok/server";

const callbackMessages: Record<string, string> = {
  connected: "TikTok-kontot är anslutet. Synka när du vill importera offentliga videor.",
  denied: "TikTok-anslutningen avbröts. Inga konton kopplades.",
  state_error: "Säkerhetskontrollen misslyckades. Starta anslutningen igen.",
  missing_code: "TikTok skickade ingen auktoriseringskod. Försök igen.",
  not_authorized: "Endast arbetsytans ägare eller administratör kan ansluta TikTok.",
  missing_scopes: "TikTok-behörigheterna user.info.basic, user.info.stats och video.list saknas eller godkändes inte.",
  account_mismatch: "TikTok returnerade ett annat konto än det som auktoriserades.",
  oauth_error: "TikTok-anslutningen misslyckades. Kontrollera appens scopes och försök igen.",
  save_error: "TikTok godkände anslutningen men den kunde inte sparas säkert.",
};

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<{ tiktok?: string | string[] }>;
}) {
  const context = await getStudioContext();
  if (!context) return <p className="surface rounded-2xl p-6 text-sm text-[#6d716a]">Logga in för att hantera inställningar.</p>;

  const searchParamsPromise: Promise<{ tiktok?: string | string[] }> = searchParams ?? Promise.resolve({});
  const [connectionState, params] = await Promise.all([
    getTikTokConnectionSummary(context.workspaceId),
    searchParamsPromise,
  ]);
  const callbackStatus = Array.isArray(params.tiktok) ? params.tiktok[0] : params.tiktok;
  const configStatus = getTikTokConfigStatus();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">Inställningar</p>
        <h1 className="editorial-title mt-3 text-[42px] leading-[.98] md:text-[56px]">Anslutningar och åtkomst.</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-[#6d716a]">Hantera tjänster som läser eller behandlar arbetsytans innehåll.</p>
      </header>
      <TikTokConnectionPanel
        configured={configStatus.configured}
        configError={configStatus.configured ? null : configStatus.error ?? `Saknade servervariabler: ${configStatus.missing.join(", ")}.`}
        connection={connectionState.connection}
        storageReady={connectionState.storageReady}
        canManage={isWorkspaceAdmin(context.role)}
        callbackMessage={callbackStatus ? callbackMessages[callbackStatus] ?? "TikTok-anslutningen kunde inte slutföras." : null}
      />
      <section className="surface rounded-[20px] p-6">
        <p className="text-sm font-bold">Vad integrationen gör</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-5 text-[#6d716a]">
          <li>Läser profilens följarantal samt offentliga TikTok-videor och tillgängliga visningar, likes, kommentarer och delningar.</li>
          <li>Lagrar åtkomsttoken krypterade på servern och förnyar dem när det behövs.</li>
          <li>Publicerar inte videor, skapar inte annonser och använder inga annonsbudgetar.</li>
          <li>Visar inte tittartid eller retention eftersom TikToks Display API inte tillhandahåller de mätvärdena.</li>
        </ul>
      </section>
    </div>
  );
}
