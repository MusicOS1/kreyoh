"use client";
import {useState} from "react";
import {MIN_PAYMENT_KES,MAX_PAYMENT_KES,PAYMENT_PRESETS} from "../lib/paymentAmount";
export default function PaymentAmountPicker({disabled=false,name="amount_kes"}:{disabled?:boolean;name?:string}){
 const [value,setValue]=useState(String(MIN_PAYMENT_KES));
 const amount=Number(value);
 const rangeValue=Math.min(MAX_PAYMENT_KES,Math.max(MIN_PAYMENT_KES,Number.isFinite(amount)?amount:MIN_PAYMENT_KES));
 return <fieldset disabled={disabled} style={{border:0,padding:0,margin:0,display:"grid",gap:10,minWidth:0}}>
  <legend>Amount (KES)</legend>
  <input aria-label="Payment amount in Kenyan shillings" name={name} type="number" required min={MIN_PAYMENT_KES} max={MAX_PAYMENT_KES} step={1} value={value} onChange={e=>setValue(e.target.value)}/>
  <input aria-label="Adjust payment amount" type="range" min={MIN_PAYMENT_KES} max={MAX_PAYMENT_KES} step={1} value={rangeValue} onChange={e=>setValue(e.target.value)} style={{width:"100%",accentColor:"#ff6a00"}}/>
  <div style={{display:"flex",justifyContent:"space-between",fontSize:12}}><span>KES 150</span><span>KES 20,000</span></div>
  <div style={{display:"flex",flexWrap:"wrap",gap:6}}>{PAYMENT_PRESETS.map(p=><button type="button" key={p} aria-pressed={amount===p} onClick={()=>setValue(String(p))} style={{minHeight:36,padding:"6px 10px",border:"1px solid #777",borderRadius:8,background:amount===p?"#ff6a00":"transparent",color:amount===p?"#111":"inherit"}}>{p.toLocaleString("en-KE")}</button>)}</div>
 </fieldset>;
}
