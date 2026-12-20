import { NextResponse } from "next/server";
import { z } from "zod";
import { getStudioContext } from "@/lib/data/studio";
import { createClient } from "@/lib/supabase/server";
import { isWorkspaceAdmin } from "@/lib/tiktok/server";

const requestSchema = z.object({
  tiktokVideoId: z.uuid(),
  mediaAssetId: z.uuid().nullable(),
});

export async function POST(request: Request) {
  const context = await getStudioContext();
  if (!context) return NextResponse.json({ error: "Inloggning krävs." }, { status: 401 });
  if (!isWorkspaceAdmin(context.role)) return NextResponse.json({ error: "Behörighet saknas." }, { status: 403 });

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Välj en importerad TikTok-video och ett originalklipp." }, { status: 400 });

  const db = await createClient();
  const { data: video, error: videoError } = await db.from("tiktok_videos")
    .select("id")
    .match({ id: parsed.data.tiktokVideoId, workspace_id: context.workspaceId })
    .maybeSingle();
  if (videoError) return NextResponse.json({ error: "Kunde inte läsa TikTok-videon." }, { status: 500 });
  if (!video) return NextResponse.json({ error: "TikTok-videon hittades inte i arbetsytan." }, { status: 404 });

  if (parsed.data.mediaAssetId) {
    const { data: asset, error: assetError } = await db.from("media_assets")
      .select("id,mime_type,storage_bucket,analysis_status")
      .match({ id: parsed.data.mediaAssetId, workspace_id: context.workspaceId })
      .is("deleted_at", null)
      .maybeSingle();
    if (assetError) return NextResponse.json({ error: "Kunde inte läsa originalklippet." }, { status: 500 });
    if (!asset || asset.storage_bucket !== "media-originals" || !asset.mime_type.startsWith("video/")) {
      return NextResponse.json({ error: "Välj ett videoklipp från arbetsytans originalbibliotek." }, { status: 404 });
    }
  }

  const { error: updateError } = await db.from("tiktok_videos")
    .update({ original_media_asset_id: parsed.data.mediaAssetId })
    .match({ id: parsed.data.tiktokVideoId, workspace_id: context.workspaceId });
  if (updateError) return NextResponse.json({ error: "Originalklippet kunde inte kopplas till TikTok-videon." }, { status: 500 });
  return NextResponse.json({ linked: parsed.data.mediaAssetId !== null });
}
