import "server-only";
import {PUBLIC_SUPPORT_TERMS} from "./publicPaymentPurposes";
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
 const visible=kind==="artist"?await admin.from("profiles").select("id,stage_name,nickname").eq("id",id).eq("profile_visibility","public").eq("account_status","active").maybeSingle():await admin.from("music_weekly_chart").select("id,title,artist_name").eq("id",id).lte("release_at",new Date().toISOString()).maybeSingle();
 if(visible.error||!visible.data)return null;
 const {data,error}=await admin.from("fan_support_targets").select("kind,target_id,project_id,label,terms,enabled").eq("kind",kind).eq("target_id",id).maybeSingle();
 if(error)return null;
 if(data){
  if(!data.enabled)return null; // Explicit pause is still respected, never require an initial approval.
  const {data:project,error:projectError}=await admin.from("projects").select("id,status").eq("id",data.project_id).eq("status","active").maybeSingle();
  if(projectError)return null;
  if(project)return {target_id:id,project_id:String(data.project_id),label:String(data.label),terms:String(data.terms)};
 }
 const v=visible.data as {stage_name?:string;nickname?:string;title?:string;artist_name?:string};
 const label=(kind==="artist"?(v.stage_name||v.nickname||"Artist"):(v.title||"Release")+" — "+(v.artist_name||"Artist")).slice(0,160);
 return {target_id:id,project_id:null,label,terms:PUBLIC_SUPPORT_TERMS};
}
