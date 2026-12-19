"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  Camera,
  Clapperboard,
  Home,
  Library,
  Mic2,
  Settings,
  Shapes,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { navItems } from "@/components/app/nav-items";
import { cn, initials } from "@/lib/utils";

const icons = {
  home: Home,
  sparkles: Sparkles,
  clapperboard: Clapperboard,
  library: Library,
  camera: Camera,
  mic: Mic2,
  calendar: CalendarDays,
  chart: BarChart3,
  trending: TrendingUp,
  shapes: Shapes,
};

export function Sidebar({ displayName = "Malin Patriksson", role = "Ägare" }: { displayName?: string; role?: string }) {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[252px] flex-col bg-[#171916] px-3 py-4 text-white lg:flex">
      <div className="flex items-center gap-3 px-3 pb-7 pt-1">
        <Image src="/brand/rm-mark-dark.png" alt="" width={128} height={128} unoptimized className="size-9 shrink-0 object-contain" />
        <div>
          <p className="text-[15px] font-semibold tracking-tight">Content Studio</p>
          <p className="text-[11px] text-white/45">R&M Group</p>
        </div>
      </div>

      <nav aria-label="Huvudnavigering" className="flex-1 space-y-0.5">
        {navItems.map((item) => {
          const Icon = icons[item.icon];
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium text-white/58 transition-colors hover:bg-white/7 hover:text-white",
                active && "bg-white/10 text-white",
              )}
            >
              <Icon size={17} strokeWidth={active ? 2.2 : 1.7} />
              <span>{item.label}</span>
              {item.href === "/create" ? (
                <span className="ml-auto rounded-full bg-[#d9ff5b] px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-[#171916]">
                  AI
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 pt-3">
        <Link
          href="/settings"
          className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium text-white/58 transition-colors hover:bg-white/7 hover:text-white"
        >
          <Settings size={17} strokeWidth={1.7} />
          Inställningar
        </Link>
        <button className="mt-2 flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-white/7">
          <span className="grid size-9 place-items-center rounded-full bg-[#edf6cc] text-xs font-bold text-[#374022]">
            {initials(displayName)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold">{displayName}</span>
            <span className="block text-[10px] capitalize text-white/40">{role}</span>
          </span>
          <span className="text-white/35">•••</span>
        </button>
      </div>
    </aside>
  );
}
