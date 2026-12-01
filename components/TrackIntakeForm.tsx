"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getReusableBeatOptions, prepareReusableTrackIntake } from "../app/tracks/reuseActions";

import {productionFileError} from "../lib/productionPolicy";
import {productionUploadRequest,transferProductionFile} from "../lib/productionTransfer";

type BeatOption = { id:string; title:string|null; beat_code:string|null; producer_name:string|null; };
type MemberOption = { id:string; name:string; };
type CreditRow = { key:string; userId:string; role:string; };

const creditRoles = [
  ["artist","Artist"],["featured_artist","Featured artist"],["producer","Producer"],
  ["songwriter","Songwriter / composer"],["engineer","Recording engineer"],
  ["mix_engineer","Mix engineer"],["mastering_engineer","Mastering engineer"],
  ["vocalist","Vocalist"],["instrumentalist","Instrumentalist"],["a&r","A&R"],
  ["manager","Manager"],["visual_creative","Visual creative"],["other","Other contribution"],
] as const;

function newCredit():CreditRow {
  return { key: crypto.randomUUID(), userId:"", role:"artist" };
}

export default function TrackIntakeForm({beats,members,scope}:{beats:BeatOption[];members:MemberOption[];scope:string}) {
  const router=useRouter();
  const prepared=useRef<{signature:string;trackId:string;uploadId?:string}|null>(null);
  const formRef=useRef<HTMLFormElement>(null);
  const [step,setStep]=useState(1);
  const [progress,setProgress]=useState(0);
  const [pendingTrack,setPendingTrack]=useState("");
  const [credits,setCredits]=useState<CreditRow[]>([newCredit()]);
  const [allBeats,setAllBeats]=useState<BeatOption[]>(beats);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");

  useEffect(()=>{
    let mounted=true;
    getReusableBeatOptions()
      .then((rows:any[])=>{
        if(!mounted)return;
        setAllBeats((rows||[]).map((beat:any)=>({
          id:beat.id,title:beat.title,beat_code:beat.beat_code,producer_name:beat.producer_name,
        })));
      })
      .catch(()=>undefined);
    return()=>{mounted=false};
  },[]);

  const beatOptions=useMemo(()=>{
    const map=new Map<string,BeatOption>();
    [...beats,...allBeats].forEach(beat=>map.set(beat.id,beat));
    return Array.from(map.values());
  },[beats,allBeats]);

  function updateCredit(key:string,change:Partial<CreditRow>){
    setCredits(current=>current.map(credit=>credit.key===key?{...credit,...change}:credit));
  }

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy)return;
    const formData=new FormData(event.currentTarget);
    setBusy(true);setError("");setMessage("");
    let createdTrackId="";

    try{
      const file=formData.get("track_file");
      if(!(file instanceof File)||file.size<=0)throw new Error("Choose the track audio you want to upload.");

      const chosenCredits=credits.filter(c=>c.userId);
      if(!chosenCredits.length)throw new Error("Add at least one person to the track credits.");

      const issue=productionFileError(file.name,file.type,file.size,String(formData.get("asset_kind")));if(issue)throw new Error(issue);
      const prep=new FormData();
      prep.set("production_flow","true");
      prep.set("working_title",String(formData.get("working_title")||""));
      prep.set("track_code",String(formData.get("track_code")||""));
      prep.set("beat_id",String(formData.get("beat_id")||""));
      prep.set("development_status",String(formData.get("development_status")||"in_development"));
      prep.set("asset_kind",String(formData.get("asset_kind")||"demo"));
      prep.set("file_name",file.name);
      prep.set("file_type",file.type||"application/octet-stream");
      prep.set("file_size",String(file.size));
      chosenCredits.forEach(c=>{prep.append("credit_user_id",c.userId);prep.append("credit_role",c.role);});

      const signature=JSON.stringify([...prep.entries(),["modified",file.lastModified]]);
      const intakeKey='fackts-production-intake-v1:'+scope;
      if(!prepared.current){try{prepared.current=JSON.parse(localStorage.getItem(intakeKey)||'null');}catch{}}
      if(prepared.current)setPendingTrack(prepared.current.trackId);
      if(prepared.current&&prepared.current.signature!==signature)throw new Error("Resume the saved recording first, or open its existing track to finish uploading audio.");
      if(!prepared.current){
        prepared.current={signature,trackId:crypto.randomUUID()};
        localStorage.setItem(intakeKey,JSON.stringify(prepared.current));
      }
      // Persist the track identity before the server call. A lost response can be retried.
      if(!prepared.current.uploadId){
        prep.set("track_id",prepared.current.trackId);
        const signed=await prepareReusableTrackIntake(prep);
        if(signed.trackId!==prepared.current.trackId)throw new Error("Track registration did not match this retry.");
        setPendingTrack(signed.trackId);
      }
      createdTrackId=prepared.current.trackId;
      const key='fackts-production-transfer-v1:'+createdTrackId;
      if(!prepared.current.uploadId){const result=await productionUploadRequest({action:'start',trackId:createdTrackId,name:file.name,type:file.type,size:file.size,kind:formData.get('asset_kind'),note:formData.get('version_note')});prepared.current.uploadId=result.id!;localStorage.setItem(intakeKey,JSON.stringify(prepared.current));localStorage.setItem(key,JSON.stringify({id:result.id,signature:JSON.stringify([file.name,file.size,file.lastModified,String(formData.get('asset_kind')),String(formData.get('version_note')||'')])}));}
      try{await transferProductionFile(file,prepared.current.uploadId!,setProgress,new AbortController().signal);}
      catch(cause){if((cause as {code?:string})?.code!=='TRANSFER_EXPIRED')throw cause;
       const result=await productionUploadRequest({action:'start',trackId:createdTrackId,name:file.name,type:file.type||'application/octet-stream',size:file.size,kind:formData.get('asset_kind'),note:formData.get('version_note')});
       prepared.current.uploadId=result.id!;localStorage.setItem(intakeKey,JSON.stringify(prepared.current));localStorage.setItem(key,JSON.stringify({id:result.id,signature:JSON.stringify([file.name,file.size,file.lastModified,String(formData.get('asset_kind')),String(formData.get('version_note')||'')])}));
       await transferProductionFile(file,result.id!,setProgress,new AbortController().signal);
      }
      localStorage.removeItem(key);localStorage.removeItem(intakeKey);prepared.current=null;setPendingTrack("");

      setCredits([newCredit()]);
      formRef.current?.reset();
      setStep(1);
      setMessage("Your song is saved privately. Only authorised project members can hear it. When ready, submit a release for approval.");
      setBusy(false);
      router.refresh();
    }catch(cause){
      // Keep the valid registered track and resumable transfer; a retry reuses its ID.
      setBusy(false);
      setError((createdTrackId?"Your track is saved; audio transfer is not yet complete. ":"")+(cause instanceof Error?cause.message:"The track could not be uploaded."));
    }
  }

  function nextStep(){
    const form=formRef.current;
    if(!form)return;
    if(step===1){
      const fields=new FormData(form);
      const title=String(fields.get("working_title")||"").trim();
      const file=fields.get("track_file");
      if(!title){setError("Give your track a title first.");return;}
      if(!(file instanceof File)||!file.size){setError("Choose the audio file before continuing.");return;}
    }
    setError("");
    setStep(current=>Math.min(3,current+1));
  }

  return <form ref={formRef} onSubmit={submit} className="panel track-intake-form artist-track-wizard" aria-label="Upload a project track">
    <div className="artist-track-steps" aria-label="Upload progress">
      <span aria-current={step===1?"step":undefined}>1. Audio</span>
      <span aria-current={step===2?"step":undefined}>2. Details</span>
      <span aria-current={step===3?"step":undefined}>3. Credits</span>
    </div>
    <div className="artist-wizard-pane" style={{display:step===1?"block":"none"}} aria-hidden={step!==1}>
      <h3>Start with the music</h3>
      <p>Choose your recording and title. It stays private in this project until you deliberately submit it for release approval.</p>
      <div className="track-intake-grid">
        <label>Track title *<input name="working_title" required={step===1} placeholder="Working or final title" /></label>
        <label>Audio file *<input name="track_file" type="file" accept="audio/*" required={step===1} /></label>
      </div>
    </div>
    <div className="artist-wizard-pane" style={{display:step===2?"block":"none"}} aria-hidden={step!==2}>
      <h3>Track details</h3>
      <p>All of these are optional. Existing defaults are kept unless you change them.</p>
      <div className="track-intake-grid">
        <label>Source beat
          <select name="beat_id" defaultValue="">
            <option value="">Original track / no library beat</option>
            {beatOptions.map(beat=><option key={beat.id} value={beat.id}>{beat.beat_code||"BEAT"} — {beat.title||"Untitled beat"}{beat.producer_name?` · ${beat.producer_name}`:""}</option>)}
          </select>
          <small>A beat stays in the library and can be used on more than one song.</small>
        </label>
        <label>Starting stage
          <select name="development_status" defaultValue="in_development">
            <option value="in_development">In Development</option><option value="revision">Revision</option>
            <option value="in_studio">In Studio</option><option value="mixing">Mixing</option>
            <option value="mastering">Mastering</option>
          </select>
        </label>
        <label>Audio version type
          <select name="asset_kind" defaultValue="demo">
            <option value="demo">Demo</option><option value="rough_mix">Rough mix</option>
            <option value="mix">Mix</option><option value="master">Master</option><option value="reference">Reference</option>
          </select>
        </label>
        <label>Track code <input name="track_code" placeholder="Generated if left blank" /></label>
        <label>First-version note <input name="version_note" maxLength={280} placeholder="Demo context or changes needed" /></label>
      </div>
    </div>
    <section className="track-credit-editor artist-wizard-pane" style={{display:step===3?"block":"none"}} aria-hidden={step!==3}>
      <div className="track-credit-heading">
        <div><span className="eyebrow">REQUIRED · BEFORE UPLOAD</span><h3>Who worked on this recording?</h3></div>
        <button type="button" className="track-credit-add" disabled={busy} onClick={()=>setCredits(c=>[...c,newCredit()])}>+ Add contributor</button>
      </div>
      <p>Select at least one project member and their contribution role. Saving does not publish the track. Credits are not ownership or royalty agreements.</p>
      <div className="track-credit-rows">
        {credits.map((credit,index)=><div className="track-credit-row" key={credit.key}>
          <span>{String(index+1).padStart(2,"0")}</span>
          <label className="intake-contributor">Contributor
            <select aria-label={`Contributor ${index+1}`} value={credit.userId} onChange={e=>updateCredit(credit.key,{userId:e.target.value})}>
              <option value="">Choose project member</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          <label className="intake-role">Role
            <select aria-label={`Credit role ${index+1}`} value={credit.role} onChange={e=>updateCredit(credit.key,{role:e.target.value})}>
              {creditRoles.map(([value,label])=><option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button className="intake-remove" type="button" disabled={credits.length===1||busy} onClick={()=>setCredits(c=>c.filter(item=>item.key!==credit.key))}>Remove</button>
        </div>)}
      </div>
      <p className="artist-external-credit-hint">Featured artist not yet registered? You can type their name in the <a href="/billboard/submit">release credits editor</a>. Project track credits still require an active project member.</p>
    </section>
    {busy&&<progress value={progress} max={100} aria-label="Initial track upload progress"/>}
    {pendingTrack&&<p><a href={`/tracks#track-${pendingTrack}`}>Track saved — resume its audio upload →</a></p>}
    {error&&<div className="form-error-alert" role="alert">{error}</div>}
    {message&&<div className="form-success-alert" role="status">{message}</div>}
    <div className="artist-wizard-controls">
      {step>1&&<button type="button" disabled={busy} onClick={()=>{setError("");setStep(current=>current-1);}}>Back</button>}
      {step<3?<button type="button" disabled={busy} onClick={nextStep}>Continue ↗</button>:
        <button type="submit" className="track-intake-submit" disabled={busy}>{busy?"Uploading track…":"Upload track"}</button>}
    </div>
  </form>;
}
