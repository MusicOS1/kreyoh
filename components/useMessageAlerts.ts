'use client';
import {createContext,createElement,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {useMusicIdentity} from './SessionExperience';
type Alerts={viewerId:string;unread:number;messageId:string|null;notificationId:string|null};
const Context=createContext<{alerts:Alerts|null;testSound:()=>Promise<boolean>}>({alerts:null,testSound:async()=>false});
export function MessageAlertsProvider({children}:{children:ReactNode}){
 const {identity}=useMusicIdentity(),viewerId=identity?.id;
 const [alerts,setAlerts]=useState<Alerts|null>(null);
 const audio=useRef<AudioContext|null>(null),pendingSound=useRef(false);
 function sound(){
  try{
   const ctx=audio.current;if(!ctx||ctx.state!=='running')return false;
   try{if(localStorage.getItem('fm-notification-sound')==='off')return false;}catch{}
   const gain=ctx.createGain();gain.gain.setValueAtTime(0.001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(0.22,ctx.currentTime+0.02);gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.42);gain.connect(ctx.destination);
   const tone=ctx.createOscillator();tone.type='sine';tone.frequency.setValueAtTime(740,ctx.currentTime);tone.frequency.setValueAtTime(990,ctx.currentTime+0.18);tone.connect(gain);tone.start();tone.stop(ctx.currentTime+0.44);tone.onended=()=>{tone.disconnect();gain.disconnect();};
   return true;
  }catch{return false;}
 }
 async function unlock(){
  try{
   if(!audio.current){const Constructor=window.AudioContext||(window as any).webkitAudioContext;if(!Constructor)return false;audio.current=new Constructor();}
   const ctx=audio.current;if(!ctx)return false;if(ctx.state!=='running')await Promise.race([ctx.resume(),new Promise(resolve=>setTimeout(resolve,1500))]);
   return ctx.state==='running';
  }catch{return false;}
 }
 async function testSound(){try{localStorage.setItem('fm-notification-sound','on');}catch{}const ready=await unlock();pendingSound.current=false;return ready&&sound();}
 useEffect(()=>{
  const gesture=()=>{void unlock().then(ready=>{if(ready&&pendingSound.current){pendingSound.current=false;sound();}});};
  // Keep the audio context alive across header, workspace and chat navigation.
  document.addEventListener('pointerdown',gesture,true);document.addEventListener('touchend',gesture,true);document.addEventListener('keydown',gesture,true);
  return()=>{document.removeEventListener('pointerdown',gesture,true);document.removeEventListener('touchend',gesture,true);document.removeEventListener('keydown',gesture,true);if(audio.current){void audio.current.close().catch(()=>{});audio.current=null;}};
 },[]);
 useEffect(()=>{
  pendingSound.current=false;if(!viewerId){setAlerts(null);return;}
  let alive=true,inFlight=false,previous:Alerts|null=null;
  const poll=async()=>{
   if(!alive||inFlight||document.visibilityState!=='visible'||!navigator.onLine)return;
   inFlight=true;const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
   try{
    const response=await fetch('/api/message-alerts',{cache:'no-store',signal:controller.signal});
    if(!response.ok)return;
    const next:Alerts=await response.json();if(!alive||next.viewerId!==viewerId)return;
    const message=Boolean(previous&&next.messageId&&previous.messageId!==next.messageId);
    const notification=Boolean(previous&&next.notificationId&&previous.notificationId!==next.notificationId);
    previous=next;
    setAlerts(old=>old?.viewerId===next.viewerId&&old.unread===next.unread&&old.messageId===next.messageId&&old.notificationId===next.notificationId?old:next);
    if(message)window.dispatchEvent(new Event('fm-new-message'));
    if(message||notification){if(!sound())pendingSound.current=true;}
   }catch{}finally{clearTimeout(timeout);inFlight=false;}
  };
  const refresh=()=>void poll();
  window.addEventListener('fm-notification-read',refresh);window.addEventListener('fm-identity-refresh',refresh);window.addEventListener('online',refresh);document.addEventListener('visibilitychange',refresh);
  void poll();const timer=setInterval(refresh,10000);
  return()=>{alive=false;clearInterval(timer);window.removeEventListener('fm-notification-read',refresh);window.removeEventListener('fm-identity-refresh',refresh);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[viewerId]);
 return createElement(Context.Provider,{value:{alerts,testSound}},children);
}
export function useMessageAlerts(viewerId:string|undefined,initial:number){const {alerts}=useContext(Context);return alerts&&alerts.viewerId===viewerId?alerts.unread:initial;}
export function NotificationSoundControl(){
 const {testSound}=useContext(Context);const [status,setStatus]=useState('');
 return createElement('div',{className:'fm-chat-sound'},createElement('button',{type:'button',onClick:async()=>{setStatus(await testSound()?'Test sound played. Sounds are enabled while FACKTS Music is open.':'Sound could not start. Check media volume and tap again.');}},'Enable / test notification sound'),status&&createElement('p',{role:'status'},status));
}
