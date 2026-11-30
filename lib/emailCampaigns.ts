import "server-only";
import {createAdminClient} from "./supabase/admin";
export const SENDER="FACKTS Music <info@facktsafrica.co.ke>";
export const REPLY_TO="facktsafrica@gmail.com";
export const EMAIL_ORIGIN="https://music.facktsafrica.co.ke";
export const campaignEnabled=()=>process.env.VERCEL_ENV==="production" && process.env.EMAIL_CAMPAIGNS_ENABLED==="true" && Boolean(process.env.RESEND_API_KEY);
export const validEmail=(s:string)=>/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(s);
export const normalizeEmail=(s:string)=>s.trim().toLowerCase();
export async function campaignDirectory(){
 const admin=createAdminClient();
 const [profiles,prefs]=await Promise.all([
  admin.from("profiles").select("id,full_name,stage_name,email,creator_types,account_status").order("id").range(0,999),
  admin.from("email_campaign_preferences").select("user_id,email,opted_in,unsubscribe_token").range(0,999)
 ]);
 if(profiles.error) throw new Error("Account directory unavailable.");
 const byId=new Map((prefs.data||[]).map(p=>[p.user_id,p]));
 const suppressedEmails=new Set((prefs.data||[]).filter(p=>p.opted_in===false).map(p=>normalizeEmail(p.email)));
 const people=(profiles.data||[]).map(p=>{
  const email=normalizeEmail(String(p.email||""));const pref=byId.get(p.id);
  const eligibilityReason=!validEmail(email)?"Missing or invalid email":p.account_status!=="active"?"Account not active":prefs.error?"Email permissions not configured":suppressedEmails.has(email)?"Opted out of campaign emails":!pref||pref.opted_in===null?"Email permission not recorded":normalizeEmail(pref.email)!==email?"Email permission needs reconfirmation":!pref.opted_in?"Opted out of campaign emails":!pref.unsubscribe_token?"Email permission setup incomplete":"Ready to email";
  const feedbackReason=!validEmail(email)?"Missing or invalid email":p.account_status!=="active"?"Account not active":prefs.error?"Email permissions not configured":suppressedEmails.has(email)||pref?.opted_in===false?"Opted out of campaign emails":pref&&normalizeEmail(pref.email)!==email?"Email permission needs reconfirmation":"Ready for platform feedback";
  return {feedbackEligible:feedbackReason==="Ready for platform feedback",feedbackReason,id:String(p.id),name:String(p.stage_name||p.full_name||"Member"),email,types:Array.isArray(p.creator_types)?p.creator_types as string[]:[],eligible:eligibilityReason==="Ready to email",eligibilityReason,token:pref?.unsubscribe_token as string|undefined};
 });
 return {people,ready:!prefs.error};
}
