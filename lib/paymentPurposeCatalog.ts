import {TUKO_PROJECT_ID} from "./financeBackoffice";
export const PAYMENT_PURPOSES=[
 ["recording_session","Recording session","both"],["production_service","Production service","both"],["camera_hire","Camera hire","both"],["set_design","Studio set design","both"],["mix_mastering","Mixing / mastering","both"],["membership_fee","Project membership fee","project"],["project_contribution","Project contribution","project"],["platform_access","Platform access / service fee","platform"],["artist_onboarding","Artist onboarding fee","platform"],["artist_service","Artist services","both"],["fan_membership","Fan membership (one-time)","platform"],["artist_support","Artist support","project"],["release_support","Release support","project"],["sponsorship","Sponsorship / partnership","both"],["commercial_opportunity","Contracted commercial service","both"],["licensing","Licensing / distribution service","both"],["other_approved","Other approved service","both"]
] as const;
export const paymentPurpose=(id:string)=>PAYMENT_PURPOSES.find(p=>p[0]===id);
export function paymentPurposeFits(id:string,projectId:string){const p=paymentPurpose(id);return Boolean(p&&(p[2]==="both"||p[2]===(projectId?"project":"platform")));}

// Third Culture uses its existing membership ledger, not a second income category.
export function paymentPurposeLabel(id:string,projectId?:string|null){
 if(id==="membership_fee"&&projectId===TUKO_PROJECT_ID)return "Third Culture Membership";
 return paymentPurpose(id)?.[1]||id.replaceAll("_"," ");
}
