"use client";
import {useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {uploadAdminCoverWithFallback} from "../lib/adminCoverUpload";
import {prepareCoverArtwork,coverFileType,coverSizeLabel,COVER_UPLOAD_BYTES} from "../lib/prepareCoverArtwork";
type Prepared={attemptId:string;uploadUrl:string;contentType:string};
type Finished={message:string;coverVersion:string};
async function coverRequest<T>(payload:Record<string,string>):Promise<T>{
 const response=await fetch("/api/admin/releases/cover-replacement",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(55000)});
 if(response.redirected)throw Error("Your session needs renewal. Sign in again before saving.");
 const result=await response.json().catch(()=>null);
 if(!response.ok||!result?.ok)throw Error(result?.error||"Artwork save could not be confirmed. Retry saving the same image.");
 return result.value as T;
}

export default function AdminReleaseCoverReplacement({releaseId,linked=false}:{releaseId:string;linked?:boolean}){
 const [busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[notice,setNotice]=useState("");
 const form=useRef<HTMLFormElement>(null),router=useRouter();
 const [uploadedAttempt,setUploadedAttempt]=useState<string|null>(null),[savedVersion,setSavedVersion]=useState(""),[fileInfo,setFileInfo]=useState("");
 async function finish(attemptId:string){
  setNotice("Verifying and applying the artwork…");
  const saved=await coverRequest<Finished>({action:"finish",release_id:releaseId,attempt_id:attemptId});
  setNotice(saved.message);setSavedVersion(saved.coverVersion);setUploadedAttempt(null);form.current?.reset();setFileInfo("");setProgress(100);router.refresh();
 }
 async function retrySave(){if(busy||!uploadedAttempt)return;setBusy(true);try{await finish(uploadedAttempt);}catch(error){setNotice(error instanceof Error?error.message:"Artwork save not confirmed. Retry saving.");}finally{setBusy(false);}}
 if(linked)return <p className="fm-release-editor-note">For a project-linked release, replace cover artwork through the approved project release revision. This protects its existing sign-offs.</p>;
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy)return;
  const node=event.currentTarget,file=node.querySelector<HTMLInputElement>('input[name="cover_file"]')?.files?.[0];
  if(!file){setNotice("Choose the corrected cover artwork.");return;}
  if(!coverFileType(file.name)||file.size<1){setNotice("Choose a valid, non-empty JPG, PNG or WebP.");return;}
  const payload=new FormData(node);
  setBusy(true);setProgress(0);setNotice(file.size>COVER_UPLOAD_BYTES?"Preparing large artwork for upload…":"Authorising cover replacement…");
  try{
   const preparedFile=await prepareCoverArtwork(file);
   if(preparedFile!==file)setFileInfo(coverSizeLabel(file.size)+" → "+coverSizeLabel(preparedFile.size)+" · optimized without cropping. Your original file is unchanged.");
   // Never send the image bytes through a Server Action; the browser uploads directly to R2.
   payload.delete("cover_file");
   payload.set("release_id",releaseId);payload.set("file_name",preparedFile.name);payload.set("file_size",String(preparedFile.size));
   setUploadedAttempt(null);
   const prepared=await coverRequest<Prepared>({action:"prepare",release_id:releaseId,file_name:preparedFile.name,file_size:String(preparedFile.size),reason:String(payload.get("reason")||""),rights:String(payload.get("rights")||"")});
   setNotice("Uploading the corrected artwork…");
   await uploadAdminCoverWithFallback({
    releaseId,attemptId:prepared.attemptId,uploadUrl:prepared.uploadUrl,
    file:preparedFile,type:prepared.contentType,onProgress:setProgress,
    onFallback:()=>setNotice("Direct storage upload blocked. Using secure FACKTS upload instead…")
   });
   setUploadedAttempt(prepared.attemptId);
   await finish(prepared.attemptId);
  }catch(error){setNotice(error instanceof Error?error.message:"The old cover is still in place. Please retry.");}
  finally{setBusy(false);}
 }
 return <details className="fm-release-editor">
  <summary>Replace cover artwork</summary>
  <form ref={form} onSubmit={submit}>
   <p>Use a corrected artist-approved image. This preserves the song ID, recording, comments, likes and listening statistics.</p>
   <label>Corrected image<input type="file" name="cover_file" accept=".jpg,.jpeg,.png,.webp" required disabled={busy} onChange={event=>{const chosen=event.target.files?.[0];setNotice("");setFileInfo(chosen?coverSizeLabel(chosen.size)+(chosen.size>COVER_UPLOAD_BYTES?" · will be optimized automatically before uploading":" · ready to upload"):"");}}/></label>
   <p className="fm-release-editor-note">JPG, PNG or WebP. Larger images are automatically optimized to fit the 10 MB storage limit. No cropping.</p>
   {fileInfo&&<p role="status">{fileInfo}</p>}
   <label>Reason for the artwork correction<textarea name="reason" minLength={10} maxLength={500} rows={2} required disabled={busy} placeholder="e.g. Artist requested updated approved release artwork"/></label>
   <label className="fm-release-editor-check"><input type="checkbox" name="rights" required disabled={busy}/> I confirm the replacement image is authorised by the artist or rights holder.</label>
   <button type="submit" disabled={busy}>{busy?"Replacing cover…":"Verify and replace cover"}</button>
   {uploadedAttempt&&!busy&&<button type="button" onClick={retrySave}>Retry saving uploaded artwork</button>}
   {savedVersion&&<figure><img alt="Saved release artwork" src={`/api/releases/${releaseId}/media?kind=cover&v=${encodeURIComponent(savedVersion)}`} width={160} height={160} style={{objectFit:"cover",borderRadius:8,maxWidth:"100%"}}/><figcaption>Saved artwork</figcaption></figure>}
   {busy&&<progress max={100} value={progress} aria-label="Cover upload progress"/>}
   {notice&&<p role="status">{notice}</p>}
  </form>
 </details>;
}
