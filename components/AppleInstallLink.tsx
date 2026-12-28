"use client";
import {useEffect,useSyncExternalStore,type ReactNode} from "react";
import Link from "next/link";
import {DownloadIcon} from "./Icons";
import {isAndroidEmbeddedBrowser} from "../lib/androidDownloadVisibility";
import styles from "./AndroidDownloadLink.module.css";

function inStandaloneMode(){
  return window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & {standalone?:boolean}).standalone===true;
}
function snapshot(){
  return !inStandaloneMode() && !isAndroidEmbeddedBrowser(navigator.userAgent);
}
function subscribe(callback:()=>void){
  const media=window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change",callback);
  window.addEventListener("pageshow",callback);
  return ()=>{media.removeEventListener("change",callback);window.removeEventListener("pageshow",callback);};
}
export default function AppleInstallLink({className,onClick,children}:{className?:string;onClick?:()=>void;children?:ReactNode}){
  const visible=useSyncExternalStore(subscribe,snapshot,()=>true);
  if(!visible)return null;
  return <Link href="/ios" prefetch={false} className={className??(children?undefined:styles.download)} onClick={onClick} aria-label="Download for Apple — iPhone and iPad web app">
    {children??<><DownloadIcon size={17}/><span>Download for Apple <small>Web app</small></span></>}
  </Link>;
}
// Some older Safari versions launch from the saved page rather than the manifest URL.
export function AppleInstallLaunch(){
  useEffect(()=>{if(inStandaloneMode())window.location.replace("/?source=pwa");},[]);
  return null;
}
