# Database schema

The canonical executable schema is in `supabase/migrations`. Every user-owned resource is scoped to a workspace. UUID primary keys are generated with `gen_random_uuid()` and rows use timezone-aware timestamps.

Core relationships:

`auth.users → profiles → workspace_members → workspaces → brands → video_projects → video_versions`

Media, voiceovers, publications, metrics, feedback, ads, alerts, and audit events all reference their owning workspace. Render jobs reference immutable video versions and are leased atomically by workers.

RLS membership checks use security-definer helper functions in the private `app_private` schema. Authenticated grants expose only operations that still pass RLS. The anon role has no product-table privileges.
