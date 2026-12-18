begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media-originals', 'media-originals', false, 2147483648, array['video/mp4','video/quicktime','video/webm','image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/wav','audio/webm']),
  ('media-derivatives', 'media-derivatives', false, 2147483648, array['video/mp4','image/jpeg','image/png','image/webp','audio/mp4'])
on conflict (id) do update set public = false;

create policy storage_member_read on storage.objects
for select to authenticated
using (
  bucket_id in ('media-originals', 'media-derivatives')
  and app_private.is_workspace_member(((storage.foldername(name))[1])::uuid)
);

create policy storage_member_upload_original on storage.objects
for insert to authenticated
with check (
  bucket_id = 'media-originals'
  and app_private.is_workspace_member(((storage.foldername(name))[1])::uuid)
  and owner_id = auth.uid()::text
);

-- Original objects are immutable to authenticated clients: no update or delete
-- policy is granted. Lifecycle cleanup must run as an audited service action.

commit;
