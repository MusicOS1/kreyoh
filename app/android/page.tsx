import type { Metadata } from "next";
import Link from "next/link";
import PublicNavigation from "../../components/PublicNavigation";
import PublicFooter from "../../components/PublicFooter";
import { Suspense } from "react";
import { DownloadIcon } from "../../components/Icons";
import styles from "./page.module.css";

export const metadata: Metadata = {title:"Android Alpha | FACKTS Music", description:"Try the native Android listening test build.", robots:{index:false,follow:true}};
const release = "https://github.com/MusicOS1/kreyoh/releases/tag/android-alpha-0.1.0";
export default function AndroidPage() {
 return <main className={styles.page}>
  <Suspense fallback={null}><PublicNavigation/></Suspense>
  <section className={styles.content}>
   <span className={styles.kicker}>FACKTS MUSIC · ANDROID ALPHA</span>
   <h1>More music. Less data.</h1>
   <p>Try our native Android listening prototype. Help us measure real-world data usage.</p>
   <div className={styles.panel}>
    <h2>Version 0.1.0 · Internal test</h2>
    <p>Android 6.0 or newer. Browse published releases, play tracks and monitor estimated session network usage.</p>
    <a className={styles.button} href={release}><DownloadIcon size={18}/> Get test APK</a>
    <p className={styles.note}>This opens the official FACKTS Music GitHub prerelease. Download the APK from Assets. Check the supplied SHA-256 checksum before installing. This is a debug-signed prototype for invited testers, not a Play Store release.</p>
    <h3>Before installing</h3>
    <p>Only install the verified file from our official repository. Android may ask you to allow installation from your browser; turn that permission off again afterwards. Keep Play Protect enabled.</p>
    <p>Audio quality has not yet been optimized. Login, artist workspace, payments and background playback are not included. Data savings are not yet verified.</p>
   </div>
   <Link href="/listen" prefetch={false} className={styles.back}>Continue listening on the web ↗</Link>
  </section>
  <PublicFooter/>
 </main>;
}
