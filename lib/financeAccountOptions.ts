import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
import {readAllRows} from "./recordReads";
export async function financeAccountOptions(admin:SupabaseClient,projectId?:string){
 const result=await readAllRows(()=>{let q=admin.from("project_membership_accounts").select("id,project_id,member_code,profiles!project_membership_accounts_member_user_id_fkey(stage_name,full_name)").eq("status","active");if(projectId)q=q.eq("project_id",projectId);return q.order("id");});
 if(result.error)throw new Error("Membership accounts could not be loaded.");
 return (result.data||[]).map((a:any)=>{const p=Array.isArray(a.profiles)?a.profiles[0]:a.profiles;return{id:a.id,project_id:a.project_id,name:(p?.stage_name||p?.full_name||a.member_code)+" · "+a.member_code};});
}
