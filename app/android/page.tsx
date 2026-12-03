import type { Metadata } from "next";
import Link from "next/link";
import PublicNavigation from "../../components/PublicNavigation";
import PublicFooter from "../../components/PublicFooter";
import { Suspense } from "react";
import { DownloadIcon } from "../../components/Icons";
import styles from "./page.module.css";

export const metadata: Metadata = {title:"Android Alpha | FACKTS Music", description:"FACKTS Music full platform Android beta.", robots:{index:false,follow:true}};
const release = "https://github.com/MusicOS1/kreyoh/releases/download/android-beta-0.2.0/FACKTS-Music-0.2.0-beta.apk";
export default function AndroidPage() {
 return <main className={styles.page}>
  <Suspense fallback={null}><PublicNavigation/></Suspense>
  <section className={styles.content}>
   <span className={styles.kicker}>FACKTS MUSIC · ANDROID ALPHA</span>
   <h1>Your music. Your workspace.</h1>
   <p>The full FACKTS Music platform, packaged for Android.</p>
   <div className={styles.panel}>
    <h2>Version 0.2.0 · Full platform beta</h2>
    <p>Android 6.0 or newer. The beta uses the existing website experience, accounts and platform features.</p>
    <a className={styles.button} href={release}><DownloadIcon size={18}/> Download Android App (1.85 MB)</a>
    <p className={styles.note}>This is the full-platform test APK, debug-signed for beta testing. It is not a Play Store release. <a href="https://github.com/MusicOS1/kreyoh/releases/tag/android-beta-0.2.0">Official release and checksum.</a></p>
    <h3>Before installing</h3>
    <p>Only install the verified file from our official repository. Android may ask you to allow installation from your browser; turn that permission off again afterwards. Keep Play Protect enabled.</p>
    <p>Full web functionality is available in principle, but payments, uploads, downloads, authentication and background playback require Android device verification. Data savings are not yet verified.</p>
   </div>
   <Link href="/listen" prefetch={false} className={styles.back}>Continue listening on the web ↗</Link>
  </section>
  <PublicFooter/>
 </main>;
}
