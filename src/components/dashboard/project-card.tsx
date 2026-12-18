import Link from "next/link";
import { ArrowUpRight, Clock3 } from "lucide-react";
import { StatusPill } from "@/components/ui/status-pill";
import type { VideoProject } from "@/lib/types";

export function ProjectCard({ project }: { project: VideoProject }) {
  return (
    <Link
      href={`/projects/${project.id}`}
      className="group surface grid min-h-[220px] overflow-hidden rounded-[20px] transition-transform hover:-translate-y-0.5"
    >
      <div className="relative min-h-32 overflow-hidden p-5" style={{ backgroundColor: project.accent }}>
        <div className="absolute -right-7 -top-10 size-32 rounded-full border-[18px] border-black/5" />
        <div className="absolute -bottom-12 right-14 size-28 rotate-12 rounded-[28px] bg-white/25" />
        <div className="relative flex h-full flex-col justify-between">
          <span className="text-[9px] font-black uppercase tracking-[0.18em] text-black/50">Spendly</span>
          <p className="max-w-[260px] text-xl font-black leading-[1.05] tracking-[-0.04em] text-[#171916]">{project.screenText}</p>
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{project.title}</p>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-[#777b73]">
              <Clock3 size={11} /> {project.durationSeconds} sek · {project.updatedAt}
            </p>
          </div>
          <ArrowUpRight size={17} className="shrink-0 text-[#9a9d96] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
        <div className="mt-3"><StatusPill status={project.status} /></div>
      </div>
    </Link>
  );
}
