import {getAndroidRelease} from '../../../lib/androidReleaseServer';
import {detectAndroidVersion} from '../../../lib/androidRelease';
import {createClient} from '../../../lib/supabase/server';
import {createAdminClient} from '../../../lib/supabase/admin';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
export async function GET(){return Response.json(await getAndroidRelease(),{headers});}
export async function POST(request:Request){
 if(request.headers.get('sec-fetch-site')==='cross-site'||request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403,headers});
 const version=detectAndroidVersion(request.headers.get('user-agent')||'');
 if(version===null)return new Response(null,{status:204,headers});
 try{
  const {data:{user},error}=await (await createClient()).auth.getUser();
  if(error||!user)return new Response(null,{status:401,headers});
  const admin=createAdminClient();
  const since=new Date(Date.now()-86400000).toISOString();
  const {data,error:lookupError}=await admin.from('platform_events').select('id').eq('user_id',user.id).eq('event_name','android_version_seen').contains('metadata',{versionCode:version}).gte('created_at',since).limit(1);
  if(lookupError)return new Response(null,{status:503,headers});
  if(!data?.length){
   const {error:insertError}=await admin.from('platform_events').insert({user_id:user.id,event_name:'android_version_seen',category:'platform',metadata:{versionCode:version,estimated:!(/FacktsMusicAndroid\/\d+/i.test(request.headers.get('user-agent')||''))}});
   if(insertError)return new Response(null,{status:503,headers});
  }
  return new Response(null,{status:204,headers});
 }catch{return new Response(null,{status:503,headers});}
}
