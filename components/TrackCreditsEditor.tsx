"use client";
import {useState} from "react";
import {backgroundInteraction} from "../lib/backgroundInteraction";
import {creatorDisplayName} from "../lib/profileIdentity";
import {trackCreditRoles} from "../lib/trackCreditRoles";
type Credit={id:string;user_id:string;contribution_role:string;approved:boolean;profiles?:any};
type Member={id:string;name:string};
type ExternalCredit={id:string;profile_id?:string|null;credited_name:string;contribution_role:string;approved:boolean;contact?:string|null;evidence_reference?:string|null};
export default function TrackCreditsEditor({projectId,trackId,canManage,members,directory,initial,external,onExternal}:{projectId:string;trackId:string;canManage:boolean;members:Member[];directory:Member[];initial:Credit[];external:ExternalCredit[];onExternal:(rows:ExternalCredit[])=>void}){
 const [credits,setCredits]=useState(initial),[editing,setEditing]=useState<string|null>(null),[person,setPerson]=useState(""),[role,setRole]=useState("artist"),[pending,setPending]=useState(false),[feedback,setFeedback]=useState<{error?:string;success?:string}>({}),[needsReload,setNeedsReload]=useState(false);
 const [source,setSource]=useState("member"),[name,setName]=useState(""),[contact,setContact]=useState(""),[evidence,setEvidence]=useState(""),[verify,setVerify]=useState(false),[search,setSearch]=useState("");
 function beginExternal(row:ExternalCredit){setEditing(row.id);setSource(row.profile_id?"registered":"external");setPerson(row.profile_id||"");setName(row.credited_name);setRole(row.contribution_role);setContact(row.contact||"");setEvidence(row.evidence_reference||"");setVerify(false);setSearch("");setFeedback({});}
 function begin(row?:Credit){setSource("member");setName("");setContact("");setEvidence("");setVerify(false);setSearch("");setEditing(row?.id||"new");setPerson(row?.user_id||"");setRole(row?.contribution_role||"artist");setFeedback({});}
 async function save(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(pending||needsReload)return;
  const data=new FormData(event.currentTarget);setPending(true);setFeedback({});
  try{
   const result=await backgroundInteraction<{error?:string;success?:string;credits?:Credit[];external?:ExternalCredit[]}>(source==="member"?"trackCredit":"externalTrackCredit",data);
   setFeedback(result);
   if(result.success){if(result.credits){setCredits(result.credits);setEditing(null);}else if(result.external){onExternal(result.external);setEditing(null);}else setNeedsReload(true);}
  }catch{setFeedback({error:"Could not confirm the save. Refresh this song before retrying."});setNeedsReload(true);}
  finally{setPending(false);}
 }
 return <section id="credits" className="panel track-credit-editor">
  <div className="rights-heading"><h2>Song credits</h2><a className="rights-button rights-secondary" href="#split-agreement">Back to split agreement ↑</a></div><p>Record who contributed to this song. Credits are separate from ownership splits.</p>
  {!credits.length&&!external.length&&<p>No credits recorded yet.</p>}
  {credits.map(row=><div className="credit-line" key={row.id}><div><strong>{creatorDisplayName(Array.isArray(row.profiles)?row.profiles[0]:row.profiles)}</strong><small>{row.contribution_role.replaceAll("_"," ")} · {row.approved?"Verified":"Pending verification"}</small></div>{canManage&&<button className="rights-button rights-secondary" type="button" disabled={pending||needsReload} onClick={()=>begin(row)}>Edit credit</button>}</div>)}
  {external.map(row=><div className="credit-line" key={row.id}><div><strong>{row.credited_name}</strong><small>{row.contribution_role.replaceAll("_"," ")} · {row.profile_id?"Registered outside project":"External"} · {row.approved?"Verified":"Pending verification"}</small></div>{canManage&&<button className="rights-button rights-secondary" type="button" disabled={pending||needsReload} onClick={()=>beginExternal(row)}>Edit credit</button>}</div>)}
  {canManage&&<button className="rights-button rights-primary" type="button" disabled={pending||needsReload} onClick={()=>begin()}>+ Add credit</button>}
  {!canManage&&<p>Project leadership can edit credits. Contact your project lead if a correction is needed.</p>}
  {editing!==null&&<form onSubmit={save}>
   <input type="hidden" name="project_id" value={projectId}/><input type="hidden" name="track_id" value={trackId}/><input type="hidden" name="credit_id" value={editing==="new"?"":editing}/>
   <label>Contributor type<select value={source} disabled={editing!=="new"||pending||needsReload} onChange={e=>{setSource(e.target.value);setPerson("");setName("");setSearch("");}}><option value="member">Project member</option><option value="registered">Registered artist outside project</option><option value="external">External contributor</option></select></label>
   {source==="member"?<label>Contributor<select name="user_id" required value={person} onChange={e=>setPerson(e.target.value)} disabled={pending||needsReload}><option value="">Choose contributor</option>{person&&!members.some(m=>m.id===person)&&<option value={person}>Inactive contributor — choose another</option>}{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>:source==="registered"?<><label>Search artists<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search registered artists"/></label><label>Registered artist<select name="profile_id" required value={person} onChange={e=>setPerson(e.target.value)} disabled={pending||needsReload}><option value="">Choose artist</option>{directory.filter(m=>!members.some(x=>x.id===m.id)&&(m.id===person||m.name.toLowerCase().includes(search.toLowerCase()))).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label></>:<label>Credited name<input name="credited_name" required maxLength={100} value={name} onChange={e=>setName(e.target.value)} disabled={pending||needsReload}/></label>}
   {source!=="member"&&<><label>Private contact (optional)<input name="contact" maxLength={180} value={contact} onChange={e=>setContact(e.target.value)}/></label>{editing!=="new"&&<><label><input type="checkbox" name="verify" value="yes" checked={verify} onChange={e=>setVerify(e.target.checked)}/> Record independent verification</label>{verify&&<label>Evidence reference<input name="evidence_reference" required minLength={10} maxLength={2000} value={evidence} onChange={e=>setEvidence(e.target.value)} placeholder="Signed agreement or confirmed credit reference"/></label>}</>}</>}
   <label>Role<select name="contribution_role" required value={role} onChange={e=>setRole(e.target.value)} disabled={pending||needsReload}>{!trackCreditRoles.some(r=>r===role)&&<option value={role}>{role} — select a supported role</option>}{trackCreditRoles.map(r=><option value={r} key={r}>{r.replaceAll("_"," ")}</option>)}</select></label>
   <button className="rights-button rights-primary" type="submit" disabled={pending||needsReload}>{pending?"Saving…":"Save credit"}</button><button className="rights-button rights-secondary" type="button" disabled={pending} onClick={()=>{setEditing(null);setFeedback({});}}>Cancel</button>
  </form>}
  {feedback.error&&<p role="alert">{feedback.error}</p>}{feedback.success&&<p role="status">{feedback.success}</p>}
  {needsReload&&<button type="button" onClick={()=>window.location.reload()}>Reload this song</button>}
 </section>;
}
