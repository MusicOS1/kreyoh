import 'server-only';
import {createSign} from 'node:crypto';
import {createAdminClient} from './supabase/admin';
const scope='https://www.googleapis.com/auth/firebase.messaging';
type ServiceAccount={project_id:string;client_email:string;private_key:string};
let cached:{token:string;expires:number;project:string}|undefined;
async function credential(){
 const raw=process.env.FACKTS_FCM_SERVICE_ACCOUNT_JSON;if(!raw)return null;
 const account=JSON.parse(raw) as ServiceAccount;
 if(!/^[a-z][a-z0-9-]{4,40}$/.test(account.project_id)||!account.client_email||!account.private_key)throw Error('Invalid FCM configuration');
 if(cached&&cached.project===account.project_id&&cached.expires>Date.now()+60000)return cached;
 const now=Math.floor(Date.now()/1000),encode=(value:object)=>Buffer.from(JSON.stringify(value)).toString('base64url');
 const unsigned=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:account.client_email,scope,aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
 const signature=createSign('RSA-SHA256').update(unsigned).sign(account.private_key,'base64url');
 const result=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned+'.'+signature}),signal:AbortSignal.timeout(5000)});
 if(!result.ok)throw Error('FCM authorization failed');
 const token=await result.json();if(typeof token.access_token!=='string')throw Error('FCM authorization failed');
 cached={token:token.access_token,expires:Date.now()+Number(token.expires_in||3600)*1000,project:account.project_id};return cached;
}
export async function sendAndroidPush(input:{recipient:string;eventId:string;sender?:string}){
 if(!process.env.FACKTS_FCM_SERVICE_ACCOUNT_JSON)return;
 try{
  const admin=createAdminClient();
  const {data:profile,error:profileError}=await admin.from('profiles').select('account_status').eq('id',input.recipient).maybeSingle();
  if(profileError||profile?.account_status!=='active')return;
  const {data:devices,error}=await admin.from('android_push_devices').select('token').eq('user_id',input.recipient).gte('updated_at',new Date(Date.now()-30*86400000).toISOString()).limit(20);
  if(error||!devices?.length)return;
  const auth=await credential();if(!auth)return;
  const path=input.sender?'/messages/'+input.sender:'/inbox';
  const results=await Promise.allSettled(devices.map(async device=>{
   const response=await fetch('https://fcm.googleapis.com/v1/projects/'+auth.project+'/messages:send',{method:'POST',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},body:JSON.stringify({message:{token:device.token,data:{recipient:input.recipient,eventId:input.eventId,path},android:{priority:'HIGH',ttl:'86400s'}}}),signal:AbortSignal.timeout(5000)});
   if(!response.ok){
    const result=await response.json().catch(()=>null);
    if(result?.error?.details?.some((detail:any)=>detail.errorCode==='UNREGISTERED'))await admin.from('android_push_devices').delete().eq('token',device.token).eq('user_id',input.recipient);
    else throw Error('Push delivery rejected');
   }
  }));
  if(results.some(result=>result.status==='rejected'))console.warn('One or more Android push deliveries failed');
 }catch{console.warn('Android push delivery unavailable');}
}
