import "server-only";
import {createHmac} from "node:crypto";
import {cookies} from "next/headers";
import {createAdminClient} from "./supabase/admin";
import {currentChartWeek,uuidPattern} from "./community";

export const BILLBOARD_GUEST_COOKIE="fm_billboard_guest";
function hash(value:string){
 const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!secret)throw Error("Billboard is temporarily unavailable.");
 return createHmac("sha256",secret).update(value).digest("hex");
}
export async function billboardGuestKey(){
 const value=(await cookies()).get(BILLBOARD_GUEST_COOKIE)?.value;
 return value&&uuidPattern.test(value)?hash("billboard-guest:"+value):null;
}
export function billboardNetworkKey(request:Request){
 // Vercel overwrites its forwarded-for header. Never persist a raw network address.
 const ip=(request.headers.get("x-vercel-forwarded-for")||
  (process.env.VERCEL?null:request.headers.get("x-forwarded-for"))||"unknown").split(",")[0].trim().slice(0,128);
 return hash("billboard-network:"+currentChartWeek()+":"+ip);
}
export async function billboardSelections(userId?:string,ids?:string[]){
 const admin=createAdminClient();
 const guest=userId?null:await billboardGuestKey();
 if(!userId&&!guest)return {votedIds:[] as string[],likedIds:[] as string[]};
 if(userId){
  let votes=admin.from("music_votes").select("release_id").eq("user_id",userId).eq("week_start",currentChartWeek());
  let likes=admin.from("music_release_likes").select("release_id").eq("user_id",userId);
  if(ids){votes=votes.in("release_id",ids);likes=likes.in("release_id",ids);}
  const [v,l]=await Promise.all([votes.limit(1000),likes.limit(1000)]);
  if(v.error||l.error)console.error("billboard-member-selections-unavailable");
  return {votedIds:(v.data||[]).map(r=>r.release_id),likedIds:(l.data||[]).map(r=>r.release_id)};
 }
 let query=admin.from("billboard_guest_reactions").select("release_id,kind,period").eq("guest_key",guest!);
 if(ids)query=query.in("release_id",ids);
 const {data,error}=await query.or("kind.eq.like,and(kind.eq.vote,period.eq."+currentChartWeek()+")").limit(1000);
 if(error)console.error("billboard-guest-selections-unavailable");
 return {votedIds:(data||[]).filter(r=>r.kind==="vote").map(r=>r.release_id),likedIds:(data||[]).filter(r=>r.kind==="like").map(r=>r.release_id)};
}
