import Link from "next/link";
import PublicNavigation from "../../components/PublicNavigation";
import PublicFooter from "../../components/PublicFooter";
import PublicPaymentCheckout from "../../components/PublicPaymentCheckout";
import {supportCheckoutEnabled} from "../../lib/fanSupportTargets";
import styles from "../payments/payments.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Make a payment | FACKTS Music",description:"Make a secure one-time M-PESA payment; no account or invoice required."};
export default function PublicPay(){
 const mode=process.env.PAYSTACK_MODE==="live"?"live":"test";
 return <><PublicNavigation/><main className={styles.root} style={{maxWidth:700}}><header className={styles.header}><div><h1>Make a payment</h1><p>Pay securely from KES 150 to 20,000. No sign-in or payment link required.</p></div></header><section className={styles.panel}><PublicPaymentCheckout enabled={supportCheckoutEnabled("artist")} mode={mode}/></section><section className={styles.panel}><h2>Support an artist or release</h2><p>Choose the artist or song directly so your payment is attributed correctly.</p><div className={styles.shortcuts}><Link href="/creators">Find an artist</Link><Link href="/billboard">Find a release</Link></div></section></main><PublicFooter/></>;
}
