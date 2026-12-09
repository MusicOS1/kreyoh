import {createClient} from '../../../lib/supabase/server';
import {createAdminClient} from '../../../lib/supabase/admin';
import {loadMessageThreads} from '../../../lib/messageThreads';
export const dynamic='force-dynamic';
export async function GET(){
 const headers={'Cache-Control':'private, no-store'};
 try{
  const {data:{user},error}=await (await createClient()).auth.getUser();
  if(error||!user)return Response.json({error:'Sign in required'},{status:401,headers});
  const admin=createAdminClient();
  const profile=await admin.from('profiles').select('account_status').eq('id',user.id).maybeSingle();
  if(profile.error||profile.data?.account_status!=='active')return Response.json({error:'Account unavailable'},{status:403,headers});
  return Response.json({viewerId:user.id,threads:await loadMessageThreads(admin,user.id)},{headers});
 }catch{return Response.json({error:'Messages unavailable'},{status:503,headers});}
}
