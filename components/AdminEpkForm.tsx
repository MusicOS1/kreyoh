"use client";
import {useState,type FormEvent,type ReactNode} from "react";
import {useRouter} from "next/navigation";
import {saveManagedCreatorProfile} from "../app/admin/(control)/actions";
export default function AdminEpkForm({children}:{children:ReactNode}){
 const [busy,setBusy]=useState(false),[result,setResult]=useState<{ok:boolean;message:string}|null>(null);
 const router=useRouter();
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy)return;
  const data=new FormData(event.currentTarget);
  setBusy(true);setResult(null);
  try{const saved=await saveManagedCreatorProfile(data);setResult(saved);if(saved.ok)router.refresh();}
  catch{setResult({ok:false,message:"Could not save profile. Check your access and try again."});}finally{setBusy(false);}
 }
 return <form onSubmit={save} className="control-profile-add control-epk-form">
  {children}
  <div className="control-epk-save"><button type="submit" disabled={busy}>{busy?"Saving…":"Save artist profile"}</button>{result&&<p role={result.ok?"status":"alert"} className={result.ok?"control-epk-success":"control-epk-error"}>{result.message}</p>}</div>
 </form>;
}
