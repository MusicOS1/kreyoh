"use client";
import {useState} from "react";
import PaymentAmountPicker from "./PaymentAmountPicker";
import {PUBLIC_PAYMENT_PURPOSES,PUBLIC_PAYMENT_TERMS} from "../lib/publicPaymentPurposes";
import styles from "../app/payments/payments.module.css";
export default function PublicPaymentCheckout({enabled,mode}:{enabled:boolean;mode:"test"|"live"}){
 const [purpose,setPurpose]=useState("platform_access"),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function pay(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const fd=new FormData(e.currentTarget);setBusy(true);setError("");
  try{const response=await fetch("/api/payments/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({selfService:true,purpose,amountKes:Number(fd.get("amount_kes")),email:String(fd.get("email")||""),description:String(fd.get("description")||""),projectCode:String(fd.get("project_code")||""),agreed:fd.get("agreed")==="yes",terms:PUBLIC_PAYMENT_TERMS})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Payment unavailable.");const url=new URL(data.checkout_url);if(url.protocol!=="https:"||url.hostname!=="checkout.paystack.com")throw new Error("Invalid checkout URL.");window.location.assign(url.href);}
  catch(err){setError(err instanceof Error?err.message:"Payment unavailable.");setBusy(false);}
 }
 return <form onSubmit={pay} className={styles.form}>
 <label>Payment purpose<select value={purpose} onChange={e=>setPurpose(e.target.value)} disabled={!enabled||busy}>{PUBLIC_PAYMENT_PURPOSES.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <PaymentAmountPicker disabled={!enabled||busy}/>
 <label>What are you paying for?<input name="description" placeholder="Service, artist or payment reference" minLength={3} maxLength={180} required disabled={!enabled||busy}/></label>
 {purpose==="project_contribution"&&<label>Project code (optional)<input name="project_code" maxLength={60} disabled={!enabled||busy}/><small>If no matching project is found, the receipt will be reconciled later.</small></label>}
 <label>Email for your receipt<input type="email" name="email" required maxLength={254} autoComplete="email" disabled={!enabled||busy}/></label>
 <div className={styles.consentBlock}><label className={styles.consent}><input type="checkbox" name="agreed" value="yes" required disabled={!enabled||busy}/><span>I agree to the payment terms.</span></label><details className={styles.termsDetails}><summary>One-time payment · not a subscription. View terms</summary><p>{PUBLIC_PAYMENT_TERMS}</p></details></div>
 {mode==="test"&&<p className={styles.testBadge}>TEST MODE — no real money</p>}
 {!enabled&&<p role="status">Checkout is currently unavailable.</p>}
 <button type="submit" className={styles.primary} disabled={!enabled||busy}>{busy?"Opening secure checkout…":"Pay with M-PESA"}</button>
 {error&&<p role="alert" className={styles.error}>{error}</p>}
 </form>;
}
