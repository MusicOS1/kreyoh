import type { NextConfig } from 'next';
if (process.env.VERCEL_GIT_COMMIT_REF === "feat/artist-covers" && (process.env.VERCEL_ENV !== "preview" || process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://ainbrrwunprlntofvmob.supabase.co")) throw Error("Artist cover preview requires the isolated database.");
const config: NextConfig = {
  // Keep the local owner preview free of the floating development badge over mobile navigation.
  devIndicators: false,
};
export default config;
