begin;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'brands','creator_profiles','creative_rules','media_assets','video_projects','video_versions',
    'recording_tasks','voiceovers','render_jobs','publications','calendar_entries','video_metrics',
    'creative_feedback','growth_alerts','ad_campaigns','budget_settings','audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('alter table public.%I force row level security', table_name);
    execute format('create policy %I_select on public.%I for select to authenticated using (app_private.is_workspace_member(workspace_id))', table_name, table_name);
    execute format('create policy %I_insert on public.%I for insert to authenticated with check (app_private.is_workspace_member(workspace_id))', table_name, table_name);
    if table_name <> 'audit_logs' then
      execute format('create policy %I_update on public.%I for update to authenticated using (app_private.is_workspace_member(workspace_id)) with check (app_private.is_workspace_member(workspace_id))', table_name, table_name);
      execute format('create policy %I_delete on public.%I for delete to authenticated using (app_private.has_workspace_role(workspace_id, array[''owner''::public.workspace_role, ''admin''::public.workspace_role]))', table_name, table_name);
    end if;
  end loop;
end $$;

-- Prevent members from attributing user-authored rows to another account.
drop policy media_assets_insert on public.media_assets;
create policy media_assets_insert on public.media_assets for insert to authenticated
with check (app_private.is_workspace_member(workspace_id) and uploaded_by = auth.uid());

drop policy video_projects_insert on public.video_projects;
create policy video_projects_insert on public.video_projects for insert to authenticated
with check (app_private.is_workspace_member(workspace_id) and created_by = auth.uid());

drop policy video_versions_insert on public.video_versions;
create policy video_versions_insert on public.video_versions for insert to authenticated
with check (app_private.is_workspace_member(workspace_id) and created_by = auth.uid());

drop policy voiceovers_insert on public.voiceovers;
create policy voiceovers_insert on public.voiceovers for insert to authenticated
with check (app_private.is_workspace_member(workspace_id) and recorded_by = auth.uid());

drop policy render_jobs_insert on public.render_jobs;
create policy render_jobs_insert on public.render_jobs for insert to authenticated
with check (app_private.is_workspace_member(workspace_id) and requested_by = auth.uid());

drop policy calendar_entries_insert on public.calendar_entries;
create policy calendar_entries_insert on public.calendar_entries for insert to authenticated
with check (app_private.is_workspace_member(workspace_id) and created_by = auth.uid());

drop policy creative_feedback_insert on public.creative_feedback;
create policy creative_feedback_insert on public.creative_feedback for insert to authenticated
with check (app_private.is_workspace_member(workspace_id) and created_by = auth.uid());

drop policy audit_logs_insert on public.audit_logs;
create policy audit_logs_insert on public.audit_logs for insert to authenticated
with check (app_private.is_workspace_member(workspace_id) and actor_id = auth.uid());

create policy profiles_select_own_or_colleague on public.profiles
for select to authenticated using (
  id = auth.uid() or exists (
    select 1 from public.workspace_members mine
    join public.workspace_members theirs using (workspace_id)
    where mine.user_id = auth.uid() and theirs.user_id = profiles.id
  )
);
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy workspaces_select_member on public.workspaces for select to authenticated using (app_private.is_workspace_member(id));
create policy workspaces_update_admin on public.workspaces for update to authenticated using (app_private.has_workspace_role(id, array['owner'::public.workspace_role, 'admin'::public.workspace_role])) with check (app_private.has_workspace_role(id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));

create policy members_select_member on public.workspace_members for select to authenticated using (app_private.is_workspace_member(workspace_id));
create policy members_insert_admin on public.workspace_members for insert to authenticated with check (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));
create policy members_update_admin on public.workspace_members for update to authenticated using (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role])) with check (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));
create policy members_delete_admin on public.workspace_members for delete to authenticated using (app_private.has_workspace_role(workspace_id, array['owner'::public.workspace_role, 'admin'::public.workspace_role]));

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, update on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select, insert, update, delete on public.brands, public.creator_profiles, public.creative_rules,
  public.media_assets, public.video_projects, public.video_versions, public.recording_tasks,
  public.voiceovers, public.render_jobs, public.publications, public.calendar_entries,
  public.video_metrics, public.creative_feedback, public.growth_alerts, public.ad_campaigns,
  public.budget_settings to authenticated;
grant select, insert on public.audit_logs to authenticated;
grant usage on schema app_private to authenticated;
grant execute on function app_private.is_workspace_member(uuid) to authenticated;
grant execute on function app_private.has_workspace_role(uuid, public.workspace_role[]) to authenticated;

commit;
