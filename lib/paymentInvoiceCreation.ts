import "server-only";
import {validPaymentAmount} from "./paymentAmount";
import type {SupabaseClient} from "@supabase/supabase-js";
import {paymentPurposeFits} from "./paymentPurposeCatalog";
import {isPurposeAllowedForPaymentMode,isolatedFinancePreview} from "./paystackPaymentPolicy";
const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const read=(fd:FormData,k:string)=>String(fd.get(k)||"").trim();
export async function issuePaymentInvoice(admin:SupabaseClient,actorId:string,projectId:string,fd:FormData){
 if(process.env.VERCEL_ENV==="preview"&&!isolatedFinancePreview())throw new Error("Preview payment links require the isolated test database.");
 const purpose=read(fd,"purpose"),description=read(fd,"description"),amount=Number(read(fd,"amount_kes")),email=read(fd,"payer_email").toLowerCase(),sessionId=read(fd,"session_id"),accountId=read(fd,"member_account_id"),period=read(fd,"member_period");
 const mode=process.env.PAYSTACK_MODE==="live"?"live":"test";
 if(!paymentPurposeFits(purpose,projectId)||!isPurposeAllowedForPaymentMode(purpose,mode))throw new Error("This purpose is awaiting checkout approval or belongs to a different receiving account.");
 if(description.length<3||description.length>240||!validPaymentAmount(amount))throw new Error("Enter a description and KES 150–20,000.");
 if(email&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254))throw new Error("Enter a valid payer email.");
 if(projectId){if(!uuid.test(projectId))throw new Error("Choose a valid project.");const {data,error}=await admin.from("projects").select("id,status").eq("id",projectId).maybeSingle();if(error||!data||data.status!=="active")throw new Error("Choose an active project.");}
 else {const {data,error}=await admin.from("finance_books").select("id").eq("slug","fackts_music_platform").maybeSingle();if(error||!data)throw new Error("The FACKTS Music operating book needs setup.");}
 if(sessionId){if(purpose!=="recording_session"||!uuid.test(sessionId)||!projectId)throw new Error("Choose a valid recording session.");const {data,error}=await admin.from("studio_sessions").select("id").eq("id",sessionId).eq("project_id",projectId).maybeSingle();if(error||!data)throw new Error("Session is outside this project.");}
 if(purpose==="membership_fee"){if(!uuid.test(accountId)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))throw new Error("Select the member account and membership month.");const {data,error}=await admin.from("project_membership_accounts").select("id").eq("id",accountId).eq("project_id",projectId).eq("status","active").maybeSingle();if(error||!data)throw new Error("Choose an active membership account within this project.");}
 const {data,error}=await admin.from("project_payment_invoices").insert({project_id:projectId||null,session_id:sessionId||null,purpose,description,amount_kes:amount,payer_email:email||null,member_account_id:purpose==="membership_fee"?accountId:null,member_period:purpose==="membership_fee"?period+"-01":null,created_by:actorId}).select("id,public_token").single();
 if(error||!data)throw new Error("Could not issue payment link. Check finance database setup.");
 await admin.from("platform_events").insert({user_id:actorId,project_id:projectId||null,event_name:"finance_payment_link_created",category:"finance",entity_type:"payment_invoice",entity_id:data.id,metadata:{purpose,amount_kes:amount}});
 return data.public_token;
}
