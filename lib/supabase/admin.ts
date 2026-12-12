import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL is missing."
    );
  }

  if (!serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is missing."
    );
  }

  return createClient(
    supabaseUrl,
    serviceRoleKey,
    {
      // Preview uses a publishable key. Preview-only RLS limits this header to the synthetic profile.
      ...(process.env.VERCEL_ENV==="preview" && supabaseUrl==="https://ainbrrwunprlntofvmob.supabase.co" && process.env.COVER_PREVIEW_ACCESS ? {global:{headers:{"x-cover-preview":process.env.COVER_PREVIEW_ACCESS}}} : {}),
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}