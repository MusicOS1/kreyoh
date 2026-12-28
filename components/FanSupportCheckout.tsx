"use client";
import {useState} from "react";
import PaymentAmountPicker from "./PaymentAmountPicker";
import styles from "../app/payments/payments.module.css";
export default function FanSupportCheckout({kind,targetId,terms}:{kind:"artist"|"release";targetId:string;terms:string}){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function pay(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError("");
  const fd=new FormData(e.currentTarget);
  try{
   const result=await fetch("/api/payments/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({supportKind:kind,targetId,amountKes:Number(fd.get("amount_kes")),email:String(fd.get("email")||""),agreed:fd.get("agreed")==="yes",terms})});
   const body=await result.json();if(!result.ok)throw new Error(body.error||"Payment unavailable.");
   const url=new URL(body.checkout_url);if(url.protocol!=="https:"||url.hostname!=="checkout.paystack.com")throw new Error("Invalid checkout URL.");
   window.location.assign(url.href);
  }catch(err){setError(err instanceof Error?err.message:"Payment unavailable.");setBusy(false);}
 }
 return <form className={`${styles.form} ${styles.compactForm}`} onSubmit={pay}>
  <PaymentAmountPicker disabled={busy}/>
  <label>Email for your receipt<input type="email" name="email" required maxLength={254} disabled={busy} autoComplete="email"/></label>
  <div className={styles.consentBlock}>
   <label className={styles.consent}><input type="checkbox" name="agreed" value="yes" required disabled={busy}/><span>I agree to the support terms.</span></label>
   <details className={styles.termsDetails}><summary>One-time payment · no automatic artist payout. View terms</summary><p>{terms}</p></details>
  </div>
  <button className={styles.primary} disabled={busy}>{busy?"Opening checkout…":"Pay with M-PESA"}</button>
  {error&&<p role="alert">{error}</p>}
 </form>;
}
