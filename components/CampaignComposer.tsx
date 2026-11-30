"use client";
import {useMemo,useState} from "react";
import {renderCampaignEmail,safeCampaignLink,campaignButtonLabel} from "../lib/campaignEmailTemplate";
type Person={id:string;name:string;email:string;types:string[];eligible:boolean;eligibilityReason:string};
export default function CampaignComposer({people,enabled,ready,testEnabled}:{people:Person[];enabled:boolean;ready:boolean;testEnabled:boolean}){
 const [query,setQuery]=useState(""),[filter,setFilter]=useState("All"),[selected,setSelected]=useState<string[]>([]),[subject,setSubject]=useState(""),[body,setBody]=useState(""),[category,setCategory]=useState("survey"),[link,setLink]=useState(""),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [attempt,setAttempt]=useState("");
 const [buttonLabel,setButtonLabel]=useState("");
 const visible=useMemo(()=>people.filter(p=>(filter==="All"||(filter==="Artist"?p.types.includes("Artist"):filter==="Fan"?p.types.some(t=>t==="Fan"||t==="Listener"):!p.types.some(t=>["Artist","Fan","Listener"].includes(t))))&&[p.name,p.email,...p.types].join(" ").toLowerCase().includes(query.toLowerCase())),[people,query,filter]);
 const selectedPeople=people.filter(p=>selected.includes(p.id));
 const recipients=selectedPeople.filter(p=>p.eligible);
 const blocked=selectedPeople.length-recipients.length;
 const count=new Set(recipients.map(p=>p.email)).size;
 const valid=!!subject.trim()&&!!body.trim()&&count>0&&count<=100&&recipients.length<=100&&(!link||!!safeCampaignLink(link));
 const change=()=>{setReview(false);setMessage("");setAttempt("");};
 const toggle=(id:string)=>{change();setSelected(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);};
 const selectAll=()=>{change();setSelected(people.map(p=>p.id));};
 const selectVisible=()=>{change();setSelected(s=>Array.from(new Set([...s,...visible.map(p=>p.id)])));};
 const sendTest=async()=>{if(!testEnabled||!review||busy)return;setBusy(true);try{const response=await fetch('/api/admin/email-campaigns/test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subject,body,category,link,buttonLabel})});const result=await response.json();setMessage(result.message||'Test status unavailable.');}catch{setMessage('Test status unavailable. Check the FACKTS inbox before trying again.');}finally{setBusy(false);}};
 const send=async()=>{if(!enabled||!review||!valid||busy||!attempt)return;setBusy(true);try{const response=await fetch("/api/admin/email-campaigns",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:attempt,ids:recipients.map(p=>p.id),subject,body,category,link,buttonLabel})});const result=await response.json();setMessage(result.message||"Send status unavailable.");if(response.ok){setSelected([]);setReview(false);setAttempt("");}}catch{setMessage("Send status unconfirmed. Check campaign history before creating another send.");}finally{setBusy(false);}};
 return <section className="control-panel" style={{display:"grid",gap:16}}>
 <div><h2>Choose recipients</h2><p>{people.length} accounts · {selectedPeople.length} selected · {count} ready to email</p><p>{!ready?"Email permissions are not set up yet. You can select recipients and preview your email, but sending is unavailable.":!enabled?"Preview mode: you can select recipients and preview your email; no emails will be sent.":"You can select any account. Only accounts with recorded email permission can receive optional campaigns."}</p></div>
 <fieldset disabled={busy} style={{display:"grid",gap:12,border:0,padding:0,minWidth:0}}>
 <div className="control-picker"><input aria-label="Search recipients" placeholder="Search name or email" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Recipient type" value={filter} onChange={e=>setFilter(e.target.value)}>{["All","Artist","Fan","Other"].map(t=><option key={t}>{t}</option>)}</select><button type="button" onClick={selectAll}>Select all ({people.length})</button>{(filter!=="All"||query.trim())&&<button type="button" onClick={selectVisible}>Select filtered ({visible.length})</button>}<button type="button" onClick={()=>{change();setSelected([]);}}>Clear selection</button></div>
 <div className="control-user-checks" style={{maxHeight:260,overflowY:"auto"}}>{visible.map(p=><label key={p.id}><input type="checkbox" aria-label={"Select "+p.name+" ("+p.email+")"} checked={selected.includes(p.id)} onChange={()=>toggle(p.id)}/><span style={{minWidth:0,overflowWrap:"anywhere"}}><strong>{p.name}</strong><small>{p.email||"No email"} · {p.types.join(", ")||"Unclassified"} · {p.eligibilityReason}</small></span></label>)}</div>
 {blocked>0&&<p role="status">{blocked} selected account{blocked===1?"":"s"} cannot receive this campaign yet. They remain selected but will not be sent an email. See each account’s status above.</p>}
 <h2>Compose message</h2>
 <div className="control-picker" style={{display:"grid",gap:12}}>
 <label>Campaign type<select value={category} onChange={e=>{change();setCategory(e.target.value);}}><option value="survey">Survey</option><option value="marketing">Marketing</option><option value="update">Community update</option></select></label>
 <label>Subject<input maxLength={150} value={subject} onChange={e=>{change();setSubject(e.target.value);}} placeholder="Tell us about your FACKTS Music experience"/></label>
 <label>Message<textarea rows={7} maxLength={10000} value={body} onChange={e=>{change();setBody(e.target.value);}} placeholder="Write your email here…"/></label>
 <label>Optional survey or material link<input type="url" value={link} onChange={e=>{change();setLink(e.target.value);}} placeholder="https://"/></label>
 {link&&<label>Button text<input maxLength={40} placeholder={campaignButtonLabel(category)} value={buttonLabel} onChange={e=>{change();setButtonLabel(e.target.value);}}/></label>}
 <button type="button" disabled={!subject.trim()||!body.trim()||(!!link&&!safeCampaignLink(link))} onClick={()=>{setReview(true);setAttempt(crypto.randomUUID());setMessage("");}}>Preview email</button>
 </div>
 {review&&<div style={{border:"1px solid #444",padding:16,borderRadius:8,overflowWrap:"anywhere"}}><h3>{subject}</h3><p>From: FACKTS Music &lt;info@facktsafrica.co.ke&gt;<br/>Reply to: facktsafrica@gmail.com</p><iframe title="Branded email preview" sandbox="" srcDoc={renderCampaignEmail({subject,body,category,link,buttonLabel})} style={{display:"block",width:"100%",height:680,border:"0",background:"#eee"}}/><small>Preview uses the same email template as delivery. Unsubscribe link is individual to each recipient.</small><p>{selectedPeople.length} selected · {count} unique email addresses ready to receive · {blocked} accounts excluded. Each eligible recipient receives a private email.</p>{!enabled&&<p>Sending is disabled in this preview or until campaign setup is completed.</p>}{enabled&&count===0&&<p>No selected account currently has permission to receive this campaign.</p>}<button type="button" disabled={!testEnabled||busy} onClick={sendTest}>Send test to FACKTS Africa Gmail</button>{!testEnabled&&<p>Test delivery is available only in the approved production environment with the email key configured.</p>}<button type="button" disabled={!valid||!enabled||busy} onClick={send}>{busy?"Submitting…":"Confirm and send to "+count}</button></div>}
 </fieldset>{message&&<p role="status">{message}</p>}
 </section>;
}
