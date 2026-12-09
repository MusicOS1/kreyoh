import 'server-only';
import {createAdminClient} from './supabase/admin';
import {ANDROID_UPDATE_SETTING,fallbackAndroidRelease,parseAndroidRelease,officialAsset,type AndroidRelease} from './androidRelease';
export async function getAndroidRelease():Promise<AndroidRelease>{
 try{
  const {data,error}=await createAdminClient().from('system_settings').select('setting_value').eq('setting_key',ANDROID_UPDATE_SETTING).maybeSingle();
  if(!error){const release=parseAndroidRelease(data?.setting_value);if(release)return release;}
 }catch{}
 return fallbackAndroidRelease;
}
export async function verifyAndroidReleaseAsset(versionName:string){
 const tag='android-beta-'+versionName,url=officialAsset(versionName,tag);
 if(!url)throw Error('Use a version such as 0.3.0.');
 const response=await fetch('https://api.github.com/repos/MusicOS1/kreyoh/releases/tags/'+tag,{headers:{Accept:'application/vnd.github+json'},cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('No verifiable published GitHub release was found.');
 const release=await response.json();
 if(release.draft||release.tag_name!==tag||!release.published_at)throw Error('The GitHub release is not published.');
 const assets=Array.isArray(release.assets)?release.assets:[];
 const apk=assets.find((a:any)=>a.browser_download_url===url&&a.state==='uploaded');
 if(!apk||!Number.isSafeInteger(apk.size)||apk.size<1||typeof apk.digest!=='string'||!/^sha256:[a-f0-9]{64}$/.test(apk.digest)||!assets.some((a:any)=>a.name==='SHA256SUMS.txt'&&a.state==='uploaded'))throw Error('Upload the official APK and checksum before announcing this version.');
 return {tag,downloadUrl:url,sha256:apk.digest.slice(7),size:apk.size};
}
