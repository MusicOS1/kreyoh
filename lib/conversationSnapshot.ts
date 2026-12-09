import 'server-only';
import {getChatAccount} from './chatAccount';
import {uuidPattern} from './community';

export async function conversationSnapshot(other:string,before?:string){
 if(typeof other!=='string'||!uuidPattern.test(other))return null;
 const {admin,user,profile:viewerProfile}=await getChatAccount();
 if(other===user.id||viewerProfile?.account_status!=='active')return null;
 const participants=`and(sender_id.eq.${user.id},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${user.id})`;
 let query=admin.from('member_messages').select('id,body,sender_id,created_at,read_at').or(participants).order('created_at',{ascending:false}).limit(100);
 if(before&&Number.isFinite(Date.parse(before)))query=query.lt('created_at',new Date(before).toISOString());
 const [{data:profile,error:profileError},{data:blocks,error:blockError},{data:messages,error}]=await Promise.all([
  admin.from('profiles').select('id,full_name,stage_name,nickname,avatar_url,profile_visibility,account_status').eq('id',other).maybeSingle(),
  admin.from('member_blocks').select('blocker_id,blocked_id').or(`and(blocker_id.eq.${user.id},blocked_id.eq.${other}),and(blocker_id.eq.${other},blocked_id.eq.${user.id})`),query
 ]);
 if(error||profileError||blockError)throw Error('Could not load conversation.');
 if(!profile)return null;
 // Existing threads and public profiles need no project or catalogue lookups.
 if(!messages?.length&&profile.profile_visibility !== 'public'){
  const [release, memberships, prior]=await Promise.all([
   admin.from('music_releases').select('id').eq('artist_id',other).eq('status','published').lte('release_at',new Date().toISOString()).limit(1),
   admin.from('project_members').select('project_id').eq('user_id',user.id).eq('status','active'),
   before?admin.from('member_messages').select('id').or(participants).limit(1):Promise.resolve({data:[],error:null})
  ]);
  if(release.error||memberships.error||prior.error)throw Error('Could not verify conversation access.');
  if(!release.data?.length&&!prior.data?.length){
   const ids=(memberships.data||[]).map(row=>row.project_id);
   if(!ids.length)return null;
   const {data:shared,error:sharedError}=await admin.from('project_members').select('id').eq('user_id',other).eq('status','active').in('project_id',ids).limit(1);
   if(sharedError)throw Error('Could not verify conversation access.');
   if(!shared?.length)return null;
  }
 }
 return {profile,viewerProfile,viewerId:user.id,messages:[...(messages||[])].reverse(),blocked:Boolean(blocks?.some(block=>block.blocker_id===user.id)),disabled:Boolean(blocks?.length)||profile.account_status!=='active'||!user.email_confirmed_at};
}
