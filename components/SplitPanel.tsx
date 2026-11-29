'use client';
import Link from 'next/link';
import {useState} from 'react';
import SplitPlanEditor,{SplitAction,SplitUpdateContext} from './SplitPlanEditor';
import {creatorDisplayName} from '../lib/profileIdentity';
export default function SplitPanel({projectId,track,userId,canManage,members,external=[],initial}:{projectId:string;track:any;userId:string;canManage:boolean;members:any[];external?:any[];initial:{rows:any[];version:number;status:string}}){
 const[state,setState]=useState(initial),[notice,setNotice]=useState(''),[editorOpen,setEditorOpen]=useState(initial.rows.length===0&&canManage),[dirty,setDirty]=useState(false),[reloadRequired,setReloadRequired]=useState(false);
 const {rows,version,status}=state;const context={projectId,trackId:track.id,version};
 const total=rows.reduce((sum:number,row:any)=>sum+Math.round(Number(row.percentage)*100),0)/100;
 const first=(value:any)=>Array.isArray(value)?value[0]:value;
 const nameFor=(row:any)=>row.external_credit_id?(external.find(c=>c.id===row.external_credit_id)?.credited_name||"External contributor"):creatorDisplayName(first(row.profiles));
 const allocationMembers=[...members,...external.map(c=>({id:"external:"+c.id,name:c.credited_name+" · "+c.contribution_role+" (external)"}))];
 const confirmed=rows.filter(row=>row.status==='confirmed').length;
 const ready=rows.length>0&&total===100&&status==='draft';
 const statusLabel=status==='confirmed'?'Agreement confirmed':status==='awaiting_confirmation'?'Awaiting contributor acceptance':ready?'Ready to send':rows.length?'Draft allocation':'No agreement yet';
 const myPending=rows.filter(row=>row.contributor_id===userId&&row.status==='awaiting_confirmation');
 return <SplitUpdateContext.Provider value={result=>{if(result.snapshot){setState(result.snapshot);setDirty(false);if(result.snapshot.status!=='draft')setEditorOpen(false);}else if(result.success)setReloadRequired(true);if(result.success)setNotice(result.success);}}>
 <section id="split-agreement" className="panel split-detail">
 <nav className="rights-actions" aria-label="Song rights navigation"><Link className="rights-button rights-secondary" href="/splits">← All songs</Link><a className="rights-button rights-secondary" href="#credits">Add or edit credits ↓</a><Link className="rights-button rights-secondary" href={`/track-records/${track.id}`}>Song details & files →</Link></nav>
 <div className="rights-heading"><div><span className="eyebrow">SPLIT AGREEMENT</span><h2>{track.working_title}</h2></div><span className="rights-status" data-status={status}>{statusLabel}</span></div>
 <div className="rights-steps" aria-label="Agreement progress"><div data-done={rows.length>0&&total===100}><strong>1. Allocate shares</strong><span>{total.toFixed(2)}% of 100%</span></div><div data-done={status!=='draft'}><strong>2. Send agreement</strong><span>{status==='draft'?'Not sent':'Sent for review'}</span></div><div data-done={status==='confirmed'}><strong>3. Contributor acceptance</strong><span>{confirmed} of {rows.length} shares confirmed</span></div></div>
 <p>Version {version} · Review the complete allocation before accepting. Saving a revised agreement resets all prior confirmations.</p>
 {notice&&<p className="form-success-alert" role="status">{notice}</p>}
 {reloadRequired&&<div role="alert"><p>The current agreement version could not be loaded. Reload before making another change.</p><button className="rights-button rights-primary" type="button" onClick={()=>window.location.reload()}>Reload agreement</button></div>}
 {canManage&&!reloadRequired&&<div className="rights-management">
 <h3>{status==='confirmed'?'Confirmed agreement':status==='awaiting_confirmation'?'Agreement sent':'Prepare agreement'}</h3>
 {status==='draft'&&<p>{ready?'All 100% allocated. Send the saved agreement to contributors for individual acceptance.':'Add contributors and allocate exactly 100%, then save the draft.'}</p>}
 {status==='awaiting_confirmation'&&<p>Each registered project contributor must accept their own share. External acceptance must be independently documented.</p>}
 {status==='confirmed'&&<p>Every allocation in this version has been accepted. Any revision requires renewed acceptance.</p>}
 <div className="rights-actions"><button className="rights-button rights-secondary" type="button" aria-expanded={editorOpen} aria-controls="allocation-editor" onClick={()=>setEditorOpen(v=>!v)}>{editorOpen?'Hide allocation editor':rows.length?'Edit allocations':'Create split agreement'}</button>
 {status==='draft'&&<SplitAction context={context} operation="send" label="Send agreement for review" disabled={!ready||dirty}/>}</div>
 {dirty&&<p role="status">Save your changes before sending or accepting this agreement.</p>}
 {status==='draft'&&!ready&&<p className="rights-hint">Sending becomes available after saving a complete 100% allocation.</p>}
 </div>}
 <h3>Agreement allocations</h3>
 <div className="split-table-wrap"><table><thead><tr><th>Contributor</th><th>Role</th><th>Share</th><th>Acceptance</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td data-label="Contributor">{nameFor(row)}{row.contributor_id===userId?' (you)':''}</td><td data-label="Role">{row.contribution_role}</td><td data-label="Share">{Number(row.percentage).toFixed(2)}%</td><td data-label="Acceptance"><span className="rights-status" data-status={row.status}>{row.status==='confirmed'?'Accepted':row.status==='awaiting_confirmation'?'Awaiting acceptance':'Draft'}</span>{row.confirmed_at&&<small className="rights-date">{new Date(row.confirmed_at).toLocaleDateString('en-KE',{timeZone:'Africa/Nairobi'})}</small>}</td></tr>)}</tbody></table></div>
 {!rows.length&&<p>No shares drafted yet. Project management can create the agreement.</p>}
 {myPending.length>0&&<h3>Your acceptance is required</h3>}
 {rows.filter(row=>row.contributor_id===userId).map(row=><div key={`${row.id}-${version}`} className="split-my-share">{row.status==='awaiting_confirmation'&&<SplitAction context={context} operation="confirm" splitId={row.id} label={`Accept my ${row.percentage}% share (${row.contribution_role})`} disabled={reloadRequired||dirty}/>} {status!=='draft'&&<details className="rights-disclosure"><summary>Request a change to my share</summary><SplitAction context={context} operation="request_change" splitId={row.id} label="Send change request" disabled={reloadRequired||dirty}/></details>}</div>)}
 {canManage&&rows.filter(row=>row.external_credit_id&&row.status==="awaiting_confirmation").map(row=><details className="rights-disclosure" key={row.id}><summary>Record external consent — {nameFor(row)} ({row.percentage}%)</summary><SplitAction context={context} operation="confirm_external" splitId={row.id} label="Record documented acceptance" disabled={reloadRequired||dirty}/></details>)}
 {canManage&&!reloadRequired&&<div className="split-editor-container" id="allocation-editor" hidden={!editorOpen}><h3>Allocation editor</h3><SplitPlanEditor key={`${track.id}-${version}`} context={context} status={status} members={allocationMembers} initialRows={rows.map(row=>({contributor_id:row.external_credit_id?"external:"+row.external_credit_id:row.contributor_id,contribution_role:row.contribution_role,percentage:String(row.percentage)}))} onDirtyChange={setDirty}/></div>}
 {!canManage&&!myPending.length&&status==='draft'&&<p className="rights-hint">Your project lead prepares and sends the agreement. You can review and accept your share when it is sent.</p>}
 <p className="rights-hint">This is the recorded platform split agreement, not a separate executed legal contract or automatic royalty payment.</p>
 </section></SplitUpdateContext.Provider>;
}
