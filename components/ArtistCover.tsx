'use client';
import {useEffect,useRef,useState} from 'react';
import {useListening} from './ListeningProvider';
import ReleaseAudienceActions from './ReleaseAudienceActions';
import styles from './ArtistCover.module.css';

type Cover={version:string,image_id:string|null,x:number,y:number};
type Props={id:string,name:string,avatar?:string,legacy?:string,initial:Cover|null,editable:boolean,
 userId?:string,following:boolean,first?:string,details:string};

async function optimize(file:File){
 if(file.size>24000000||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error();
 const image=new Image(),url=URL.createObjectURL(file);
 try{
  image.src=url;await image.decode();
  const scale=Math.min(1,1800/image.naturalWidth,1500/image.naturalHeight);
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);
  canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);
  return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob&&blob.size<=4000000?resolve(blob):reject(),'image/jpeg',.9));
 }finally{URL.revokeObjectURL(url)}
}
export default function ArtistCover({id,name,avatar,legacy,initial,editable,userId,following,first,details}:Props){
 const {play}=useListening();
 const [saved,setSaved]=useState(initial),[editing,edit]=useState(false),[busy,wait]=useState(false);
 const [photo,setPhoto]=useState<Blob>(),[preview,setPreview]=useState(''),[notice,tell]=useState('');
 const [x,setX]=useState(50),[y,setY]=useState(50),[remove,setRemove]=useState(false);
 const input=useRef<HTMLInputElement>(null);
 const endpoint='/api/artist-cover?id='+id;
 const current=saved?(saved.image_id?endpoint+'&image='+saved.image_id:''):legacy;
 const src=editing?(remove?'':preview||current):current;
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);
 function reset(){
  setPhoto(undefined);setPreview('');setRemove(false);tell('');setX(saved?.x??50);setY(saved?.y??50);
 }
 async function choose(file:File){
  wait(true);tell('');
  try{
   const data=await optimize(file);
   setPhoto(data);setPreview(URL.createObjectURL(data));setRemove(false);setX(50);setY(50);
  }catch{tell('Choose a JPEG, PNG or WebP photo under 24 MB.')}
  finally{wait(false)}
 }
 async function save(){
  wait(true);tell('');
  const form=new FormData();
  form.set('version',saved?.version||'');form.set('x',String(x));form.set('y',String(y));
  if(remove)form.set('remove','1');else if(photo)form.set('photo',photo,'cover.jpg');
  try{
   const response=await fetch(endpoint,{method:'POST',headers:{'x-artist-cover':'1'},body:form});
   if(response.status===409){tell('This profile changed. Refresh before editing again.');return}
   if(!response.ok)throw Error();
   setSaved(await response.json());edit(false);setPreview('');setPhoto(undefined);
  }catch{tell('Could not confirm the change. Retry or cancel to return to your saved cover.')}
  finally{wait(false)}
 }
 async function share(){
  const url=location.origin+location.pathname;
  try{if(navigator.share)await navigator.share({title:name,url});
   else{await navigator.clipboard.writeText(url);tell('Profile link copied.')}}
  catch(error){if((error as Error).name!=='AbortError')tell(url)}
 }
 return <section className={styles.wrap} aria-label="Artist">
  <div className={styles.hero} data-empty={!src}>
   {src&&<img key={src} className={styles.photo} src={src} alt="" fetchPriority="high" onError={e=>e.currentTarget.hidden=true}
    style={{objectPosition:(editing?x:saved?.x??50)+'% '+(editing?y:saved?.y??50)+'%'}}/>}
   {editable&&!editing&&<button className={styles.edit} onClick={()=>{reset();edit(true)}}>Edit cover</button>}
   <div className={styles.identity}>
    {avatar?<img src={avatar} alt={name+' profile photo'}/>:<b>{name.slice(0,1)}</b>}
    <div><h1>{name}</h1>{details&&<p>{details}</p>}</div>
   </div>
  </div>
  {editable&&editing?<fieldset className={styles.tools} disabled={busy}>
   <legend>Cover preview</legend>
   <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void choose(file)}}/>
   <div><button onClick={()=>input.current?.click()}>{src?'Replace photo':'Upload photo'}</button>
    {current&&!remove&&<button onClick={()=>{setRemove(true);tell('Save to remove your cover.')}}>Remove cover</button>}</div>
   {src&&(photo||saved?.image_id)&&<>
    <label>Horizontal<input type="range" value={x} onChange={e=>setX(+e.target.value)}/></label>
    <label>Vertical<input type="range" value={y} onChange={e=>setY(+e.target.value)}/></label>
   </>}
   <div><button className={styles.primary} disabled={!remove&&!photo&&!saved?.image_id} onClick={save}>{busy?'Working…':'Save cover'}</button>
   <button onClick={()=>{reset();edit(false)}}>Cancel</button></div>
  </fieldset>:editable?null:<div className={styles.actions}>
   {first&&<button className={styles.primary} onClick={()=>play(first)}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1L15 8L3 15Z"/></svg>Play</button>}
   {userId!==id&&<ReleaseAudienceActions artistId={id} userId={userId} following={following} compactFollow/>}
   <button className={styles.share} aria-label="Share" title="Share" onClick={share}>
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
     <circle cx="5" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8 10.5l7-4M8 13.5l7 4"/>
    </svg>
   </button>
  </div>}
  {notice&&<p role="status">{notice}</p>}
 </section>
}
