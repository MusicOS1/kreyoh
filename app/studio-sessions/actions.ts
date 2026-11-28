"use server";
import { revalidatePath } from "next/cache";
import {redirect} from "next/navigation";
import {validateStudioInvitees,parseStudioTime,notifyStudioInvitees} from "../../lib/studioInvitations";
import {requireSessionParticipation} from "../../lib/sessionAccess";
import {requireStudioScope} from "../../lib/studioScope";
import { getWorkspace, hasAnyRole } from "../../lib/workspace";

const read = (fd: FormData, key: string) => String(fd.get(key) || "").trim();
const manageRoles = ["Super Admin", "Admin", "Project Lead", "A&R", "Manager", "Project Coordinator", "Engineer"];

export async function createSession(fd: FormData) {
  const { admin, user, project, roles } = await getWorkspace();
  if (!project || !hasAnyRole(roles, manageRoles)) throw new Error("Your role cannot create sessions.");
  const participants = Array.from(new Set(fd.getAll("participants").map(String).filter(Boolean)));
  await requireStudioScope(admin,project.id,null,read(fd,"track_id")||null,
    [read(fd,"producer_id"),read(fd,"engineer_id"),read(fd,"ar_id")]);
  const members=await validateStudioInvitees(admin,project.id,participants);
  const start=parseStudioTime(read(fd,"starts_at")),end=read(fd,"ends_at")?parseStudioTime(read(fd,"ends_at")):null;
  if(!start||(read(fd,"ends_at")&&!end))throw new Error("Enter a valid session date and time.");
  if(end&&Date.parse(end)<=Date.parse(start))throw new Error("End time must be after start time.");
  const isBacklog = read(fd, "is_backlog") === "true";
  const { data, error } = await admin.from("studio_sessions").insert({
    project_id: project.id, track_id: read(fd, "track_id") || null,
    starts_at: start, ends_at: end,
    location: read(fd, "location") || null, producer_id: read(fd, "producer_id") || null,
    engineer_id: read(fd, "engineer_id") || null, ar_id: read(fd, "ar_id") || (roles.includes("A&R") ? user.id : null),
    notes: read(fd, "notes") || null, outcomes: read(fd, "outcomes") || null,
    media_source_url: read(fd, "media_source_url") || null, media_notes: read(fd, "media_notes") || null,
    is_backlog: isBacklog, status: isBacklog ? "complete" : "scheduled", created_by: user.id,
  }).select("id").single();
  if (error) throw new Error(error.message);
  const failures:string[]=[];
  if(participants.length){
    const {error:participantError}=await admin.from("session_participants").insert(participants.map(user_id=>({session_id:data.id,user_id})));
    if(participantError)failures.push("Participants could not be saved; invitations were not sent.");
  }
  if(!isBacklog&&!failures.length){
    const assigned=[read(fd,"engineer_id"),read(fd,"producer_id"),read(fd,"ar_id")].filter(Boolean);
    assigned.forEach(id=>members.add(id));
    try{await notifyStudioInvitees(admin,{ids:[...participants,...assigned],members,actorId:user.id,projectId:project.id,sessionId:data.id,start,end,location:read(fd,"location")||null});}catch{failures.push("Invitations could not be sent.");}
  }
  const {error:historyError}=await admin.from("activity_log").insert({project_id:project.id,user_id:user.id,action:isBacklog?"recorded a past studio session":"scheduled a studio session",entity_type:"session",entity_id:data.id});
  if(historyError)failures.push("Session history could not be recorded.");
  revalidatePath("/studio-sessions"); revalidatePath("/workspace");revalidatePath("/notifications");
  redirect("/studio-sessions?created="+encodeURIComponent(data.id)+(failures.length?"&warning="+encodeURIComponent(failures.join(" ")):"")+"#session-"+encodeURIComponent(data.id));
}

