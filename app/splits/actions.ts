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
  if (!["save", "send", "confirm", "request_change"].includes(operation)) return { error: "Choose a valid split action." };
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
  return { success: operation === "save" ? "Draft saved. All contributors must review this revised proposal." : operation === "send" ? "Proposal sent to contributors." : operation === "confirm" ? "Your share is confirmed." : "Change requested. The proposal is back in draft for review." };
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
