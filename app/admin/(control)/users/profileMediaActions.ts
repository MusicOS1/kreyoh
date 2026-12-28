"use server";
import {requireControlRoomPermission} from "../../../../lib/controlRoom";
import {createAdminClient} from "../../../../lib/supabase/admin";
import {putManagedProfileImage} from "../../../../lib/r2";
import {profileMediaId,profileMediaPath} from "../../../../lib/profileMediaPath";
import {refreshManagedProfile} from "../../../../lib/managedProfile";
const maxBytes=750*1024;
type Media={avatar:string;cover:string;photos:string[]};
type Result={ok:true;media:Media;message:string}|{ok:false;message:string};
export async function updateManagedProfileMedia(fd:FormData):Promise<Result>{
 try{
  const actor=await requireControlRoomPermission("people");
  const id=String(fd.get("user_id")||""),target=String(fd.get("target")||""),operation=String(fd.get("operation")||"");
  if(!profileMediaId.test(id)||!["avatar","cover","gallery"].includes(target)||!["upload","remove","use"].includes(operation))throw Error("Choose a valid profile and image action.");
  const admin=createAdminClient();
  const {data:current,error}=await admin.from("profiles").select("id,avatar_url,hero_image_url,photo_catalog,public_slug,updated_at").eq("id",id).maybeSingle();
  if(error||!current)throw Error("Artist profile not found.");
  const media:Media={avatar:current.avatar_url||"",cover:current.hero_image_url||"",photos:Array.isArray(current.photo_catalog)?current.photo_catalog.filter((v:unknown):v is string=>typeof v==="string"):[]};
  const update:Record<string,unknown>={updated_at:new Date().toISOString()};
  if(operation==="upload"){
   if(target==="gallery"&&media.photos.length>=5)throw Error("Remove a photo before adding another. Maximum five.");
   const file=fd.get("image");
   if(!(file instanceof File)||file.type!=="image/jpeg"||file.size<4||file.size>maxBytes)throw Error("Choose a valid JPEG image under 750 KB.");
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)throw Error("Invalid JPEG image.");
   const name=crypto.randomUUID()+".jpg";
   await putManagedProfileImage(`artists/${id}/profile/${name}`,bytes);
   const url=profileMediaPath(id,name);
   if(target==="avatar")media.avatar=url;
   if(target==="cover")media.cover=url;
   if(target==="gallery")media.photos=[...media.photos,url];
  }else if(operation==="use"){
   const photo=String(fd.get("photo")||"");
   if(target!=="cover"||!media.photos.includes(photo))throw Error("Choose an existing gallery photo.");
   media.cover=photo;
  }else{
   if(target==="avatar")media.avatar="";
   if(target==="cover")media.cover="";
   if(target==="gallery"){
    const photo=String(fd.get("photo")||"");
    if(!media.photos.includes(photo))throw Error("Photo no longer exists. Refresh this profile.");
    media.photos=media.photos.filter(p=>p!==photo);
   }
  }
  if(target==="avatar")update.avatar_url=media.avatar||null;
  if(target==="cover")update.hero_image_url=media.cover||null;
  if(target==="gallery")update.photo_catalog=media.photos;
  // Concurrent changes must never silently overwrite newer artist data.
  let query=admin.from("profiles").update(update).eq("id",id);
  query=current.updated_at?query.eq("updated_at",current.updated_at):query.is("updated_at",null);
  const {data:saved,error:saveError}=await query.select("id").maybeSingle();
  if(saveError||!saved)throw Error("Profile changed or saving failed. Refresh and try again; the previous photo was not replaced.");
  const {error:auditError}=await admin.from("platform_events").insert({user_id:actor.id,event_name:"artist_profile_media_updated",category:"admin",entity_type:"profile",entity_id:id,metadata:{target,operation}});
  if(auditError)console.error("Profile media saved; audit needs review",id);
  refreshManagedProfile(id,current.public_slug);
  return {ok:true,media,message:"Profile image saved."};
 }catch(error){
  if(error instanceof Error&&"digest" in error)throw error;
  console.error("managed-profile-media",error);
  return {ok:false,message:error instanceof Error&&/^(Choose|Artist profile|Remove|Invalid|Photo no longer|Profile changed|Your Control Room)/.test(error.message)?error.message:"Image could not be saved. Previous images remain unchanged."};
 }
}
