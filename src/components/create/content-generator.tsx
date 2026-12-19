"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, ChevronDown, Minus, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { projectsFixture } from "@/lib/fixtures";
import { generatedIdeaResponseSchema, type GeneratedIdeaResult } from "@/lib/ai/content-schema";

type GeneratorProps = {
  fixtureMode: boolean;
  context: { workspaceId: string; brandId: string; creators: Array<{ id: string; name: string }> } | null;
};

export function ContentGenerator({ fixtureMode, context }: GeneratorProps) {
  const [count, setCount] = useState(1);
  const [brief, setBrief] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [results, setResults] = useState<GeneratedIdeaResult[]>([]);
  const [creatorId, setCreatorId] = useState(context?.creators[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setIsGenerating(true);
    setError(null);
    if (!fixtureMode && !context) {
      setError("Arbetsytan saknas.");
      setIsGenerating(false);
      return;
    }
    if (fixtureMode || !context) {
      window.setTimeout(() => {
        setResults(projectsFixture.slice(0, Math.min(count, projectsFixture.length)).map((project) => ({
          ...project,
          matchedMediaAssetId: null,
          matchedMediaName: null,
        })));
        setIsGenerating(false);
        setGenerated(true);
      }, 850);
      return;
    }
    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workspaceId: context.workspaceId, brandId: context.brandId, creatorProfileId: creatorId || null, count, brief }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const errorMessage = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "Genereringen misslyckades.";
        setError(errorMessage);
        setIsGenerating(false);
        return;
      }
      const parsed = generatedIdeaResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setError("AI-svaret kunde inte läsas. Kontrollera projektlistan innan du försöker igen.");
        setIsGenerating(false);
        return;
      }
      setIds(parsed.data.savedIds);
      setResults(parsed.data.projects);
      setIsGenerating(false);
      setGenerated(true);
    } catch {
      setError("Kunde inte hämta resultatet. Kontrollera projektlistan innan du försöker igen.");
      setIsGenerating(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,.85fr)]">
      <section className="surface rounded-[24px] p-5 md:p-7">
        <div className="flex items-center gap-3 border-b border-[#e4e5df] pb-5">
          <span className="grid size-10 place-items-center rounded-full bg-[#d9ff5b]"><Sparkles size={18} /></span>
          <div><h2 className="text-sm font-bold">Vad ska vi skapa?</h2><p className="mt-0.5 text-[11px] text-[#7a7e76]">Ämne är valfritt. Studion kan ta hela initiativet.</p></div>
        </div>

        <div className="mt-6">
          <label htmlFor="brief" className="text-xs font-bold">Kreativ brief <span className="font-normal text-[#92958e]">(valfri)</span></label>
          <textarea
            maxLength={600}
            id="brief"
            value={brief}
            onChange={(event) => setBrief(event.target.value)}
            placeholder="Exempel: Något åsiktsdrivet om gemensam ekonomi – eller lämna tomt och överraska mig."
            className="mt-2 min-h-32 w-full resize-none rounded-2xl border border-[#d9dad4] bg-[#f7f7f3] p-4 text-sm leading-6 outline-none placeholder:text-[#a3a69e] focus:border-[#7f8e4a] focus:ring-2 focus:ring-[#d9ff5b]/40"
          />
          <div className="mt-2 flex items-center justify-between text-[10px] text-[#999c95]"><span>Ämnen väljs för diskussion. Ingen livesökning av trender.</span><span>{brief.length}/600</span></div>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <p className="h-4 text-xs font-bold">Antal projekt</p>
            <div className="mt-2 flex h-12 items-center justify-between rounded-full border border-[#d9dad4] bg-white px-1.5">
              <button aria-label="Minska antal" onClick={() => setCount((value) => Math.max(1, value - 1))} className="grid size-9 place-items-center rounded-full hover:bg-black/5"><Minus size={15} /></button>
              <span className="text-sm font-bold">{count}</span>
              <button aria-label="Öka antal" onClick={() => setCount((value) => Math.min(30, value + 1))} className="grid size-9 place-items-center rounded-full hover:bg-black/5"><Plus size={15} /></button>
            </div>
          </div>
          <div className="min-w-0">
            <label htmlFor="creator" className="block h-4 text-xs font-bold">Kreativ profil</label>
            <div className="relative mt-2">
              <select id="creator" value={creatorId} onChange={(event) => setCreatorId(event.target.value)} className="h-12 w-full appearance-none rounded-full border border-[#d9dad4] bg-white px-4 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#d9ff5b]">
                {context?.creators.map((creator) => <option key={creator.id} value={creator.id}>{creator.name}</option>)}
                <option value="">Varumärket Spendly</option>
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-4 top-4 text-[#7c8078]" />
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {["5–10 sekunder", "Statisk text", "Mänsklig voiceover", "TikTok"].map((item) => (
            <span key={item} className="flex items-center gap-1.5 rounded-full bg-[#edeee8] px-3 py-1.5 text-[10px] font-semibold text-[#5f635c]"><Check size={11} /> {item}</span>
          ))}
        </div>

        <Button size="lg" className="mt-8 w-full" onClick={generate} disabled={isGenerating}>
          <Sparkles size={17} /> {isGenerating ? "Tar fram skarpa idéer…" : `Skapa ${count} projekt`}
        </Button>
        {error ? <p role="alert" className="mt-3 rounded-xl bg-[#fff0e8] px-3 py-2 text-xs text-[#8d4228]">{error}</p> : null}
        <p className="mt-3 text-center text-[10px] text-[#91958d]">{fixtureMode ? "Demoläget visar lokala exempel och gör inga AI-anrop." : "Riktig OpenAI-generering sparas direkt som projekt."}</p>
      </section>

      <aside className="rounded-[24px] bg-[#1a1c18] p-5 text-white md:p-7">
        {!generated ? (
          <div className="flex h-full min-h-[420px] flex-col justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-white/38">Så tänker studion</p>
              <h2 className="editorial-title mt-3 max-w-sm text-4xl leading-[1.02]">Variation utan att tappa rösten.</h2>
            </div>
            <div className="space-y-5">
              {[
                ["01", "Utgår från varumärkets fakta och din brief."],
                ["02", "Tar hänsyn till tidigare inledningar."],
                ["03", "Föreslår manus för mänsklig inläsning."],
              ].map(([number, text]) => <div key={number} className="flex gap-4 border-t border-white/10 pt-4"><span className="text-[10px] font-bold text-[#d9ff5b]">{number}</span><p className="text-xs leading-5 text-white/58">{text}</p></div>)}
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between"><p className="text-[10px] font-bold uppercase tracking-[0.17em] text-white/38">Förhandsresultat</p><span className="rounded-full bg-[#d9ff5b] px-2.5 py-1 text-[9px] font-bold text-[#171916]">{fixtureMode ? "Demodata" : "Sparat"}</span></div>
            <h2 className="editorial-title mt-3 text-4xl">Dina videoförslag</h2>
            <div className="mt-6 space-y-3">
              {results.map((project, index) => (
                <article key={`${project.title}-${index}`} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/10 text-[10px] font-bold">0{index + 1}</span><div><h3 className="text-sm font-bold leading-5">{project.hook}</h3><p className="mt-2 text-[11px] leading-5 text-white/48">{project.mediaDirection}</p><p className="mt-2 text-[10px] leading-5 text-white/64">{project.matchedMediaName ? `Matchat klipp: ${project.matchedMediaName} · originalljud av, ny mänsklig voiceover` : "Inget matchande klipp hittades. Välj ett i redigeraren eller ladda upp media."}</p></div></div>
                  {ids[index] && <Link className="mt-3 block text-xs text-[#d9ff5b]" href={`/projects/${ids[index]}`}>Redigera projekt →</Link>}
                </article>
              ))}
            </div>
            <Link href="/projects" className="mt-5 flex items-center gap-2 text-sm">Öppna alla projekt <ArrowRight size={15} /></Link>
          </div>
        )}
      </aside>
    </div>
  );
}
