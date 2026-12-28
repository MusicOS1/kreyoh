"use server";

import {revalidatePath} from "next/cache";
import {requireControlRoomAdmin,requireControlRoomPermission,type ControlRoomPermission} from "../../../lib/controlRoom";
import {createAdminClient} from "../../../lib/supabase/admin";
import {refreshManagedProfile} from "../../../lib/managedProfile";

const MUSIC_IMAGE_BUCKET = "music-images";

const read=(fd:FormData,key:string)=>String(fd.get(key)||"").trim();

export async function updateManagedProject(fd:FormData){const user=await requireControlRoomAdmin();const admin=createAdminClient();const projectId=read(fd,"project_id");const status=read(fd,"status");const capacity=Number(read(fd,"default_beat_capacity"));if(!["active","paused","completed","archived"].includes(status))throw new Error("Invalid project status.");if(!Number.isInteger(capacity)||capacity<1||capacity>12)throw new Error("Artist capacity must be between 1 and 12.");const {error}=await admin.from("projects").update({status,default_beat_capacity:capacity,updated_at:new Date().toISOString()}).eq("id",projectId);if(error)throw new Error(error.message);await admin.from("platform_events").insert({user_id:user.id,project_id:projectId,event_name:"project_settings_updated",category:"admin",entity_type:"project",entity_id:projectId});revalidatePath("/admin/projects");revalidatePath("/admin");}

export async function updateSystemSetting(fd:FormData){const user=await requireControlRoomAdmin();const admin=createAdminClient();const key=read(fd,"setting_key");if(key==="android_release_announcement")throw new Error("Manage Android releases through App updates.");const raw=read(fd,"setting_value");let value:any;try{value=JSON.parse(raw)}catch{throw new Error("Setting value must be valid JSON.")}const {error}=await admin.from("system_settings").upsert({setting_key:key,setting_value:value,updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:"setting_key"});if(error)throw new Error(error.message);await admin.from("platform_events").insert({user_id:user.id,event_name:"system_setting_updated",category:"admin",metadata:{setting_key:key}});revalidatePath("/admin/system");}

