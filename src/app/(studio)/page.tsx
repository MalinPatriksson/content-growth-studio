import Link from "next/link";
import { ArrowRight, Clapperboard, Eye, Lightbulb, Plus, TrendingUp } from "lucide-react";
import { MiniChart } from "@/components/dashboard/mini-chart";
import { ProjectCard } from "@/components/dashboard/project-card";
import { Button } from "@/components/ui/button";
import { projectsFixture } from "@/lib/fixtures";
import { getProjects, getStudioContext } from "@/lib/data/studio";
import { isFixtureMode } from "@/lib/env";

export default async function DashboardPage() {
  const context = isFixtureMode ? null : await getStudioContext();
  const projects = isFixtureMode ? projectsFixture : context ? await getProjects(context.workspaceId) : [];
  const metrics = [
    { label: "Aktiva projekt", value: String(projects.length), detail: isFixtureMode ? "demodata" : "i databasen", icon: Clapperboard },
    { label: "Publicerat", value: isFixtureMode ? "18" : "—", detail: isFixtureMode ? "demodata" : "statistik saknas", icon: TrendingUp },
    { label: "Totala visningar", value: isFixtureMode ? "84,2k" : "—", detail: isFixtureMode ? "demodata" : "statistik saknas", icon: Eye },
  ];
  return (
    <div>
      <section className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#777b73]">{context?.workspaceName ?? "Demoläge"}</p>
          <h1 className="editorial-title max-w-2xl text-[42px] leading-[0.98] md:text-[58px]">Din studio</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#6d716a]">Skapa ett nytt videoförslag eller fortsätt med ett sparat projekt.</p>
        </div>
        <Button size="lg" className="w-full md:w-auto">
          <Link href="/create" className="flex items-center gap-2"><Plus size={17} /> Skapa innehåll</Link>
        </Button>
      </section>

      <section className="mt-9 grid gap-3 sm:grid-cols-3">
        {metrics.map((metric) => (
          <article key={metric.label} className="surface rounded-[18px] p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-semibold text-[#6d716a]">{metric.label}</p>
              <metric.icon size={16} className="text-[#8f938b]" />
            </div>
            <p className="mt-4 text-3xl font-bold tracking-[-0.04em]">{metric.value}</p>
            <p className="mt-1 text-[11px] text-[#888c84]">{metric.detail}</p>
          </article>
        ))}
      </section>

      {isFixtureMode && <section className="mt-8 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <article className="surface rounded-[22px] p-5 md:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold">Innehållets räckvidd</p>
              <p className="mt-1 text-[11px] text-[#858980]">Verifierade organiska visningar</p>
            </div>
            <span className="rounded-full bg-[#edf6cc] px-3 py-1 text-[10px] font-bold text-[#4c5d20]">+23,4%</span>
          </div>
          <div className="mt-5"><MiniChart /></div>
          <div className="mt-2 flex justify-between text-[9px] font-medium uppercase tracking-wide text-[#9a9d96]">
            <span>11 dec</span><span>12 dec</span><span>13 dec</span><span>14 dec</span><span>15 dec</span><span>16 dec</span><span>Idag</span>
          </div>
        </article>

        <article className="relative overflow-hidden rounded-[22px] bg-[#171916] p-6 text-white">
          <div className="subtle-grid absolute inset-0 opacity-50" />
          <div className="relative">
            <span className="grid size-10 place-items-center rounded-full bg-[#d9ff5b] text-[#171916]"><Lightbulb size={18} /></span>
            <p className="mt-7 text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">Dagens riktning</p>
            <h2 className="editorial-title mt-2 text-3xl leading-[1.02]">Säg det folk tänker – men inte vågar skriva.</h2>
            <p className="mt-4 text-xs leading-5 text-white/55">Åsiktsdrivna hooks om gemensam ekonomi får just nu fler kommentarer än guider.</p>
            <Link href="/create" className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-[#d9ff5b]">Skapa från riktningen <ArrowRight size={14} /></Link>
          </div>
        </article>
      </section>}

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#858980]">Fortsätt där du slutade</p>
            <h2 className="editorial-title mt-1 text-3xl">Senaste projekt</h2>
          </div>
          <Link href="/projects" className="hidden items-center gap-1 text-xs font-bold sm:flex">Visa alla <ArrowRight size={14} /></Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => <ProjectCard key={project.id} project={project} />)}
        </div>
        {projects.length === 0 ? <div className="surface rounded-[20px] p-10 text-center text-sm text-[#747870]">Inga riktiga projekt ännu. Skapa det första i Content Engine.</div> : null}
      </section>
    </div>
  );
}
