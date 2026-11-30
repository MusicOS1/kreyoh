import {verifiedSession} from "../../lib/verifiedSession";
import {createAdminClient} from "../../lib/supabase/admin";
import {saveEmailPreferences} from "./actions";
import {normalizeEmail} from "../../lib/emailCampaigns";
export const dynamic="force-dynamic";
export default async function EmailPreferences({searchParams}:{searchParams:Promise<{token?:string;status?:string}>}){
 const {token,status}=await searchParams;
 const {data:{user}}=await verifiedSession();
 const pref=user?await createAdminClient().from("email_campaign_preferences").select("opted_in,email").eq("user_id",user.id).maybeSingle():null;
 const optedIn=Boolean(pref?.data?.opted_in&&pref.data.email===normalizeEmail(user?.email||""));
 return <main style={{maxWidth:560,margin:"48px auto",padding:24,display:"grid",gap:16}}><h1>FACKTS Music email preferences</h1>
 {status&&<p role="status">{({saved:"Your preferences have been saved.",unsubscribed:"You have unsubscribed from optional campaign emails.",error:"Could not save. Please contact info@facktsafrica.co.ke.",signin:"Sign in to change your preferences.",preview:"Preview only. No preferences were changed."} as Record<string,string>)[status]||""}</p>}
 {token?<form action={saveEmailPreferences}><p>Stop all optional campaign emails. Essential account and security messages are unaffected.</p><input type="hidden" name="token" value={token}/><button type="submit">Confirm unsubscribe</button></form>:user?<form action={saveEmailPreferences} style={{display:"grid",gap:12}}><p>Choose whether to receive optional surveys, community news and marketing from FACKTS Music. You can change this any time.</p><label><input type="checkbox" name="opted_in" value="yes" defaultChecked={optedIn}/> I agree to receive optional emails from FACKTS Music.</label><button type="submit">Save preferences</button></form>:<p>Sign into FACKTS Music, then return to this page to manage your preferences.</p>}
 <a href="/">Back to FACKTS Music</a></main>;
}
