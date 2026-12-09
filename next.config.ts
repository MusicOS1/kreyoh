import type { NextConfig } from 'next';
if (process.env.VERCEL && (process.env.VERCEL_ENV !== 'preview' || process.env.NEXT_PUBLIC_SUPABASE_URL !== 'https://ainbrrwunprlntofvmob.supabase.co')) {
 throw new Error('Isolated messaging preview must use the dedicated preview database.');
}
const config: NextConfig = {
  // Keep the local owner preview free of the floating development badge over mobile navigation.
  devIndicators: false,
};
export default config;
