
'use client';
import {createContext,createElement,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {useMusicIdentity} from './SessionExperience';
type Alerts={viewerId:string;unread:number;messageUnreadCount?:number;messageId:string|null;notificationId:string|null;messageSender?:string|null;messageUnread?:boolean;notificationTitle?:string|null;notificationUnread?:boolean};
type Tone='pulse'|'chime'|'soft'|'silent';
type Popup={id:string;title:string;body:string;path:string};
const tones:Tone[]=['pulse','chime','soft','silent'];
const labels:Record<Tone,string>={pulse:'FACKTS Pulse',chime:'Chime',soft:'Soft',silent:'Silent'};
const native=()=>typeof navigator!=='undefined'&&/FacktsMusicAndroid\/\d+/.test(navigator.userAgent);
const nativePush=()=>typeof navigator!=='undefined'&&(/FacktsNativePush\/1/.test(navigator.userAgent)||Number(navigator.userAgent.match(/FacktsMusicAndroid\/(\d+)/)?.[1]||0)>=4);
const desktopBrowser=()=>!native()&&!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const key=(id:string)=>'fm-notification-tone:'+id;
const readTone=(id:string):Tone=>{try{const t=localStorage.getItem(key(id));return tones.includes(t as Tone)?t as Tone:'pulse';}catch{return 'pulse';}};
const Context=createContext<{alerts:Alerts|null;tone:Tone;chooseTone:(tone:Tone)=>Promise<boolean>}>({alerts:null,tone:'pulse',chooseTone:async()=>false});
export function MessageAlertsProvider({children}:{children:ReactNode}){
 const {identity}=useMusicIdentity(),viewerId=identity?.id;
 const [alerts,setAlerts]=useState<Alerts|null>(null),[tone,setTone]=useState<Tone>('pulse'),[popup,setPopup]=useState<Popup|null>(null);
 const audio=useRef<AudioContext|null>(null),pendingSound=useRef(false),toneRef=useRef<Tone>('pulse'),viewer=useRef(viewerId),popupTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 viewer.current=viewerId;
 function sound(choice=toneRef.current){
  if(choice==='silent')return true;
  try{
   const ctx=audio.current;if(!ctx||ctx.state!=='running')return false;
   const patterns={pulse:[740,990],chime:[660,880,1100],soft:[440,550]};
   const freqs=patterns[choice],gain=ctx.createGain(),now=ctx.currentTime,duration=freqs.length*.15+.08;
   gain.gain.setValueAtTime(0.001,now);gain.gain.exponentialRampToValueAtTime(choice==='soft' ? .10 : .22,now+.02);gain.gain.exponentialRampToValueAtTime(.001,now+duration);gain.connect(ctx.destination);
   const oscillator=ctx.createOscillator();oscillator.type='sine';freqs.forEach((f,i)=>oscillator.frequency.setValueAtTime(f,now+i*.15));oscillator.connect(gain);oscillator.start();oscillator.stop(now+duration+.02);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};return true;
  }catch{return false;}
 }
 async function unlock(){
  try{if(!audio.current){const Constructor=window.AudioContext||(window as any).webkitAudioContext;if(!Constructor)return false;audio.current=new Constructor();}const ctx=audio.current;if(!ctx)return false;if(ctx.state!=='running')await Promise.race([ctx.resume(),new Promise(resolve=>setTimeout(resolve,1500))]);return ctx.state==='running';}catch{return false;}
 }
 async function chooseTone(choice:Tone){
  if(!viewer.current||!tones.includes(choice))return false;
  toneRef.current=choice;setTone(choice);pendingSound.current=false;
  try{localStorage.setItem(key(viewer.current),choice);}catch{return false;}
  if(choice==='silent')return true;const ready=await unlock();return ready&&sound(choice);
 }
 useEffect(()=>{
  const gesture=()=>{void unlock().then(ready=>{if(ready&&pendingSound.current){pendingSound.current=false;sound();}});};
  document.addEventListener('pointerdown',gesture,true);document.addEventListener('touchend',gesture,true);document.addEventListener('keydown',gesture,true);
  return()=>{document.removeEventListener('pointerdown',gesture,true);document.removeEventListener('touchend',gesture,true);document.removeEventListener('keydown',gesture,true);if(audio.current){void audio.current.close().catch(()=>{});audio.current=null;}};
 },[]);
 useEffect(()=>{
  pendingSound.current=false;setPopup(null);if(popupTimer.current)clearTimeout(popupTimer.current);
  if(!viewerId){setAlerts(null);return;}
  toneRef.current=readTone(viewerId);setTone(toneRef.current);
  let alive=true,inFlight=false,previous:Alerts|null=null;
  function present(item:Popup){
   // Keep only the most recent event per category in this browser tab.
   const seen='fm-alert-seen:'+viewerId+':'+(item.path.startsWith('/messages')?'message':'notification');
   try{if(sessionStorage.getItem(seen)===item.id)return;sessionStorage.setItem(seen,item.id);}catch{}
   if(document.visibilityState==='visible'&&!nativePush()){setPopup(item);if(popupTimer.current)clearTimeout(popupTimer.current);popupTimer.current=setTimeout(()=>setPopup(null),7000);}
   if(desktopBrowser()&&document.visibilityState!=='visible'&&typeof Notification!=='undefined'&&Notification.permission==='granted'){
    try{const notice=new Notification(item.title,{body:item.body,tag:item.id,icon:'/branding/fackts-music-mark.webp'});notice.onclick=()=>{window.focus();location.assign(item.path);notice.close();};}catch{}
   }
   // On the configured Android app the native channel delivers the chosen OS sound in both states.
   if(!nativePush()&&!sound())pendingSound.current=true;
  }
  const poll=async()=>{
   if(!alive||inFlight||!navigator.onLine)return;
   if(document.visibilityState!=='visible'&&(!desktopBrowser()||typeof Notification==='undefined'||Notification.permission!=='granted'))return;
   inFlight=true;const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
   try{
    const response=await fetch('/api/message-alerts',{cache:'no-store',signal:controller.signal});if(!response.ok)return;
    const next:Alerts=await response.json();if(!alive||next.viewerId!==viewerId)return;
    const message=Boolean(previous&&next.messageId&&previous.messageId!==next.messageId),notification=Boolean(previous&&next.notificationId&&previous.notificationId!==next.notificationId);
    const listChanged=!previous||message||previous.messageUnreadCount!==next.messageUnreadCount;
    previous=next;
    if(listChanged)window.dispatchEvent(new Event('fm-message-list-change'));
    setAlerts(old=>old?.viewerId===next.viewerId&&old.unread===next.unread&&old.messageUnreadCount===next.messageUnreadCount&&old.messageId===next.messageId&&old.notificationId===next.notificationId?old:next);
    if(message){window.dispatchEvent(new Event('fm-new-message'));if(next.messageId)present({id:next.messageId,title:'FACKTS Music',body:'New message',path:next.messageSender&&/^[0-9a-f-]{36}$/i.test(next.messageSender)?'/messages/'+next.messageSender:'/messages'});}
    if(notification&&next.notificationId&&next.notificationUnread)present({id:next.notificationId,title:'FACKTS Music',body:next.notificationTitle||'New notification',path:'/inbox'});
   }catch{}finally{clearTimeout(timeout);inFlight=false;}
  };
  const refresh=()=>void poll();
  window.addEventListener('fm-notification-read',refresh);window.addEventListener('fm-identity-refresh',refresh);window.addEventListener('online',refresh);document.addEventListener('visibilitychange',refresh);
  void poll();const timer=setInterval(refresh,5000);
  return()=>{alive=false;clearInterval(timer);if(popupTimer.current)clearTimeout(popupTimer.current);window.removeEventListener('fm-notification-read',refresh);window.removeEventListener('fm-identity-refresh',refresh);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[viewerId]);
 return createElement(Context.Provider,{value:{alerts,tone,chooseTone}},children,popup&&createElement('aside',{className:'fm-message-popup',role:'status'},createElement('a',{href:popup.path},createElement('strong',null,popup.title),createElement('span',null,popup.body),createElement('small',null,'Open notification →')),createElement('button',{type:'button','aria-label':'Dismiss notification',onClick:()=>setPopup(null)},'×')));
}
export function useMessageAlerts(viewerId:string|undefined,initial:number){const {alerts}=useContext(Context);return alerts&&alerts.viewerId===viewerId?alerts.unread:initial;}
export function NotificationSoundControl(){
 const {tone,chooseTone}=useContext(Context);const [status,setStatus]=useState(''),[android,setAndroid]=useState(false),[desktop,setDesktop]=useState(false);
 useEffect(()=>{setAndroid(nativePush());setDesktop(desktopBrowser()&&typeof Notification!=='undefined');},[]);
 return createElement('div',{className:'fm-chat-sound'},
 createElement('strong',null,'Notification sounds'),
 android?createElement('a',{href:'/settings/notifications/android'},'Choose Android notification sound'):createElement('label',null,'Sound',createElement('select',{'aria-label':'Notification sound',value:tone,onChange:async(event:any)=>{const choice=event.target.value as Tone;setStatus(await chooseTone(choice)?'Notification sound saved.':'Sound selected. Check browser audio permissions and media volume.');}},...tones.map(t=>createElement('option',{key:t,value:t},labels[t])))),
 desktop&&createElement('button',{type:'button',onClick:async()=>{try{const permission=await Notification.requestPermission();setStatus(permission==='granted'?'Desktop notifications enabled.':'Allow notifications in your browser settings.');}catch{setStatus('Notifications unavailable in this browser.');}}},'Enable desktop notifications'),
 status&&createElement('p',{role:'status'},status));
}
