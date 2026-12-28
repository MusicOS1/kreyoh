import Link from "next/link";
import {getSupportTarget} from "../lib/fanSupportTargets";
import FanSupportCheckout from "./FanSupportCheckout";
import styles from "./FanPaymentPoint.module.css";
export default async function FanPaymentPoint({artistName,kind="artist",targetId}:{artistName:string;kind?:"artist"|"release";targetId:string}){
 const target=await getSupportTarget(kind,targetId);
 return <section className={styles.point} aria-label="Fan payment and support">
 <h2>{kind==="release"?(target?.label||"Support this release"):"Support "+artistName}</h2>
 {target?<FanSupportCheckout kind={kind} targetId={targetId} terms={target.terms}/>:<><p>Support is not available for this beneficiary yet.</p><Link href="/fan-support">About fan support</Link></>}
 </section>;
}
