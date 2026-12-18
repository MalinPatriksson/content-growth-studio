begin;

-- Composite uniqueness lets foreign keys prove that every related row belongs
-- to the same workspace, rather than relying only on application checks.
alter table public.brands add constraint brands_id_workspace_unique unique (id, workspace_id);
alter table public.creator_profiles add constraint creator_profiles_id_workspace_unique unique (id, workspace_id);
alter table public.media_assets add constraint media_assets_id_workspace_unique unique (id, workspace_id);
alter table public.video_projects add constraint video_projects_id_workspace_unique unique (id, workspace_id);
alter table public.video_versions add constraint video_versions_id_workspace_unique unique (id, workspace_id);
alter table public.video_versions add constraint video_versions_id_project_workspace_unique unique (id, project_id, workspace_id);
alter table public.publications add constraint publications_id_workspace_unique unique (id, workspace_id);
alter table public.ad_campaigns add constraint ad_campaigns_id_workspace_unique unique (id, workspace_id);

alter table public.creative_rules
  add constraint creative_rules_brand_workspace_fk
    foreign key (brand_id, workspace_id) references public.brands(id, workspace_id) on delete cascade,
  add constraint creative_rules_creator_workspace_fk
    foreign key (creator_profile_id, workspace_id) references public.creator_profiles(id, workspace_id) on delete cascade;

alter table public.creator_profiles
  add constraint creator_profiles_member_fk
    foreign key (workspace_id, user_id) references public.workspace_members(workspace_id, user_id) on delete set null (user_id);

alter table public.media_assets
  add constraint media_assets_brand_workspace_fk
    foreign key (brand_id, workspace_id) references public.brands(id, workspace_id) on delete set null (brand_id);

alter table public.video_projects
  add constraint video_projects_brand_workspace_fk
    foreign key (brand_id, workspace_id) references public.brands(id, workspace_id) on delete restrict,
  add constraint video_projects_creator_workspace_fk
    foreign key (creator_profile_id, workspace_id) references public.creator_profiles(id, workspace_id) on delete set null (creator_profile_id);

alter table public.video_versions
  add constraint video_versions_project_workspace_fk
    foreign key (project_id, workspace_id) references public.video_projects(id, workspace_id) on delete cascade;

alter table public.video_projects
  add constraint video_projects_current_version_integrity_fk
    foreign key (current_version_id, id, workspace_id)
    references public.video_versions(id, project_id, workspace_id) on delete set null (current_version_id);

alter table public.recording_tasks
  add constraint recording_tasks_project_workspace_fk
    foreign key (project_id, workspace_id) references public.video_projects(id, workspace_id) on delete cascade,
  add constraint recording_tasks_asset_workspace_fk
    foreign key (completed_asset_id, workspace_id) references public.media_assets(id, workspace_id) on delete set null (completed_asset_id),
  add constraint recording_tasks_assignee_member_fk
    foreign key (workspace_id, assigned_to) references public.workspace_members(workspace_id, user_id) on delete set null (assigned_to);

alter table public.voiceovers
  add constraint voiceovers_project_workspace_fk
    foreign key (project_id, workspace_id) references public.video_projects(id, workspace_id) on delete cascade,
  add constraint voiceovers_asset_workspace_fk
    foreign key (media_asset_id, workspace_id) references public.media_assets(id, workspace_id) on delete restrict;

alter table public.render_jobs
  add constraint render_jobs_project_workspace_fk
    foreign key (project_id, workspace_id) references public.video_projects(id, workspace_id) on delete cascade,
  add constraint render_jobs_version_workspace_fk
    foreign key (video_version_id, workspace_id) references public.video_versions(id, workspace_id) on delete restrict;

alter table public.publications
  add constraint publications_project_workspace_fk
    foreign key (project_id, workspace_id) references public.video_projects(id, workspace_id) on delete restrict;

alter table public.calendar_entries
  add constraint calendar_entries_publication_workspace_fk
    foreign key (publication_id, workspace_id) references public.publications(id, workspace_id) on delete cascade,
  add constraint calendar_entries_project_workspace_fk
    foreign key (project_id, workspace_id) references public.video_projects(id, workspace_id) on delete cascade;

alter table public.video_metrics
  add constraint video_metrics_publication_workspace_fk
    foreign key (publication_id, workspace_id) references public.publications(id, workspace_id) on delete cascade;

alter table public.creative_feedback
  add constraint creative_feedback_project_workspace_fk
    foreign key (project_id, workspace_id) references public.video_projects(id, workspace_id) on delete cascade,
  add constraint creative_feedback_version_workspace_fk
    foreign key (video_version_id, workspace_id) references public.video_versions(id, workspace_id) on delete cascade,
  add constraint creative_feedback_creator_workspace_fk
    foreign key (creator_profile_id, workspace_id) references public.creator_profiles(id, workspace_id) on delete set null (creator_profile_id);

alter table public.ad_campaigns
  add constraint ad_campaigns_publication_workspace_fk
    foreign key (publication_id, workspace_id) references public.publications(id, workspace_id) on delete set null (publication_id);

alter table public.growth_alerts
  add constraint growth_alerts_project_workspace_fk
    foreign key (project_id, workspace_id) references public.video_projects(id, workspace_id) on delete cascade,
  add constraint growth_alerts_campaign_workspace_fk
    foreign key (ad_campaign_id, workspace_id) references public.ad_campaigns(id, workspace_id) on delete cascade;

commit;
