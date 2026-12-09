import {PAYMENT_PURPOSES,paymentPurpose} from "./paymentPurposeCatalog";
export const LIVE_CHECKOUT_PURPOSES=["recording_session","production_service"] as const;
export function isPurposeAllowedForPaymentMode(purpose:string,mode:"test"|"live"){
 if(!paymentPurpose(purpose))return false;
 return mode==="test"||(LIVE_CHECKOUT_PURPOSES as readonly string[]).includes(purpose)||(process.env.PAYSTACK_APPROVED_LIVE_PURPOSES||"").split(",").map(s=>s.trim()).includes(purpose);
}
export function paymentChoices(mode:"test"|"live"){return PAYMENT_PURPOSES.map(([id,name,scope])=>({id,name,scope,enabled:isPurposeAllowedForPaymentMode(id,mode)}));}
export function isolatedFinancePreview(){return process.env.VERCEL_ENV==="preview"&&process.env.PAYSTACK_MODE!=="live"&&(process.env.NEXT_PUBLIC_SUPABASE_URL||"").replace(/\/$/,"")==="https://ainbrrwunprlntofvmob.supabase.co";}
