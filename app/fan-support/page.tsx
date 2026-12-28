import Link from "next/link";
import FanPaymentPoint from "../../components/FanPaymentPoint";
import {supportUuid} from "../../lib/fanSupportTargets";
import PublicNavigation from "../../components/PublicNavigation";
import PublicFooter from "../../components/PublicFooter";
import styles from "./support.module.css";
export const metadata={title:"Fan support | FACKTS Music",description:"Optional one-time support for approved artists and releases."};
export default async function FanSupport({searchParams}:{searchParams:Promise<{release?:string|string[]}>}){
 const {release}=await searchParams;
 if(typeof release==="string"&&supportUuid.test(release))return <><PublicNavigation/><main className={styles.page}><Link href="/billboard">← Back to Billboard</Link><FanPaymentPoint artistName="" kind="release" targetId={release}/></main><PublicFooter/></>;

 return <><PublicNavigation/><main className={styles.page}>
 <header className={styles.hero}><h1>Support the music you love</h1><p>Choose one-time support from KES 150 to KES 20,000 on public artist and release pages. Listening, sharing and following remain free.</p></header>
 <p><Link href="/pay">Make a general FACKTS Music payment</Link></p><div className={styles.grid}>
 <article><h2>Support an artist</h2><p>Find an artist and choose an amount on their profile without requesting a payment link.</p><Link href="/creators">Discover artists</Link></article>
 <article><h2>Support a release</h2><p>Support a specific release directly, without Finance approval per payment.</p><Link href="/billboard">Browse releases</Link></article>
 </div><section className={styles.info}><h2>Secure one-time payments</h2><p>Paystack verifies each payment. Payments are attributed to the target, with unmatched receipts held for allocation. No subscriptions, wallets or automatic payouts are enabled.</p></section>
 </main><PublicFooter/></>;
}
