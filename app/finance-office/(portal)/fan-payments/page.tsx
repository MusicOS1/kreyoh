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
 const [targets,projects,artists,releases]=await Promise.all([
 db.from("fan_support_targets").select("*").order("updated_at",{ascending:false}),
 db.from("projects").select("id,name").eq("status","active").order("name"),
 db.from("profiles").select("id,stage_name,nickname").eq("profile_visibility","public").eq("account_status","active").order("stage_name").limit(500),
 db.from("music_weekly_chart").select("id,title,artist_name").order("title").limit(500)
 ]);
 const ready=!targets.error,enabled=ready&&financeWritesEnabled();
 return <main className={styles.root}>
 <header className={styles.head}><div><h1>Fan payment points</h1><p>One-time support: KES 150–20,000. No subscriptions or automatic payouts.</p></div><Link className={styles.button} href="/finance-office/payments">Create payment link</Link></header>
 {!ready&&<div className={styles.note}>Support routing database setup pending. Public support remains disabled.</div>}
 <section className={styles.panel}><h2>Enable a beneficiary</h2><p>Choose the artist or release, its correct receiving project, and the approved terms. No automatic artist payout is created.</p>
 {(["artist","release"] as const).map(kind=><form key={kind} action={configureSupportTarget} className={styles.financeForm}>
 <input type="hidden" name="kind" value={kind}/>
 <label>{kind==="artist"?"Artist":"Release"}<select name="target_id" required disabled={!enabled} defaultValue=""><option value="">Choose {kind}</option>{kind==="artist"?(artists.data||[]).map(a=><option key={a.id} value={a.id}>{a.stage_name||a.nickname||a.id}</option>):(releases.data||[]).map(r=><option key={r.id} value={r.id}>{r.title} · {r.artist_name}</option>)}</select></label>
 <label>Receiving project<select name="project_id" required disabled={!enabled} defaultValue=""><option value="">Choose project</option>{(projects.data||[]).map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
 <label className={styles.formWide}>Approved support and refund terms<textarea name="terms" required minLength={10} maxLength={1000} disabled={!enabled}/></label>
 <label className={styles.formWide}><input type="checkbox" name="approved" value="yes" required disabled={!enabled}/> Beneficiary, allocation and refund terms verified and approved</label>
 <button className={styles.button} disabled={!enabled}>Enable {kind} support</button>
 </form>)}
 </section>
 <section className={styles.panel}><h2>Configured payment points</h2>
 <div className={styles.items}>{(targets.data||[]).map(t=><div className={styles.item} key={t.kind+t.target_id}><div><strong>{t.label}</strong><small>{t.kind} · {(projects.data||[]).find(p=>p.id===t.project_id)?.name||"Inactive project"}</small></div><span className={styles.status}>{t.enabled&&supportCheckoutEnabled(t.kind)?"Enabled":t.enabled?"Checkout disabled":"Paused"}</span>{t.enabled&&<form action={disableSupportTarget}><input type="hidden" name="kind" value={t.kind}/><input type="hidden" name="target_id" value={t.target_id}/><button disabled={!enabled} className={styles.buttonSecondary}>Pause</button></form>}</div>)}</div>
 {ready&&!targets.data?.length&&<p>No approved payment points configured yet.</p>}
 <p>Verified support receipts appear in the receiving project's finance records. Disbursements must be reconciled separately.</p><Link href="/fan-support">View public fan support</Link></section>
 </main>;
}
