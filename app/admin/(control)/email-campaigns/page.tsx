import {requireSuperAdmin} from "../../../../lib/controlRoom";
import {campaignDirectory,campaignEnabled} from "../../../../lib/emailCampaigns";
import {createAdminClient} from "../../../../lib/supabase/admin";
import CommunicationComposer from "../../../../components/CommunicationComposer";
export const dynamic="force-dynamic";
export default async function EmailCampaigns(){
 await requireSuperAdmin();
 const [{people,ready},history]=await Promise.all([campaignDirectory(),createAdminClient().from("email_campaign_history").select("id,subject,category,lawful_basis,recipient_count,status,created_at,provider_ids").order("created_at",{ascending:false}).limit(30)]);
 return <>
 <section className="control-page-hero users"><span className="control-eyebrow">COMMUNICATIONS</span><h1>Email communications</h1><p>Send member campaigns or individual business correspondence. Replies are routed automatically.</p></section>
 <CommunicationComposer people={people.map(({token,...p})=>p)} enabled={ready&&!history.error&&campaignEnabled()} ready={ready&&!history.error} testEnabled={process.env.VERCEL_ENV==="production"&&Boolean(process.env.RESEND_API_KEY)}/>
 <section className="control-panel"><h2>Campaign history</h2>{history.error?<p>Campaign storage is not configured.</p>:!(history.data||[]).length?<p>No campaigns yet.</p>:(history.data||[]).map(c=><article className="control-row" key={c.id}><div><strong>{c.subject}</strong><small>{c.lawful_basis==="admin-confirmed-service-feedback"?"Platform feedback":c.lawful_basis==="individual-business-correspondence"?"Individual email":c.category} · {c.recipient_count} recipients · {c.status}</small>{c.lawful_basis==="individual-business-correspondence"&&typeof c.provider_ids?.recipient==="string"&&<small>To: {c.provider_ids.recipient}</small>}</div><time>{new Date(c.created_at).toLocaleDateString("en-KE")}</time></article>)}</section>
 </>;
}
