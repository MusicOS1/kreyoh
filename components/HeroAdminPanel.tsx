"use client";
import {useActionState,useState,useRef} from "react";
import Link from "next/link";
import AdminEditorialImageUpload from "./AdminEditorialImageUpload";
import FeaturedArtistAdmin from "./FeaturedArtistAdmin";
import type {MusicArtist} from "../lib/musicArtistsTypes";
import {backgroundFormAction} from "../lib/backgroundInteraction";
import {fanHeroAreas,type FanHeroArea,type FanHeroConfig} from "../lib/fanHeroConfig";

type Artwork={id:string;title:string;artist_name:string;has_cover:boolean};
const destination:Record<FanHeroArea,string>={
 "for-you":"/fan?tab=For%20You","artwork":"/fan?tab=For%20You","artists":"/fan?tab=Artists","albums":"/fan?tab=Albums%20%26%20EPs",
 "shows":"/fan?tab=Shows","billboard":"/billboard","library":"/fan?tab=My%20Library",
 "following":"/fan?tab=Following","recent":"/fan?tab=Recently%20played",
 "profile":"/fan/profile","inbox":"/messages"
};
type ImageDraft={image:string;releaseId:string};
function SingleHeroEditor({area,config,artwork,onImageDraft,onWorking}:{area:FanHeroArea;config:FanHeroConfig;artwork:Artwork[];onImageDraft:(draft:ImageDraft)=>void;onWorking:(busy:boolean)=>void}){
 const imageDraft=useRef<ImageDraft>({image:config.image,releaseId:config.releaseId});
 const uploadInFlight=useRef(false);
 const save=backgroundFormAction<{message:string;ok:boolean}>("hero",{message:"",ok:false});
 const [state,action,pending]=useActionState(async(previous:{message:string;ok:boolean},form:FormData)=>{
  if(uploadInFlight.current)return {message:"Finish uploading the picture before publishing.",ok:false};
  form.set("image",imageDraft.current.image);form.set("releaseId",imageDraft.current.releaseId);
  onWorking(true);try{return await save(previous,form);}finally{onWorking(false);}
 },{message:"",ok:false});
 const [title,setTitle]=useState(config.title),[eyebrow,setEyebrow]=useState(config.eyebrow),
  [description,setDescription]=useState(config.description),[image,setImage]=useState(config.image),
  [releaseId,setReleaseId]=useState(config.releaseId),[layout,setLayout]=useState(config.layout),
  [ctaLabel,setCtaLabel]=useState(config.ctaLabel),[ctaHref,setCtaHref]=useState(config.ctaHref),
  [enabled,setEnabled]=useState(config.enabled);
 const [imageUploading,setImageUploading]=useState(false);
 function updateImageDraft(next:ImageDraft){imageDraft.current=next;setImage(next.image);setReleaseId(next.releaseId);onImageDraft(next);}
 function uploading(next:boolean){uploadInFlight.current=next;setImageUploading(next);onWorking(next);}
 const missingArtwork=area==="artwork"&&enabled&&!image.trim()&&!releaseId;
 const selection=fanHeroAreas.find(item=>item.id===area)!;
 const artworkUrl=releaseId?"/api/releases/"+releaseId+"/media?kind=cover":image||"/branding/fackts-creative-community.jpg";
 return <form className="hero-admin-editor" action={action}>
  <input type="hidden" name="area" value={area}/>
  <div className="hero-admin-settings">
   <div className="hero-admin-header"><div><span className="eyebrow">CONTROL ROOM / VISUAL EDITOR</span><h3>{selection.label}</h3></div>
    <label className="hero-admin-switch"><input type="checkbox" name="enabled" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Publish custom hero</label>
   </div>
   <div className="hero-admin-fields">
    <label>Headline <input name="title" required={enabled} maxLength={100} value={title} placeholder={selection.fallback} onChange={e=>setTitle(e.target.value)}/></label>
    <label>Eyebrow <input name="eyebrow" maxLength={70} value={eyebrow} placeholder="FACKTS MUSIC / YOUR SPACE" onChange={e=>setEyebrow(e.target.value)}/></label>
    <label className="hero-admin-wide">Supporting text <textarea name="description" maxLength={300} rows={3} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Give the hero a real purpose, not generic copy." /></label>
    <label>Layout <select name="layout" value={layout} onChange={e=>setLayout(e.target.value as FanHeroConfig["layout"])}>
      <option value="editorial">Editorial · blended artwork</option>
      <option value="immersive">Immersive · full photography</option>
      <option value="spotlight">Spotlight · floating cover</option>
     </select></label>
    <label>Use a published song cover <select name="releaseId" value={releaseId} onChange={e=>updateImageDraft({...imageDraft.current,releaseId:e.target.value})}>
      <option value="">Use my image URL below</option>{artwork.filter(item=>item.has_cover).map(item=><option key={item.id} value={item.id}>{item.title} · {item.artist_name}</option>)}
     </select></label>
    <label className="hero-admin-wide">Image URL (optional when a song is selected) <input name="image" value={image} maxLength={600} onChange={e=>updateImageDraft({...imageDraft.current,image:e.target.value})} placeholder="https://… or upload below"/></label>
    <div className="hero-admin-wide"><AdminEditorialImageUpload image={releaseId?"":image} onUploaded={url=>updateImageDraft({image:url,releaseId:""})} onBusyChange={uploading}/></div>
    <label>Button label <input name="ctaLabel" value={ctaLabel} maxLength={45} onChange={e=>setCtaLabel(e.target.value)} placeholder="Explore music"/></label>
    <label>Button destination <input name="ctaHref" value={ctaHref} maxLength={250} onChange={e=>setCtaHref(e.target.value)} placeholder="/listen"/></label>
   </div>
   <p className="hero-admin-hint">Use the cover selector for artwork already on FACKTS. Upload a picture directly from your device or paste a secure image URL. Hero copy and layout can be changed here at any time.</p>
   {missingArtwork&&<p role="alert" className="hero-admin-error">Choose a published song cover or upload an image before publishing Artwork of the Week.</p>}
   <div className="hero-admin-save"><button type="submit" disabled={pending||imageUploading||missingArtwork}>{pending?"Saving…":enabled?"Publish hero":"Save without publishing"}</button>{state.message&&<span role="status" className={state.ok?"hero-admin-success":"hero-admin-error"}>{state.message}</span>}</div>
  </div>
  <aside className={"hero-admin-preview hero-preview-"+layout}>
    <span className="eyebrow">LIVE DESIGN PREVIEW</span>
    <div className="hero-admin-preview-canvas">
     <img src={artworkUrl} alt="Chosen hero artwork"/>
     <div className="hero-admin-preview-copy">
      <small>{eyebrow||"FACKTS MUSIC"}</small><h4>{title||selection.fallback}</h4><p>{description||"Describe what your visitors will find here."}</p>
      <b>{ctaLabel||"Start listening"} →</b>
     </div>
    </div>
    <span>Preview only · {enabled?"Save to publish this custom hero":"Default automatic hero active — enable Publish custom hero and save"} · <Link href={destination[area]} target="_blank" rel="noopener noreferrer">Open live page ↗</Link></span>
  </aside>
 </form>;
}
export default function HeroAdminPanel({configs,artwork,artists,featuredArtistId}:{configs:Record<FanHeroArea,FanHeroConfig>;artwork:Artwork[];artists:MusicArtist[];featuredArtistId:string}){
 const [selected,setSelected]=useState<FanHeroArea>("for-you");
 const [drafts,setDrafts]=useState<Partial<Record<FanHeroArea,ImageDraft>>>({});
 const [working,setWorking]=useState(false);
 return <section className="hero-admin-panel">
   <header><span className="eyebrow">FACKTS MUSIC / EDITORIAL SYSTEM</span><h2>Hero studio</h2><p>Control every listening hero. Pick the actual artwork, edit the copy and CTA, and choose how the image blends into the layout. To publish a custom hero, enable “Publish custom hero” and save. Otherwise, the page keeps its automatic design.</p></header>
   <div className="hero-admin-tabs" role="group" aria-label="Hero locations">{fanHeroAreas.map(item=><button type="button" key={item.id} aria-pressed={selected===item.id} disabled={working} onClick={()=>setSelected(item.id)}>{item.label}{configs[item.id].enabled&&<span aria-label="Customised">●</span>}</button>)}</div>
   {selected==="for-you"&&<FeaturedArtistAdmin artists={artists} selectedArtistId={featuredArtistId} customForYouEnabled={configs["for-you"].enabled}/>}
   <SingleHeroEditor key={selected} area={selected} config={{...configs[selected],...drafts[selected]}} artwork={artwork} onImageDraft={draft=>setDrafts(old=>({...old,[selected]:draft}))} onWorking={setWorking}/>
 </section>;
}
