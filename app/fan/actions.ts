"use server";
import {communityAccount,uuidPattern,publicFollowerCount} from '../../lib/community';
export async function updateFanLibrary(kind:string,id:string,enabled:boolean,label='',trackIds:string[]=[]){
 try{
  const{user,admin}=await communityAccount();
  if(!['saved','following','recent','playlist'].includes(kind)||!uuidPattern.test(id)||typeof enabled!=='boolean')throw new Error('Invalid library item.');
  if(kind==='following'){
   // Match the same public, active profiles shown by the public creator route.
   if(enabled&&id===user.id)throw new Error('You cannot follow your own profile.');
   const {data:target,error:targetError}=await admin.from('profiles').select('id').eq('id',id).eq('profile_visibility','public').eq('account_status','active').maybeSingle();
   if(targetError)throw targetError;
   if(enabled&&!target)throw new Error('This artist is not currently available.');
   const {error}=enabled
    ?await admin.from('fan_music_library').upsert({user_id:user.id,kind,item_id:id,label:'',track_ids:[],updated_at:new Date().toISOString()},{onConflict:'user_id,kind,item_id'})
    :await admin.from('fan_music_library').delete().eq('user_id',user.id).eq('kind',kind).eq('item_id',id);
   if(error)throw error;
   // A successful mutation stays successful even if the aggregate is temporarily unavailable.
   return {ok:true,followerCount:target?await publicFollowerCount(admin,id):null};
  }
  if(!enabled){const{error}=await admin.from('fan_music_library').delete().eq('user_id',user.id).eq('kind',kind).eq('item_id',id);if(error)throw error;return {ok:true};}
  if(kind==='playlist'){
   if(!label.trim()||label.length>60||!Array.isArray(trackIds)||trackIds.length>200||trackIds.some(x=>!uuidPattern.test(x)))throw new Error('Choose a playlist name and up to 200 songs.');
   if(trackIds.length){const{data,error}=await admin.from('music_weekly_chart').select('id').in('id',trackIds);if(error)throw error;if(new Set(data?.map(x=>x.id)).size!==new Set(trackIds).size)throw new Error('Some songs are no longer available.');}
  }else{
   const query=admin.from('music_weekly_chart').select('id').eq('id',id);
   const{data,error}=await query.limit(1);if(error)throw error;if(!data?.length)throw new Error('This release or artist is not currently available.');
  }
  const{error}=await admin.from('fan_music_library').upsert({user_id:user.id,kind,item_id:id,label:kind==='playlist'?label.trim():'',track_ids:kind==='playlist'?[...new Set(trackIds)]:[],updated_at:new Date().toISOString()},{onConflict:'user_id,kind,item_id'});
  if(error)throw error;return {ok:true};
 }catch(e){return {ok:false,error:e instanceof Error&&(e.message.includes('available')||e.message==='You cannot follow your own profile.')?e.message:'Could not save. Confirm your email and try again.'};}
}

export async function addReleaseToPlaylist(id:string,releaseId:string){
 try{if(!uuidPattern.test(id)||!uuidPattern.test(releaseId))throw Error('Invalid playlist.');const{user,admin}=await communityAccount();
  const {data:release,error:releaseError}=await admin.from('music_weekly_chart').select('id').eq('id',releaseId).maybeSingle();
  if(releaseError||!release)throw Error('This song is no longer available.');
  // Compare-and-set avoids losing changes from another tab. The user ID is always server-derived.
  for(let attempt=0;attempt<4;attempt++){
   const {data:row,error}=await admin.from('fan_music_library').select('track_ids,label,updated_at').eq('user_id',user.id).eq('kind','playlist').eq('item_id',id).maybeSingle();
   if(error||!row)throw Error('This playlist is no longer available.');
   const ids:string[]=Array.isArray(row.track_ids)?row.track_ids:[];
   if(ids.includes(releaseId))return {ok:true,trackIds:ids};
   if(ids.length>=200)throw Error('This playlist already has 200 songs.');
   const next=[...new Set([...ids,releaseId])];
   const {data:updated,error:writeError}=await admin.from('fan_music_library').update({track_ids:next,updated_at:new Date().toISOString()}).eq('user_id',user.id).eq('kind','playlist').eq('item_id',id).eq('track_ids','{'+ids.join(',')+'}').eq('updated_at',row.updated_at).select('track_ids').maybeSingle();
   if(writeError)throw Error('Could not add the song. Try again.');
   if(updated)return {ok:true,trackIds:updated.track_ids};
  }
  throw Error('Playlist changed on another device. Please try again.');}
 catch(error){return{ok:false,error:error instanceof Error?error.message:'Could not update playlist.'};}
}
