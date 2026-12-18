"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clapperboard, Home, Library, Menu, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { label: "Översikt", href: "/", icon: Home },
  { label: "Skapa", href: "/create", icon: Sparkles },
  { label: "Projekt", href: "/projects", icon: Clapperboard },
  { label: "Media", href: "/media", icon: Library },
] as const;

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobilnavigering"
      className="fixed inset-x-3 bottom-3 z-40 flex h-16 items-center justify-around rounded-2xl border border-white/10 bg-[#171916]/95 px-2 text-white shadow-2xl backdrop-blur lg:hidden"
    >
      {items.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex min-w-14 flex-col items-center gap-1 text-[9px] text-white/50",
              active && "text-[#d9ff5b]",
            )}
          >
            <item.icon size={19} />
            {item.label}
          </Link>
        );
      })}
      <Link href="/settings" className="flex min-w-14 flex-col items-center gap-1 text-[9px] text-white/50">
        <Menu size={19} />
        Mer
      </Link>
    </nav>
  );
}
