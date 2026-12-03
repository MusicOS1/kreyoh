"use client";
import {createContext,useContext,useEffect,useRef,useState} from "react";
import {usePathname,useRouter} from "next/navigation";
import {createClient} from "../lib/client";
import {safeNext} from "../lib/navigation";
import {writePreference} from "../lib/listeningState";
import type {HeaderIdentity as Identity} from "../lib/workspaceExperience";
const SessionContext=createContext<{identity:Identity|null;ready:boolean}>({identity:null,ready:false});
export const useMusicIdentity=()=>useContext(SessionContext);
function clearMemberPreferences(){try{Object.keys(localStorage).filter(key=>(key.startsWith("fm-listening:")||key.startsWith("fm-return:")||key.startsWith("fm-context:"))&&!key.startsWith("fm-listening:public:")&&key!=="fm-context:public").forEach(key=>localStorage.removeItem(key));}catch{}}

export default function SessionExperience({children}:{children:React.ReactNode}) {
  const [identity,setIdentity]=useState<Identity|null>(null),[ready,setReady]=useState(false),[offline,setOffline]=useState(false);
  const pathname=usePathname(),router=useRouter(),previousIdentity=useRef<string|null>(null);
  const lastPath=useRef(pathname),recheck=useRef<()=>void>(()=>{});
  useEffect(()=>{const previous=lastPath.current;lastPath.current=pathname;if(previous!==pathname&&/^\/(auth|login|signup|set-password|forgot-password)(\/|$)/.test(previous))recheck.current();},[pathname]);
  useEffect(()=>{if(!ready)return;if(previousIdentity.current&&previousIdentity.current!==identity?.id)router.refresh();previousIdentity.current=identity?.id||null;},[ready,identity?.id,router]);
  useEffect(()=>{if(identity&&pathname!=="/"&&!/^\/(auth|login|signup|forgot-password|set-password|api|admin\/login)(\/|$)/.test(pathname))writePreference(`fm-return:${identity.id}`,safeNext(location.pathname+location.search+location.hash));},[pathname,identity]);
  useEffect(()=>{
    if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY){setReady(true);return;}
    let alive=true,revision=0,inFlight=false,queued=false,lastCheck=0,knownUser:string|null|undefined;
    const supabase=createClient(); // SSR cookie storage; SDK owns token refresh and persistence.
    const check=async(force=false)=>{if(!alive)return;if(inFlight){if(force)queued=true;return;}if(!force&&Date.now()-lastCheck<30000)return;inFlight=true;const current=++revision;try{const response=await fetch("/api/session/status",{cache:"no-store",credentials:"same-origin"});if(!response.ok)return;const result=await response.json();if(alive&&current===revision){knownUser=result.identity?.id||null;if(!result.identity)clearMemberPreferences();setIdentity(previous=>JSON.stringify(previous)===JSON.stringify(result.identity)?previous:result.identity);setReady(true);lastCheck=Date.now();}}catch{/* A connection failure must not clear identity or cookies. */}finally{inFlight=false;if(alive&&queued){queued=false;void check(true);}}};
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"){revision++;queued=false;knownUser=null;lastCheck=Date.now();setIdentity(null);setReady(true);clearMemberPreferences();window.dispatchEvent(new Event("fm-signed-out"));}else if(event==="SIGNED_IN"){const next=session?.user.id;if(knownUser!==next){revision++;void check(true);}else void check();}else if(event==="TOKEN_REFRESHED")void check();});
    const online=()=>{setOffline(false);void check(true);};
    const refresh=()=>{revision++;void check(true);};
    recheck.current=refresh;
    const disconnected=()=>setOffline(true);
    const visible=()=>{if(document.visibilityState==="visible")void check();};
    setOffline(!navigator.onLine);void check();
    window.addEventListener("fm-identity-refresh",refresh);window.addEventListener("online",online);window.addEventListener("offline",disconnected);document.addEventListener("visibilitychange",visible);
    return()=>{alive=false;recheck.current=()=>{};subscription.unsubscribe();window.removeEventListener("fm-identity-refresh",refresh);window.removeEventListener("online",online);window.removeEventListener("offline",disconnected);document.removeEventListener("visibilitychange",visible);};
  },[]);
  return <SessionContext.Provider value={{identity,ready}}>{offline&&<div className="connection-notice" role="status">You’re offline. Reconnect to load music and save changes.</div>}{children}</SessionContext.Provider>;
}
