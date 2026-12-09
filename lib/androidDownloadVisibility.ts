// Presentation preference only; never used as evidence of authentication or installation.
export const APK_DOWNLOAD_KEY = "fm-android-apk-download-requested";
export function isAndroidEmbeddedBrowser(userAgent:string):boolean {
  return /Android/i.test(userAgent) && (/\bFacktsMusicAndroid\b/i.test(userAgent) || /;\s*wv\b/i.test(userAgent) || /\bVersion\/4\.0\b.*\bChrome\//i.test(userAgent));
}
export function shouldShowAndroidDownload({userAgent,standalone,requested}:{userAgent:string;standalone:boolean;requested:boolean}):boolean {
  return !standalone && !requested && !isAndroidEmbeddedBrowser(userAgent);
}
