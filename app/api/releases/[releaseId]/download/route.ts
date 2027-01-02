import {createAdminClient} from '../../../../../lib/supabase/admin';
import {createR2PresignedUrl} from '../../../../../lib/r2';
import {viewer,uuidPattern} from '../../../../../lib/community';
import {hasControlRoomPermission} from '../../../../../lib/controlRoom';

const extensions: Record<string,string> = {
 'audio/mpeg':'mp3', 'audio/mp3':'mp3', 'audio/wav':'wav', 'audio/x-wav':'wav',
 'audio/mp4':'m4a', 'audio/flac':'flac', 'audio/x-flac':'flac',
};

export async function GET(_request:Request,{params}:{params:Promise<{releaseId:string}>}){
 const {releaseId}=await params;
 const headers={'Cache-Control':'private, no-store'};
 if(!uuidPattern.test(releaseId))return new Response('File not found',{status:404,headers});
 const user=await viewer();
 if(!user||!await hasControlRoomPermission(user.id,'music'))return new Response('File not found',{status:404,headers});
 const {data:release,error}=await createAdminClient().from('music_releases')
  .select('id,artist_id,title,artist_name,audio_key,audio_type').eq('id',releaseId).maybeSingle();
 if(error)return new Response('Download unavailable. Please try again.',{status:503,headers});
 if(!release?.audio_key?.startsWith(`releases/${release.artist_id}/${releaseId}/`))return new Response('File not found',{status:404,headers});
 const extension=extensions[String(release.audio_type).toLowerCase()] || 'audio';
 const base=[release.artist_name,release.title].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g,' ').trim().slice(0,180)||'Release';
 try{
  const url=await createR2PresignedUrl('GET',release.audio_key,900,undefined,`${base}.${extension}`);
  return new Response(null,{status:303,headers:{...headers,Location:url}});
 }catch{
  return new Response('Download temporarily unavailable. Return to the release and try again.',{status:503,headers});
 }
}
