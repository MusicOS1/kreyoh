"use client";
import {useEffect,useRef,useState} from "react";
import {activeLyricIndex,loadLyrics,type LyricLine} from "../lib/synchronizedLyrics";
import styles from "./SynchronizedLyrics.module.css";

type Props={id:string;title:string;artist:string;position:number;duration:number;playing:boolean;onClose:()=>void;onSeek:(seconds:number)=>void;onToggle:()=>void;onPrevious:()=>void;onNext:()=>void};
export default function SynchronizedLyrics(props:Props){
 const {id,title,artist,position,duration,playing,onClose,onSeek,onToggle,onPrevious,onNext}=props;
 const dialog=useRef<HTMLDialogElement>(null),list=useRef<HTMLDivElement>(null),active=useRef<HTMLButtonElement>(null);
 const [result,setResult]=useState<{id:string;lines?:LyricLine[];error?:boolean}>();
 const [retry,setRetry]=useState(0),[follow,setFollow]=useState(true);
 useEffect(()=>{
  const node=dialog.current;
  if(node&&!node.open)node.showModal();
  return()=>{if(node?.open)node.close();};
 },[]);
 useEffect(()=>{
  let live=true;
  setResult(undefined);
  setFollow(true);
  if(list.current)list.current.scrollTop=0;
  void loadLyrics(id).then(lines=>{if(live)setResult({id,lines});},()=>{if(live)setResult({id,error:true});});
  return()=>{live=false;};
 },[id,retry]);
 const data=result?.id===id?result:undefined;
 const lines=data?.lines||[];
 const index=activeLyricIndex(lines,position);
 useEffect(()=>{
  const box=list.current, line=active.current;
  if(!box||!follow)return;
  if(!line){box.scrollTop=0;return;}
  box.scrollTo({top:box.scrollTop+line.getBoundingClientRect().top-box.getBoundingClientRect().top-(box.clientHeight-line.clientHeight)/2,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
 },[index,follow,id,data]);
 const format=(n:number)=>`${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,"0")}`;
 const safeDuration=Number.isFinite(duration)?Math.max(0,duration):0;
 return <dialog ref={dialog} className={styles.dialog} aria-label="Synchronized lyrics" onCancel={event=>{event.preventDefault();onClose();}}>
  <div className={styles.shell}>
   <header className={styles.header}>
    <div><span className={styles.brand}>FACKTS MUSIC / LYRICS</span><h2>{title}</h2><p>{artist}</p></div>
    <button type="button" autoFocus onClick={onClose} aria-label="Close lyrics" className={styles.close}>×</button>
   </header>
   <div className={styles.toolbar}>{lines.length>0&&<button type="button" aria-pressed={follow} onClick={()=>setFollow(v=>!v)}>{follow?"Following playback":"Follow playback"}</button>}</div>
   <div ref={list} className={styles.lines} onWheel={()=>setFollow(false)} onTouchStart={()=>setFollow(false)}>
    {!data?<p role="status">Loading lyrics…</p>:data.error?<div role="status"><p>Lyrics temporarily unavailable.</p><button type="button" onClick={()=>setRetry(n=>n+1)}>Try again</button></div>:!lines.some(line=>line.text)?<p role="status">Lyrics have not been published for this song yet.</p>:lines.map((line,i)=><button type="button" key={i} ref={i===index?active:undefined} aria-current={i===index?"true":undefined} className={i===index?styles.active:styles.line} disabled={!safeDuration||line.time>safeDuration} onClick={()=>{onSeek(line.time);setFollow(true);}}>{line.text||"· · ·"}</button>)}
   </div>
   <footer className={styles.footer}>
    <div className={styles.progress}><span>{format(Math.max(0,position||0))}</span><input aria-label="Seek lyrics playback" type="range" min={0} max={safeDuration} step={0.1} value={Math.min(safeDuration,Math.max(0,position||0))} disabled={!safeDuration} onChange={e=>onSeek(Number(e.target.value))}/><span>{format(safeDuration)}</span></div>
    <div className={styles.controls}><button type="button" onClick={onPrevious} aria-label="Previous track">‹</button><button type="button" className={styles.play} onClick={onToggle} aria-label={playing?"Pause":"Play"}><span aria-hidden="true" className={playing?styles.pauseMark:styles.playMark}/></button><button type="button" onClick={onNext} aria-label="Next track">›</button></div>
   </footer>
  </div>
 </dialog>;
}
