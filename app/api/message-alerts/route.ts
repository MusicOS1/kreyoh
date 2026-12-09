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
   admin.from('notifications').select('id',{head:true,count:'exact'}).eq('user_id',user.id).neq('type','chat_message').is('read_at',null),
   admin.from('member_messages').select('id,sender_id,created_at,read_at').eq('recipient_id',user.id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle(),
   admin.from('notifications').select('id,title,created_at,read_at').eq('user_id',user.id).neq('type','chat_message').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle(),
  ]);
  if(messages.error||notifications.error||latestMessage.error||latestNotification.error)throw Error('Alert query failed');
  return Response.json({viewerId:user.id,unread:(messages.count||0)+(notifications.count||0),messageUnreadCount:messages.count||0,messageId:latestMessage.data?.id||null,notificationId:latestNotification.data?.id||null,messageSender:latestMessage.data?.sender_id||null,messageUnread:!!latestMessage.data&&!latestMessage.data.read_at,notificationTitle:latestNotification.data?.title||null,notificationUnread:!!latestNotification.data&&!latestNotification.data.read_at},{headers});
 }catch{return Response.json({error:'Alerts unavailable'},{status:503,headers});}
}
