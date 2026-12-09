"use client";

import {useEffect,useRef,useState,type ChangeEvent} from "react";
import {useConversation,type ChatWallpaper} from "./MemberConversation";

const choices:{id:ChatWallpaper;name:string;description:string}[]=[
 {id:"studio",name:"Studio Black",description:"FACKTS original"},
 {id:"embers",name:"Orange Pulse",description:"Warm, subtle pattern"},
 {id:"midnight",name:"Midnight",description:"Deep blue-black"},
 {id:"graphite",name:"Graphite",description:"Minimal dark grey"},
];

export default function ChatAppearanceControl(){
 const conversation=useConversation();
 const[open,setOpen]=useState(false),[error,setError]=useState("");
 const[all,setAll]=useState(true);
 const[saving,setSaving]=useState(false),[preview,setPreview]=useState<string|null>(null),[notice,setNotice]=useState("");const savingLock=useRef(false);
 const root=useRef<HTMLDivElement>(null),upload=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
  const escape=(event:KeyboardEvent)=>{if(event.key==="Escape")setOpen(false);};
  document.addEventListener("pointerdown",outside);
  document.addEventListener("keydown",escape);
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};
 },[open]);
 async function select(wallpaper:ChatWallpaper){
  if(savingLock.current||!conversation)return;
  savingLock.current=true;setSaving(true);setError("");
  try{if(!await conversation.setAppearance({wallpaper,image:wallpaper==="custom"?conversation.appearance.image:undefined},all))throw Error("Could not save this background on your device.");setOpen(false);}
  catch(err){setError(err instanceof Error?err.message:"Could not save background.");}
  finally{savingLock.current=false;setSaving(false);}
 }
 async function choosePhoto(event:ChangeEvent<HTMLInputElement>){
  const file=event.target.files?.[0];event.target.value="";setNotice("");
  if(!file||savingLock.current)return;
  if((file.type&&!["image/jpeg","image/png","image/webp"].includes(file.type))||file.size>12*1024*1024){
   setError("Choose a JPG, PNG or WebP photo under 12 MB.");return;
  }
  savingLock.current=true;setSaving(true);setError("");
  
  try{
   const source=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error("Could not read this photo."));reader.readAsDataURL(file);});
   const picture=new Image();
   await new Promise<void>((resolve,reject)=>{
    picture.onload=()=>resolve();picture.onerror=()=>reject(new Error("Photo could not be opened."));
    picture.src=source;
   });
   const scale=Math.min(1,720/Math.max(picture.naturalWidth,picture.naturalHeight));
   const canvas=document.createElement("canvas");
   canvas.width=Math.max(1,Math.round(picture.naturalWidth*scale));
   canvas.height=Math.max(1,Math.round(picture.naturalHeight*scale));
   const context=canvas.getContext("2d");
   if(!context)throw Error("Photo processing is unavailable.");
   context.fillStyle="#0b0b0b";context.fillRect(0,0,canvas.width,canvas.height);
   context.drawImage(picture,0,0,canvas.width,canvas.height);
   let image=canvas.toDataURL("image/jpeg",0.65);
   if(image.length>250_000)image=canvas.toDataURL("image/jpeg",0.45);
   if(image.length>500_000)throw Error("Try a smaller photo for your chat background.");
   setPreview(image);setOpen(true);setError("");
  }catch(err){setError(err instanceof Error?err.message:"Photo could not be applied.");}
  finally{savingLock.current=false;setSaving(false);}
 }
 async function applyPhoto(){
  if(!preview||savingLock.current||!conversation)return;savingLock.current=true;setSaving(true);setError("");
  try{if(!await conversation.setAppearance({wallpaper:"custom",image:preview},all))throw Error("Could not save this photo on your device. Free some storage and retry.");setPreview(null);setNotice(all?"Background saved for all conversations.":"Background saved on this device.");}
  catch(err){setError(err instanceof Error?err.message:"Could not save background.");}
  finally{savingLock.current=false;setSaving(false);}
 }
 return <div ref={root} className="fm-chat-appearance">
  <button type="button" className="fm-chat-appearance-trigger" onClick={()=>setOpen(value=>!value)} aria-expanded={open} aria-haspopup="dialog" aria-label="Change chat background" title="Chat background">◈</button>
  {open&&<section className="fm-chat-appearance-panel" role="dialog" aria-label="Chat background settings">
   <div className="fm-chat-appearance-heading"><div><strong>Chat background</strong><small>Choose one background for all chats or customise this chat</small></div><button type="button" aria-label="Close background settings" onClick={()=>setOpen(false)}>×</button></div>
   <label className="fm-chat-wallpaper-scope"><input type="checkbox" checked={all} onChange={event=>setAll(event.target.checked)} disabled={saving}/> Apply to all conversations</label>{all&&<p className="fm-chat-wallpaper-note">Replaces individual chat backgrounds and uses one shared image.</p>}
   <div className="fm-chat-wallpaper-grid">{choices.map(choice=><button key={choice.id} type="button" className={"fm-chat-wallpaper-option fm-preview-"+choice.id} aria-pressed={conversation?.appearance.wallpaper===choice.id} disabled={saving} onClick={()=>void select(choice.id)}>
     <span className="fm-chat-wallpaper-swatch" aria-hidden="true"><i/><i/><i/></span><strong>{choice.name}</strong><small>{choice.description}</small>
    </button>)}</div>
   {conversation?.appearance.image&&<button type="button" className="fm-chat-use-photo" disabled={saving} onClick={()=>void select("custom")}>Use my saved photo</button>}
   <input ref={upload} className="sr-only" tabIndex={-1} type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} aria-label="Upload a chat background photo"/>
   <button type="button" className="fm-chat-upload-wallpaper" disabled={saving} onClick={()=>upload.current?.click()}>{saving?"Saving background…":"+ Choose photo from phone"}</button>
   {preview&&<div className="fm-chat-photo-preview"><img src={preview} alt="Selected chat background preview"/><button type="button" disabled={saving} onClick={()=>void applyPhoto()}>Save background</button></div>}{notice&&<p role="status" className="fm-chat-wallpaper-note">{notice}</p>}<p className="fm-chat-wallpaper-note">Saved privately on this device. Photos are not sent to FACKTS.</p>
   {saving&&<p role="status">Saving your background…</p>}{error&&<p role="alert" className="fm-chat-appearance-error">{error}</p>}
  </section>}
 </div>;
}
