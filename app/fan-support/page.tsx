import Link from "next/link";
import PublicNavigation from "../../components/PublicNavigation";
import PublicFooter from "../../components/PublicFooter";
import styles from "./support.module.css";
export const metadata={title:"Fan support | FACKTS Music",description:"Optional one-time support for approved artists and releases."};
export default function FanSupport(){
 return <><PublicNavigation/><main className={styles.page}>
 <header className={styles.hero}><h1>Support the music you love</h1><p>Choose one-time support from KES 150 to KES 20,000 on enabled artist and release pages. Listening, sharing and following remain free.</p></header>
 <div className={styles.grid}>
 <article><h2>Support an artist</h2><p>Find an artist and choose an amount on their profile when support is available.</p><Link href="/creators">Discover artists</Link></article>
 <article><h2>Support a release</h2><p>Support a specific release when its beneficiary is enabled.</p><Link href="/billboard">Browse releases</Link></article>
 </div><section className={styles.info}><h2>Secure one-time payments</h2><p>Paystack verifies each payment. Collection is routed to the designated project; any artist allocation follows agreed terms. No subscriptions, wallets or automatic payouts are enabled.</p></section>
 </main><PublicFooter/></>;
}
