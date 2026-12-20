# Progress

Last updated 2026-12-21

## TikTok archive and original clips

- Manual sync continues across batches using a saved cursor. The dashboard shows 30 more posts at a time. Owners and admins can link or unlink original videos from the latest 1,000 library clips.
- Creative analysis covers the latest 200 imported posts and reports hashtags, Stockholm publishing windows and engagement rankings. Linked clip summaries are displayed separately and are excluded from the AI request.
- Local lint, typecheck, 19 tests and production build passed. Applied 20261221001500_tiktok_video_backfill_and_original_media.sql in production using the existing media uniqueness constraint. Both columns passed API checks. Verify sync resumption, media linking and the report with an authenticated account.

## Connected locally

- The linked Supabase project is content-growth-studio (cxefwpuxdrufzwiqnrlo, eu-west-1). The six approved migrations and the service-role grant correction were applied in the previous session.
- Applied `20261220013812_browser_video_compatibility.sql` and `20261220013825_project_first_comment.sql` to production before deploying commit `7b7befc`.
- Public signup is disabled. A shared invited owner belongs to R&M Group. Malin and Robert have distinct creator profiles, with one shared audit identity. The owner invitation is still unconfirmed. No duplicate invitation was sent.
- Local fixture mode is off. The overview, project list, creation form, media library and single-clip editor read authenticated workspace data. Private direct uploads are limited to 50 MiB per file.
- The generator saves Swedish concepts with OpenAI storage disabled. Original media stays in private Storage. The editor saves project fields and versioned compositions, selects uploaded human audio, original audio or silence, and queues MP4 exports. Repeated exports of the same version reuse the job. Download links expire after five minutes.
- Content ideation prioritizes discussion-worthy topics with relatable friction and a defensible counter-angle where relevant. It uses the brief, brand facts and general model knowledge only; it does not research or claim live trends.
- The local FFmpeg worker restricts sources to the claimed workspace, pads short clips and voice tracks, cleans temporary files and can recover an uploaded output on retry. It must run separately for queued exports.
- The same worker now provides a browser-compatible H.264 proxy, thumbnail and optional speech transcription for mobile videos the browser cannot decode. Such videos wait in the worker queue; the original upload remains unchanged.

## Verification

- Nine live security checks passed with temporary accounts. Coverage includes disabled signup, anonymous access, profile creation, password login, cross-workspace reads and writes, actor spoofing, private reads and protection against replacing or deleting originals.
- An authenticated API test uploaded a video and test tone, generated one real concept, edited it, submitted twice, rendered once and downloaded a signed MP4. FFprobe verified two seconds of 1080 × 1920 H.264 and AAC. A second run without AI checked the server-rendered overview, media, projects, editor and creation pages. Temporary accounts, workspaces and remote objects were removed.
- Before the TikTok analytics work, local lint, typecheck, five unit tests and production build passed. No service-role or OpenAI key values were found in inspected source or client chunks. Local environment file is ignored and mode 600.

## Real media verification

- The owner supplied five TikTok references. The wedding budget clip was tested in a temporary private workspace with its recorded voice extracted as a separate WAV. No AI generation was requested for this run. Empty overlay text now preserves baked-in titles.
- Authenticated uploads, server-rendered pages, duplicate enqueue, render and signed download passed. The 12.67-second clip was padded to 13 seconds. The downloaded H.264/AAC file is in ignored worker/output/brollopsbudget-slutprov.mp4. Source and output audio correlation exceeded 0.999 at the start and end. Remote test objects and account were removed.
- Reference observations and proposed experiments are in TIKTOK_REFERENCES.md. No changes were made to AI generation rules.

## TikTok analytics (production deployed; Sandbox connected)

- Existing OAuth, encrypted token storage, refresh/revocation, public video import and owner/admin checks were extended to request `user.info.basic`, `user.info.stats` and `video.list`. OAuth still requires the exact HTTPS callback in the Developer Portal.
- Manual sync imports actual TikTok profile counts and public video metrics. It stores a timestamped history row for each video and account snapshot; the dashboard shows follower history and change since the preceding video sync.
- A daily Vercel Cron route is prepared and protected by `CRON_SECRET`. Manual sync and scheduled sync call the same workspace-scoped import routine. The cron will only run after deployment and Vercel environment configuration.
- AI analysis can classify all imported account videos, whether or not they are linked to Studio projects. It sends TikTok titles, descriptions, durations and actual metrics to OpenAI, with linked project notes as optional context; TikTok video images are not fetched or analyzed. Hooks, topics, formats and test ideas are explicitly estimates, while performance totals and rates are calculated from actual TikTok API values. Manual project linking remains necessary to create project variants.
- The forward-only TikTok migration was applied to production as version `20261220224855`; RLS is enabled and forced on all four TikTok tables, with workspace-scoped read policies and explicit authenticated/service-role grants.
- Commit `aef9aa1` deployed the OAuth flow, encrypted tokens, video/profile import, manual sync, analysis UI, AI pattern analysis, and daily Vercel Cron configuration. The user confirmed the rotated encryption key is configured in Vercel Production before OAuth.
- Spendly Sandbox is connected with `user.info.basic`, `user.info.stats` and `video.list`. Syncs imported 200 videos and recorded 400 video snapshots plus two account snapshots; the first profile snapshot returned 208 followers. The importer is capped at the 200 most recent videos per sync; retention/watch time is unavailable. Historical trends begin at the first saved sync.
- No imported videos are linked to Studio projects yet. Account-wide AI pattern analysis does not require links; manual links are still needed for project variants.
- A production hydration warning was traced to date rendering at the UTC/Stockholm day boundary. Date formatting pins `Europe/Stockholm`; the fix was deployed and no new hydration error was observed.
- `OPENAI_MEDIA_MODEL` is optional and intentionally blank locally: video-image analysis falls back to `OPENAI_MODEL`.
- `npm run check` passes locally with lint, typecheck, 17 unit tests and the production build. OAuth against the configured Sandbox account and Vercel Cron have not been exercised.

