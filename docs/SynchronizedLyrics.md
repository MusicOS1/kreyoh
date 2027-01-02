# FACKTS Music synchronized lyrics (Stage 1)

The public persistent player opens a native full-screen dialog, using the existing audio element's time and transport. Lyrics are requested only after opening the dialog (and when the current song changes while it is open). There is no secondary audio stream, external lyric service or per-tick API call. The client caches up to 40 releases for five minutes (empty results for one minute); errors can be retried.

## Preview and release

1. Run the browser integration test with the isolated synthetic database and silent WAV fixture: `node tests/browser/synchronized-lyrics.mjs`. This does not modify or contact production data.
2. Deploy the branch as a preview. If the preview has a separate staging database, apply `supabase/migrations/20270102210000_public_release_lyrics.sql` there. Never apply this change to the production database without release approval.
3. A trusted administrator can insert a timestamped LRC file into `public.music_release_lyrics` with the corresponding published release UUID. Set `authorized_at` only after verifying the rights holder has authorized publication. Leave it null for unpublished or unapproved lyrics. No lyrics appear for unavailable or ineligible releases.
4. For removing permission, clear `authorized_at` or delete the lyrics row; the client cache expires in at most five minutes. The endpoint is not cached by the CDN.
5. After review, apply the additive migration and deploy the approved code together. Existing release and audio records are unchanged. Artist upload, automatic alignment and word-level karaoke are deferred to later stages.

The LRC format is line based (e.g. `[00:12.50]Your authorized line`). Multiple timestamps, fractional seconds and a global offset are supported. The database permits up to 32 KiB per release.
