"use client";
import Link from "next/link";
import { DownloadIcon } from "./Icons";
import {useAndroidDownloadVisibility} from "./useAndroidDownloadVisibility";
import styles from "./AndroidDownloadLink.module.css";
export default function AndroidDownloadLink() {
  const visible=useAndroidDownloadVisibility();
  if(!visible)return null;
  return <Link prefetch={false} href="/android" className={styles.download}><DownloadIcon size={17}/><span>Download Android App <small>Beta</small></span></Link>;
}
