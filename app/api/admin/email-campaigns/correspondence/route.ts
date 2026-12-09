import {requireSuperAdmin} from "../../../../../lib/controlRoom";
import {createAdminClient} from "../../../../../lib/supabase/admin";
import {campaignEnabled,SENDER,REPLY_TO,EMAIL_ORIGIN,validEmail,normalizeEmail} from "../../../../../lib/emailCampaigns";
import {renderCampaignEmail,safeCampaignLink,campaignButtonLabel,isEmailFormat} from "../../../../../lib/campaignEmailTemplate";
import {NextResponse} from "next/server";
export const maxDuration=30;
const reply=(message:string,status=400)=>NextResponse.json({message},{status});
export async function POST(req:Request){
 let actor;try{actor=await requireSuperAdmin();}catch{return reply("Not authorised.",403);}
 if(!campaignEnabled())return reply("Sending is unavailable.",503);
 if(req.headers.get("origin")!==EMAIL_ORIGIN)return reply("Invalid origin.",403);
 let input;try{input=await req.json();}catch{return reply("Invalid message.");}
 const {id,to,subject,body,link="",buttonLabel="",format="branded",confirmed=false}=input||{};
 if(typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||typeof to!=="string"||to.length>254||!validEmail(to.trim())||typeof subject!=="string"||!subject.trim()||subject.length>150||/[\r\n]/.test(subject)||typeof body!=="string"||!body.trim()||body.length>10000||typeof link!=="string"||link.length>2000||(link&&!safeCampaignLink(link))||typeof buttonLabel!=="string"||buttonLabel.length>40||!isEmailFormat(format)||confirmed!==true)return reply("Check the recipient, message and correspondence confirmation.");
 const email=normalizeEmail(to);
 const admin=createAdminClient();
 // Prevent this external-address route being used to bypass member campaign preferences.
 const [members,prefs]=await Promise.all([admin.from("profiles").select("id").ilike("email",email.replace(/[\\%_]/g,"\\$&")).limit(1),admin.from("email_campaign_preferences").select("opted_in").eq("email",email).eq("opted_in",false).limit(1)]);
 if(members.error||prefs.error)return reply("Recipient checks unavailable.",503);
 if(members.data?.length||prefs.data?.length)return reply("This address belongs to a registered or opted-out member. Use member campaigns instead.",409);
 const claim=await admin.from("email_campaign_history").insert({id,actor_id:actor.id,subject,category:"update",lawful_basis:"individual-business-correspondence",recipient_count:1,status:"submitting",provider_ids:{recipient:email}});
 if(claim.error)return reply("Message already exists or history is unavailable. Check before retrying.",409);
 try{
 const result=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"fackts-correspondence/"+id},body:JSON.stringify({from:SENDER,to:[email],reply_to:REPLY_TO,subject,html:renderCampaignEmail({subject,body,category:"correspondence",link,buttonLabel,format}),text:body+(link?"\n\n"+(buttonLabel.trim()||campaignButtonLabel("correspondence"))+": "+link:"")+"\n\nFACKTS Music team"}),signal:AbortSignal.timeout(18000)});
 const data=await result.json();if(!result.ok||typeof data.id!=="string")throw new Error("Unconfirmed");
 const saved=await admin.from("email_campaign_history").update({status:"accepted",provider_ids:{recipient:email,id:data.id}}).eq("id",id);
 if(saved.error)return reply("Resend accepted the email but history could not update. Do not resend.",503);
 return reply("Resend accepted your individual email. Replies go to the FACKTS Africa inbox.",200);
 }catch{await admin.from("email_campaign_history").update({status:"unconfirmed"}).eq("id",id);return reply("Send unconfirmed. Check history and Resend before retrying.",502);}
}
