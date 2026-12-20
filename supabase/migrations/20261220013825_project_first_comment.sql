begin;

alter table public.video_projects
  add column first_comment text not null default '';

commit;
