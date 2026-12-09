// Presentation preference only; never used as evidence of authentication or installation.
export const APK_DOWNLOAD_KEY = "fm-android-apk-download-requested";
export function isAndroidEmbeddedBrowser(userAgent:string):boolean {
  return /Android/i.test(userAgent) && (/\bFacktsMusicAndroid\b/i.test(userAgent) || /;\s*wv\b/i.test(userAgent) || /\bVersion\/4\.0\b.*\bChrome\//i.test(userAgent));
}
export function shouldShowAndroidDownload({userAgent,standalone,requested}:{userAgent:string;standalone:boolean;requested:boolean}):boolean {
  return !standalone && !requested && !isAndroidEmbeddedBrowser(userAgent);
}

// Public listening pages must never confuse a third-party Android WebView
// (e.g. a social app's in-app browser) with the installed FACKTS APK.
export function isPublicListeningPath(pathname:string){return pathname==="/listen"||pathname==="/billboard"||(/^\/billboard\/[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(pathname)&&pathname.toLowerCase()!=="/billboard/submit"&&pathname.length<=171);}
export function hasFacktsAndroidMarker(userAgent:string){return /Android/i.test(userAgent)&&/\bFacktsMusicAndroid\b/i.test(userAgent);}
export function shouldShowAndroidInstallPrompt({userAgent,standalone,requested}:{userAgent:string;standalone:boolean;requested:boolean}){return /Android/i.test(userAgent)&&!hasFacktsAndroidMarker(userAgent)&&!standalone&&!requested;}
