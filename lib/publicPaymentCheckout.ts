import "server-only";
import {createHmac} from "node:crypto";
import {TUKO_PROJECT_ID} from "./financeBackoffice";
import {TUKO_MEMBERSHIP_TERMS} from "./tukoMembershipPayment";
import {createAdminClient} from "./supabase/admin";
import {publicPaymentPurpose,PUBLIC_PAYMENT_TERMS} from "./publicPaymentPurposes";
import {validPaymentAmount} from "./paymentAmount";
import {getSupportTarget} from "./fanSupportTargets";
import {isPurposeAllowedForPaymentMode} from "./paystackPaymentPolicy";
export async function issuePublicCheckout(input:any,email:string,mode:"test"|"live",request:Request,secret:string){
 const db=createAdminClient();
 if(!validPaymentAmount(input.amountKes))throw new Error("Choose KES 150–20,000.");
 if(input.agreed!==true)throw new Error("Accept the payment terms before checkout.");
 const ip=request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()||"";
 const ipHash=ip?createHmac("sha256",secret).update(ip).digest("hex"):null;
 if(input.purpose==="tuko_membership"){
  if(input.supportKind!==undefined||input.terms!==TUKO_MEMBERSHIP_TERMS||!isPurposeAllowedForPaymentMode("membership_fee",mode))throw new Error("Membership checkout is unavailable. Refresh and try again.");
  const period=String(input.memberPeriod||"");if(!/^(20[0-9]{2}|2100)-(0[1-9]|1[0-2])$/.test(period))throw new Error("Choose a valid payment month.");
  const {data,error}=await db.rpc("create_tuko_membership_invoice",{p_project:TUKO_PROJECT_ID,p_email:email,p_period:period+"-01",p_amount:input.amountKes,p_ip_hash:ipHash,p_mode:mode});
  if(error||!data){if(error?.message?.includes("Too many"))throw new Error("Too many payment attempts. Try again shortly.");throw new Error("Could not open membership checkout. Check your registered email and try again.");}
  return String(data);
 }
 let purpose:string,description:string,projectId:string|null=null,supportKind:string|null=null,supportTargetId:string|null=null,supportTerms:string|null=null,pending=false;
 if(input.supportKind!==undefined){
  const kind=input.supportKind;
  if(kind!=="artist"&&kind!=="release")throw new Error("Invalid support type.");
  const target=await getSupportTarget(kind,String(input.targetId||""));
  if(!target)throw new Error("Support is unavailable for this target.");
  if(input.terms!==target.terms)throw new Error("Payment terms changed. Refresh and try again.");
  purpose=kind+"_support";description=("Support "+target.label).slice(0,240);projectId=target.project_id;supportKind=kind;supportTargetId=target.target_id;supportTerms=target.terms;pending=projectId===null;
 }else{
  const entry=publicPaymentPurpose(String(input.purpose||""));
  if(!entry)throw new Error("Choose a valid one-time payment purpose.");
  if(input.terms!==PUBLIC_PAYMENT_TERMS)throw new Error("Payment terms changed. Refresh and try again.");
  purpose=entry[0];const note=String(input.description||"").trim();
  if(note.length<3||note.length>180)throw new Error("Enter a payment reference or description (3–180 characters).");
  description=(entry[1]+" — "+note).slice(0,240);
  if(purpose==="project_contribution"){
   // Project codes are optional for public contributions; unknown or omitted
   // codes are never guessed. Keep them in the pending-allocation receipt queue.
   const code=String(input.projectCode||"").trim();
   if(code.length>60)throw new Error("Invalid project code.");
   if(code){const {data,error}=await db.from("projects").select("id").eq("code",code).eq("status","active").maybeSingle();if(error)throw new Error("Could not verify project code.");if(data)projectId=data.id;}
   if(code)description=(description+" · Project code: "+code).slice(0,240);
   pending=projectId===null;
  }
 }
 if(!isPurposeAllowedForPaymentMode(purpose,mode))throw new Error("This payment purpose is unavailable.");
 const {data,error}=await db.rpc("create_public_payment_invoice",{p_project:projectId,p_purpose:purpose,p_description:description,p_amount:input.amountKes,p_email:email,p_kind:supportKind,p_target:supportTargetId,p_terms:supportTerms,p_pending:pending,p_ip_hash:ipHash,p_mode:mode});
 if(error||!data){if(error?.message?.includes("Too many"))throw new Error("Too many payment attempts. Try again shortly.");throw new Error("Payment request could not be created. Please try again.");}
 return String(data);
}
