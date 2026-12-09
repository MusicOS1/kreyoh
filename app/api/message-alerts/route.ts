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
   admin.from('member_messages').select('id,sender_id').eq('recipient_id',user.id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle(),
   admin.from('notifications').select('id').eq('user_id',user.id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle(),
  ]);
  if(messages.error||notifications.error||latestMessage.error||latestNotification.error)throw Error('Alert query failed');
  const sender=latestMessage.data?.sender_id;
  const {data:mute}=sender?await admin.from('member_message_mutes').select('user_id').eq('user_id',user.id).eq('other_id',sender).maybeSingle():{data:null};
  return Response.json({messageMuted:Boolean(mute),viewerId:user.id,unread:(messages.count||0)+(notifications.count||0),messageId:latestMessage.data?.id||null,notificationId:latestNotification.data?.id||null},{headers});
 }catch{return Response.json({error:'Alerts unavailable'},{status:503,headers});}
}
