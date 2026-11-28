"use client";
import {useState} from "react";
import {backgroundInteraction} from "../lib/backgroundInteraction";
import {creatorDisplayName} from "../lib/profileIdentity";
import {trackCreditRoles} from "../lib/trackCreditRoles";
type Credit={id:string;user_id:string;contribution_role:string;approved:boolean;profiles?:any};
type Member={id:string;name:string};
export default function TrackCreditsEditor({projectId,trackId,canManage,members,initial}:{projectId:string;trackId:string;canManage:boolean;members:Member[];initial:Credit[]}){
 const [credits,setCredits]=useState(initial),[editing,setEditing]=useState<string|null>(null),[person,setPerson]=useState(""),[role,setRole]=useState("artist"),[pending,setPending]=useState(false),[feedback,setFeedback]=useState<{error?:string;success?:string}>({}),[needsReload,setNeedsReload]=useState(false);
 function begin(row?:Credit){setEditing(row?.id||"new");setPerson(row?.user_id||"");setRole(row?.contribution_role||"artist");setFeedback({});}
 async function save(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(pending||needsReload)return;
  const data=new FormData(event.currentTarget);setPending(true);setFeedback({});
  try{
   const result=await backgroundInteraction<{error?:string;success?:string;credits?:Credit[]}>("trackCredit",data);
   setFeedback(result);
   if(result.success){if(result.credits){setCredits(result.credits);setEditing(null);}else setNeedsReload(true);}
  }catch{setFeedback({error:"Could not confirm the save. Refresh this song before retrying."});setNeedsReload(true);}
  finally{setPending(false);}
 }
 return <section id="credits" className="panel track-credit-editor">
  <h2>Song credits</h2><p>Record who contributed to this song. Credits are separate from ownership splits.</p>
  {!credits.length&&<p>No credits recorded yet.</p>}
  {credits.map(row=><div className="credit-line" key={row.id}><div><strong>{creatorDisplayName(Array.isArray(row.profiles)?row.profiles[0]:row.profiles)}</strong><small>{row.contribution_role.replaceAll("_"," ")} · {row.approved?"Verified":"Pending verification"}</small></div>{canManage&&<button type="button" disabled={pending||needsReload} onClick={()=>begin(row)}>Edit credit</button>}</div>)}
  {canManage&&<button type="button" disabled={pending||needsReload} onClick={()=>begin()}>+ Add credit</button>}
  {!canManage&&<p>Project leadership can edit credits. Contact your project lead if a correction is needed.</p>}
  {editing!==null&&<form onSubmit={save}>
   <input type="hidden" name="project_id" value={projectId}/><input type="hidden" name="track_id" value={trackId}/><input type="hidden" name="credit_id" value={editing==="new"?"":editing}/>
   <label>Contributor<select name="user_id" required value={person} onChange={e=>setPerson(e.target.value)} disabled={pending||needsReload}><option value="">Choose contributor</option>{person&&!members.some(m=>m.id===person)&&<option value={person}>Inactive contributor — choose another</option>}{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
   <label>Role<select name="contribution_role" required value={role} onChange={e=>setRole(e.target.value)} disabled={pending||needsReload}>{!trackCreditRoles.some(r=>r===role)&&<option value={role}>{role} — select a supported role</option>}{trackCreditRoles.map(r=><option value={r} key={r}>{r.replaceAll("_"," ")}</option>)}</select></label>
   <button type="submit" disabled={pending||needsReload}>{pending?"Saving…":"Save credit"}</button><button type="button" disabled={pending} onClick={()=>{setEditing(null);setFeedback({});}}>Cancel</button>
  </form>}
  {feedback.error&&<p role="alert">{feedback.error}</p>}{feedback.success&&<p role="status">{feedback.success}</p>}
  {needsReload&&<button type="button" onClick={()=>window.location.reload()}>Reload this song</button>}
 </section>;
}
