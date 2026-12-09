"use client";
import {useSyncExternalStore} from "react";
import {APK_DOWNLOAD_KEY,shouldShowAndroidDownload,isAndroidEmbeddedBrowser,shouldShowAndroidInstallPrompt} from "../lib/androidDownloadVisibility";
const eventName="fm-android-download-preference";
let requestedInTab=false;
function requested(){
  try{return requestedInTab||localStorage.getItem(APK_DOWNLOAD_KEY)==="1";}catch{return requestedInTab;}
}
function snapshot(){
  return shouldShowAndroidDownload({userAgent:navigator.userAgent,standalone:matchMedia("(display-mode: standalone)").matches,requested:requested()});
}
function subscribe(callback:()=>void){
  const media=matchMedia("(display-mode: standalone)");
  window.addEventListener(eventName,callback);
  window.addEventListener("storage",callback);
  window.addEventListener("pageshow",callback);
  media.addEventListener("change",callback);
  return ()=>{window.removeEventListener(eventName,callback);window.removeEventListener("storage",callback);window.removeEventListener("pageshow",callback);media.removeEventListener("change",callback);};
}
const serverSnapshot=()=>false;
export function useAndroidDownloadVisibility(){return useSyncExternalStore(subscribe,snapshot,serverSnapshot);}
export function markAndroidDownloadRequested(){
  requestedInTab=true;
  try{localStorage.setItem(APK_DOWNLOAD_KEY,"1");}catch{}
  window.dispatchEvent(new Event(eventName));
}
export function useEmbeddedAndroid(){
  return useSyncExternalStore(subscribe,()=>isAndroidEmbeddedBrowser(navigator.userAgent),serverSnapshot);
}

export function useAndroidInstallPromptVisibility(){return useSyncExternalStore(subscribe,()=>shouldShowAndroidInstallPrompt({userAgent:navigator.userAgent,standalone:matchMedia("(display-mode: standalone)").matches,requested:requested()}),serverSnapshot);}
