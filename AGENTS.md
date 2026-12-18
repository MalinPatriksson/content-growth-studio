# Working agreement

## Product language

- User-facing copy is Swedish. Code, comments, commits, and schema names are English.
- Never present mock data or an unavailable external integration as live.
- Never generate AI voices. Voiceover is recorded or uploaded by a human.

## Engineering rules

- Keep the Next.js App Router in `src/app` and shared code outside route folders.
- Prefer Server Components for reads and Server Actions for internal mutations.
- Validate all external input with Zod and verify workspace membership server-side.
- Every workspace-owned table must use RLS, explicit grants, and `workspace_id`.
- Original media assets are immutable. Derivatives use separate objects and rows.
- Private keys are server-only. Browser uploads go directly to private Supabase Storage.
- Database changes are forward-only SQL migrations in `supabase/migrations`.
- A render job must be idempotent and safe to retry.

## Quality gate

Before a feature is complete, run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`. Update `PROGRESS.md` when product scope changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
