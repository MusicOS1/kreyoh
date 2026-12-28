import "server-only";
import {createAdminClient} from "./supabase/admin";
import {isPurposeAllowedForPaymentMode,isolatedFinancePreview} from "./paystackPaymentPolicy";
export const supportUuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function supportCheckoutEnabled(kind:"artist"|"release"){
 const mode=process.env.PAYSTACK_MODE==="live"?"live":"test";
 return process.env.PAYSTACK_PAYMENTS_ENABLED==="true"&&(mode!=="live"||process.env.PAYSTACK_LIVE_ENABLED==="true")&&
 (process.env.VERCEL_ENV!=="preview"||isolatedFinancePreview())&&isPurposeAllowedForPaymentMode(kind+"_support",mode);
}
export async function getSupportTarget(kind:"artist"|"release",id:string){
 if(!supportUuid.test(id)||!supportCheckoutEnabled(kind))return null;
 const admin=createAdminClient();
 const {data,error}=await admin.from("fan_support_targets").select("kind,target_id,project_id,label,terms,created_by").eq("kind",kind).eq("target_id",id).eq("enabled",true).maybeSingle();
 if(error||!data)return null;
 const {data:project,error:projectError}=await admin.from("projects").select("id,status").eq("id",data.project_id).eq("status","active").maybeSingle();
 if(projectError||!project)return null;
 const visible=kind==="artist"?await admin.from("profiles").select("id").eq("id",id).eq("profile_visibility","public").eq("account_status","active").maybeSingle():await admin.from("music_weekly_chart").select("id").eq("id",id).maybeSingle();
 if(visible.error||!visible.data)return null;
 return data;
}
