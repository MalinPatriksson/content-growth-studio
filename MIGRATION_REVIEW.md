# Supabase migration review

Applied on 2026-12-17 following review and approval of the six initial migrations.

Verified through the authenticated Supabase Management API and linked CLI target:

- Project: `content-growth-studio`
- Ref: `cxefwpuxdrufzwiqnrlo`
- Organization: `rpijufagaknfmscbpwef`
- Region: `eu-west-1`
- PostgreSQL: `17.12.0.009`
- Status: `ACTIVE_HEALTHY`
- Environment: `production`

The remote migration history was empty before the initial push. `supabase db push --remote --dry-run` completed successfully and listed exactly the six migrations documented below.

## Applied database changes

1. `20261217120000_initial_schema.sql`
   - Enables `pgcrypto` and creates the private helper schema `app_private`.
   - Creates five enums and 20 application tables.
   - Adds timestamps, validation checks, indexes, Auth profile trigger, update triggers, membership helpers, and render metadata.
2. `20261217120050_workspace_integrity.sql`
   - Adds composite uniqueness and foreign keys so cross-workspace references are rejected by PostgreSQL.
   - Ensures a project's current version belongs to that same project.
   - Ensures linked creator profiles and recording assignees are actual workspace members.
3. `20261217120100_rls_and_grants.sql`
   - Enables RLS on all 20 application tables and forces it on workspace resource tables.
   - Revokes product-table access from `anon`.
   - Grants explicit minimum Data API privileges to `authenticated`.
   - Creates 74 public-table policies, including actor identity checks on uploads, projects, versions, voiceovers, render requests, feedback, calendar entries, and audit events.
4. `20261217120200_storage.sql`
   - Creates private `media-originals` and `media-derivatives` buckets with type and 2 GiB limits.
   - Adds two workspace-folder Storage policies for member reads and direct original uploads.
   - Gives authenticated clients no update/delete policy for originals and no derivative write policy.
5. `20261217120300_spendly_seed.sql`
   - Inserts R&M Group, Spendly, starter profiles for Malin and Robert, three permanent creative rules, and a zero-spend budget configuration.
6. `20261217120400_render_queue.sql`
   - Adds an atomic, leased `claim_render_job` function restricted to `service_role`.

7. `20261217120500_service_role_grants.sql`
   - Corrects missing service-role privileges for provisioning and the render worker. No new anonymous or authenticated grants.

## Remote Auth and Storage

Public signup is disabled. The shared company login was invited and assigned owner membership. Malin and Robert have separate creative profiles. The current global Storage limit is 50 MiB per file, below the bucket limits.
