import { DownloadIcon } from "./Icons";
import { ANDROID_APK_URL } from "../lib/androidDownload";
export default function AndroidDownloadLink() {
  return <a href={ANDROID_APK_URL} className="fm-v3-btn fm-v3-btn-ghost" aria-label="Download Android APK, beta, 1.85 MB"><DownloadIcon size={17}/> Download Android APK <small style={{fontSize:10,opacity:.8}}>Beta</small></a>;
}
