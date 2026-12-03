# FACKTS Music Android — internal 0.1

Native Android Java prototype, no browser or WebView. Existing public endpoints only: GET /api/listening and GET /api/releases/{releaseId}/media. The server still enforces publication and access rules. No authentication, project data, payment processing, uploads, play-count writes, analytics, or private media. No new backend credentials, schema changes or subscriptions.

## Build
Requires JDK 17, Gradle 8.9, Android SDK 35 and build tools 35.0.0. From this directory run:
    gradle :app:assembleDebug
APK: app/build/outputs/apk/debug/app-debug.apk.
For an isolated, publicly accessible Vercel preview with test fixtures:
    gradle :app:assembleDebug -PfacktsBaseUrl=https://YOUR-PREVIEW.vercel.app
Default origin is the existing production public read-only API (never writes application data). Prefer preview fixtures for validation. Do not bypass preview protection. Debug APK only; not release signing or store distribution.

## First test
Use the same Android handset, same connection, same ten actions and same tracks for Chrome and APK. Disable other app/background updates; record Android per-app mobile data before/after, and cold vs warm navigation separately. Record catalogue bytes, three minutes of playback, stop, idle two minutes, and failed network recovery. Compare equivalent operations only; full web navigation vs this reduced native catalogue is not feature parity.
The session meter estimates UID received+sent bytes across network types; media traffic may be attributed elsewhere by Android. Cross-check OS data accounting. No fixed data cap or guaranteed savings. Audio source bitrate is unchanged. The catalogue request is capped at 1 MiB and no automatic retry, artwork fetch, background playback, next-track preload, or autoplay is implemented.
Next: measure original audio bitrate/range requests, add server-generated compressed variants without changing masters, implement native authentication and fan features, then artist workflow, background audio and release signing. Test on preview before public rollout. Temporary native icon and system fonts; final branding pending.