export async function setControlRoomAdminAccess(fd: FormData) {
  const actor = await requireControlRoomPermission("admins");
  const admin = createAdminClient();
  const userId = read(fd, "user_id");
  const active = read(fd, "active") !== "false";
  const allowed = new Set<ControlRoomPermission>(["all","people","projects","music","enquiries","intelligence","system","admins"]);
  const permissions = fd.getAll("permissions").map(String).filter((value): value is ControlRoomPermission => allowed.has(value as ControlRoomPermission));
  if (!userId) throw new Error("Choose an account.");
  if (active && !permissions.length) throw new Error("Choose at least one permission.");
  if (userId === actor.id && !active) throw new Error("You cannot remove your own Control Room access.");
  const { error } = await admin.from("control_room_admins").upsert({ user_id: userId, granted_by: actor.id, active, permissions: permissions.length ? permissions : ["people"], updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
  await admin.from("platform_events").insert({ user_id: actor.id, event_name: active ? "control_room_access_updated" : "control_room_access_revoked", category: "admin", entity_type: "profile", entity_id: userId, metadata: { permissions } });
  revalidatePath("/admin/users");
}
export async function addUsersToManagedProject(fd:FormData){const actor=await requireControlRoomAdmin();const admin=createAdminClient();const projectId=read(fd,"project_id");const roleName=read(fd,"role_name");const userIds=fd.getAll("user_ids").map(String).filter(Boolean);if(!userIds.length)throw new Error("Select at least one user.");const {data:role}=await admin.from("roles").select("id").eq("name",roleName).maybeSingle();if(!role)throw new Error("Choose a valid project role.");for(const userId of userIds){const {data:existing}=await admin.from("project_members").select("id,status").eq("project_id",projectId).eq("user_id",userId).maybeSingle();let memberId=existing?.id;if(memberId)await admin.from("project_members").update({status:"active"}).eq("id",memberId);else{const created=await admin.from("project_members").insert({project_id:projectId,user_id:userId,status:"active"}).select("id").single();if(created.error)throw new Error(created.error.message);memberId=created.data.id;}await admin.from("member_roles").upsert({project_member_id:memberId,role_id:role.id},{onConflict:"project_member_id,role_id"});await admin.from("notifications").insert({user_id:userId,project_id:projectId,type:"project_added",title:"You were added to a project",body:`You now have ${roleName} access.`});await admin.from("platform_events").insert({user_id:actor.id,project_id:projectId,event_name:"member_added",category:"projects",entity_type:"profile",entity_id:userId,metadata:{role:roleName}});}revalidatePath("/admin/users");revalidatePath("/admin/projects");}

export async function removeManagedMember(fd:FormData){const actor=await requireControlRoomAdmin();const admin=createAdminClient();const memberId=read(fd,"member_id");const {data:member}=await admin.from("project_members").select("id,project_id,user_id").eq("id",memberId).single();if(!member)throw new Error("Membership not found.");await admin.from("project_members").update({status:"removed"}).eq("id",memberId);await admin.from("platform_events").insert({user_id:actor.id,project_id:member.project_id,event_name:"member_removed",category:"admin",entity_type:"profile",entity_id:member.user_id});revalidatePath("/admin/users");revalidatePath("/admin/projects");}

export async function restoreManagedMember(fd:FormData){const actor=await requireControlRoomAdmin();const admin=createAdminClient();const memberId=read(fd,"member_id");const {data:member}=await admin.from("project_members").select("id,project_id,user_id,status").eq("id",memberId).single();if(!member)throw new Error("Membership not found.");const {error}=await admin.from("project_members").update({status:"active"}).eq("id",memberId);if(error)throw new Error(error.message);await admin.from("notifications").insert({user_id:member.user_id,project_id:member.project_id,type:"project_access_restored",title:"Your project access was restored",body:"You can enter this project again with your existing role."});await admin.from("platform_events").insert({user_id:actor.id,project_id:member.project_id,event_name:"member_restored",category:"admin",entity_type:"profile",entity_id:member.user_id});revalidatePath("/admin/users");revalidatePath(`/admin/users/${member.user_id}`);revalidatePath("/admin/projects");}

const creatorTypeOptions=new Set(["Artist","Producer","Songwriter","Composer","Engineer","A&R","Manager","Studio Owner","Videographer","Photographer","Designer","Visual Creative","Content","Media","Session Musician","Other Creative"]);
export async function updateManagedCreatorProfile(fd:FormData){
  const actor=await requireControlRoomPermission("people");
  const admin=createAdminClient();
  const userId=read(fd,"user_id");
  const category=read(fd,"account_kind");
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)||!["fan","creative"].includes(category))throw Error("Choose a valid account and category.");
  const selected=Array.from(new Set(fd.getAll("creator_types").map(String).filter(type=>creatorTypeOptions.has(type))));
  if(category==="creative"&&selected.length===0)throw Error("Choose at least one creative discipline, or select Fan.");
  const creatorTypes=category==="fan"?["Fan"]:selected;
  const speciality=read(fd,"other_creative_type").replace(/\s+/g," ").slice(0,80);
  if(category==="creative"&&selected.includes("Other Creative")&&speciality.length<2)throw Error("Specify what kind of creative this person is.");
  const {data:existing,error:readError}=await admin.from("profiles").select("id,creator_types,skills_genres,epk_tagline,interview_title,interview_url,social_links,streaming_links,profile_visibility,public_slug,achievements").eq("id",userId).maybeSingle();
  if(readError||!existing)throw Error("Account not found.");
  const link=(name:string)=>{
    const v=read(fd,name);
    if(!v)return "";
    try{const url=new URL(v);if(!["https:","http:"].includes(url.protocol)||url.username||url.password||v.length>2000)throw Error();return url.href;}
    catch{throw Error("Use a valid http or https link for "+name.replaceAll("_"," ")+".");}
  };
  const list=(name:string,separator:string,max:number)=>Array.from(new Set(read(fd,name).split(separator).map(v=>v.trim()).filter(Boolean))).slice(0,max);
  const songs=Array.from({length:5},(_,index)=>({title:read(fd,`song_${index+1}_title`).slice(0,140),url:link(`song_${index+1}_url`)})).filter(song=>song.title);
  const genres=fd.has("skills_genres")?list("skills_genres",",",20):existing.skills_genres||[];
  if(category==="creative"&&selected.includes("Other Creative")&&!genres.includes(speciality))genres.push(speciality);
  const visibility=read(fd,"profile_visibility");
  if(fd.has("profile_visibility")&&!["public","project"].includes(visibility))throw Error("Select a valid profile visibility.");
  const mergeLink=(current:unknown,url:string)=>{const next=current&&typeof current==="object"&&!Array.isArray(current)?{...current as Record<string,unknown>}:{};if(url)next.primary=url;else delete next.primary;return next;};
  const update={
    full_name:read(fd,"full_name").slice(0,160),stage_name:read(fd,"stage_name").slice(0,160)||null,nickname:read(fd,"nickname").slice(0,160)||null,
    bio:read(fd,"bio").slice(0,12000)||null,epk_tagline:fd.has("epk_tagline")?read(fd,"epk_tagline").slice(0,240)||null:existing.epk_tagline,
    location:read(fd,"location").slice(0,160)||null,creator_types:creatorTypes,skills_genres:genres,
    social_links:mergeLink(existing.social_links,link("social_url")),
    streaming_links:mergeLink(existing.streaming_links,link("streaming_url")),
    top_songs:songs,interview_title:fd.has("interview_title")?read(fd,"interview_title").slice(0,200)||null:existing.interview_title,
    interview_url:fd.has("interview_url")?link("interview_url")||null:existing.interview_url,
    ...(fd.has("profile_visibility")?{profile_visibility:visibility}:{}),
    achievements:existing.achievements||[],
    updated_at:new Date().toISOString()
  };
  if(!update.full_name)throw Error("Full name is required.");
  const {data:changed,error}=await admin.from("profiles").update(update).eq("id",userId).select("id").maybeSingle();
  if(error||!changed)throw Error(error?.code==="23505"?"That public name is already registered. Choose another.":"Account not updated. Please retry.");
  const {error:auditError}=await admin.from("platform_events").insert({user_id:actor.id,event_name:"account_category_updated",category:"admin",entity_type:"profile",entity_id:userId,metadata:{previous:existing.creator_types,current:creatorTypes,creative_speciality:speciality||null,epk_updated:true,visibility:visibility||existing.profile_visibility}});
  if(auditError)console.error("Admin profile saved; audit needs review",userId);
  refreshManagedProfile(userId,existing.public_slug);
}
export async function saveManagedCreatorProfile(fd:FormData){
  try{await updateManagedCreatorProfile(fd);return {ok:true,message:"Artist profile saved."};}
  catch(error){if(error instanceof Error&&("digest" in error))throw error;return {ok:false,message:error instanceof Error?error.message:"Profile could not be saved."};}
}
export async function updateEnquiryStatus(fd:FormData){const actor=await requireControlRoomAdmin();const admin=createAdminClient();const enquiryId=read(fd,"enquiry_id");const status=read(fd,"status");if(!["new","reviewing","responded","closed"].includes(status))throw new Error("Choose a valid enquiry status.");const {error}=await admin.from("public_enquiries").update({status,updated_at:new Date().toISOString()}).eq("id",enquiryId);if(error)throw new Error(error.message);await admin.from("platform_events").insert({user_id:actor.id,event_name:"enquiry_status_updated",category:"enquiries",entity_type:"public_enquiry",entity_id:enquiryId,metadata:{status}});revalidatePath("/admin/enquiries");}

