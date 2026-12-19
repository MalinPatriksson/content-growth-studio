begin;

alter table public.media_assets
  add column display_name text;

update public.media_assets
set display_name = coalesce(
  nullif(btrim(regexp_replace(original_filename, '\.[^.]+$', '')), ''),
  original_filename
);

alter table public.media_assets
  alter column display_name set not null;

alter table public.video_projects
  add column recommended_media_asset_id uuid,
  add constraint video_projects_recommended_media_workspace_fk
    foreign key (recommended_media_asset_id, workspace_id)
    references public.media_assets(id, workspace_id)
    on delete set null (recommended_media_asset_id);

update public.media_assets
set analysis_status = 'pending'
where mime_type like 'video/%'
  and deleted_at is null;

create table public.media_derivatives (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  media_asset_id uuid not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  derivative_type text not null check (derivative_type = 'thumbnail'),
  storage_bucket text not null default 'media-derivatives' check (storage_bucket = 'media-derivatives'),
  storage_path text not null,
  mime_type text not null check (mime_type = 'image/jpeg'),
  bytes bigint not null check (bytes > 0),
  created_at timestamptz not null default now(),
  foreign key (media_asset_id, workspace_id)
    references public.media_assets(id, workspace_id) on delete cascade,
  unique (storage_bucket, storage_path),
  unique (media_asset_id, derivative_type)
);

create index media_derivatives_workspace_asset_idx
  on public.media_derivatives(workspace_id, media_asset_id, created_at desc);

alter table public.media_derivatives enable row level security;
alter table public.media_derivatives force row level security;
revoke all on public.media_derivatives from anon, authenticated;

create policy media_derivatives_select on public.media_derivatives
  for select to authenticated
  using (app_private.is_workspace_member(workspace_id));

create policy media_derivatives_insert on public.media_derivatives
  for insert to authenticated
  with check (
    app_private.is_workspace_member(workspace_id)
    and created_by = auth.uid()
  );

grant select, insert on public.media_derivatives to authenticated;

create policy storage_member_upload_derivative on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media-derivatives'
    and (storage.foldername(name))[2] = 'thumbnails'
    and app_private.is_workspace_member(((storage.foldername(name))[1])::uuid)
    and owner_id = auth.uid()::text
  );

create table public.project_rejection_memory (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  project_title text not null,
  concept text not null,
  hook text not null,
  reason text check (reason is null or char_length(reason) <= 500),
  created_at timestamptz not null default now()
);

create index project_rejection_memory_workspace_created_idx
  on public.project_rejection_memory(workspace_id, created_at desc);

alter table public.project_rejection_memory enable row level security;
alter table public.project_rejection_memory force row level security;
revoke all on public.project_rejection_memory from anon, authenticated;

create policy project_rejection_memory_select on public.project_rejection_memory
  for select to authenticated
  using (app_private.is_workspace_member(workspace_id));

create policy project_rejection_memory_insert on public.project_rejection_memory
  for insert to authenticated
  with check (
    app_private.is_workspace_member(workspace_id)
    and created_by = auth.uid()
  );

create policy project_rejection_memory_delete on public.project_rejection_memory
  for delete to authenticated
  using (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));

grant select, insert, delete on public.project_rejection_memory to authenticated;

create or replace function public.remove_unpublished_project(
  target_project_id uuid,
  target_workspace_id uuid,
  feedback_reason text default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, app_private
as $$
declare
  project_row public.video_projects%rowtype;
  actor_id uuid := auth.uid();
begin
  if actor_id is null
    or not app_private.is_workspace_member(target_workspace_id)
    or not exists (
      select 1
      from public.workspace_members
      where workspace_id = target_workspace_id
        and user_id = actor_id
        and role <> 'reviewer'
    )
  then
    raise exception using errcode = 'P0001', message = 'PROJECT_DELETE_FORBIDDEN';
  end if;

  select *
  into project_row
  from public.video_projects
  where id = target_project_id
    and workspace_id = target_workspace_id
    and archived_at is null
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'PROJECT_NOT_FOUND';
  end if;

  perform 1
  from public.publications
  where workspace_id = target_workspace_id and project_id = target_project_id
  for update;

  perform 1
  from public.render_jobs
  where workspace_id = target_workspace_id and project_id = target_project_id
  for update;

  if project_row.status = 'rendered' or exists (
    select 1
    from public.publications
    where workspace_id = target_workspace_id
      and project_id = target_project_id
      and status = 'published'
  ) or exists (
    select 1
    from public.render_jobs
    where workspace_id = target_workspace_id
      and project_id = target_project_id
      and status = 'completed'
  ) then
    raise exception using errcode = 'P0001', message = 'PROJECT_DELETE_PROTECTED';
  end if;

  if exists (
    select 1
    from public.render_jobs
    where workspace_id = target_workspace_id
      and project_id = target_project_id
      and status in ('queued', 'claimed', 'rendering')
  ) then
    raise exception using errcode = 'P0001', message = 'PROJECT_EXPORT_IN_PROGRESS';
  end if;

  insert into public.project_rejection_memory (
    workspace_id, created_by, project_title, concept, hook, reason
  ) values (
    target_workspace_id,
    actor_id,
    project_row.title,
    project_row.concept,
    project_row.hook,
    nullif(left(btrim(feedback_reason), 500), '')
  );

  insert into public.audit_logs (
    workspace_id, actor_id, action, entity_type, entity_id, metadata
  ) values (
    target_workspace_id, actor_id, 'project.deleted', 'video_project', target_project_id,
    jsonb_build_object('feedback_recorded', true)
  );

  delete from public.publications
  where workspace_id = target_workspace_id
    and project_id = target_project_id
    and status <> 'published';

  delete from public.render_jobs
  where workspace_id = target_workspace_id and project_id = target_project_id;

  delete from public.video_versions
  where workspace_id = target_workspace_id and project_id = target_project_id;

  delete from public.video_projects
  where workspace_id = target_workspace_id and id = target_project_id;
end;
$$;

revoke all on function public.remove_unpublished_project(uuid, uuid, text) from public, anon;
grant execute on function public.remove_unpublished_project(uuid, uuid, text) to authenticated;

commit;
