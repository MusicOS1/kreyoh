import Link from "next/link";
import {requireControlRoomPermission} from "../../../../lib/controlRoom";
import {createAdminClient} from "../../../../lib/supabase/admin";
import {financeWritesEnabled} from "../../../../lib/financeBackoffice";
import {supportCheckoutEnabled} from "../../../../lib/fanSupportTargets";
import {configureSupportTarget,disableSupportTarget} from "./actions";
import styles from "../../financeUi.module.css";
export default async function FanPayments(){
 await requireControlRoomPermission("finance");
 const db=createAdminClient();
 const [targets,projects,artists,releases,pendingInvoices,receipts]=await Promise.all([
 db.from("fan_support_targets").select("*").order("updated_at",{ascending:false}),
 db.from("projects").select("id,name").eq("status","active").order("name"),
 db.from("profiles").select("id,stage_name,nickname").eq("profile_visibility","public").eq("account_status","active").order("stage_name").limit(500),
 db.from("music_weekly_chart").select("id,title,artist_name").order("title").limit(500),
 db.from("project_payment_invoices").select("id,description,amount_kes,purpose,support_kind,support_target_id,paid_at").eq("allocation_pending",true).eq("status","paid").order("paid_at",{ascending:false}).limit(200),
 db.from("project_payment_receipts").select("invoice_id,reference").eq("mode","live").order("verified_at",{ascending:false}).limit(500)
 ]);
 const ready=!targets.error,enabled=ready&&financeWritesEnabled();
 const verified=new Map((receipts.data||[]).map(r=>[r.invoice_id,r.reference]));const pending=(pendingInvoices.data||[]).filter(i=>verified.has(i.id));
 return <main className={styles.root}>
 <header className={styles.head}><div><h1>Fan payment points</h1><p>Public payment points are open by default. One-time support: KES 150–20,000. No subscriptions or automatic payouts.</p></div><Link className={styles.button} href="/finance-office/payments">Create payment link</Link></header>
 {!ready&&<div className={styles.note}>Support routing database setup pending. Public support remains disabled.</div>}
 <section className={styles.panel}><h2>Optional routing override</h2><p>Public support does not require a Finance-created link. Set a verified receiving project and terms only where a specific allocation is agreed. Existing unallocated receipts remain in the queue.</p>
 {(["artist","release"] as const).map(kind=><form key={kind} action={configureSupportTarget} className={styles.financeForm}>
 <input type="hidden" name="kind" value={kind}/>
 <label>{kind==="artist"?"Artist":"Release"}<select name="target_id" required disabled={!enabled} defaultValue=""><option value="">Choose {kind}</option>{kind==="artist"?(artists.data||[]).map(a=><option key={a.id} value={a.id}>{a.stage_name||a.nickname||a.id}</option>):(releases.data||[]).map(r=><option key={r.id} value={r.id}>{r.title} · {r.artist_name}</option>)}</select></label>
 <label>Receiving project<select name="project_id" required disabled={!enabled} defaultValue=""><option value="">Choose project</option>{(projects.data||[]).map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
 <label className={styles.formWide}>Approved support and refund terms<textarea name="terms" required minLength={10} maxLength={1000} disabled={!enabled}/></label>
 <label className={styles.formWide}><input type="checkbox" name="approved" value="yes" required disabled={!enabled}/> Beneficiary, allocation and refund terms verified and approved</label>
 <button className={styles.button} disabled={!enabled}>Set {kind} routing</button>
 </form>)}
 </section>
 <section className={styles.panel}><h2>Configured payment points</h2>
 <div className={styles.items}>{(targets.data||[]).map(t=><div className={styles.item} key={t.kind+t.target_id}><div><strong>{t.label}</strong><small>{t.kind} · {(projects.data||[]).find(p=>p.id===t.project_id)?.name||"Inactive project"}</small></div><span className={styles.status}>{t.enabled&&supportCheckoutEnabled(t.kind)?"Enabled":t.enabled?"Checkout disabled":"Paused"}</span>{t.enabled&&<form action={disableSupportTarget}><input type="hidden" name="kind" value={t.kind}/><input type="hidden" name="target_id" value={t.target_id}/><button disabled={!enabled} className={styles.buttonSecondary}>Pause</button></form>}</div>)}</div>
 {ready&&!targets.data?.length&&<p>No routing overrides. Public support is open by default.</p>}
 <p>Mapped support receipts appear in the receiving project. Unmapped receipts are excluded from platform-owned income and await allocation.</p><Link href="/fan-support">View public fan support</Link></section>
 <section className={styles.panel}><h2>Verified receipts awaiting allocation</h2>{pendingInvoices.error||receipts.error?<p role="alert">Unable to verify the receipt queue.</p>:pending.length===0?<p>No verified unallocated receipts.</p>:<div className={styles.items}>{pending.map(i=><div key={i.id} className={styles.item}><div><strong>{i.description}</strong><small>{verified.get(i.id)} · {i.paid_at}</small></div><strong>KES {Number(i.amount_kes).toLocaleString("en-KE")}</strong></div>)}</div>}<p>This is a receipt queue, not an artist payout balance.</p></section>
 </main>;
}
