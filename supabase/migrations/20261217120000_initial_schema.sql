begin;

create extension if not exists pgcrypto;
create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

create type public.workspace_role as enum ('owner', 'admin', 'creator', 'reviewer');
create type public.project_status as enum ('draft', 'review', 'approved', 'rendering', 'rendered', 'archived');
create type public.render_status as enum ('queued', 'claimed', 'rendering', 'completed', 'failed', 'cancelled');
create type public.media_kind as enum ('screen_recording', 'selfie', 'lifestyle', 'image', 'audio', 'published_video');
create type public.publication_status as enum ('planned', 'ready', 'published', 'failed', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 120),
  avatar_path text,
  locale text not null default 'sv-SE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  ai_monthly_limit_cents integer not null default 5000 check (ai_monthly_limit_cents >= 0),
  storage_limit_bytes bigint not null default 107374182400 check (storage_limit_bytes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.workspace_role not null default 'creator',
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index workspace_members_user_idx on public.workspace_members(user_id, workspace_id);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  facts jsonb not null default '{}'::jsonb,
  voice_guidelines jsonb not null default '{}'::jsonb,
  visual_guidelines jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug)
);

create table public.creator_profiles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  name text not null,
  biography text,
  preferences jsonb not null default '{}'::jsonb,
  preference_version integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index creator_profiles_user_workspace_idx on public.creator_profiles(workspace_id, user_id) where user_id is not null;

create table public.creative_rules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete cascade,
  creator_profile_id uuid references public.creator_profiles(id) on delete cascade,
  rule_type text not null check (rule_type in ('permanent', 'brand', 'creator', 'learned')),
  instruction text not null,
  source text not null default 'manual' check (source in ('manual', 'feedback', 'performance')),
  confidence numeric(4,3) check (confidence between 0 and 1),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (brand_id is not null or creator_profile_id is not null or rule_type = 'permanent')
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  kind public.media_kind not null,
  storage_bucket text not null default 'media-originals',
  storage_path text not null,
  original_filename text not null,
  mime_type text not null,
  bytes bigint not null check (bytes > 0),
  duration_ms integer check (duration_ms is null or duration_ms > 0),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  has_audio boolean,
  analysis_status text not null default 'pending' check (analysis_status in ('pending', 'processing', 'completed', 'failed', 'skipped')),
  analysis jsonb not null default '{}'::jsonb,
  content_hash text,
  recorded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (storage_bucket, storage_path)
);

create index media_assets_workspace_kind_idx on public.media_assets(workspace_id, kind, created_at desc) where deleted_at is null;
create index media_assets_content_hash_idx on public.media_assets(workspace_id, content_hash) where content_hash is not null;

create table public.video_projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete restrict,
  creator_profile_id uuid references public.creator_profiles(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  concept text not null default '',
  hook text not null default '',
  screen_text text not null default '',
  voiceover_script text not null default '',
  target_duration_ms integer not null default 8000 check (target_duration_ms between 1000 and 600000),
  media_direction text not null default '',
  caption text not null default '',
  hashtags text[] not null default '{}',
  cover_suggestion text not null default '',
  brief text,
  status public.project_status not null default 'draft',
  current_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index video_projects_workspace_status_idx on public.video_projects(workspace_id, status, updated_at desc);

create table public.video_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null references public.video_projects(id) on delete cascade,
  version_number integer not null check (version_number > 0),
  composition jsonb not null,
  change_summary text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (project_id, version_number)
);

alter table public.video_projects
  add constraint video_projects_current_version_fk
  foreign key (current_version_id) references public.video_versions(id) on delete set null;

create table public.recording_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.video_projects(id) on delete cascade,
  assigned_to uuid references public.profiles(id) on delete set null,
  topic text not null,
  script text not null,
  filming_instructions text not null default '',
  status text not null default 'suggested' check (status in ('suggested', 'accepted', 'recording', 'completed', 'dismissed')),
  completed_asset_id uuid references public.media_assets(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.voiceovers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null references public.video_projects(id) on delete cascade,
  media_asset_id uuid not null references public.media_assets(id) on delete restrict,
  recorded_by uuid not null references public.profiles(id) on delete restrict,
  transcript text,
  duration_ms integer not null check (duration_ms > 0),
  is_selected boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index voiceovers_one_selected_idx on public.voiceovers(project_id) where is_selected;

create table public.render_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null references public.video_projects(id) on delete cascade,
  video_version_id uuid not null references public.video_versions(id) on delete restrict,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  status public.render_status not null default 'queued',
  idempotency_key text not null,
  priority smallint not null default 100,
  attempt_count smallint not null default 0 check (attempt_count >= 0),
  max_attempts smallint not null default 3 check (max_attempts between 1 and 10),
  locked_by text,
  locked_until timestamptz,
  progress numeric(5,2) not null default 0 check (progress between 0 and 100),
  output_bucket text,
  output_path text,
  error_code text,
  error_message text,
  queued_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (workspace_id, idempotency_key)
);

