import {assertProductionOrigin,productionJson} from "../../../../lib/productionAccess";
import {billboardGuestKey,billboardNetworkKey} from "../../../../lib/billboardGuest";
import {communityAccount,viewer,uuidPattern} from "../../../../lib/community";
import {createAdminClient} from "../../../../lib/supabase/admin";
import {voteForRelease} from "../../../billboard/actions";
import {postReleaseComment,deleteReleaseComment} from "../../../release-comments/actions";

export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store"};
const uuid=(v:unknown):v is string=>typeof v==="string"&&uuidPattern.test(v);
function fail(message:string,status=400){return Response.json({ok:false,error:message},{status,headers});}
export async function POST(request:Request){
 try{assertProductionOrigin(request);if(request.headers.get("sec-fetch-site")==="cross-site")throw Error("Invalid origin.");}catch{return fail("Open this action from FACKTS Billboard.",403);}
 try{
  const input=await productionJson(request,4096);
  if(!input||!uuid(input.releaseId)||!["vote","like","comment","deleteComment"].includes(input.action))return fail("Invalid Billboard action.");
  const {releaseId,action,enabled,body,parentId=null,commentId=null}=input;
  if((action==="vote"||action==="like")&&typeof enabled!=="boolean")return fail("Invalid reaction.");
  if(action==="comment"&&(typeof body!=="string"||!body.trim()||body.trim().length>600||(parentId!==null&&!uuid(parentId))))return fail("Write a valid comment of up to 600 characters.");
  if(action==="deleteComment"&&!uuid(commentId))return fail("Invalid comment.");
  const admin=createAdminClient();
  const {data:release,error:readError}=await admin.from("music_weekly_chart").select("id").eq("id",releaseId).maybeSingle();
  if(readError||!release)return fail("This song is unavailable.",404);
  const user=await viewer();
  if(user){
   if(action==="vote"){
    const result=await voteForRelease(releaseId,enabled);if(!result.ok)return fail(result.error||"Vote could not be saved.");
   }else if(action==="like"){
    await communityAccount();
    const change=enabled?await admin.from("music_release_likes").upsert({release_id:releaseId,user_id:user.id},{onConflict:"release_id,user_id",ignoreDuplicates:true}):await admin.from("music_release_likes").delete().eq("release_id",releaseId).eq("user_id",user.id);
    if(change.error)throw Error("Like could not be saved.");
   }else if(action==="comment"){
    const result=await postReleaseComment(releaseId,body,parentId);if(!result.ok)return fail(result.error||"Could not post comment.");
   }else{
    const result=await deleteReleaseComment(commentId);if(!result.ok)return fail(result.error||"Could not delete comment.");
   }
  }else{
   const guest=await billboardGuestKey();
   if(!guest)return fail("Refresh Billboard and allow site cookies to participate.",403);
   const {error}=await admin.rpc("billboard_guest_engage",{p_release:releaseId,p_guest:guest,p_network:billboardNetworkKey(request),p_action:action,p_enabled:typeof enabled==="boolean"?enabled:null,p_body:typeof body==="string"?body.trim():null,p_parent:parentId,p_comment:commentId});
   if(error){
    if(error.code==="P0001")return fail(error.message);
    console.error("billboard-guest-engagement",error.code);
    return fail("Could not save your action. Try again shortly.",503);
   }
  }
  if(action==="vote"||action==="like"){
   const {data}=await admin.from("music_weekly_chart").select("votes,likes").eq("id",releaseId).maybeSingle();
   return Response.json({ok:true,selected:enabled,count:data?Number(action==="vote"?data.votes:data.likes):undefined},{headers});
  }
  return Response.json({ok:true},{headers});
 }catch(error){console.error("billboard-engagement",error instanceof Error?error.message:"unknown");return fail("Could not complete this action. Please try again.",503);}
}
