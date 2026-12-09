"use client";
import {useAndroidRelease} from "./AndroidUpdateProvider";
import { DownloadIcon } from "./Icons";
import {useAndroidDownloadVisibility,markAndroidDownloadRequested} from "./useAndroidDownloadVisibility";
import styles from "./AndroidDownloadLink.module.css";
export default function AndroidDownloadLink() {
  const visible=useAndroidDownloadVisibility();
  const {downloadUrl:ANDROID_APK_URL}=useAndroidRelease();
  if(!visible)return null;
  return <a href={ANDROID_APK_URL} className={styles.download} onClick={markAndroidDownloadRequested} aria-label="Download Android APK, beta"><DownloadIcon size={17}/><span>Download Android App <small>Beta</small></span></a>;
}