## Media analysis and project deletion (deployed; migration applied)

- Video uploads create a local thumbnail and extract at most two minutes of audio. The thumbnail and extracted audio are sent separately to OpenAI; the resulting transcript is used transiently to contextualize analysis, not persisted. The original video is not sent.
- Analysis stores a descriptive name, category, topic, opinion, summary and tags. Existing videos are marked for analysis and can be reanalyzed from the media library.
- Idea generation can recommend a relevant uploaded original video using its analysis metadata. The editor preselects the recommendation with original audio off; voiceover remains human-recorded or uploaded.
- Unused video originals can be permanently deleted from Storage and the media library. Deletion is blocked while a project version, voiceover or recording task references the video.
- The media library accepts multi-file selection. Selected files appear immediately with queued/uploading states; videos show analysis progress and an unverified category until analysis completes. Originals upload sequentially while thumbnailing and analysis run in the background. Deletion hides a video immediately and restores it if removal fails.
- When a mobile recording cannot be decoded by the browser, analysis and a browser-compatible playback copy are delegated to the local FFmpeg worker. The original remains private and immutable.
- Applied `20261219232548_grant_service_role_read_media_derivatives.sql` in production to let the deletion API read thumbnail metadata securely.
- Unpublished, unrendered projects can be deleted with an optional reason. Published or rendered projects and exports in progress are protected. The deleted concept and optional reason are retained as workspace feedback for future ideas.
- Applied `20261219225730_media_analysis_and_project_feedback.sql` to production Supabase on 2026-12-19. The TikTok migration remains pending.
- Local lint, typecheck, all 11 unit tests and the production build passed. After the migration, the live media page loaded with its three existing assets; OpenAI media analysis has not been run against live uploads.

## Mobile video compatibility (production deployed; Mac worker update pending)

- Browser decoding failures now fall back to the FFmpeg worker, which extracts the thumbnail and up to two minutes of audio, creates an H.264/AAC MP4 proxy, and analyzes the image/transcription without sending the original video to OpenAI.
- The media library polls analysis state and opens the compatible proxy on desktop while preserving the original media asset.
- Migration `20261220013812_browser_video_compatibility.sql` adds proxy derivative support and marks pending mobile videos for worker processing. The migration and app are live; pull the latest `main` on the Mac and restart `npm run worker` before the queued recordings can finish.
- Four existing `RPReplay_Final…mp4` uploads were marked for worker processing. Their original files were not changed or deleted.
- `npm run check` passes with lint, typecheck, 15 unit tests and the production build.

## Project publishing prep and voiceover (production deployed)

- Generated project ideas now include a natural economic connection without requiring economics to dominate every concept.
- The editor exposes editable title, caption, hashtags and a first-comment draft. The comment is stored for manual posting; the app does not publish it.
- The recording studio records human voiceover in the browser with the selected project's script visible, uploads directly to private Storage and links the take to that project.
- Migration `20261220013825_project_first_comment.sql` adds the project comment field and is applied in production.
- Microphone permissions and recording playback still need an interactive browser test. The export worker remains a separate Mac process: run `npm run worker` on the Mac while exports or browser-incompatible media are queued.

## Legal pages (published)

- Added Swedish `/terms` and `/privacy` pages for Content & Growth Studio with the confirmed R&M Group AB details, TikTok read-only data handling, AI generation, storage and the approved 30-day deletion-request target.
- Added public-route access in the Supabase proxy and linked both documents from the login screen. Both production URLs are public; unauthenticated requests returned HTTP 200 with the expected content.
- Provider data-processing agreements were not confirmed. Verify Supabase, Vercel and OpenAI terms/transfers, and have the legal text reviewed before broader user onboarding or activating TikTok.

## Remaining work

- Confirm the owner invitation on the Mac. The actual email link and browser password setup have not been tested with the owner account.
- Exercise browser upload, playback and microphone permissions interactively. Live tests used authenticated SDK and API calls. Camera recording and multi-clip editing remain pending.
- Social publishing and automatic ad management remain unavailable. Account-wide AI analysis for the imported TikTok videos was pushed to `main` as `82eb92f`; verify the Vercel production deployment before relying on it live. TikTok OAuth and manual Sandbox sync have been exercised; the scheduled Cron still needs verification.
- TikTok currently has read-only scopes. Future direct publishing requires separate TikTok Content Posting API approval and publish scopes; once authorized, published Studio projects should be linked to returned TikTok video IDs so subsequent metric snapshots inform analysis. Never paste secrets into chat.
