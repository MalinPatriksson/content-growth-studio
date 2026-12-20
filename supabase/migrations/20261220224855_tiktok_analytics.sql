begin;

create table public.tiktok_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
  connected_by uuid not null references public.profiles(id) on delete restrict,
  open_id text not null,
  display_name text not null,
  scopes text[] not null,
  encrypted_access_token text not null,
  encrypted_refresh_token text not null,
  access_token_expires_at timestamptz not null,
  refresh_token_expires_at timestamptz not null,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tiktok_videos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  external_id text not null,
  title text not null default '',
  description text not null default '',
  share_url text not null,
  duration_seconds integer not null check (duration_seconds >= 0),
  published_at timestamptz not null,
  view_count bigint not null check (view_count >= 0),
  like_count bigint not null check (like_count >= 0),
  comment_count bigint not null check (comment_count >= 0),
  share_count bigint not null check (share_count >= 0),
  metrics_synced_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, external_id),
  unique (id, workspace_id)
);

create index tiktok_videos_workspace_published_idx
  on public.tiktok_videos(workspace_id, published_at desc);

create table public.tiktok_video_metric_snapshots (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  tiktok_video_id uuid not null,
  captured_at timestamptz not null,
  view_count bigint not null check (view_count >= 0),
  like_count bigint not null check (like_count >= 0),
  comment_count bigint not null check (comment_count >= 0),
  share_count bigint not null check (share_count >= 0),
  primary key (workspace_id, tiktok_video_id, captured_at),
  foreign key (tiktok_video_id, workspace_id)
    references public.tiktok_videos(id, workspace_id)
    on delete cascade
);

create index tiktok_video_metric_snapshots_history_idx
  on public.tiktok_video_metric_snapshots(workspace_id, tiktok_video_id, captured_at desc);

create table public.tiktok_account_metric_snapshots (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  captured_at timestamptz not null,
  follower_count bigint not null check (follower_count >= 0),
  following_count bigint not null check (following_count >= 0),
  likes_count bigint not null check (likes_count >= 0),
  video_count bigint not null check (video_count >= 0),
  primary key (workspace_id, captured_at)
);

create index tiktok_account_metric_snapshots_history_idx
  on public.tiktok_account_metric_snapshots(workspace_id, captured_at desc);

alter table public.publications
  add column tiktok_video_id uuid,
  add constraint publications_tiktok_video_workspace_fk
    foreign key (tiktok_video_id, workspace_id)
    references public.tiktok_videos(id, workspace_id)
    on delete set null (tiktok_video_id),
  add constraint publications_tiktok_video_platform_check
    check (tiktok_video_id is null or platform = 'tiktok');

create unique index publications_tiktok_video_unique
  on public.publications(tiktok_video_id);

alter table public.video_projects
  add column source_tiktok_video_id uuid,
  add constraint video_projects_tiktok_source_workspace_fk
    foreign key (source_tiktok_video_id, workspace_id)
    references public.tiktok_videos(id, workspace_id)
    on delete set null (source_tiktok_video_id);

create index video_projects_source_tiktok_video_idx
  on public.video_projects(workspace_id, source_tiktok_video_id)
  where source_tiktok_video_id is not null;

drop policy publications_insert on public.publications;
create policy publications_insert on public.publications
  for insert to authenticated
  with check (
    app_private.is_workspace_member(workspace_id)
    and (
      (platform <> 'tiktok' and tiktok_video_id is null)
      or (
        platform = 'tiktok'
        and tiktok_video_id is not null
        and verification_source = 'api'
        and confirmed_by = auth.uid()
        and app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role])
      )
    )
  );
drop policy publications_update on public.publications;
create policy publications_update on public.publications
  for update to authenticated
  using (app_private.is_workspace_member(workspace_id))
  with check (
    app_private.is_workspace_member(workspace_id)
    and (
      (platform <> 'tiktok' and tiktok_video_id is null)
      or (
        platform = 'tiktok'
        and tiktok_video_id is not null
        and verification_source = 'api'
        and confirmed_by = auth.uid()
        and app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role])
      )
    )
  );

