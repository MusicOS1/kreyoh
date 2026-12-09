"use client";
import {useEffect,useState} from "react";
import {useAndroidInstallPromptVisibility,markAndroidDownloadRequested} from "./useAndroidDownloadVisibility";
import type {AndroidRelease} from "../lib/androidRelease";
import styles from "./AndroidInstallPrompt.module.css";
const dismissKey="fm-android-install-banner-dismissed";
export default function AndroidInstallPrompt({release}:{release:AndroidRelease}){
 const eligible=useAndroidInstallPromptVisibility();
 const [dismissed,setDismissed]=useState(true);
 useEffect(()=>{try{setDismissed(sessionStorage.getItem(dismissKey)==="1");}catch{setDismissed(false);}},[]);
 // Never promote the obsolete static fallback while live metadata is loading.
 if(!eligible||dismissed||!release.publishedAt||release.versionCode<3)return null;
 function dismiss(){setDismissed(true);try{sessionStorage.setItem(dismissKey,"1");}catch{}}
 return <aside className={styles.banner} aria-label="Get the FACKTS Music Android app">
  <img src="/branding/fackts-music-mark.webp" width={40} height={40} className={styles.mark} alt=""/>
  <div className={styles.copy}><strong>FACKTS Music</strong><span>Take your music with you.</span><small>Android · {(release.size/1000000).toFixed(1)} MB</small></div>
  <a className={styles.download} href={release.downloadUrl} onClick={markAndroidDownloadRequested}>Download<span className={styles.apkLabel}> APK</span></a>
  <button className={styles.dismiss} type="button" aria-label="Dismiss Android app suggestion" onClick={dismiss}>×</button>
 </aside>;
}
