import "server-only";
import {getWorkspace} from "./workspace";
import {readAllRows} from "./recordReads";
// Lightweight exact counts for the personal landing. The detailed chart is loaded only when requested.
export async function loadStudioNumbers(){
 const {admin,user}=await getWorkspace(),now=new Date().toISOString();
 const [owned,following]=await Promise.all([
  readAllRows(()=>admin.from("music_releases").select("id").eq("artist_id",user.id).eq("status","published").lte("release_at",now).order("id")),
  admin.from("fan_music_library").select("item_id",{head:true,count:"exact"}).eq("kind","following").eq("item_id",user.id)
 ]);
 const ids=(owned.data||[]).map(row=>String(row.id)),batches:string[][]=[];
 for(let i=0;i<ids.length;i+=60)batches.push(ids.slice(i,i+60));
 const counts=await Promise.all(batches.map(ids=>admin.from("music_play_sessions").select("release_id",{head:true,count:"exact"}).in("release_id",ids).not("qualified_at","is",null).lte("qualified_at",now)));
 return {releases:owned.error?null:ids.length,followers:following.error?null:following.count??null,totalPlays:owned.error||counts.some(r=>r.error||r.count===null)?null:counts.reduce((n,r)=>n+(r.count||0),0)};
}
