'use server';
import {requireControlRoomPermission} from '../../../../lib/controlRoom';
import {createAdminClient} from '../../../../lib/supabase/admin';
import {getAndroidRelease,verifyAndroidReleaseAsset} from '../../../../lib/androidReleaseServer';
import {ANDROID_UPDATE_SETTING,parseAndroidRelease,type AndroidRelease} from '../../../../lib/androidRelease';
import {revalidatePath} from 'next/cache';
export type UpdateActionState={success?:string;error?:string};
export async function manageAndroidUpdate(_state:UpdateActionState,form:FormData):Promise<UpdateActionState>{
 const user=await requireControlRoomPermission('system');
 const admin=createAdminClient();
 try{
  const current=await getAndroidRelease();
  const intent=String(form.get('intent')||'publish');
  let next:AndroidRelease;
  if(intent==='pause'||intent==='remind'){
   if(!current.publishedAt)throw Error('Publish a verified release first.');
   next={...current,announce:intent==='remind',revision:Date.now()};
  }else{
   const versionName=String(form.get('versionName')||'').trim(),versionCode=Number(form.get('versionCode'));
   const title=String(form.get('title')||'').trim(),notes=String(form.get('notes')||'').trim();
   const mode=form.get('mode')==='required'?'required':'optional';
   if(!Number.isInteger(versionCode)||versionCode<current.versionCode||(versionCode===current.versionCode&&versionName!==current.versionName))throw Error('Version code must be higher than the current release for a new APK.');
   if(form.get('verified')!=='on')throw Error('Confirm the APK was signed and tested, including the safe migration from the previous version.');
   const asset=await verifyAndroidReleaseAsset(versionName);
   next={...asset,versionCode,versionName,title,notes,mode,revision:Date.now(),publishedAt:new Date().toISOString(),announce:true};
   if(!parseAndroidRelease(next))throw Error('Check the version, title and release notes.');
  }
  const {error}=await admin.from('system_settings').upsert({setting_key:ANDROID_UPDATE_SETTING,setting_value:next,description:'Published Android APK and update announcement',updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:'setting_key'});
  if(error)throw Error('Could not save the release announcement.');
  await admin.from('platform_events').insert({user_id:user.id,event_name:'android_update_'+intent,category:'admin',metadata:{versionCode:next.versionCode,versionName:next.versionName,revision:next.revision}});
  revalidatePath('/admin/app-updates');revalidatePath('/android');
  return {success:intent==='pause'?'Announcements paused. The official APK remains available.':intent==='remind'?'Update reminder published.':'Release announcement published.'};
 }catch(error){return {error:error instanceof Error?error.message:'Could not manage release.'};}
}
