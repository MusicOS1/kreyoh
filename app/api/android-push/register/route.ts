import {createClient} from '../../../../lib/supabase/server';
import {createAdminClient} from '../../../../lib/supabase/admin';
export const dynamic='force-dynamic';
const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function POST(request:Request){
 const headers={'Cache-Control':'private, no-store'};
 const respond=(status:number,body:object)=>Response.json(body,{status,headers});
 if(request.headers.get('sec-fetch-site')==='cross-site'||request.headers.get('origin')!==new URL(request.url).origin)return respond(403,{error:'Invalid origin'});
 try{
  if(!process.env.FACKTS_FCM_SERVICE_ACCOUNT_JSON)return respond(503,{error:'Push service unavailable'});
  if(Number(request.headers.get('content-length'))>8192)return respond(413,{error:'Too large'});
  const body=await request.text();if(body.length>8192)return respond(413,{error:'Too large'});
  const input=JSON.parse(body);
  if(typeof input.token!=='string'||input.token.length<20||input.token.length>4096||!/^[A-Za-z0-9:_-]+$/.test(input.token)||typeof input.installationId!=='string'||!uuid.test(input.installationId))return respond(400,{error:'Invalid device'});
  const client=await createClient();
  const [{data:{user},error},{data:claims}]=await Promise.all([client.auth.getUser(),client.auth.getClaims()]);
  const sessionId=claims?.claims?.session_id;
  if(error||!user||claims?.claims?.sub!==user.id||typeof sessionId!=='string'||!uuid.test(sessionId))return respond(401,{error:'Sign in required'});
  const admin=createAdminClient();
  const {data:profile,error:profileError}=await admin.from('profiles').select('account_status').eq('id',user.id).maybeSingle();
  if(profileError||profile?.account_status!=='active')return respond(403,{error:'Account unavailable'});
  // Token rotation replaces only the old record for this installation.
  const {error:removeError}=await admin.from('android_push_devices').delete().eq('installation_id',input.installationId).neq('token',input.token);
  if(removeError)return respond(503,{error:'Device registration unavailable'});
  const {error:saveError}=await admin.from('android_push_devices').upsert({token:input.token,installation_id:input.installationId,user_id:user.id,session_id:sessionId,updated_at:new Date().toISOString()},{onConflict:'installation_id'});
  if(saveError)return respond(503,{error:'Device registration unavailable'});
  return respond(200,{userId:user.id});
 }catch{return respond(503,{error:'Device registration unavailable'});}
}
