import type { Metadata } from "next";
import { ContentGenerator } from "@/components/create/content-generator";
import { getStudioContext } from "@/lib/data/studio";
import { isFixtureMode } from "@/lib/env";

export const metadata: Metadata = { title: "Skapa innehåll" };

export default async function CreatePage() {
  const context = isFixtureMode ? null : await getStudioContext();
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">Content engine</p>
      <h1 className="editorial-title mt-2 text-[44px] leading-none md:text-[58px]">Från tomt blad till filmklar idé.</h1>
      <p className="mb-8 mt-4 max-w-2xl text-sm leading-6 text-[#6d716a]">Ge en riktning om du vill. Annars tar studion fram nya ämnen, hooks, manus och publiceringstext åt Spendly.</p>
      <ContentGenerator fixtureMode={isFixtureMode} context={context ? { workspaceId: context.workspaceId, brandId: context.brandId, creators: context.creators } : null} />
    </div>
  );
}
