begin;

create or replace function public.claim_render_job(worker_name text, lease_seconds integer default 300)
returns setof public.render_jobs
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare claimed_id uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
  if lease_seconds < 30 or lease_seconds > 3600 then raise exception 'invalid lease'; end if;

  select id into claimed_id
  from public.render_jobs
  where (status = 'queued' or (status in ('claimed', 'rendering') and locked_until < now()))
    and attempt_count < max_attempts
  order by priority asc, queued_at asc
  for update skip locked
  limit 1;

  if claimed_id is null then return; end if;

  return query
  update public.render_jobs
  set status = 'claimed', locked_by = worker_name,
      locked_until = now() + make_interval(secs => lease_seconds),
      attempt_count = attempt_count + 1, started_at = coalesce(started_at, now()),
      updated_at = now()
  where id = claimed_id
  returning *;
end;
$$;

revoke all on function public.claim_render_job(text, integer) from public, anon, authenticated;
grant execute on function public.claim_render_job(text, integer) to service_role;

commit;
