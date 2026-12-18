begin;

-- Automatic Data API grants are disabled for this project. The trusted
-- server/worker role therefore needs explicit backend privileges as well.
grant usage on schema public, app_private to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
grant execute on all functions in schema app_private to service_role;

commit;
