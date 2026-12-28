import type { Metadata } from "next";
import Link from "next/link";
import {Suspense} from "react";
import PublicNavigation from "../../components/PublicNavigation";
import PublicFooter from "../../components/PublicFooter";
import {AppleInstallLaunch} from "../../components/AppleInstallLink";
import {ArrowUpRight} from "../../components/Icons";
import styles from "../android/page.module.css";
import ios from "./page.module.css";

export const metadata:Metadata={
  title:"Install FACKTS Music on iPhone & iPad",
  description:"Install the FACKTS Music web app on an iPhone or iPad using Safari.",
  alternates:{canonical:"/ios"}
};
export default function AppleInstallPage(){
  return <main className={styles.page}>
    <AppleInstallLaunch/>
    <Suspense fallback={null}><PublicNavigation/></Suspense>
    <section className={styles.content}>
      <div className={ios.intro}>
        <img src="/branding/fackts-music-logo.png" width={72} height={72} alt="" className={ios.mark}/>
        <span className={styles.kicker}>FACKTS MUSIC · IPHONE &amp; IPAD</span>
      </div>
      <h1>Take your music with you.</h1>
      <p>Install FACKTS Music on your Apple device, with your existing account, music and creative workspace.</p>
      <div className={styles.panel}>
        <h2>Install the web app</h2>
        <ol className={ios.steps}>
          <li>Open this page in <strong>Safari</strong> on your iPhone or iPad.</li>
          <li>Tap <strong>Share</strong> (use the page menu if needed).</li>
          <li>Select <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if shown.</li>
          <li>Tap <strong>Add</strong>, then open FACKTS Music from your Home Screen.</li>
        </ol>
        <p className={styles.note}>Free to install. This is the web app, not an App Store download. An internet connection is needed for music and account features. You may need to sign in again after installing.</p>
        <p className={styles.note}>If you are viewing this on a computer or inside another app, open <strong>music.facktsafrica.co.ke/ios</strong> in Safari on your Apple device.</p>
        <a className={ios.help} href="https://support.apple.com/guide/iphone/iphea86e5236/ios" target="_blank" rel="noopener noreferrer">Apple&apos;s installation instructions <ArrowUpRight size={14}/></a>
      </div>
      <Link href="/" prefetch={false} className={styles.back}>Continue to FACKTS Music ↗</Link>
    </section>
    <PublicFooter/>
  </main>;
}