const musicCreditRoles=new Set(["artist","featured_artist","producer","co_producer","songwriter","composer","engineer","mix_engineer","mastering_engineer","vocalist","instrumentalist","a&r","manager","visual_creative","other"]);

async function managedMusicRecord(entityType:string,entityId:string){const admin=createAdminClient();if(!["beat","track"].includes(entityType))throw new Error("Choose a valid music record.");const table=entityType==="beat"?"beats":"tracks";const {data,error}=await admin.from(table).select("id,project_id").eq("id",entityId).maybeSingle();if(error)throw new Error(error.message);if(!data)throw new Error("That music record no longer exists.");return{admin,record:data,table};}

function refreshMusicCatalog(){revalidatePath("/admin/operations");revalidatePath("/beats");revalidatePath("/tracks");revalidatePath("/workspace");}

export async function updateAdminMusicMetadata(fd:FormData){
  const actor=await requireControlRoomAdmin();const entityType=read(fd,"entity_type");const entityId=read(fd,"entity_id");const{admin,record,table}=await managedMusicRecord(entityType,entityId);
  const status=read(fd,"status");
  const update:Record<string,unknown>={updated_at:new Date().toISOString()};
  if(entityType==="beat"){
    Object.assign(update,{title:read(fd,"title")||null,beat_code:read(fd,"code")||null,producer_name:read(fd,"producer_name")||null,status:status||"available",bpm:read(fd,"bpm")?Number(read(fd,"bpm")):null,musical_key:read(fd,"musical_key")||null,description:read(fd,"description")||null,genre_tags:read(fd,"genre_tags").split(",").map(item=>item.trim()).filter(Boolean),mood_tags:read(fd,"mood_tags").split(",").map(item=>item.trim()).filter(Boolean),artist_capacity:read(fd,"artist_capacity")?Number(read(fd,"artist_capacity")):null,source_type:read(fd,"source_type")||"manual",external_url:read(fd,"external_url")||null});
  }else{
    Object.assign(update,{working_title:read(fd,"title")||null,track_code:read(fd,"code")||null,status:status||"in_development",development_status:status||"in_development",beat_id:read(fd,"beat_id")||null});
  }
  const{error}=await admin.from(table).update(update).eq("id",entityId);if(error)throw new Error(error.message);
  await admin.from("platform_events").insert({user_id:actor.id,project_id:record.project_id,event_name:`${entityType}_metadata_updated`,category:"admin",entity_type:entityType,entity_id:entityId});refreshMusicCatalog();return{message:"Metadata updated."};
}

