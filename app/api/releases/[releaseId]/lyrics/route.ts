import {createAdminClient} from "../../../../../lib/supabase/admin";
import {uuidPattern} from "../../../../../lib/community";
import {parseLrc} from "../../../../../lib/synchronizedLyrics";

export async function GET(_request:Request,{params}:{params:Promise<{releaseId:string}>}){
 const {releaseId}=await params;
 const headers={"Cache-Control":"no-store"};
 const empty=()=>Response.json({lines:[]},{headers});
 if(!uuidPattern.test(releaseId))return empty();
 try{
  const db=createAdminClient();
  // The chart is filtered by release_public_eligible, including linked project rights.
  const {data:release,error:releaseError}=await db.from("music_weekly_chart").select("id").eq("id",releaseId).maybeSingle();
  if(releaseError)throw releaseError;
  if(!release)return empty();
  const {data,error}=await db.from("music_release_lyrics").select("lrc").eq("release_id",releaseId).not("authorized_at","is",null).maybeSingle();
  if(error)throw error;
  return Response.json({lines:data?parseLrc(data.lrc):[]},{headers});
 }catch{
  return Response.json({error:"Lyrics temporarily unavailable."},{status:503,headers});
 }
}
