# Progress

Last updated 2026-12-18

## Connected locally

- The linked Supabase project is content-growth-studio (cxefwpuxdrufzwiqnrlo, eu-west-1). The six approved migrations and the service-role grant correction were applied in the previous session.
- Public signup is disabled. A shared invited owner belongs to R&M Group. Malin and Robert have distinct creator profiles, with one shared audit identity. The owner invitation is still unconfirmed. No duplicate invitation was sent.
- Local fixture mode is off. The overview, project list, creation form, media library and single-clip editor read authenticated workspace data. Private direct uploads are limited to 50 MiB per file.
- The generator saves Swedish concepts with OpenAI storage disabled. Original media stays in private Storage. The editor saves project fields and versioned compositions, selects uploaded human audio, original audio or silence, and queues MP4 exports. Repeated exports of the same version reuse the job. Download links expire after five minutes.
- The local FFmpeg worker restricts sources to the claimed workspace, pads short clips and voice tracks, cleans temporary files and can recover an uploaded output on retry. It must run separately for queued exports.

## Verification

- Nine live security checks passed with temporary accounts. Coverage includes disabled signup, anonymous access, profile creation, password login, cross-workspace reads and writes, actor spoofing, private reads and protection against replacing or deleting originals.
- An authenticated API test uploaded a video and test tone, generated one real concept, edited it, submitted twice, rendered once and downloaded a signed MP4. FFprobe verified two seconds of 1080 × 1920 H.264 and AAC. A second run without AI checked the server-rendered overview, media, projects, editor and creation pages. Temporary accounts, workspaces and remote objects were removed.
- Local lint, typecheck, five unit tests and production build passed. No service-role or OpenAI key values found in inspected source or client chunks. Local environment file is ignored and mode 600.

## Real media verification

- The owner supplied five TikTok references. The wedding budget clip was tested in a temporary private workspace with its recorded voice extracted as a separate WAV. No AI generation was requested for this run. Empty overlay text now preserves baked-in titles.
- Authenticated uploads, server-rendered pages, duplicate enqueue, render and signed download passed. The 12.67-second clip was padded to 13 seconds. The downloaded H.264/AAC file is in ignored worker/output/brollopsbudget-slutprov.mp4. Source and output audio correlation exceeded 0.999 at the start and end. Remote test objects and account were removed.
- Reference observations and proposed experiments are in TIKTOK_REFERENCES.md. No changes were made to AI generation rules.

## Remaining work

- Confirm the owner invitation on the Mac. The actual email link and browser password setup have not been tested with the owner account.
- Exercise browser upload and playback controls interactively. Live tests used authenticated SDK and API calls. In-browser recording, multi-clip editing and teleprompter are pending.
- Social publishing, analytics and ad management remain unavailable. Vercel has an empty linked project only. No deployment, custom domain or paid service activation.
