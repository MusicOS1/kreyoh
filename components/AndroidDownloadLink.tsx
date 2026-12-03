import Link from "next/link";
import { DownloadIcon } from "./Icons";
import styles from "./AndroidDownloadLink.module.css";
export default function AndroidDownloadLink() {
  return <Link prefetch={false} href="/android" className={styles.download}><DownloadIcon size={17}/><span>Download Android App <small>Alpha</small></span></Link>;
}
