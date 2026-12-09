import {createClient} from '../../../lib/supabase/server';
import {createAdminClient} from '../../../lib/supabase/admin';
export const dynamic='force-dynamic';
export async function GET(){
 const headers={'Cache-Control':'private, no-store'};
 try{
  const {data:{user},error}=await (await createClient()).auth.getUser();
  if(error||!user)return Response.json({error:'Sign in required'},{status:401,headers});
  const admin=createAdminClient();
  const [messages,notifications,latestMessage,latestNotification]=await Promise.all([
   admin.from('member_messages').select('id',{head:true,count:'exact'}).eq('recipient_id',user.id).is('read_at',null),
   admin.from('notifications').select('id',{head:true,count:'exact'}).eq('user_id',user.id).is('read_at',null),
   admin.from('member_messages').select('id').eq('recipient_id',user.id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle(),
   admin.from('notifications').select('id').eq('user_id',user.id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle(),
  ]);
  if(messages.error||notifications.error||latestMessage.error||latestNotification.error)throw Error('Alert query failed');
  return Response.json({viewerId:user.id,unread:(messages.count||0)+(notifications.count||0),messageId:latestMessage.data?.id||null,notificationId:latestNotification.data?.id||null},{headers});
 }catch{return Response.json({error:'Alerts unavailable'},{status:503,headers});}
}
