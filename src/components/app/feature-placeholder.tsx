import { ArrowRight, LockKeyhole } from "lucide-react";

type FeaturePlaceholderProps = {
  eyebrow: string;
  title: string;
  description: string;
  nextStep: string;
};

export function FeaturePlaceholder({ eyebrow, title, description, nextStep }: FeaturePlaceholderProps) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
      <section className="surface min-h-[420px] rounded-[24px] p-7 md:p-10">
        <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#7d8179]">{eyebrow}</p>
        <h1 className="editorial-title mt-3 max-w-3xl text-[44px] leading-[.98] md:text-[62px]">{title}</h1>
        <p className="mt-5 max-w-2xl text-sm leading-6 text-[#6d716a]">{description}</p>
        <div className="mt-12 flex items-start gap-4 rounded-2xl bg-[#f0f0eb] p-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white"><LockKeyhole size={17} /></span>
          <div><p className="text-xs font-bold">Byggs i en verifierad kedja</p><p className="mt-1 text-[11px] leading-5 text-[#777b73]">Vyn aktiveras när dess datakälla och säkerhetsgränser är anslutna. Därför finns inga tomma reglage eller knappar här.</p></div>
        </div>
      </section>
      <aside className="rounded-[24px] bg-[#171916] p-7 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-white/38">Nästa steg</p>
        <p className="editorial-title mt-4 text-3xl leading-tight">{nextStep}</p>
        <div className="mt-8 border-t border-white/10 pt-5"><p className="flex items-center gap-2 text-xs font-bold text-[#d9ff5b]">Se ROADMAP.md <ArrowRight size={14} /></p></div>
      </aside>
    </div>
  );
}
