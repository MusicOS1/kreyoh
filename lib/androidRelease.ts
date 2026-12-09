import {ANDROID_APK_URL,ANDROID_PUBLISHED_VERSION} from './androidDownload';
export const ANDROID_UPDATE_SETTING='android_release_announcement';
export type AndroidRelease={versionCode:number;versionName:string;downloadUrl:string;tag:string;sha256:string;size:number;title:string;notes:string;mode:'optional'|'required';revision:number;publishedAt:string;announce:boolean};
export const fallbackAndroidRelease:AndroidRelease={versionCode:ANDROID_PUBLISHED_VERSION,versionName:'0.2.0',downloadUrl:ANDROID_APK_URL,tag:'android-beta-0.2.0',sha256:'48f4bf377ea60b33cffd9ed3a2a7a8b8d87f8b64f8ce709314ba3f42a198aa13',size:1849371,title:'Full platform beta',notes:'Full FACKTS Music platform on Android.',mode:'optional',revision:0,publishedAt:'',announce:false};
export function officialAsset(versionName:string,tag:string){
 if(!/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(versionName)||tag!=='android-beta-'+versionName)return null;
 return 'https://github.com/MusicOS1/kreyoh/releases/download/'+tag+'/FACKTS-Music-'+versionName+'-beta.apk';
}
export function parseAndroidRelease(value:unknown):AndroidRelease|null{
 if(!value||typeof value!=='object')return null;
 const v=value as AndroidRelease;
 if(typeof v.versionName!=='string'||typeof v.tag!=='string'||!Number.isInteger(v.versionCode)||v.versionCode<2||v.versionCode>2147483647||v.downloadUrl!==officialAsset(v.versionName,v.tag)||!v.downloadUrl||typeof v.sha256!=='string'||!/^[a-f0-9]{64}$/.test(v.sha256)||!Number.isSafeInteger(v.size)||v.size<1||typeof v.title!=='string'||!v.title.trim()||v.title.length>100||typeof v.notes!=='string'||v.notes.length>2000||!['optional','required'].includes(v.mode)||typeof v.announce!=='boolean'||!Number.isSafeInteger(v.revision)||v.revision<0||typeof v.publishedAt!=='string'||!Number.isFinite(Date.parse(v.publishedAt)))return null;
 return {versionCode:v.versionCode,versionName:v.versionName,downloadUrl:v.downloadUrl,tag:v.tag,sha256:v.sha256,size:v.size,title:v.title,notes:v.notes,mode:v.mode,revision:v.revision,publishedAt:v.publishedAt,announce:v.announce};
}
// Earlier APKs did not advertise a version. Ordinary Android browsers are never classified as APKs.
// Legacy unversioned WebViews are estimates, not installation proof.
export function detectAndroidVersion(ua:string):number|null{
 if(!/Android/i.test(ua))return null;
 const marked=ua.match(/\bFacktsMusicAndroid\/(\d+)\b/i);
 if(marked){const v=Number(marked[1]);return Number.isSafeInteger(v)&&v>=2&&v<=2147483647?v:null;}
 return /\bFacktsMusicAndroid\b/i.test(ua)||/;\s*wv\b/i.test(ua)||/\bVersion\/4\.0\b.*\bChrome\//i.test(ua)?2:null;
}
export function shouldAnnounce(release:AndroidRelease,installed:number|null,snoozedUntil:number,now:number){
 return release.announce&&installed!==null&&installed<release.versionCode&&snoozedUntil<=now;
}
