# Acceptance tests

## Foundation

- The app renders at mobile and desktop widths with Swedish navigation.
- Fixture mode is visibly labelled and makes no external data calls.
- Missing Supabase configuration fails safely and explains setup.
- Unauthenticated users cannot read workspace data in PostgreSQL.
- A member of workspace A cannot read or mutate workspace B.

## Creation

- A user can request 1–30 concepts with or without a brief.
- Each concept contains idea, hook, screen text, voiceover, duration, media direction, title, caption, hashtags, and cover idea.
- Generated word count respects a 5–10 second default.
- A targeted AI edit retains unrelated project fields.

## Media and editor

- Originals remain unchanged after trim, crop, mute, or overlay edits.
- A project can combine clips, change order, trim, mute, position text, and attach human voiceover.
- Preview and rendering consume the same versioned composition data.
- Export is 1080×1920 H.264 MP4 with compatible AAC audio.
- A saved project reopens with the same composition.

## Safety

- No publish state changes without manual confirmation or verified API receipt.
- No ad spend occurs without explicit approval.
- Actual and estimated metrics are visually and structurally distinct.
