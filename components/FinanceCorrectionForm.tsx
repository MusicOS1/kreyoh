"use client";
import {useState} from "react";
export default function FinanceCorrectionForm({action,projectId,id,source,accounts=[],enabled=true}:{action:(fd:FormData)=>void|Promise<void>;projectId:string;id:string;source:"membership"|"revenue";accounts?:{id:string;project_id:string;name:string}[];enabled?:boolean}){
 const [op,setOp]=useState("reverse");
 return <details><summary>Correct transaction</summary><form action={action} style={{display:"grid",gap:8,minWidth:180}}>
 <input type="hidden" name="project_id" value={projectId}/><input type="hidden" name="transaction_id" value={id}/><input type="hidden" name="source" value={source}/>
 <label>Correction<select name="operation" value={op} onChange={e=>setOp(e.target.value)} disabled={!enabled}><option value="reverse">Reverse duplicate / incorrect entry</option>{source==="revenue"&&<option value="reclassify">Move to membership</option>}</select></label>
 {op==="reclassify"&&<><label>Member account<select name="account_id" required defaultValue=""><option value="">Choose account</option>{accounts.filter(a=>a.project_id===projectId).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Fee month<input name="payment_period" type="month" required/></label><label>Receipt reference<input name="payment_reference" required minLength={3} maxLength={120}/></label><label>Method<select name="payment_method"><option>M-PESA</option><option>Bank transfer</option><option>Cash</option><option>Paystack / M-PESA</option><option>Other</option></select></label></>}
 <label>Reason<textarea name="reason" required minLength={5} maxLength={500} disabled={!enabled}/></label><label><input type="checkbox" name="proof_checked" value="yes" required disabled={!enabled}/> I checked the original receipt.</label>
 <button disabled={!enabled}>{op==="reclassify"?"Move to membership":"Reverse entry"}</button><small>Original entry remains in the audit trail. This does not refund a payment.</small></form></details>;
}