create index render_jobs_claim_idx on public.render_jobs(status, priority, queued_at) where status in ('queued', 'claimed', 'rendering');

create table public.publications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null references public.video_projects(id) on delete restrict,
  platform text not null check (platform in ('tiktok', 'instagram', 'youtube', 'other')),
  status public.publication_status not null default 'planned',
  caption text not null default '',
  external_id text,
  external_url text,
  verification_source text check (verification_source in ('manual', 'api')),
  scheduled_for timestamptz,
  published_at timestamptz,
  confirmed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or (published_at is not null and verification_source is not null))
);

create table public.calendar_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  publication_id uuid references public.publications(id) on delete cascade,
  project_id uuid references public.video_projects(id) on delete cascade,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  notes text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (publication_id is not null or project_id is not null),
  check (ends_at is null or ends_at >= starts_at)
);

create table public.video_metrics (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  publication_id uuid not null references public.publications(id) on delete cascade,
  captured_at timestamptz not null,
  source text not null check (source in ('manual', 'platform_api', 'attribution_api', 'estimate')),
  is_verified boolean not null default false,
  views bigint check (views >= 0),
  likes bigint check (likes >= 0),
  comments bigint check (comments >= 0),
  shares bigint check (shares >= 0),
  watch_time_seconds numeric check (watch_time_seconds >= 0),
  app_downloads integer check (app_downloads >= 0),
  paying_customers integer check (paying_customers >= 0),
  revenue_cents bigint check (revenue_cents >= 0),
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (publication_id, captured_at, source),
  check (source <> 'estimate' or is_verified = false)
);

create table public.creative_feedback (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.video_projects(id) on delete cascade,
  video_version_id uuid references public.video_versions(id) on delete cascade,
  creator_profile_id uuid references public.creator_profiles(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  action text not null check (action in ('approved', 'edited', 'rejected', 'selected', 'restored')),
  target_field text,
  before_value jsonb,
  after_value jsonb,
  reason text,
  learning_kind text check (learning_kind in ('creative_preference', 'performance')),
  created_at timestamptz not null default now(),
  check (project_id is not null or video_version_id is not null)
);

create table public.ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  publication_id uuid references public.publications(id) on delete set null,
  platform text not null,
  external_id text,
  name text not null,
  status text not null default 'draft' check (status in ('draft', 'proposed', 'approved', 'active', 'paused', 'completed')),
  spend_cents bigint not null default 0 check (spend_cents >= 0),
  revenue_cents bigint not null default 0 check (revenue_cents >= 0),
  approved_budget_cents bigint check (approved_budget_cents >= 0),
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  actuals jsonb not null default '{}'::jsonb,
  forecast jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status not in ('approved', 'active') or (approved_by is not null and approved_at is not null))
);

create table public.budget_settings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
  test_budget_cents bigint not null default 0 check (test_budget_cents >= 0),
  monthly_budget_cents bigint not null default 0 check (monthly_budget_cents >= 0),
  safety_margin numeric(5,4) not null default 0.25 check (safety_margin between 0 and 1),
  max_cac_cents bigint check (max_cac_cents >= 0),
  stop_rules jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.growth_alerts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.video_projects(id) on delete cascade,
  ad_campaign_id uuid references public.ad_campaigns(id) on delete cascade,
  severity text not null check (severity in ('info', 'opportunity', 'warning', 'critical')),
  recommendation text not null check (recommendation in ('start', 'increase', 'decrease', 'pause', 'review')),
  rationale text not null,
  facts jsonb not null default '{}'::jsonb,
  forecast jsonb not null default '{}'::jsonb,
  acknowledged_by uuid references public.profiles(id) on delete set null,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  check (project_id is not null or ad_campaign_id is not null)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip_hash text,
  created_at timestamptz not null default now()
);

create index audit_logs_workspace_created_idx on public.audit_logs(workspace_id, created_at desc);

create or replace function app_private.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = target_workspace_id and user_id = auth.uid()
  );
$$;

create or replace function app_private.has_workspace_role(target_workspace_id uuid, allowed_roles public.workspace_role[])
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = target_workspace_id
      and user_id = auth.uid()
      and role = any(allowed_roles)
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin new.updated_at = now(); return new; end;
$$;

do $$
declare table_name text;
begin
  foreach table_name in array array['profiles','workspaces','brands','creator_profiles','creative_rules','media_assets','video_projects','recording_tasks','render_jobs','publications','calendar_entries','ad_campaigns']
  loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', table_name, table_name);
  end loop;
end $$;

commit;
