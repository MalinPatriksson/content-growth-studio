import type { Metadata } from "next";
import { MediaLibrary } from "@/components/media/media-library";
import { getMediaAssets, getStudioContext } from "@/lib/data/studio";
import { isFixtureMode } from "@/lib/env";
import { mediaFixture } from "@/lib/fixtures";

export const metadata: Metadata = { title: "Mediabibliotek" };

export default async function MediaPage() {
  const context = isFixtureMode ? null : await getStudioContext();
  const assets = isFixtureMode ? mediaFixture : context ? await getMediaAssets(context.workspaceId) : [];
  return (
    <div>
      <div className="mb-7"><p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">Privat bibliotek · {assets.length} objekt</p><h1 className="editorial-title mt-2 text-[44px] leading-none md:text-[58px]">Allt material, aldrig överskrivet.</h1><p className="mt-4 max-w-2xl text-sm leading-6 text-[#6d716a]">Skärminspelningar, vardagsklipp, selfie och mänskliga voiceovers. Högst 50 MB per fil.</p><p className="mt-2 max-w-2xl text-xs leading-5 text-[#777b73]">Videor analyseras automatiskt: en stillbild och upp till två minuters ljud skickas till OpenAI för att föreslå namn, ämne, åsikt och kategori. Originalvideon stannar i privat lagring.</p></div>
      <MediaLibrary initialAssets={assets} context={context ? { workspaceId: context.workspaceId, brandId: context.brandId, userId: context.userId } : null} fixtureMode={isFixtureMode} />
    </div>
  );
}
