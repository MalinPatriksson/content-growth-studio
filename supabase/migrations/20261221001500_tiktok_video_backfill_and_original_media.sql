begin;

alter table public.tiktok_connections
  add column video_sync_cursor bigint check (video_sync_cursor is null or video_sync_cursor >= 0);

alter table public.media_assets
  add constraint media_assets_id_workspace_unique unique (id, workspace_id);

alter table public.tiktok_videos
  add column original_media_asset_id uuid,
  add constraint tiktok_video_original_media_workspace_fk
    foreign key (original_media_asset_id, workspace_id)
    references public.media_assets(id, workspace_id)
    on delete set null (original_media_asset_id);

create index tiktok_videos_original_media_idx
  on public.tiktok_videos(workspace_id, original_media_asset_id)
  where original_media_asset_id is not null;

commit;
