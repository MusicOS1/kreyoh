import "server-only";
import {createAdminClient} from "./supabase/admin";
import {editionId,makeRotation,rotationStart,previousRotation,type PlaylistEdition,type RotationTrack} from "./weeklyPlaylist";
const PREFIX="music_playlist_rotation_";
function valid(value:unknown):value is PlaylistEdition{
 if(!value||typeof value!=="object")return false;
 const x=value as PlaylistEdition;
 return /^\d{4}-\d{2}-\d{2}$/.test(x.start)&&x.id===editionId(x.start)&&typeof x.edition==="string"&&typeof x.name==="string"&&typeof x.description==="string"&&Array.isArray(x.trackIds)&&x.trackIds.length<=30&&x.trackIds.every(id=>typeof id==="string"&&/^[a-f0-9-]{36}$/i.test(id));
}
export async function playlistRotation(catalogue:RotationTrack[]):Promise<{current:PlaylistEdition|null;archive:PlaylistEdition[]}>{
 const now=rotationStart(),admin=createAdminClient();
 try{
  const {data,error}=await admin.from("system_settings").select("setting_key,setting_value").like("setting_key",PREFIX+"%").order("setting_key",{ascending:false}).limit(104);
  if(error)throw error;
  const editions=(data||[]).map(row=>row.setting_value).filter(valid).filter(e=>e.start<=now);
  const archive=editions.filter(e=>e.start<now);
  const existing=editions.find(e=>e.start===now);
  if(existing)return {current:existing,archive};
  if(!catalogue.length)return {current:null,archive};
  const previous=archive.find(e=>e.start===previousRotation(now))||archive[0];
  const draft=makeRotation(catalogue,now,previous?.trackIds);
  if(!draft.trackIds.length)return {current:null,archive};
  // Preview may use production catalogue data, but must not create production editorial editions.
  if(process.env.VERCEL_ENV!=="production")return {current:draft,archive};
  const key=PREFIX+now;
  const {error:putError}=await admin.from("system_settings").upsert({setting_key:key,setting_value:draft},{onConflict:"setting_key",ignoreDuplicates:true});
  if(putError)throw putError;
  // Always read back the winner if two visitors initialize the same edition concurrently.
  const {data:stored,error:readError}=await admin.from("system_settings").select("setting_value").eq("setting_key",key).single();
  if(readError||!valid(stored?.setting_value))throw Error("Playlist snapshot unavailable");
  return {current:stored.setting_value,archive};
 }catch(error){console.error("Playlist rotation unavailable",error);
  // A read-only preview can still render a deterministic candidate if settings cannot be read.
  if(process.env.VERCEL_ENV!=="production"&&catalogue.length){const draft=makeRotation(catalogue,now);return {current:draft.trackIds.length?draft:null,archive:[]};}
  return {current:null,archive:[]};
 }
}
