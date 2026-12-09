"use server";

import { revalidatePath } from "next/cache";
import { getWorkspace,hasAnyRole } from "../../lib/workspace";
import {trackCreditRoles,creditManageRoles} from "../../lib/trackCreditRoles";

export type SplitActionState = { error?: string; success?: string };
export async function updateSplitPlan(_previous: SplitActionState, fd: FormData): Promise<SplitActionState> {
  const { admin, user, activeProjects } = await getWorkspace();
  const read = (key: string) => String(fd.get(key) || "").trim();
  const projectId = read("project_id"), trackId = read("track_id"), operation = read("operation");
  if (!activeProjects.some((project: any) => project.id === projectId)) return { error: "Active project access required." };
  if (!["save", "send", "confirm", "request_change", "confirm_external"].includes(operation)) return { error: "Choose a valid split action." };
  let rows: unknown = [];
  try { rows = JSON.parse(read("rows") || "[]"); } catch { return { error: "The allocation list could not be read." }; }
  const version = Number(read("version"));
  if (!Number.isInteger(version) || version < 0) return { error: "Refresh the page to load the latest proposal." };
  const { error } = await admin.rpc("manage_split_plan", {
    p_actor: user.id, p_project: projectId, p_track: trackId, p_operation: operation,
    p_version: version, p_rows: rows, p_split: read("split_id") || null, p_reason: read("reason") || null,
  });
  if (error) {
    console.error("Split workflow failed", error.code);
    const message = error.code === "P0001" ? error.message : error.code === "PGRST202"
      ? "Split updates need a database upgrade. Please contact the project administrator."
      : "The update could not be saved. Your proposal has not been changed. Please retry or contact support.";
    return { error: message };
  }
  for (const path of ["/splits", "/home", "/member-dashboard", "/inbox", "/notifications", `/track-records/${trackId}`]) revalidatePath(path);
  return { success: operation === "save" ? "Draft saved. All contributors must review this revised proposal." : operation === "send" ? "Proposal sent to contributors." : operation === "confirm" ? "Your share is confirmed." : operation === "confirm_external" ? "External consent recorded." : "Change requested. The proposal is back in draft for review." };
}

export async function saveTrackCredit(fd:FormData){
 const {admin,user,project,membership,roles}=await getWorkspace();
 const read=(key:string)=>String(fd.get(key)||"").trim();
 const projectId=read("project_id"),trackId=read("track_id"),creditId=read("credit_id"),person=read("user_id"),role=read("contribution_role");
 const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
 if(!project||!membership||project.id!==projectId||!hasAnyRole(roles,creditManageRoles))return {error:"You need project leadership access to edit credits."};
 if(![trackId,person,...(creditId?[creditId]:[])].every(id=>uuid.test(id))||!trackCreditRoles.some(r=>r===role))return {error:"Choose a valid contributor and role."};
 const [track,member]=await Promise.all([
  admin.from("tracks").select("id").eq("id",trackId).eq("project_id",projectId).maybeSingle(),
  admin.from("project_members").select("user_id").eq("project_id",projectId).eq("user_id",person).eq("status","active").maybeSingle()
 ]);
 if(track.error||!track.data||member.error||!member.data)return {error:"Choose a song and active contributor from this project."};
 const existing=await admin.from("track_contributors").select("id,user_id,contribution_role,approved").eq("track_id",trackId);
 if(existing.error)return {error:"Credits could not be verified. Try again."};
 const current=(existing.data||[]).find(row=>row.id===creditId);
 if(creditId&&!current)return {error:"This credit is not part of the selected song."};
 if((existing.data||[]).some(row=>row.id!==creditId&&row.user_id===person&&row.contribution_role===role))return {error:"This contributor already has that credit."};
 const changed=!current||current.user_id!==person||current.contribution_role!==role;
 if(changed){
  const result=current
   ?await admin.from("track_contributors").update({user_id:person,contribution_role:role,approved:false}).eq("id",creditId).eq("track_id",trackId).select("id").maybeSingle()
   :await admin.from("track_contributors").insert({track_id:trackId,user_id:person,contribution_role:role,approved:false}).select("id").single();
  if(result.error||!result.data)return {error:"Credit could not be saved. Your other credits and splits have not been changed."};
  await admin.from("platform_events").insert({user_id:user.id,project_id:projectId,event_name:current?"track_credit_edited":"track_credit_added",category:"rights",entity_type:"track",entity_id:trackId,metadata:{credit_id:result.data.id}});
 }
 const snapshot=await admin.from("track_contributors").select("id,user_id,contribution_role,approved,profiles(full_name,stage_name,nickname)").eq("track_id",trackId).order("id");
 revalidatePath("/splits");revalidatePath("/production");revalidatePath("/tracks");revalidatePath("/professional-record");revalidatePath("/track-records/"+trackId);
 return snapshot.error?{success:"Credit saved. Reload this song to see the current credits."}:{success:changed?"Credit saved. Verification is pending.":"Credit unchanged.",credits:snapshot.data||[]};
}