export async function updateSession(fd: FormData) {
  const { admin, project, roles, user } = await getWorkspace();
  if (!project || !hasAnyRole(roles, manageRoles)) throw new Error("Your role cannot update sessions.");
  if(!["scheduled","in_session","follow_up_required","complete","cancelled"].includes(read(fd,"status")))throw new Error("Invalid session status.");
  if(!read(fd,"session_id"))throw new Error("Choose a session.");
  await requireStudioScope(admin,project.id,read(fd,"session_id"),null);
  await requireSessionParticipation(admin,project.id,read(fd,"session_id"),user.id,roles);
  const { error } = await admin.from("studio_sessions").update({ status: read(fd, "status"), outcomes: read(fd, "outcomes") || null, media_source_url: read(fd, "media_source_url") || null, media_notes: read(fd, "media_notes") || null, updated_at: new Date().toISOString() }).eq("id", read(fd, "session_id")).eq("project_id", project.id);
  if (error) throw new Error(error.message);
  await admin.from("activity_log").insert({project_id:project.id,user_id:user.id,action:`updated recording session to ${read(fd,"status")}`,entity_type:"session",entity_id:read(fd,"session_id")});
  revalidatePath("/studio-sessions");
}

export async function recordContribution(fd: FormData) {
  const { admin, user, project, membership, roles } = await getWorkspace();
  if (!project || !membership) throw new Error("Project access required.");
  if(!read(fd,"session_id"))throw new Error("Choose a session.");
  await requireStudioScope(admin,project.id,read(fd,"session_id"),read(fd,"track_id")||null);
  await requireSessionParticipation(admin,project.id,read(fd,"session_id"),user.id,roles);
  const description = read(fd, "description");
  if (description.length < 2) throw new Error("Describe what you contributed.");
  const { error } = await admin.from("session_contributions").insert({ session_id: read(fd, "session_id"), project_id: project.id, track_id: read(fd, "track_id") || null, contributor_id: user.id, contribution_type: read(fd, "contribution_type") || "other", description, created_by: user.id });
  if (error) throw new Error(error.message);
  await admin.from("activity_log").insert({ project_id: project.id, user_id: user.id, action: `recorded a ${read(fd, "contribution_type") || "creative"} contribution`, entity_type: "session", entity_id: read(fd, "session_id") });
  revalidatePath("/studio-sessions"); revalidatePath(`/people/${user.id}`);
}

export async function assignSessionAction(fd: FormData) {
  const { admin, user, project, membership, roles } = await getWorkspace();
  if (!project || !membership) throw new Error("Project access required.");
  if(!hasAnyRole(roles,manageRoles))throw new Error("Your role cannot assign session work.");
  const title = read(fd, "title"); const assigneeId = read(fd, "assignee_id");
  if (!title || !assigneeId) throw new Error("Choose a person and describe the action.");
  if(!read(fd,"session_id"))throw new Error("Choose a session.");
  await requireStudioScope(admin,project.id,read(fd,"session_id"),read(fd,"track_id")||null,[assigneeId]);
  await requireSessionParticipation(admin,project.id,read(fd,"session_id"),user.id,roles);
  const { data: active } = await admin.from("project_members").select("user_id").eq("project_id", project.id).eq("user_id", assigneeId).eq("status", "active").maybeSingle();
  if (!active) throw new Error("That person is not an active project member.");
  const { data: task, error } = await admin.from("project_tasks").insert({ project_id: project.id, session_id: read(fd, "session_id"), track_id: read(fd, "track_id") || null, title, description: read(fd, "description") || null, assignee_id: assigneeId, created_by: user.id, due_date: read(fd, "due_date") || null }).select("id").single();
  if (error) throw new Error(error.message);
  await admin.from("notifications").insert({ user_id: assigneeId, project_id: project.id, type: "task_assigned", title: "New studio action assigned", body: title, entity_type: "task", entity_id: task.id });
  revalidatePath("/studio-sessions"); revalidatePath("/tasks");
}
