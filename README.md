# Content & Growth Studio

R&M Group AB's multi-brand workspace for short-form content creation. Spendly is the first configured brand.

## Local setup

1. Install Node.js 24 LTS and FFmpeg (`brew install ffmpeg` on the Mac render worker).
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Configure the Supabase URL and publishable key. Use server-only OpenAI and worker keys. Set `NEXT_PUBLIC_ENABLE_FIXTURES=false` for live data.
5. Run `npm run dev` and open `http://localhost:3000`. Run `npm run worker` separately for local export.

## Connected project

The linked Supabase project already has the schema, private buckets, creator profiles and owner membership. Keep public signup disabled. See PROGRESS.md for verification and MIGRATION_REVIEW.md for the applied changes. Do not repeat initial setup.

## Integration tests

Run `node --env-file=.env.local --import tsx scripts/verify-supabase-security.ts` for the live security checks. The flow test needs FFmpeg, FFprobe, a server on port 3000, an idle queue and no other worker. Run `node --env-file=.env.local scripts/verify-flow.mjs`. It creates temporary data in the linked project, starts a one-shot worker and removes test records and objects. The optional `--ai` flag requests one real OpenAI concept and may incur usage charges.

## Commands

- `npm run dev` — local development
- `npm run lint` — lint checks
- `npm run typecheck` — strict TypeScript
- `npm run test` — unit tests
- `npm run build` — production build
- `npm run check` — complete quality gate

No deployment, paid API, publishing action, or advertising spend is performed automatically.
