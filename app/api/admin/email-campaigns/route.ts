import {requireSuperAdmin} from "../../../../lib/controlRoom";
import {createAdminClient} from "../../../../lib/supabase/admin";
import {campaignDirectory,campaignEnabled,SENDER,REPLY_TO,EMAIL_ORIGIN} from "../../../../lib/emailCampaigns";
import {renderCampaignEmail,safeCampaignLink,campaignButtonLabel,isEmailFormat} from "../../../../lib/campaignEmailTemplate";
import {feedbackCopyMatches,feedbackFormLink} from "../../../../lib/campaignFeedback";
import {NextResponse} from "next/server";
export const maxDuration=30;
const reply=(message:string,status=400)=>NextResponse.json({message},{status});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function POST(req:Request){
 let actor;try{actor=await requireSuperAdmin();}catch{return reply("Not authorised.",403);}
 if(!campaignEnabled())return reply("Campaign sending is disabled.",503);
 if(req.headers.get("origin")!==EMAIL_ORIGIN)return reply("Invalid origin.",403);
 let input;try{input=await req.json();}catch{return reply("Invalid message.");}
 const {id,ids,subject,body,category,link,buttonLabel="",reviewBasis=false,format="branded"}=input||{};
 if(!isEmailFormat(format)||typeof id!=="string"||!uuid.test(id)||!Array.isArray(ids)||ids.length<1||ids.length>100||!ids.every(x=>typeof x==="string"&&uuid.test(x))||typeof subject!=="string"||!subject.trim()||subject.length>150||/[\r\n]/.test(subject)||typeof body!=="string"||!body.trim()||body.length>10000||!["feedback","survey","marketing","update"].includes(category)||typeof link!=="string"||link.length>2000||(link&&!safeCampaignLink(link))||typeof buttonLabel!=="string"||buttonLabel.length>40)return reply("Check recipients and message fields.");
 const isFeedback=category==="feedback";
 if(isFeedback&&(!feedbackCopyMatches(subject,body,buttonLabel)||!feedbackFormLink(link)||reviewBasis!==true))return reply("Confirm the lawful basis and use the fixed non-promotional feedback invitation and Google Forms link.");
 let directory=await campaignDirectory();if(!directory.ready)return reply("Campaign database unavailable.",503);
 let selected=directory.people.filter(p=>ids.includes(p.id));
 if(selected.length!==new Set(ids).size||selected.some(p=>isFeedback?!p.feedbackEligible:!p.eligible||!p.token))return reply("Recipient eligibility changed. Refresh and review again.",409);
 const admin=createAdminClient();
 if(isFeedback){
  const missing=selected.filter(p=>!p.token).map(p=>({user_id:p.id,email:p.email,opted_in:null}));
  if(missing.length){const saved=await admin.from("email_campaign_preferences").upsert(missing,{onConflict:"user_id",ignoreDuplicates:true});if(saved.error)return reply("Could not prepare unsubscribe links.",503);}
  directory=await campaignDirectory();if(!directory.ready)return reply("Campaign database unavailable.",503);
  selected=directory.people.filter(p=>ids.includes(p.id));
  if(selected.length!==new Set(ids).size||selected.some(p=>!p.feedbackEligible||!p.token))return reply("Recipient preferences changed. Refresh and review again.",409);
 }
 const recipients=Array.from(new Map(selected.map(p=>[p.email,p])).values());
 const claim=await admin.from("email_campaign_history").insert({id,actor_id:actor.id,subject,category:isFeedback?"survey":category,lawful_basis:isFeedback?"admin-confirmed-service-feedback":"recorded-opt-in",recipient_count:recipients.length,status:"submitting"});
 if(claim.error)return reply("Campaign already exists or storage is unavailable. Check history before retrying.",409);
 const messages=recipients.map(p=>{
  const unsubscribe=EMAIL_ORIGIN+"/email-preferences?token="+encodeURIComponent(p.token!);
  return {from:SENDER,to:[p.email],reply_to:REPLY_TO,subject,html:renderCampaignEmail({subject,body,category,link,unsubscribe,buttonLabel,format}),text:body+(link?"\n\n"+(buttonLabel.trim()||campaignButtonLabel(category))+": "+link:"")+"\n\nFACKTS Music\nTo stop future campaigns: "+unsubscribe+"\nOr reply UNSUBSCRIBE.",headers:{"List-Unsubscribe":"<"+unsubscribe+">"}};
 });
 try{
  const provider=await fetch("https://api.resend.com/emails/batch",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"fackts-campaign/"+id},body:JSON.stringify(messages),signal:AbortSignal.timeout(18000)});
  const result=await provider.json();
  if(!provider.ok||!Array.isArray(result.data)||result.data.length!==recipients.length)throw new Error("Unconfirmed");
  const saved=await admin.from("email_campaign_history").update({status:"accepted",provider_ids:result.data.map((r:{id:string})=>r.id)}).eq("id",id);
  if(saved.error)return reply("Provider accepted the batch, but history could not be updated. Do not resend.",503);
  return reply("Resend accepted "+recipients.length+" individual emails. Check provider delivery reports for final delivery.",200);
 }catch{
  await admin.from("email_campaign_history").update({status:"unconfirmed"}).eq("id",id);
  return reply("Send unconfirmed. Check Resend and history before retrying.",502);
 }
}
