import 'server-only';
import {createAdminClient} from './supabase/admin';
import {releaseHasArtist} from './releaseArtistMatch';

type Release={id:string,artist_id:string,artist_name:string,explicit_artist_link?:boolean};
// Restrict lookups to visible rows. A bulk uploader may not be the performer.
export async function artistDestinations(rows:Release[]){
 const links=new Map<string,string>();
 if(!rows.length)return links;
 const admin=createAdminClient();
 const {data}=await admin.from('music_catalogue_attributions').select('release_id,credited_artist_profile_id')
  .in('release_id',rows.map(r=>r.id)).eq('credit_verified',true).not('credited_artist_profile_id','is',null);
 const verified=new Map<string,string>((data||[]).map(r=>[r.release_id,r.credited_artist_profile_id]));
 const {data:profiles}=await admin.from('profiles').select('id,stage_name,nickname,public_slug')
  .eq('profile_visibility','public').eq('account_status','active').contains('creator_types',['Artist'])
  .in('id',rows.map(r=>verified.get(r.id)||r.artist_id));
 for(const row of rows){
  const id=verified.get(row.id)||row.artist_id;
  const artist=profiles?.find(a=>a.id===id);
  if(artist&&(verified.has(row.id)||releaseHasArtist(row,id,artist.stage_name||artist.nickname||''))){
   links.set(row.id,'/creators/'+encodeURIComponent(artist.public_slug||id));
  }
 }
 return links;
}
