"use client";
import {ANDROID_APK_URL} from "../lib/androidDownload";
import { DownloadIcon } from "./Icons";
import {useAndroidDownloadVisibility,markAndroidDownloadRequested} from "./useAndroidDownloadVisibility";
import styles from "./AndroidDownloadLink.module.css";
export default function AndroidDownloadLink() {
  const visible=useAndroidDownloadVisibility();
  if(!visible)return null;
  return <a href={ANDROID_APK_URL} className={styles.download} onClick={markAndroidDownloadRequested} aria-label="Download Android APK, beta, 1.85 MB"><DownloadIcon size={17}/><span>Download Android App <small>Beta</small></span></a>;
}
