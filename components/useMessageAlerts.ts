'use client';
import {useEffect,useRef,useState} from 'react';
type Alerts={viewerId:string;unread:number;messageId:string|null;notificationId:string|null;messageMuted?:boolean};
export function useMessageAlerts(viewerId:string|undefined,initial:number){
 const [alerts,setAlerts]=useState<Alerts|null>(null);
 const audio=useRef<AudioContext|null>(null);
 useEffect(()=>{
  if(!viewerId)return;
  let alive=true,inFlight=false,previous:Alerts|null=null;
  const unlock=()=>{try{if(!audio.current)audio.current=new AudioContext();if(audio.current.state==='suspended')void audio.current.resume().catch(()=>{});}catch{}};
  const sound=()=>{try{
   const ctx=audio.current;if(!ctx||ctx.state!=='running'||localStorage.getItem('fm-notification-sound')==='off')return;
   const gain=ctx.createGain();gain.gain.setValueAtTime(0.0001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(0.12,ctx.currentTime+0.015);gain.gain.exponentialRampToValueAtTime(0.0001,ctx.currentTime+0.28);gain.connect(ctx.destination);
   const tone=ctx.createOscillator();tone.type='sine';tone.frequency.setValueAtTime(700,ctx.currentTime);tone.frequency.setValueAtTime(940,ctx.currentTime+0.12);tone.connect(gain);tone.start();tone.stop(ctx.currentTime+0.30);tone.onended=()=>{tone.disconnect();gain.disconnect();};
  }catch{}};
  const poll=async()=>{
   if(!alive||inFlight||document.visibilityState!=='visible'||!navigator.onLine)return;
   inFlight=true;
   try{
    const response=await fetch('/api/message-alerts',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!response.ok)return;
    const next:Alerts=await response.json();if(!alive||next.viewerId!==viewerId)return;
    const message=Boolean(previous&&next.messageId&&previous.messageId!==next.messageId);
    const notification=Boolean(previous&&next.notificationId&&previous.notificationId!==next.notificationId);
    previous=next;
    setAlerts(old=>old?.viewerId===next.viewerId&&old.unread===next.unread&&old.messageId===next.messageId&&old.notificationId===next.notificationId?old:next);
    if(message)window.dispatchEvent(new Event('fm-new-message'));
    if((message&&!next.messageMuted)||notification)sound();
   }catch{}finally{inFlight=false;}
  };
  const refresh=()=>void poll();
  window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock);
  window.addEventListener('fm-notification-read',refresh);window.addEventListener('fm-identity-refresh',refresh);window.addEventListener('online',refresh);document.addEventListener('visibilitychange',refresh);
  void poll();const timer=setInterval(refresh,5000);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);window.removeEventListener('fm-notification-read',refresh);window.removeEventListener('fm-identity-refresh',refresh);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',refresh);if(audio.current){void audio.current.close().catch(()=>{});audio.current=null;}};
 },[viewerId]);
 return alerts&&alerts.viewerId===viewerId?alerts.unread:initial;
}
