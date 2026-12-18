import { MobileNav } from "@/components/app/mobile-nav";
import { Sidebar } from "@/components/app/sidebar";
import { Topbar } from "@/components/app/topbar";
import { redirect } from "next/navigation";
import { getStudioContext } from "@/lib/data/studio";
import { isFixtureMode } from "@/lib/env";

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const context = isFixtureMode ? null : await getStudioContext();
  if (!isFixtureMode && !context) redirect("/login");
  return (
    <div className="min-h-screen bg-[#f2f1ec]">
      <Sidebar displayName={context?.displayName} role={context?.role} />
      <div className="lg:pl-[252px]">
        <Topbar brandName={context?.brandName} displayName={context?.displayName} />
        <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-[1500px] px-5 pb-28 pt-7 md:px-8 md:pt-10 lg:pb-12">
          {children}
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
