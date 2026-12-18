import { Bell, ChevronDown } from "lucide-react";
import { isFixtureMode } from "@/lib/env";

export function Topbar({ brandName = "Spendly", displayName = "Malin Patriksson" }: { brandName?: string; displayName?: string }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#dadbd4]/80 bg-[#f2f1ec]/90 px-5 backdrop-blur md:px-8">
      <button className="flex min-h-10 items-center gap-2 rounded-full bg-white px-3 text-xs font-semibold shadow-[0_1px_0_rgba(0,0,0,.06)]">
        <span className="grid size-6 place-items-center rounded-full bg-[#d9ff5b] text-[10px] font-black">S</span>
        {brandName}
        <ChevronDown size={13} className="text-[#7b7f77]" />
      </button>

      <div className="flex items-center gap-2">
        {isFixtureMode ? (
          <span className="hidden rounded-full border border-[#d2a55a]/40 bg-[#fff4df] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8a581e] sm:inline-flex">
            Demodata
          </span>
        ) : null}
        <button aria-label="Notiser" className="relative grid size-10 place-items-center rounded-full hover:bg-black/5">
          <Bell size={18} />
          <span className="absolute right-2.5 top-2.5 size-1.5 rounded-full bg-[#e95c45] ring-2 ring-[#f2f1ec]" />
        </button>
        <span className="grid size-9 place-items-center rounded-full bg-[#252822] text-[11px] font-bold text-white">{displayName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span>
      </div>
    </header>
  );
}