drop policy video_metrics_insert on public.video_metrics;
create policy video_metrics_insert on public.video_metrics
  for insert to authenticated
  with check (
    app_private.is_workspace_member(workspace_id)
    and (
      source <> 'platform_api'
      or (
        is_verified
        and app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role])
      )
    )
  );
drop policy video_metrics_update on public.video_metrics;
create policy video_metrics_update on public.video_metrics
  for update to authenticated
  using (
    app_private.is_workspace_member(workspace_id)
    and (source <> 'platform_api' or app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]))
  )
  with check (
    app_private.is_workspace_member(workspace_id)
    and (
      source <> 'platform_api'
      or (
        is_verified
        and app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role])
      )
    )
  );

alter table public.tiktok_connections enable row level security;
alter table public.tiktok_connections force row level security;
create policy tiktok_connections_select on public.tiktok_connections
  for select to authenticated
  using (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));
create policy tiktok_connections_insert on public.tiktok_connections
  for insert to authenticated
  with check (
    app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role])
    and connected_by = auth.uid()
  );
create policy tiktok_connections_update on public.tiktok_connections
  for update to authenticated
  using (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]))
  with check (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));
create policy tiktok_connections_delete on public.tiktok_connections
  for delete to authenticated
  using (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));

alter table public.tiktok_videos enable row level security;
alter table public.tiktok_videos force row level security;
create policy tiktok_videos_select on public.tiktok_videos
  for select to authenticated
  using (app_private.is_workspace_member(workspace_id));
create policy tiktok_videos_insert on public.tiktok_videos
  for insert to authenticated
  with check (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));
create policy tiktok_videos_update on public.tiktok_videos
  for update to authenticated
  using (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]))
  with check (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));
create policy tiktok_videos_delete on public.tiktok_videos
  for delete to authenticated
  using (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));

alter table public.tiktok_video_metric_snapshots enable row level security;
alter table public.tiktok_video_metric_snapshots force row level security;
create policy tiktok_video_metric_snapshots_select on public.tiktok_video_metric_snapshots
  for select to authenticated
  using (app_private.is_workspace_member(workspace_id));
create policy tiktok_video_metric_snapshots_insert on public.tiktok_video_metric_snapshots
  for insert to authenticated
  with check (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));
create policy tiktok_video_metric_snapshots_delete on public.tiktok_video_metric_snapshots
  for delete to authenticated
  using (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));

alter table public.tiktok_account_metric_snapshots enable row level security;
alter table public.tiktok_account_metric_snapshots force row level security;
create policy tiktok_account_metric_snapshots_select on public.tiktok_account_metric_snapshots
  for select to authenticated
  using (app_private.is_workspace_member(workspace_id));
create policy tiktok_account_metric_snapshots_insert on public.tiktok_account_metric_snapshots
  for insert to authenticated
  with check (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));
create policy tiktok_account_metric_snapshots_delete on public.tiktok_account_metric_snapshots
  for delete to authenticated
  using (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));

revoke all on public.tiktok_connections, public.tiktok_videos,
  public.tiktok_video_metric_snapshots, public.tiktok_account_metric_snapshots from anon, authenticated;
grant select, insert, update, delete on public.tiktok_connections, public.tiktok_videos,
  public.tiktok_video_metric_snapshots, public.tiktok_account_metric_snapshots to authenticated;
grant all privileges on public.tiktok_connections, public.tiktok_videos,
  public.tiktok_video_metric_snapshots, public.tiktok_account_metric_snapshots to service_role;

create trigger tiktok_connections_set_updated_at
  before update on public.tiktok_connections
  for each row execute function public.set_updated_at();
create trigger tiktok_videos_set_updated_at
  before update on public.tiktok_videos
  for each row execute function public.set_updated_at();

commit;
