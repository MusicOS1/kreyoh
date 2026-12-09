import type {SupabaseClient} from "@supabase/supabase-js";
import {readAllRows} from "./recordReads";
type Option={id:string;name:string};
export async function studioArtistOptions(admin:SupabaseClient,members:Option[]):Promise<Option[]>{
 const result=await readAllRows(()=>admin.from("profiles").select("id,public_name,stage_name").contains("creator_types",["Artist"]).eq("account_status","active").order("id"));
 if(result.error)throw new Error("Registered artists could not be loaded. Please retry.");
 const options=new Map(members.map(m=>[m.id,m]));
 for(const row of result.data||[]){
  const name=row.public_name?.trim()||row.stage_name?.trim();
  if(name&&!options.has(row.id))options.set(row.id,{id:row.id,name});
 }
 return [...options.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export async function validateStudioInvitees(admin:SupabaseClient,projectId:string,ids:string[]){
 if(ids.length>200||ids.some(id=>!(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i).test(id)))throw new Error("Choose up to 200 valid participants.");
 const members=new Set<string>();
 if(!ids.length)return members;
 const [m,a]=await Promise.all([
  admin.from("project_members").select("user_id").eq("project_id",projectId).eq("status","active").in("user_id",ids),
  admin.from("profiles").select("id,public_name,stage_name").contains("creator_types",["Artist"]).eq("account_status","active").in("id",ids)
 ]);
 if(m.error||a.error)throw new Error("Participants could not be verified.");
 for(const row of m.data||[])members.add(row.user_id);
 const registered=new Set((a.data||[]).filter(row=>row.public_name?.trim()||row.stage_name?.trim()).map(row=>row.id));
 if(ids.some(id=>!members.has(id)&&!registered.has(id)))throw new Error("Choose registered artists or active project members.");
 return members;
}
export function parseStudioTime(value:string):string|null{
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return null;
 const parsed=new Date(value+":00+03:00");
 if(!Number.isFinite(parsed.getTime())||new Date(parsed.getTime()+10800000).toISOString().slice(0,16)!==value)return null;
 return parsed.toISOString();
}
export function studioTimeLabel(value:string){
 return new Date(value).toLocaleString("en-KE",{timeZone:"Africa/Nairobi",dateStyle:"medium",timeStyle:"short"})+" EAT";
}
export function studioInviteText(start:string,end:string|null,location:string|null){
 return "You're invited to a FACKTS Music studio session.\nStart: "+studioTimeLabel(start)+(end?"\nEnd: "+studioTimeLabel(end):"")+(location?"\nLocation: "+location:"")+"\nPlease confirm attendance with the organiser.";
}
export async function notifyStudioInvitees(admin:SupabaseClient,opts:{ids:string[];members:Set<string>;actorId:string;projectId:string;sessionId:string;start:string;end:string|null;location:string|null}){
 const rows=[...new Set(opts.ids)].filter(id=>id&&id!==opts.actorId).map(user_id=>{
  const member=opts.members.has(user_id);
  return {user_id,project_id:member?opts.projectId:null,type:member?"session_scheduled":"session_guest_invitation",title:"Studio session invitation",body:studioInviteText(opts.start,opts.end,opts.location),entity_type:member?"session":"session_guest",entity_id:opts.sessionId};
 });
 if(!rows.length)return;
 const {error}=await admin.from("notifications").insert(rows);
 if(error)throw new Error("Invitations could not be sent.");
}
