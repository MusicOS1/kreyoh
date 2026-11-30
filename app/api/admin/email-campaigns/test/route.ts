import {requireSuperAdmin} from "../../../../../lib/controlRoom";
import {SENDER,REPLY_TO,EMAIL_ORIGIN} from "../../../../../lib/emailCampaigns";
import {renderCampaignEmail,safeCampaignLink,campaignButtonLabel,isEmailFormat} from "../../../../../lib/campaignEmailTemplate";
import {feedbackCopyMatches,feedbackFormLink} from "../../../../../lib/campaignFeedback";
import {NextResponse} from "next/server";
const reply=(message:string,status=400)=>NextResponse.json({message},{status});
export async function POST(req:Request){
 let actor;try{actor=await requireSuperAdmin();}catch{return reply("Not authorised.",403);}
 if(process.env.VERCEL_ENV!=="production"||!process.env.RESEND_API_KEY)return reply("Test sending unavailable.",503);
 if(req.headers.get("origin")!==EMAIL_ORIGIN)return reply("Invalid origin.",403);
 let input;try{input=await req.json();}catch{return reply("Invalid input.");}
 const {subject,body,category,link="",buttonLabel="",format="branded"}=input||{};
 if(!isEmailFormat(format)||typeof subject!=="string"||!subject.trim()||subject.length>150||/[\r\n]/.test(subject)||typeof body!=="string"||!body.trim()||body.length>10000||!["feedback","survey","marketing","update","correspondence"].includes(category)||typeof link!=="string"||link.length>2000||(link&&!safeCampaignLink(link))||typeof buttonLabel!=="string"||buttonLabel.length>40)return reply("Check message fields.");
 if(category==="feedback"&&(!feedbackCopyMatches(subject,body,buttonLabel)||!feedbackFormLink(link)))return reply("Use the fixed feedback invitation and a Google Forms link.");
 const testSubject="[TEST] "+subject;
 try{
 const result=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"fackts-test/"+actor.id+"/"+Math.floor(Date.now()/60000)},body:JSON.stringify({from:SENDER,to:[REPLY_TO],reply_to:REPLY_TO,subject:testSubject,html:renderCampaignEmail({subject,body,category,link,buttonLabel,format}),text:"Internal test — no members contacted.\n\n"+body+(link?"\n\n"+(buttonLabel.trim()||campaignButtonLabel(category))+": "+link:"")}),signal:AbortSignal.timeout(15000)});
 if(!result.ok)return reply("Resend did not accept the test. Check domain verification, key permissions and provider logs.",502);
 const data=await result.json();if(typeof data.id!=="string")return reply("Test result unconfirmed. Check provider logs.",502);
 return reply("Resend accepted the test to "+REPLY_TO+". Check the inbox and spam folder. No members contacted.",200);
 }catch{return reply("Test delivery unconfirmed. Check the inbox before retrying.",502);}
}