# Architecture

## Web application

Next.js App Router hosts the responsive UI and server-side application boundary. Server Components perform authenticated reads. Server Actions handle internal mutations. Route handlers are reserved for uploads, worker callbacks, and third-party webhooks.

## Data and identity

Supabase provides PostgreSQL, Auth, and private Storage in `eu-west-1`. A profile belongs to an Auth user; membership rows determine workspace access. All product records carry `workspace_id`, and PostgreSQL RLS is the final authorization boundary.

## AI

The server calls OpenAI with structured output and combines permanent editorial rules, brand context, creator preferences, optional briefs, and recent usage. Prompts and model output are logged with costs and feedback, but secrets and raw private media URLs are not.

## Media and rendering

Clients upload original files directly to private Storage through signed upload tokens. Metadata and immutable object paths live in PostgreSQL. A local Mac worker atomically claims jobs, downloads signed inputs, renders FFmpeg/Remotion compositions, uploads a derivative MP4, and records the result. Jobs use leases, retry limits, and idempotency keys.

## Environments

- Fixture: no external calls; labelled local content.
- Development: remote Supabase project and optional OpenAI API.
- Production: Vercel web app plus local render worker.
