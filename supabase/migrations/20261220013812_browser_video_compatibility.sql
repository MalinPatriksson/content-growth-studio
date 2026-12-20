begin;

alter table public.media_assets
  add column analysis_claimed_by text,
  add column analysis_claimed_at timestamptz;

alter table public.media_derivatives
  drop constraint media_derivatives_derivative_type_check,
  drop constraint media_derivatives_mime_type_check,
  add constraint media_derivatives_derivative_type_check
    check (derivative_type in ('thumbnail', 'browser_proxy')),
  add constraint media_derivatives_mime_type_check
    check (
      (derivative_type = 'thumbnail' and mime_type = 'image/jpeg')
      or (derivative_type = 'browser_proxy' and mime_type = 'video/mp4')
    );

drop policy storage_member_upload_derivative on storage.objects;
create policy storage_member_upload_derivative on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media-derivatives'
    and (storage.foldername(name))[2] in ('thumbnails', 'browser-proxies')
    and app_private.is_workspace_member(((storage.foldername(name))[1])::uuid)
    and owner_id = auth.uid()::text
  );

update public.media_assets asset
set analysis = coalesce(asset.analysis, '{}'::jsonb) || '{"worker_queue":true}'::jsonb
where asset.deleted_at is null
  and asset.mime_type like 'video/%'
  and asset.analysis_status = 'pending'
  and not exists (
    select 1
    from public.media_derivatives derivative
    where derivative.media_asset_id = asset.id
      and derivative.derivative_type = 'thumbnail'
  );

commit;