export async function prepareAdminArtworkUpload(fd:FormData){await requireControlRoomAdmin();const entityType=read(fd,"entity_type");const entityId=read(fd,"entity_id");const fileName=read(fd,"file_name");const mimeType=read(fd,"file_type");const fileSize=Number(read(fd,"file_size"));const{admin,record}=await managedMusicRecord(entityType,entityId);if(!fileName||!["image/jpeg","image/png","image/webp"].includes(mimeType)||!Number.isFinite(fileSize)||fileSize<=0)throw new Error("Choose a valid JPG, PNG or WebP image.");if(fileSize>12*1024*1024)throw new Error("Artwork must be smaller than 12 MB.");const extension=fileName.split(".").pop()?.toLowerCase()||"jpg";const storageKey=`${record.project_id}/${entityType}s/${entityId}/${crypto.randomUUID()}.${extension}`;const{data,error}=await admin.storage.from(MUSIC_IMAGE_BUCKET).createSignedUploadUrl(storageKey);if(error||!data)throw new Error(error?.message||"Supabase could not prepare the artwork upload.");return{storageKey,token:data.token};}

export async function saveAdminArtwork(fd:FormData){const actor=await requireControlRoomAdmin();const entityType=read(fd,"entity_type");const entityId=read(fd,"entity_id");const storageKey=read(fd,"storage_key");if(!storageKey)throw new Error("The artwork transfer is incomplete.");const{admin,record,table}=await managedMusicRecord(entityType,entityId);const{data:files,error:listError}=await admin.storage.from(MUSIC_IMAGE_BUCKET).list(storageKey.slice(0,storageKey.lastIndexOf("/")),{search:storageKey.split("/").pop()});if(listError||!files?.length)throw new Error("The uploaded artwork could not be verified.");const{error}=await admin.from(table).update({artwork_storage_key:`supabase:${MUSIC_IMAGE_BUCKET}:${storageKey}`,artwork_url:null,updated_at:new Date().toISOString()}).eq("id",entityId);if(error)throw new Error(error.message);await admin.from("platform_events").insert({user_id:actor.id,project_id:record.project_id,event_name:`${entityType}_artwork_updated`,category:"admin",entity_type:entityType,entity_id:entityId,metadata:{storage_provider:"supabase",storage_key:storageKey}});refreshMusicCatalog();return{message:"Thumbnail updated."};}

