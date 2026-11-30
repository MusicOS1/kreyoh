"use server";
import {redirect} from "next/navigation";
import {verifiedSession} from "../../lib/verifiedSession";
import {createAdminClient} from "../../lib/supabase/admin";
import {normalizeEmail} from "../../lib/emailCampaigns";
export async function saveEmailPreferences(form:FormData){
 if(process.env.VERCEL_ENV!=="production")redirect("/email-preferences?status=preview");
 const token=String(form.get("token")||"");
 const admin=createAdminClient();
 if(token){
  if(!/^[0-9a-f-]{36}$/i.test(token))redirect("/email-preferences?status=error");
  const {data,error}=await admin.from("email_campaign_preferences").update({opted_in:false,changed_at:new Date().toISOString()}).eq("unsubscribe_token",token).select("user_id").maybeSingle();
  redirect("/email-preferences?status="+(!error&&data?"unsubscribed":"error"));
 }
 const {data:{user},error:authError}=await verifiedSession();
 if(authError||!user?.email)redirect("/email-preferences?status=signin");
 const {error}=await admin.from("email_campaign_preferences").upsert({user_id:user.id,email:normalizeEmail(user.email),opted_in:form.get("opted_in")==="yes",changed_at:new Date().toISOString()},{onConflict:"user_id"});
 redirect("/email-preferences?status="+(error?"error":"saved"));
}
