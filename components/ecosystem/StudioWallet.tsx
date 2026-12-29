import Link from "next/link";
import {TUKO_MEMBERSHIP_HREF} from "../../lib/tukoMembershipPayment";
import {loadPersonalWallet} from "../../lib/personalWallet";
import styles from "./MyStudio.module.css";
const money=(n:number|null)=>n===null?"Unavailable":"KES "+n.toLocaleString("en-KE");
export default async function StudioWallet({full=false}:{full?:boolean}){
 const wallet=await loadPersonalWallet();
 return <section className={styles.wallet} aria-label="Personal wallet">
  <div className={styles.heading}><h2>My wallet</h2>{!full&&<Link href="/wallet">View wallet →</Link>}</div>
  <div className={styles.metrics}>
   <div className={styles.metric}><span>Fan support collected</span><strong>{money(wallet.support)}</strong><small>Verified live payments</small></div>
   <div className={styles.metric}><span>Available balance</span><strong>—</strong><small>Allocation not tracked yet</small></div>
   <div className={styles.metric}><span>My credits</span><strong>—</strong><small>Personal credit ledger not set up</small></div>
   {full&&wallet.hasMembership&&<div className={styles.metric}><span>Third Culture membership paid</span><strong>{money(wallet.membership)}</strong><small>Personal posted payments, not wallet credit</small></div>}
  </div>
  <p>Fan support collected is gross money received for you or your releases, not a withdrawable balance. Artist payouts and paid subscriptions are not yet tracked here.</p>
  {full&&<><div className={styles.actions}><Link className={styles.secondary} href="/pay">Make a payment</Link>{wallet.hasMembership&&<Link className={styles.secondary} href={TUKO_MEMBERSHIP_HREF}>Third Culture membership</Link>}</div>
  <h2 style={{marginTop:24}}>Fan support history</h2>
  {wallet.support===null?<p role="alert">Payment records could not be loaded. Try again.</p>:!wallet.supportRows.length?<p>No verified fan support payments yet.</p>:<div className={styles.history}>{wallet.supportRows.map(r=><div key={r.id} className={styles.row}><div><strong>{r.title}</strong><small>{r.date.slice(0,10)}</small></div><strong>{money(r.amount)}</strong></div>)}</div>}
  </>}
 </section>;
}
