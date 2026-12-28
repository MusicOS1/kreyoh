"use client";
import {useState} from "react";
import PaymentAmountPicker from "./PaymentAmountPicker";
import {TUKO_MEMBERSHIP_TERMS} from "../lib/tukoMembershipPayment";
import styles from "../app/payments/payments.module.css";
export default function TukoMembershipCheckout({enabled,mode,month}:{enabled:boolean;mode:"test"|"live";month:string}){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function pay(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const fd=new FormData(e.currentTarget);setBusy(true);setError("");
 try{const r=await fetch("/api/payments/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({selfService:true,purpose:"tuko_membership",email:String(fd.get("email")||""),memberPeriod:String(fd.get("member_period")||""),amountKes:Number(fd.get("amount_kes")),agreed:fd.get("agreed")==="yes",terms:TUKO_MEMBERSHIP_TERMS})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Payment unavailable.");const url=new URL(b.checkout_url);if(url.protocol!=="https:"||url.hostname!=="checkout.paystack.com")throw new Error("Invalid checkout URL.");window.location.assign(url.href);}
 catch(err){setError(err instanceof Error?err.message:"Payment unavailable.");setBusy(false);}}
 return <form className={`${styles.form} ${styles.compactForm}`} onSubmit={pay}>
 <label>Membership email<input type="email" name="email" autoComplete="email" placeholder="Your registered email" maxLength={254} required disabled={!enabled||busy}/></label>
 <label>Payment month<input type="month" name="member_period" defaultValue={month} min="2000-01" max="2100-12" required disabled={!enabled||busy}/></label>
 <PaymentAmountPicker disabled={!enabled||busy}/>
 <div className={styles.consentBlock}><label className={styles.consent}><input type="checkbox" name="agreed" value="yes" required disabled={!enabled||busy}/><span>I agree to the payment terms.</span></label><details className={styles.termsDetails}><summary>One-time membership payment. View terms</summary><p>{TUKO_MEMBERSHIP_TERMS}</p></details></div>
 {mode==="test"&&<p className={styles.testBadge}>TEST MODE — no real money</p>}
 {!enabled&&<p role="status">Checkout is currently unavailable.</p>}
 <button className={styles.primary} type="submit" disabled={!enabled||busy}>{busy?"Opening checkout…":"Pay membership with M-PESA"}</button>
 {error&&<p className={styles.error} role="alert">{error}</p>}
 </form>;
}
