import {PAYMENT_PURPOSES,paymentPurpose} from "./paymentPurposeCatalog";
// Registered Business and expanded collection categories confirmed by management.
// Fan membership remains disabled; no recurring subscription is enabled.
export const LIVE_CHECKOUT_PURPOSES=["recording_session","production_service","camera_hire","set_design","mix_mastering","membership_fee","project_contribution","platform_access","artist_onboarding","artist_service","artist_support","release_support","sponsorship","commercial_opportunity","licensing","other_approved"] as const;
export function isPurposeAllowedForPaymentMode(purpose:string,mode:"test"|"live"){
 if(!paymentPurpose(purpose)||purpose==="fan_membership")return false;
 return mode==="test"||(LIVE_CHECKOUT_PURPOSES as readonly string[]).includes(purpose);
}
export function paymentChoices(mode:"test"|"live"){return PAYMENT_PURPOSES.filter(([id])=>id!=="fan_membership").map(([id,name,scope])=>({id,name,scope,enabled:isPurposeAllowedForPaymentMode(id,mode)}));}
export function isolatedFinancePreview(){return process.env.VERCEL_ENV==="preview"&&process.env.PAYSTACK_MODE!=="live"&&(process.env.NEXT_PUBLIC_SUPABASE_URL||"").replace(/\/$/,"")==="https://ainbrrwunprlntofvmob.supabase.co";}
