import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ProjectCard } from "@/components/dashboard/project-card";
import { Button } from "@/components/ui/button";
import { projectsFixture } from "@/lib/fixtures";
import { getProjects, getStudioContext } from "@/lib/data/studio";
import { isFixtureMode } from "@/lib/env";

export const metadata: Metadata = { title: "Videoprojekt" };

export default async function ProjectsPage() {
  const context = isFixtureMode ? null : await getStudioContext();
  const projects = isFixtureMode ? projectsFixture : context ? await getProjects(context.workspaceId) : [];
  return (
    <div>
      <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">{projects.length} projekt · {context?.brandName ?? "Spendly"}</p><h1 className="editorial-title mt-2 text-[44px] leading-none md:text-[58px]">Videoprojekt</h1><p className="mt-4 max-w-xl text-sm leading-6 text-[#6d716a]">Från första idé till renderad version. Varje ändring sparas utan att originalmaterial påverkas.</p></div><Button><Link href="/create" className="flex items-center gap-2"><Plus size={16} /> Nytt projekt</Link></Button></div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{projects.map((project) => <ProjectCard key={project.id} project={project} canDelete={!isFixtureMode && context?.role !== "reviewer"} />)}</div>
      {projects.length === 0 ? <div className="surface rounded-[20px] p-12 text-center"><p className="text-sm font-bold">Inga projekt ännu</p><p className="mt-2 text-xs text-[#747870]">Skapa det första riktiga projektet via Content Engine.</p></div> : null}
    </div>
  );
}
