import 'server-only';
import { getWorkspace } from './workspace';
import { uuidPattern } from './community';

export async function conversationSnapshot(other: string, before?: string) {
  if (!uuidPattern.test(other)) return null;
  const { admin, user, profile: viewerProfile, activeProjects } = await getWorkspace();
  if (other === user.id) return null;
  const ids = activeProjects.map((project: any) => project.id);
  const participants=`and(sender_id.eq.${user.id},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${user.id})`;
  let query=admin.from('member_messages').select('id,body,sender_id,created_at,read_at').or(participants).order('created_at',{ascending:false}).limit(100);
  if(before&&Number.isFinite(Date.parse(before)))query=query.lt('created_at',new Date(before).toISOString());
  const [{data:profile,error:profileError},{data:release,error:releaseError},{data:blocks,error:blockError},{data:shared,error:sharedError},{data:messages,error}]=await Promise.all([
    admin.from('profiles').select('id,full_name,stage_name,nickname,avatar_url,profile_visibility,account_status').eq('id',other).maybeSingle(),
    admin.from('music_releases').select('id').eq('artist_id',other).eq('status','published').lte('release_at',new Date().toISOString()).limit(1),
    admin.from('member_blocks').select('blocker_id,blocked_id').or(`and(blocker_id.eq.${user.id},blocked_id.eq.${other}),and(blocker_id.eq.${other},blocked_id.eq.${user.id})`),
    ids.length?admin.from('project_members').select('id').eq('user_id',other).eq('status','active').in('project_id',ids).limit(1):Promise.resolve({data:[],error:null}),
    query,
  ]);
  if(error||profileError||releaseError||blockError||sharedError)throw new Error('Could not load conversation.');
  if(!profile)return null;
  if(!messages?.length&&!shared?.length&&!release?.length&&profile.profile_visibility !== 'public'){
    if(!before)return null;
    const {data:prior,error:priorError}=await admin.from('member_messages').select('id').or(participants).limit(1);
    if(priorError)throw new Error('Could not load conversation.');
    if(!prior?.length)return null;
  }
  const {data:mute}=await admin.from('member_message_mutes').select('user_id').eq('user_id',user.id).eq('other_id',other).maybeSingle();
  return { muted:Boolean(mute),profile, viewerProfile, viewerId: user.id, messages: [...(messages || [])].reverse(), blocked: Boolean(blocks?.some(block => block.blocker_id === user.id)), disabled: Boolean(blocks?.length) || profile.account_status !== 'active' || !user.email_confirmed_at };
}
