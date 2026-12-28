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
   const result=await fetch("/api/payments/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({supportKind:kind,targetId,amountKes:Number(fd.get("amount_kes")),email:String(fd.get("email")||""),agreed:fd.get("agreed")==="yes"})});
   const body=await result.json();if(!result.ok)throw new Error(body.error||"Payment unavailable.");
   const url=new URL(body.checkout_url);if(url.protocol!=="https:"||url.hostname!=="checkout.paystack.com")throw new Error("Invalid checkout URL.");
   window.location.assign(url.href);
  }catch(err){setError(err instanceof Error?err.message:"Payment unavailable.");setBusy(false);}
 }
 return <form className={styles.form} onSubmit={pay}>
  <PaymentAmountPicker disabled={busy}/>
  <label>Email for your receipt<input type="email" name="email" required maxLength={254} disabled={busy} autoComplete="email"/></label>
  <p>{terms}</p><p>One-time support. FACKTS Music receives the payment for the designated project; this is not an automatic artist payout.</p>
  <label style={{display:"flex",alignItems:"center",gap:8}}><input type="checkbox" name="agreed" value="yes" required disabled={busy}/> I agree to the support terms.</label>
  <button className={styles.primary} disabled={busy}>{busy?"Opening checkout…":"Pay with M-PESA"}</button>
  {error&&<p role="alert">{error}</p>}
 </form>;
}
