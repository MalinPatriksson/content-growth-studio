import { TikTokAnalytics } from "@/components/tiktok/tiktok-analytics";
import { getStudioContext } from "@/lib/data/studio";
import { getTikTokDashboard } from "@/lib/data/tiktok";
import { isWorkspaceAdmin } from "@/lib/tiktok/server";

export default async function Page() {
  const context = await getStudioContext();
  if (!context) {
    return <p className="surface rounded-2xl p-6 text-sm text-[#6d716a]">Logga in för att läsa TikTok-statistik.</p>;
  }
  const data = await getTikTokDashboard(context.workspaceId);
  return <TikTokAnalytics {...data} canManage={isWorkspaceAdmin(context.role)} />;
}
