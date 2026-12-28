"use server";
import {revalidatePath} from "next/cache";
import {requireControlRoomPermission} from "../../../../lib/controlRoom";
import {createAdminClient} from "../../../../lib/supabase/admin";
import {financeWritesEnabled} from "../../../../lib/financeBackoffice";
import {supportUuid} from "../../../../lib/fanSupportTargets";
const read=(fd:FormData,k:string)=>String(fd.get(k)||"").trim();
export async function configureSupportTarget(fd:FormData){
 const actor=await requireControlRoomPermission("finance");
 if(!financeWritesEnabled())throw new Error("Finance writes are disabled in this environment.");
 const kind=read(fd,"kind"),target=read(fd,"target_id"),project=read(fd,"project_id"),terms=read(fd,"terms");
 if(!["artist","release"].includes(kind)||!supportUuid.test(target)||!supportUuid.test(project)||terms.length<10||terms.length>1000||read(fd,"approved")!=="yes")throw new Error("Choose a verified beneficiary, project and approved support terms.");
 const admin=createAdminClient();
 const {data:p,error:e}=await admin.from("projects").select("id").eq("id",project).eq("status","active").maybeSingle();
 if(e||!p)throw new Error("Active receiving project required.");
 const result=kind==="artist"?await admin.from("profiles").select("id,stage_name,nickname").eq("id",target).eq("profile_visibility","public").eq("account_status","active").maybeSingle():
 await admin.from("music_weekly_chart").select("id,title,artist_name").eq("id",target).maybeSingle();
 if(result.error||!result.data)throw new Error("Public artist or release not found.");
 const row=result.data as {stage_name?:string;nickname?:string;title?:string;artist_name?:string};
 const label=(kind==="artist"?(row.stage_name||row.nickname||"Artist"):(row.title||"Release")+" — "+(row.artist_name||"Artist")).slice(0,160);
 const {error}=await admin.from("fan_support_targets").upsert({kind,target_id:target,project_id:project,label,terms,created_by:actor.id,enabled:true,updated_at:new Date().toISOString()},{onConflict:"kind,target_id"});
 if(error)throw new Error("Support routing could not be saved.");
 revalidatePath("/finance-office/fan-payments");revalidatePath("/creators/[userId]","page");revalidatePath("/billboard/[releaseId]","page");
}
export async function disableSupportTarget(fd:FormData){
 await requireControlRoomPermission("finance");
 if(!financeWritesEnabled())throw new Error("Finance writes are disabled.");
 const kind=read(fd,"kind"),target=read(fd,"target_id");
 if(!["artist","release"].includes(kind)||!supportUuid.test(target))throw new Error("Invalid target.");
 const {error}=await createAdminClient().from("fan_support_targets").update({enabled:false,updated_at:new Date().toISOString()}).eq("kind",kind).eq("target_id",target);
 if(error)throw new Error("Could not disable support.");
 revalidatePath("/finance-office/fan-payments");revalidatePath("/creators/[userId]","page");revalidatePath("/billboard/[releaseId]","page");
}
