import type { Metadata } from "next";
import { VoiceoverRecorder } from "@/components/recording/voiceover-recorder";
import { getProjects, getStudioContext } from "@/lib/data/studio";
import { isFixtureMode } from "@/lib/env";
import { projectsFixture } from "@/lib/fixtures";

export const metadata: Metadata = { title: "Spela in voiceover" };

type PageProps = {
  searchParams: Promise<{ project?: string | string[] }>;
};

export default async function RecordingPage({ searchParams }: PageProps) {
  const [params, context] = await Promise.all([
    searchParams,
    isFixtureMode ? Promise.resolve(null) : getStudioContext(),
  ]);
  const projects = isFixtureMode
    ? projectsFixture
    : context ? await getProjects(context.workspaceId) : [];
  const initialProjectId = typeof params.project === "string" ? params.project : undefined;

  return (
    <div>
      <div className="mb-7">
        <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">Inspelningsstudio</p>
        <h1 className="editorial-title mt-2 text-[44px] leading-none md:text-[58px]">Manuset nära linsen.</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-[#6d716a]">Spela in en mänsklig voiceover med projektets manus framför dig. Lyssna på tagningen innan du sparar den.</p>
      </div>
      <VoiceoverRecorder
        projects={projects.map((project) => ({ id: project.id, title: project.title, voiceoverScript: project.voiceoverScript }))}
        initialProjectId={initialProjectId}
        context={context ? { workspaceId: context.workspaceId, brandId: context.brandId } : null}
        demo={isFixtureMode}
      />
    </div>
  );
}
