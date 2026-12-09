'use client';
import {createContext,useContext,useEffect,useRef,useState} from 'react';
import {useMusicIdentity} from './SessionExperience';
import {usePathname} from 'next/navigation';
import {isPublicListeningPath,hasFacktsAndroidMarker} from '../lib/androidDownloadVisibility';
import AndroidInstallPrompt from './AndroidInstallPrompt';
import {detectAndroidVersion,fallbackAndroidRelease,parseAndroidRelease,shouldAnnounce,type AndroidRelease} from '../lib/androidRelease';
import styles from './AndroidUpdateProvider.module.css';
const Context=createContext<AndroidRelease>(fallbackAndroidRelease);
export const useAndroidRelease=()=>useContext(Context);
const snoozeKey=(release:AndroidRelease)=>'fm-apk-snooze:'+release.versionCode+':'+release.revision;
function readSnooze(release:AndroidRelease){
 try{const until=Number(localStorage.getItem(snoozeKey(release)))||0;return Number.isFinite(until)?until:0;}catch{return 0;}
}
function UpdateDialog({release,later,installed}:{release:AndroidRelease;later:()=>void;installed:number|null}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const node=dialog.current;if(!node)return;
  const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
  if(typeof node.showModal==='function')node.showModal();
  else{node.setAttribute('open','');node.dataset.legacy='true';}
  node.querySelector<HTMLElement>('h2')?.focus({preventScroll:true});
  return()=>{if(typeof node.close==='function'&&node.open)node.close();else node.removeAttribute('open');if(previous?.isConnected)previous.focus({preventScroll:true});};
 },[]);
 return <dialog ref={dialog} className={styles.notice} aria-labelledby="fm-update-title" aria-describedby="fm-update-version" aria-modal="true" onCancel={event=>{event.preventDefault();later();}}>
  <div className={styles.header}>
   <div className={styles.kicker}>FACKTS MUSIC · {release.mode==='required'?'IMPORTANT UPDATE':'NEW APP UPDATE'}</div>
   <div className={styles.symbol} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg></div>
   <h2 id="fm-update-title" tabIndex={-1}>{release.title}</h2>
   <p id="fm-update-version" className={styles.version}>Version {release.versionName} is now available</p>
  </div>
  {release.notes.trim()&&<div className={styles.notes}>{release.notes}</div>}
  <a className={styles.download} href={release.downloadUrl}>Download update · {(release.size/1000000).toFixed(1)} MB</a>
  <p className={styles.help}>{installed===2&&release.versionCode>=3?'Moving from the original beta requires a one-time reinstall. Download the new APK first, ensure you know your sign-in details and save any local files you need. Your account and server-stored music remain; local settings and backgrounds may be lost. If you need help, contact support before uninstalling. Keep Play Protect enabled.':'Install the downloaded APK. Keep Play Protect enabled. If Android cannot update your existing app, contact support before uninstalling.'}</p>
  <button className={styles.later} type="button" onClick={later}>{release.mode==='required'?'Continue temporarily — update required':'Maybe later'}</button>
 </dialog>;
}
export default function AndroidUpdateProvider({children}:{children:React.ReactNode}){
 const [release,setRelease]=useState(fallbackAndroidRelease),[installed,setInstalled]=useState<number|null>(null),[snooze,setSnooze]=useState(0),[sessionDismiss,setSessionDismiss]=useState(-1);
 const {identity,ready}=useMusicIdentity();
 const pathname=usePathname();
 const [markedApp,setMarkedApp]=useState(false);
 const publicBrowser=isPublicListeningPath(pathname||"")&&!markedApp;
 const lastCheck=useRef(0),inFlight=useRef(false);
 useEffect(()=>{
  let alive=true;const ua=navigator.userAgent;setMarkedApp(hasFacktsAndroidMarker(ua));setInstalled(detectAndroidVersion(ua));
  // One small metadata request on launch, then refresh only on foreground/reconnect.
  const check=async()=>{
   if(inFlight.current||Date.now()-lastCheck.current<15*60*1000)return;
   inFlight.current=true;
   try{
    const response=await fetch('/api/android-update',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(response.ok){const body=await response.json();const next=parseAndroidRelease(body)||fallbackAndroidRelease;if(alive){setSnooze(readSnooze(next));setRelease(next);lastCheck.current=Date.now();}}
   }catch{/* Existing platform stays available on weak networks. */}
   finally{inFlight.current=false;}
  };
  let hiddenAt=0;
  void check();
  const visible=()=>{
   if(document.visibilityState==='hidden'){hiddenAt=Date.now();return;}
   if(hiddenAt&&Date.now()-hiddenAt>=15*60*1000)setSessionDismiss(-1);
   hiddenAt=0;void check();
  };
  window.addEventListener('online',check);document.addEventListener('visibilitychange',visible);
  return()=>{alive=false;window.removeEventListener('online',check);document.removeEventListener('visibilitychange',visible);};
 },[]);
 useEffect(()=>{
  if(!ready||!identity?.id||installed===null||publicBrowser)return;
  const key='fm-apk-seen:'+identity.id+':'+installed;
  try{if(Date.now()-Number(localStorage.getItem(key)||0)<86400000)return;}catch{}
  let alive=true;
  void fetch('/api/android-update',{method:'POST',credentials:'same-origin',keepalive:true}).then(response=>{if(alive&&response.ok)try{localStorage.setItem(key,String(Date.now()));}catch{}}).catch(()=>{});
  return()=>{alive=false;};
 },[ready,identity?.id,installed,publicBrowser]);
 useEffect(()=>{
  if(release.mode!=='optional'||snooze<=Date.now())return;
  const timer=setTimeout(()=>setSnooze(0),Math.min(snooze-Date.now(),2147483647));
  return()=>clearTimeout(timer);
 },[snooze,release.mode]);
 const visible=!publicBrowser&&shouldAnnounce(release,installed,release.mode==='required'?0:snooze,Date.now())&&(release.mode!=='required'||sessionDismiss!==release.revision);
 function later(){
  if(release.mode==='required')setSessionDismiss(release.revision);
  else{const until=Date.now()+86400000;setSnooze(until);try{localStorage.setItem(snoozeKey(release),String(until));}catch{}}
 }
 return <Context.Provider value={release}>{children}{publicBrowser&&<AndroidInstallPrompt release={release}/>}{visible&&<UpdateDialog key={release.versionCode+':'+release.revision} release={release} later={later} installed={installed}/>}</Context.Provider>;
}
