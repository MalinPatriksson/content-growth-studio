"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink, LoaderCircle, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TikTokConnectionSummary } from "@/lib/data/tiktok";

type Props = {
  configured: boolean;
  configError: string | null;
  connection: TikTokConnectionSummary | null;
  storageReady: boolean;
  canManage: boolean;
  callbackMessage: string | null;
};

export function TikTokConnectionPanel({ configured, configError, connection, storageReady, canManage, callbackMessage }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function disconnect() {
    if (!window.confirm("Koppla från TikTok? Importerad statistik och projektkopplingar behålls i Studio.")) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/tiktok/disconnect", { method: "POST" });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "TikTok kunde inte kopplas från.");
      setMessage(result.remotelyRevoked
        ? "TikTok kopplades från och åtkomsten återkallades."
        : "Den lokala anslutningen togs bort. Återkalla även Studio-åtkomsten i TikToks säkerhetsinställningar.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "TikTok kunde inte kopplas från.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface rounded-[24px] p-6 md:p-8">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-start">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">Sociala kanaler</p>
          <h2 className="editorial-title mt-2 text-3xl">TikTok Analytics</h2>
          <p className="mt-3 max-w-2xl text-xs leading-5 text-[#6d716a]">Anslut Spendlys konto för att läsa offentliga videor och verifierade grundmått.</p>
        </div>
        {connection ? (
          canManage ? (
            <Button variant="secondary" size="sm" onClick={disconnect} disabled={busy}>
              {busy ? <LoaderCircle size={14} className="animate-spin" /> : <Unplug size={14} />}
              Koppla från
            </Button>
          ) : null
        ) : canManage && configured && storageReady ? (
          <a href="/api/tiktok/connect" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#d9ff5b] px-5 text-sm font-semibold text-[#171916] hover:bg-[#c9ef49]">
            Anslut TikTok <ExternalLink size={15} />
          </a>
        ) : null}
      </div>

      {callbackMessage ? <Notice text={callbackMessage} positive={callbackMessage.startsWith("TikTok-kontot är anslutet")} /> : null}
      {message ? <Notice text={message} positive={message.includes("kopplades från")} /> : null}

      {connection ? (
        <div className="mt-6 rounded-2xl bg-[#eff7dd] p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-[#45651b]"><CheckCircle2 size={16} /> Ansluten som {connection.displayName}</p>
          <p className="mt-2 text-[11px] leading-5 text-[#617345]">
            Behörigheter: {connection.scopes.join(", ")} · {connection.lastSyncedAt
              ? `Senaste synk ${new Intl.DateTimeFormat("sv-SE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Stockholm" }).format(new Date(connection.lastSyncedAt))}`
              : "Ingen synk har körts ännu"}
          </p>
          {connection.followerCount !== null ? (
            <p className="mt-1 text-[11px] text-[#617345]">Följare enligt senaste TikTok-synk: {new Intl.NumberFormat("sv-SE").format(connection.followerCount)}</p>
          ) : null}
          {!canManage ? <p className="mt-2 text-[11px] text-[#617345]">Endast arbetsytans ägare eller administratör kan ändra anslutningen.</p> : null}
        </div>
      ) : !storageReady ? (
        <p className="mt-6 rounded-2xl bg-[#fff9eb] p-4 text-xs leading-5 text-[#6f5b32]">
          Databasmigrationen för TikTok saknas. Förbered först TikTok Developer-appen och godkända scopes, tillämpa sedan den väntande migrationen innan du ansluter ett konto.
        </p>
      ) : configured ? (
        <p className="mt-6 rounded-2xl bg-[#f0f0eb] p-4 text-xs leading-5 text-[#6d716a]">
          Kräver en godkänd TikTok Developer-app med Login Kit och scopes <code>user.info.basic</code>, <code>user.info.stats</code> samt <code>video.list</code>.
          {!canManage ? " Be en ägare eller administratör ansluta kontot." : ""}
        </p>
      ) : (
        <div className="mt-6 rounded-2xl bg-[#fff9eb] p-4">
          <p className="text-xs font-bold text-[#6f5b32]">TikTok är inte konfigurerat på servern.</p>
          <p className="mt-2 text-[11px] leading-5 text-[#7b6a48]">{configError}</p>
          <p className="mt-2 text-[11px] leading-5 text-[#7b6a48]">
            Lägg in värdena i servermiljön för den registrerade HTTPS-domänen. Callback-adressen ska vara <code>/api/tiktok/callback</code>. Dela aldrig client secret eller krypteringsnyckel i chatten.
          </p>
        </div>
      )}
    </section>
  );
}

function Notice({ text, positive }: { text: string; positive: boolean }) {
  return (
    <p role="status" className={`mt-4 rounded-xl px-4 py-3 text-xs ${positive ? "bg-[#eff7dd] text-[#45651b]" : "bg-[#fff0ed] text-[#9b3c2b]"}`}>
      {text}
    </p>
  );
}
