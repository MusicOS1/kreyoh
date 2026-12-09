'use client';
import {createContext,useContext,useEffect,useRef,useState} from 'react';
import {useMusicIdentity} from './SessionExperience';
import {detectAndroidVersion,fallbackAndroidRelease,parseAndroidRelease,shouldAnnounce,type AndroidRelease} from '../lib/androidRelease';
import styles from './AndroidUpdateProvider.module.css';
const Context=createContext<AndroidRelease>(fallbackAndroidRelease);
export const useAndroidRelease=()=>useContext(Context);
export default function AndroidUpdateProvider({children}:{children:React.ReactNode}){
 const [release,setRelease]=useState(fallbackAndroidRelease),[installed,setInstalled]=useState<number|null>(null),[snooze,setSnooze]=useState(0),[sessionDismiss,setSessionDismiss]=useState(-1);
 const {identity,ready}=useMusicIdentity();
 const lastCheck=useRef(0),inFlight=useRef(false);
 useEffect(()=>{
  let alive=true;const ua=navigator.userAgent;setInstalled(detectAndroidVersion(ua));
  // All download surfaces use the published release, including desktop visitors.
  // A single small metadata request per app session; refresh only on foreground/reconnect.
  const check=async()=>{
   if(inFlight.current||Date.now()-lastCheck.current<15*60*1000)return;
   inFlight.current=true;lastCheck.current=Date.now();
   try{const response=await fetch('/api/android-update',{cache:'no-store'});if(response.ok){const body=await response.json();const next=parseAndroidRelease(body);if(alive)setRelease(next||fallbackAndroidRelease);}}
   catch{/* Existing platform stays available on weak networks. */}
   finally{inFlight.current=false;}
  };
  void check();const visible=()=>{if(document.visibilityState==='visible')void check();};
  window.addEventListener('online',check);document.addEventListener('visibilitychange',visible);
  return()=>{alive=false;window.removeEventListener('online',check);document.removeEventListener('visibilitychange',visible);};
 },[]);
 useEffect(()=>{
  try{setSnooze(Number(localStorage.getItem('fm-apk-snooze:'+release.versionCode+':'+release.revision))||0);}catch{setSnooze(0);}
 },[release.versionCode,release.revision]);
 useEffect(()=>{
  if(!ready||!identity?.id||installed===null)return;
  const key='fm-apk-seen:'+identity.id+':'+installed;
  try{if(Date.now()-Number(localStorage.getItem(key)||0)<86400000)return;}catch{}
  let alive=true;
  void fetch('/api/android-update',{method:'POST',credentials:'same-origin',keepalive:true}).then(response=>{if(alive&&response.ok)try{localStorage.setItem(key,String(Date.now()));}catch{}}).catch(()=>{});
  return()=>{alive=false;};
 },[ready,identity?.id,installed]);
 const visible=shouldAnnounce(release,installed,release.mode==='required'?0:snooze,Date.now())&&sessionDismiss!==release.revision;
 function later(){
  setSessionDismiss(release.revision);
  if(release.mode==='optional'){const until=Date.now()+86400000;setSnooze(until);try{localStorage.setItem('fm-apk-snooze:'+release.versionCode+':'+release.revision,String(until));}catch{}}
 }
 return <Context.Provider value={release}>{children}{visible&&<aside className={styles.notice} role="status" aria-label="FACKTS Music app update">
 <div className={styles.kicker}>FACKTS MUSIC · {release.mode==='required'?'IMPORTANT UPDATE':'NEW APP UPDATE'}</div>
 <h2>{release.title}</h2><p className={styles.version}>Version {release.versionName} is now available</p>
 <div className={styles.notes}>{release.notes}</div>
 <a className={styles.download} href={release.downloadUrl}>Download update · {(release.size/1000000).toFixed(1)} MB</a>
 <p className={styles.help}>Install the downloaded APK. Keep Play Protect enabled. If Android cannot update your existing app, contact support before uninstalling.</p>
 <button className={styles.later} type="button" onClick={later}>{release.mode==='required'?'Continue temporarily — update required':'Maybe later'}</button>
 </aside>}</Context.Provider>;
}