export async function saveExternalTrackCredit(fd:FormData){
 const {admin,user,project,membership,roles}=await getWorkspace();
 const read=(key:string)=>String(fd.get(key)||"").trim();
 const projectId=read("project_id"),trackId=read("track_id"),creditId=read("credit_id"),profileId=read("profile_id"),role=read("contribution_role"),contact=read("contact"),evidence=read("evidence_reference");
 const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
 if(!project||!membership||project.id!==projectId||!hasAnyRole(roles,creditManageRoles))return {error:"Project leadership access required."};
 if(!uuid.test(trackId)||(creditId&&!uuid.test(creditId))||(profileId&&!uuid.test(profileId))||!trackCreditRoles.some(r=>r===role)||contact.length>180||evidence.length>2000)return {error:"Check the contributor details."};
 const track=await admin.from("tracks").select("id").eq("id",trackId).eq("project_id",projectId).maybeSingle();
 if(track.error||!track.data)return {error:"Song not found in this project."};
 let name=read("credited_name");
 if(profileId){
  const [profile,member]=await Promise.all([
   admin.from("profiles").select("id,public_name,stage_name,account_status").contains("creator_types",["Artist"]).eq("id",profileId).maybeSingle(),
   admin.from("project_members").select("user_id").eq("project_id",projectId).eq("user_id",profileId).eq("status","active").maybeSingle()
  ]);
  if(profile.error||member.error||!profile.data||profile.data.account_status!=="active")return {error:"Choose an active registered artist."};
  if(member.data)return {error:"This artist is a project member. Use the registered project-member option."};
  name=profile.data.public_name?.trim()||profile.data.stage_name?.trim()||"";
 }
 if(!name||name.length>100)return {error:"Enter the credited name (up to 100 characters)."};
 const prior=creditId?await admin.from("external_track_credits").select("id,profile_id,credited_name,contribution_role,approved,evidence_reference").eq("id",creditId).eq("track_id",trackId).maybeSingle():{data:null,error:null};
 if(prior.error||(creditId&&!prior.data))return {error:"Credit not found on this song."};
 const changed=!prior.data||prior.data.profile_id!==(profileId||null)||prior.data.credited_name!==name||prior.data.contribution_role!==role;
 // Evidence is recorded explicitly. Never mark a changed credit verified using old evidence.
 const verify=read("verify")==="yes";
 if(verify&&(changed&&creditId||evidence.length<10))return {error:"Save the credit first, then record independent verification evidence."};
 const approved=verify||(!changed&&Boolean(prior.data?.approved));
 const payload={track_id:trackId,profile_id:profileId||null,credited_name:name,contribution_role:role,contact:contact||null,approved,evidence_reference:verify?evidence:approved?prior.data?.evidence_reference||null:null,updated_by:user.id,updated_at:new Date().toISOString()};
 const result=creditId?await admin.from("external_track_credits").update(payload).eq("id",creditId).eq("track_id",trackId).select("id").maybeSingle():await admin.from("external_track_credits").insert({...payload,created_by:user.id}).select("id").single();
 if(result.error||!result.data)return {error:result.error?.code==="23505"?"This name and role are already credited.":result.error?.code==="P0001"?"Revise the split proposal before changing the identity of an allocated rights holder.":"Could not save the external credit."};
 await admin.from("platform_events").insert({user_id:user.id,project_id:projectId,event_name:verify?"external_credit_verified":creditId?"external_credit_edited":"external_credit_added",category:"rights",entity_type:"track",entity_id:trackId,metadata:{credit_id:result.data.id}});
 const snapshot=await admin.from("external_track_credits").select("id,profile_id,credited_name,contribution_role,approved,contact,evidence_reference").eq("track_id",trackId).order("credited_name");
 for(const path of ["/splits","/production","/tracks","/track-records/"+trackId])revalidatePath(path);
 return snapshot.error?{success:"Saved. Reload this song to see the current credits."}:{success:verify?"Evidence recorded. Credit verified.":"External credit saved.",external:snapshot.data||[]};
}
