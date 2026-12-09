import { redirect } from "next/navigation";
import {cache} from "react";
import {verifiedSession} from "./verifiedSession";
import { createAdminClient } from "./supabase/admin";

// Platform authority comes exclusively from explicit, active platform grants.
// A music-project role must never appoint a Control Room administrator.
// Request-local authorization snapshot, shared by layout and page only.
const activeGrant=cache(async(userId:string)=>{const {data,error}=await createAdminClient().from("control_room_admins").select("active,permissions").eq("user_id",userId).maybeSingle();return !error&&data?.active===true&&Array.isArray(data.permissions)?data.permissions.filter((value:unknown)=>typeof value==="string") as ControlRoomPermission[]:[];});
export async function isSuperAdmin(userId:string){return (await activeGrant(userId)).includes("all");}
export async function isControlRoomUser(userId:string){return (await activeGrant(userId)).length>0;}
export const getControlRoomAccess=cache(async()=>{const {data:{user},error}=await verifiedSession();if(error||!user)return {user:null,authorised:false};return {user,authorised:await isControlRoomUser(user.id)};});

export async function requireControlRoomAdmin() {
  const access = await getControlRoomAccess();
  if (!access.user) redirect("/admin/login");
  if (!access.authorised) redirect("/admin/access-unavailable");
  return access.user;
}

export type ControlRoomPermission =
  | "all"
  | "people"
  | "projects"
  | "music"
  | "tasks"
  | "sessions"
  | "documents"
  | "commercial"
  | "finance"
  | "enquiries"
  | "intelligence"
  | "reports"
  | "system"
  | "admins";

export async function getControlRoomPermissions(
  userId: string,
): Promise<ControlRoomPermission[]> {
  return activeGrant(userId);
}

export async function hasControlRoomPermission(
  userId: string,
  permission: ControlRoomPermission,
) {
  const permissions = await getControlRoomPermissions(userId);
  return permissions.includes("all") || permissions.includes(permission);
}

export async function requireControlRoomPermission(
  permission: ControlRoomPermission,
) {
  const user = await requireControlRoomAdmin();
  const permissions = await getControlRoomPermissions(user.id);
  if (!permissions.includes("all") && !permissions.includes(permission)) {
    throw new Error("Your Control Room access does not include this permission.");
  }
  return user;
}

export async function requireSuperAdmin() {
  const user = await requireControlRoomAdmin();
  if (!(await isSuperAdmin(user.id))) {
    throw new Error("Only the Super Admin can change administrator permissions.");
  }
  return user;
}
