# Security

- Supabase Auth sessions use the official SSR cookie flow.
- Sign-up is invite-only; no anonymous user receives private data grants.
- Every server mutation re-authenticates and verifies workspace membership.
- RLS is enabled and forced on all workspace data tables.
- Grants are explicit because automatic Data API grants are disabled.
- Storage buckets are private. Objects use `<workspace>/<asset>/<version>` paths and short-lived signed URLs.
- Service-role and OpenAI keys never enter client bundles or logs.
- Upload type, extension, size, and magic bytes are validated before processing.
- Render commands use fixed argument arrays, never interpolated shell strings.
- Audit logs record sensitive mutations and are append-only for normal users.
- Rate limits and spend ceilings apply to AI generation and rendering.

Report security incidents by revoking affected keys, invalidating sessions, preserving audit data, and rotating secrets before service restoration.
