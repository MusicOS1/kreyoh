import 'server-only';
import {creatorDisplayName} from './profileIdentity';
export type ThreadMessage={id:string;sender_id:string;recipient_id:string;body:string;created_at:string;read_at:string|null};
export type MessageThread={id:string;name:string;avatar:string|null;message:ThreadMessage;unread:number;blocked:boolean};
// Count all unread incoming messages, not just the most recent message or recent 500.
export async function loadMessageThreads(admin:any,viewerId:string):Promise<MessageThread[]>{
 const fields='id,sender_id,recipient_id,body,created_at,read_at';
 const [recent,blocked]=await Promise.all([
  admin.from('member_messages').select(fields).or(`sender_id.eq.${viewerId},recipient_id.eq.${viewerId}`).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(500),
  admin.from('member_blocks').select('blocked_id').eq('blocker_id',viewerId)
 ]);
 if(recent.error||blocked.error)throw Error('Could not load conversations');
 const latest=new Map<string,ThreadMessage>(),counts=new Map<string,number>();
 const add=(m:ThreadMessage)=>{const other=m.sender_id===viewerId?m.recipient_id:m.sender_id;const old=latest.get(other);if(!old||m.created_at>old.created_at||(m.created_at===old.created_at&&m.id>old.id))latest.set(other,m);};
 for(const m of recent.data||[])add(m);
 for(let offset=0;;offset+=500){
  const unread=await admin.from('member_messages').select(fields).eq('recipient_id',viewerId).is('read_at',null).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+499);
  if(unread.error)throw Error('Could not load unread conversations');
  for(const m of unread.data||[]){add(m);counts.set(m.sender_id,(counts.get(m.sender_id)||0)+1);}
  if((unread.data||[]).length<500)break;
 }
 if(!latest.size)return [];
 const profiles=await admin.from('profiles').select('id,stage_name,nickname,full_name,avatar_url').in('id',[...latest.keys()]).eq('account_status','active');
 if(profiles.error)throw Error('Could not load participants');
 const people=new Map<string,{name:string;avatar:string|null}>((profiles.data||[]).map((p:any)=>[p.id,{name:creatorDisplayName(p),avatar:p.avatar_url||null}]));
 const blockedIds=new Set((blocked.data||[]).map((p:any)=>p.blocked_id));
 return Array.from(latest,([id,message])=>({id,message,name:people.get(id)?.name||'Member',avatar:people.get(id)?.avatar||null,unread:counts.get(id)||0,blocked:blockedIds.has(id)})).sort((a,b)=>b.message.created_at.localeCompare(a.message.created_at)||b.message.id.localeCompare(a.message.id));
}
