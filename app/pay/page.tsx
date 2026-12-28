import Link from "next/link";
import PublicNavigation from "../../components/PublicNavigation";
import PublicFooter from "../../components/PublicFooter";
import PublicPaymentCheckout from "../../components/PublicPaymentCheckout";
import TukoMembershipCheckout from "../../components/TukoMembershipCheckout";
import {TUKO_MEMBERSHIP_HREF} from "../../lib/tukoMembershipPayment";
import {supportCheckoutEnabled} from "../../lib/fanSupportTargets";
import styles from "../payments/payments.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Make a payment | FACKTS Music",description:"Make a secure one-time M-PESA payment; no account or invoice required."};
export default async function PublicPay({searchParams}:{searchParams:Promise<{membership?:string|string[]}>}){
 const mode=process.env.PAYSTACK_MODE==="live"?"live":"test";
 const {membership}=await searchParams;
 if(membership==="tuko-watu-wengi"){
  const month=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit"}).formatToParts(new Date());
  const currentMonth=month.find(p=>p.type==="year")?.value+"-"+month.find(p=>p.type==="month")?.value;
  return <><PublicNavigation/><main className={styles.root} style={{maxWidth:540}}><header className={styles.header}><div><h1>Membership</h1><p>Tuko Watu Wengi · Studio rent</p></div></header><section className={styles.panel}><TukoMembershipCheckout enabled={supportCheckoutEnabled("artist")} mode={mode} month={currentMonth}/></section></main><PublicFooter/></>;
 }
 return <><PublicNavigation/><main className={styles.root} style={{maxWidth:700}}><header className={styles.header}><div><h1>Make a payment</h1><p>Pay securely from KES 150 to 20,000. No sign-in or payment link required.</p></div></header><section className={styles.panel}><PublicPaymentCheckout enabled={supportCheckoutEnabled("artist")} mode={mode}/></section><section className={styles.panel}><h2>Project membership</h2><div className={styles.shortcuts}><Link href={TUKO_MEMBERSHIP_HREF}>Tuko Watu Wengi · Membership</Link></div></section><section className={styles.panel}><h2>Support an artist or release</h2><p>Choose the artist or song directly so your payment is attributed correctly.</p><div className={styles.shortcuts}><Link href="/creators">Find an artist</Link><Link href="/billboard">Find a release</Link></div></section></main><PublicFooter/></>;
}
