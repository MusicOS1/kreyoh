# Android brand refresh — 0.4.1 candidate

Uses the owner-supplied FACKTS Music logo as a 491×512 transparent PNG. Adaptive launcher foreground stays inside the platform safe area, with an opaque near-black background and no white wrapper. Legacy icons use a rounded dark layer. Android 12+ startup theme uses the same mark centered; earlier supported devices use a branded window background. The WebView's initial cover is dismissed at first committed page, page finish, error or a safety timeout, never a fixed minimum duration.

Package name and permanent signing key stay unchanged. Firebase messaging and release signing requirements are unchanged. This is a staged candidate, not a public release. Verify native cold/warm start, launcher circle and rounded-square masks, notification delivery and in-place install over version 4 on real devices before announcing. No need to uninstall v0.4.0. Web platform branding is intentionally unchanged.
