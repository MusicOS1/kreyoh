import {createAdminClient} from "../../../../../lib/supabase/admin";
import {readReleaseShareCover} from "../../../../../lib/r2";
import {profileMediaId,profileMediaFile,profileMediaPath} from "../../../../../lib/profileMediaPath";
import {verifiedSession} from "../../../../../lib/verifiedSession";
import {hasControlRoomPermission} from "../../../../../lib/controlRoom";
export const runtime="nodejs";
const missing=()=>new Response(null,{status:404,headers:{"Cache-Control":"private, no-store"}});
export async function GET(_request:Request,{params}:{params:Promise<{userId:string;file:string}>}){
 const {userId,file}=await params;
 if(!profileMediaId.test(userId)||!profileMediaFile.test(file))return missing();
 const url=profileMediaPath(userId,file);
 const {data:profile,error}=await createAdminClient().from("profiles").select("avatar_url,hero_image_url,photo_catalog,profile_visibility,account_status").eq("id",userId).maybeSingle();
 if(error||!profile||![profile.avatar_url,profile.hero_image_url,...(Array.isArray(profile.photo_catalog)?profile.photo_catalog:[])].includes(url))return missing();
 const isPublic=profile.profile_visibility==="public"&&profile.account_status==="active";
 if(!isPublic){
  const {data:{user},error:authError}=await verifiedSession();
  if(authError||!user||(user.id!==userId&&!(await hasControlRoomPermission(user.id,"people"))))return missing();
 }
 try{
  const bytes=await readReleaseShareCover(`artists/${userId}/profile/${file}`);
  return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"image/jpeg","X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store"}});
 }catch{return missing();}
}
