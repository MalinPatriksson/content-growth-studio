"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Clock3, Trash2, X } from "lucide-react";
import { StatusPill } from "@/components/ui/status-pill";
import type { VideoProject } from "@/lib/types";

export function ProjectCard({ project, canDelete = false }: { project: VideoProject; canDelete?: boolean }) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function deleteProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "Projektet kunde inte tas bort.";
        setError(message);
        return;
      }
      setDialogOpen(false);
      router.refresh();
    } catch {
      setError("Kunde inte bekräfta att projektet togs bort. Ladda om projektlistan innan du försöker igen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <article className="surface grid min-h-[220px] overflow-hidden rounded-[20px]">
        <Link href={`/projects/${project.id}`} className="group grid transition-transform hover:-translate-y-0.5">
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
        {canDelete ? (
          <div className="px-4 pb-4">
            <button type="button" className="flex items-center gap-1.5 text-[10px] font-semibold text-[#8d4228] hover:underline" onClick={() => { setError(null); setDialogOpen(true); }}>
              <Trash2 size={12} /> Ta bort projekt
            </button>
          </div>
        ) : null}
      </article>
      {dialogOpen ? (
        <div role="dialog" aria-modal="true" aria-labelledby={`delete-project-${project.id}`} className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-5 backdrop-blur-sm">
          <form onSubmit={deleteProject} className="w-full max-w-md rounded-[24px] bg-[#fcfcfa] p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <span className="grid size-11 place-items-center rounded-full bg-[#fff0e8] text-[#8d4228]"><Trash2 size={18} /></span>
              <button type="button" aria-label="Stäng" disabled={busy} onClick={() => setDialogOpen(false)} className="grid size-9 place-items-center rounded-full hover:bg-black/5"><X size={17} /></button>
            </div>
            <h2 id={`delete-project-${project.id}`} className="editorial-title mt-5 text-3xl">Radera projektet?</h2>
            <p className="mt-3 text-sm leading-6 text-[#6d716a]">“{project.title}” raderas permanent. Publicerade projekt och projekt med färdig export skyddas.</p>
            <label htmlFor={`delete-reason-${project.id}`} className="mt-5 block text-xs font-bold">Varför tar du bort det? <span className="font-normal text-[#92958e]">(valfritt)</span></label>
            <textarea id={`delete-reason-${project.id}`} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={3} placeholder="Till exempel: ämnet känns för generiskt." className="mt-2 w-full resize-none rounded-xl border border-[#d9dad4] bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-[#d9ff5b]" />
            <p className="mt-2 text-[10px] leading-5 text-[#777b73]">Projektets idé och hook sparas i arbetsytans feedbackminne så framtida förslag kan undvika liknande innehåll.</p>
            {error ? <p role="alert" className="mt-3 rounded-xl bg-[#fff0e8] px-3 py-2 text-xs text-[#8d4228]">{error}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => setDialogOpen(false)} className="rounded-full px-4 py-2 text-xs font-semibold hover:bg-black/5 disabled:opacity-50">Avbryt</button>
              <button type="submit" disabled={busy} className="rounded-full bg-[#8d4228] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Raderar…" : "Radera permanent"}</button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
