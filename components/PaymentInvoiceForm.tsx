"use client";
import {useState} from "react";
import {paymentPurposeLabel} from "../lib/paymentPurposeCatalog";
import {TUKO_PROJECT_ID} from "../lib/financeBackoffice";
type Choice={id:string;name:string;scope:string;enabled:boolean};
type Account={id:string;project_id:string;name:string};
export default function PaymentInvoiceForm({action,choices,projects,accounts,projectId,enabled,sessions=[]}:{action:(fd:FormData)=>void|Promise<void>;choices:Choice[];projects:{id:string;name:string}[];accounts:Account[];projectId?:string;enabled:boolean;sessions?:{id:string;name:string}[]}){
 const [project,setProject]=useState(projectId||""),[purpose,setPurpose]=useState("recording_session");
 const available=choices.filter(p=>p.scope==="both"||p.scope===(project?"project":"platform"));const selected=available.find(p=>p.id===purpose);
 return <form action={action} className="operations-form" style={{display:"grid",gap:12,maxWidth:680}}>
 {projectId?<input type="hidden" name="project_id" value={projectId}/>:<label>Receiving account<select name="project_id" value={project} disabled={!enabled} onChange={e=>{setProject(e.target.value);setPurpose("recording_session");}}><option value="">FACKTS Music business</option>{projects.map(p=><option value={p.id} key={p.id}>{p.id===TUKO_PROJECT_ID?"Third Culture — "+p.name:p.name}</option>)}</select></label>}
 <label>Payment purpose<select name="purpose" value={purpose} onChange={e=>setPurpose(e.target.value)} disabled={!enabled}>{available.map(p=><option value={p.id} key={p.id}>{paymentPurposeLabel(p.id,project)}{p.enabled?"":" — approval required"}</option>)}</select></label>
 {selected&&!selected.enabled&&<p role="status">Merchant approval is required before this category can collect live payments.</p>}
 {purpose==="membership_fee"&&<><label>{project===TUKO_PROJECT_ID?"Third Culture member":"Member account"}<select name="member_account_id" required defaultValue="" key={project}><option value="">Select member</option>{accounts.filter(a=>a.project_id===project).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Membership month<input type="month" name="member_period" required defaultValue={new Date().toISOString().slice(0,7)}/></label></>}
 <label>Description<input name="description" required minLength={3} maxLength={240} placeholder="What the payer is paying for" disabled={!enabled}/></label>
 <label>Amount (KES)<input name="amount_kes" required type="number" min={3} max={150000} step={1} disabled={!enabled}/></label>
 <label>Payer email (optional)<input name="payer_email" type="email" disabled={!enabled}/></label>
 {purpose==="recording_session"&&sessions.length>0&&<label>Session (optional)<select name="session_id"><option value="">No session linked</option>{sessions.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label>}
 <button type="submit" disabled={!enabled||!selected?.enabled}>Create payment link</button></form>;
}