export async function replaceAdminMusicCredits(fd:FormData){const actor=await requireControlRoomAdmin();const entityType=read(fd,"entity_type");const entityId=read(fd,"entity_id");const{admin,record}=await managedMusicRecord(entityType,entityId);const ids=fd.getAll("credit_user_id").map(String);const roles=fd.getAll("credit_role").map(String);const credits=ids.map((userId,index)=>({user_id:userId.trim(),contribution_role:(roles[index]||"other").trim().toLowerCase()})).filter(item=>item.user_id&&musicCreditRoles.has(item.contribution_role));const unique=Array.from(new Map(credits.map(item=>[`${item.user_id}:${item.contribution_role}`,item])).values());if(unique.length){const{data:members,error:membersError}=await admin.from("project_members").select("user_id").eq("project_id",record.project_id).eq("status","active").in("user_id",Array.from(new Set(unique.map(item=>item.user_id))));if(membersError)throw new Error(membersError.message);const active=new Set((members||[]).map(item=>item.user_id));if(unique.some(item=>!active.has(item.user_id)))throw new Error("Every credited person must be an active project member.");}const table=entityType==="beat"?"beat_contributors":"track_contributors";const foreignKey=entityType==="beat"?"beat_id":"track_id";const{error:deleteError}=await admin.from(table).delete().eq(foreignKey,entityId);if(deleteError)throw new Error(deleteError.message);if(unique.length){const{error:insertError}=await admin.from(table).insert(unique.map(item=>({[foreignKey]:entityId,user_id:item.user_id,contribution_role:item.contribution_role,approved:true})));if(insertError)throw new Error(insertError.message);}await admin.from("platform_events").insert({user_id:actor.id,project_id:record.project_id,event_name:`${entityType}_credits_replaced`,category:"admin",entity_type:entityType,entity_id:entityId,metadata:{credit_count:unique.length}});refreshMusicCatalog();return{message:"Credits updated."};}

export async function deleteAdminMusicRecord(fd:FormData){const actor=await requireControlRoomAdmin();const entityType=read(fd,"entity_type");const entityId=read(fd,"entity_id");if(read(fd,"confirmation")!=="DELETE")throw new Error("Deletion was not confirmed.");const{admin,record,table}=await managedMusicRecord(entityType,entityId);if(entityType==="beat"){const{data:linkedTrack}=await admin.from("tracks").select("id").eq("beat_id",entityId).limit(1).maybeSingle();if(linkedTrack)throw new Error("This beat is linked to a track. Delete that track first.");await Promise.all([admin.from("comments").delete().eq("entity_type","beat").eq("entity_id",entityId),admin.from("beat_claims").delete().eq("beat_id",entityId),admin.from("beat_interest").delete().eq("beat_id",entityId),admin.from("beat_assignments").delete().eq("beat_id",entityId),admin.from("beat_contributors").delete().eq("beat_id",entityId)]);}else{await Promise.all([admin.from("comments").delete().eq("entity_type","track").eq("entity_id",entityId),admin.from("project_assets").delete().eq("entity_type","track").eq("entity_id",entityId)]);}const{error}=await admin.from(table).delete().eq("id",entityId);if(error)throw new Error(error.message);await admin.from("platform_events").insert({user_id:actor.id,project_id:record.project_id,event_name:`${entityType}_deleted`,category:"admin",metadata:{deleted_entity_id:entityId}});refreshMusicCatalog();return{message:`${entityType==="beat"?"Beat":"Track"} deleted.`};}
