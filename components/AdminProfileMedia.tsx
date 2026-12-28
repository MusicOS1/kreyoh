"use client";
import {useState,type ChangeEvent} from "react";
import {useRouter} from "next/navigation";
import {updateManagedProfileMedia} from "../app/admin/(control)/users/profileMediaActions";
type Media={avatar:string;cover:string;photos:string[]};
type Target="avatar"|"cover"|"gallery";
// Compress client side so the action stays below Next's request body limit.
// JPEG encoding also flattens original file metadata and normalizes image type.
async function normalizedImage(file:File):Promise<Blob>{
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>15*1024*1024)throw Error("Choose a JPG, PNG or WebP image under 15 MB.");
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight)throw Error("Image could not be decoded.");
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  if(!ctx)throw Error("Image preview unavailable.");
  for(const max of [1920,1440,1080,800]){
   const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
   canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   ctx.fillStyle="#111111";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.88,.76,.64]){
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
    if(blob&&blob.size<=750*1024)return blob;
   }
  }
  throw Error("Image is too large after compression.");
 }finally{URL.revokeObjectURL(url);}
}
export default function AdminProfileMedia({userId,initial}:{userId:string;initial:Media}){
 const [media,setMedia]=useState(initial),[busy,setBusy]=useState(false),[result,setResult]=useState<{ok:boolean;message:string}|null>(null);
 const [pending,setPending]=useState<{target:Target;file:File;preview:string}|null>(null);
 const router=useRouter();
 function cancel(){if(pending)URL.revokeObjectURL(pending.preview);setPending(null);}
 function choose(target:Target,event:ChangeEvent<HTMLInputElement>){
  const file=event.target.files?.[0];event.target.value="";
  if(!file)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>15*1024*1024){setResult({ok:false,message:"Choose a JPG, PNG or WebP image under 15 MB."});return;}
  cancel();setPending({target,file,preview:URL.createObjectURL(file)});setResult(null);
 }
 async function change(target:Target,operation:"upload"|"remove"|"use",photo?:string){
  if(busy)return;setBusy(true);setResult(null);
  try{
   const fd=new FormData();fd.set("user_id",userId);fd.set("target",target);fd.set("operation",operation);
   if(photo)fd.set("photo",photo);
   if(operation==="upload"){if(!pending)throw Error("Choose an image first.");fd.set("image",await normalizedImage(pending.file),"profile.jpg");}
   const next=await updateManagedProfileMedia(fd);setResult({ok:next.ok,message:next.message});
   if(next.ok){setMedia(next.media);cancel();router.refresh();}
  }catch(error){setResult({ok:false,message:error instanceof Error?error.message:"Photo could not be saved."});}
  finally{setBusy(false);}
 }
 const tile=(target:"avatar"|"cover",label:string,url:string)=><div className="control-epk-image-tile"><strong>{label}</strong><div className={"control-epk-image "+target}>{url?<img src={url} alt={label}/>:<span>No image</span>}</div><div className="control-epk-media-buttons"><label className="control-epk-upload">{url?"Replace":"Upload"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>choose(target,e)}/></label>{url&&<button type="button" disabled={busy} onClick={()=>void change(target,"remove")}>Remove</button>}</div></div>;
 return <section className="control-epk-media" aria-label="Artist images">
  <h3>Profile images</h3><p className="control-epk-hint">Images save separately to Cloudflare. The cover and profile photo are independent.</p>
  <div className="control-epk-img-grid">{tile("avatar","Profile photo",media.avatar)}{tile("cover","Profile cover",media.cover)}</div>
  <div className="control-epk-gallery-heading"><h3>Photo gallery · {media.photos.length}/5</h3><label className="control-epk-upload">Add photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||media.photos.length>=5} onChange={e=>choose("gallery",e)}/></label></div>
  <div className="control-epk-gallery">{media.photos.map((photo,index)=><div className="control-epk-image-tile" key={photo}><div className="control-epk-image gallery"><img src={photo} alt={"Gallery photo "+(index+1)}/></div><div className="control-epk-media-buttons"><button type="button" disabled={busy||media.cover===photo} onClick={()=>void change("cover","use",photo)}>{media.cover===photo?"Current cover":"Use as cover"}</button><button type="button" disabled={busy} onClick={()=>void change("gallery","remove",photo)}>Remove</button></div></div>)}</div>
  {pending&&<div className="control-epk-preview"><img src={pending.preview} alt="Selected image preview"/><div><strong>Preview {pending.target==="avatar"?"profile photo":pending.target==="cover"?"cover":"gallery photo"}</strong><p>Confirm to replace or add this image.</p><div className="control-epk-media-buttons"><button type="button" disabled={busy} onClick={()=>void change(pending.target,"upload")}>{busy?"Saving…":"Save image"}</button><button type="button" disabled={busy} onClick={cancel}>Cancel</button></div></div></div>}
  {result&&<p role={result.ok?"status":"alert"} className={result.ok?"control-epk-success":"control-epk-error"}>{result.message}</p>}
 </section>;
}
