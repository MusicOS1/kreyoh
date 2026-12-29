/**
 * Browser / installed-PWA media controls for the shared FACKTS listener.
 * This is deliberately opt-in: project audio and video players remain separate.
 * A Service Worker cannot play audio or keep a browser alive after force-stop.
 */
export type SystemMediaActions = {
  play: () => void;
  pause: () => void;
  previous: () => void;
  next: () => void;
  stop: () => void;
  seek: (seconds:number) => void;
  seekBy: (seconds:number) => void;
};

type NativeState={title:string;artist:string;artwork?:string;playing:boolean;duration?:number;position?:number;rate?:number};
let nativeState:NativeState={title:"",artist:"",playing:false};
function nativeMessage(message:object){
 if(typeof window==="undefined")return;
 const bridge=(window as Window&{FacktsNativeMedia?:{postMessage:(message:string)=>void}}).FacktsNativeMedia;
 try{bridge?.postMessage(JSON.stringify(message));}catch{/* Browser/PWA remains supported. */}
}
function publishNative(){if(nativeState.title)nativeMessage({type:"update",...nativeState});}

function session(): MediaSession | null {
  return typeof navigator !== "undefined" && "mediaSession" in navigator
    ? navigator.mediaSession : null;
}

export function registerSystemMediaActions(actions:SystemMediaActions):()=>void {
  const media=session();
  const nativeHandler=(event:Event)=>{
    const detail=(event as CustomEvent).detail;
    if(!detail||typeof detail.action!=="string")return;
    switch(detail.action){
      case "play":actions.play();break;case "pause":actions.pause();break;
      case "previous":actions.previous();break;case "next":actions.next();break;
      case "stop":actions.stop();break;
      case "seek":if(Number.isFinite(detail.seconds))actions.seek(detail.seconds);break;
    }
  };
  if(typeof window!=="undefined")window.addEventListener("fm-native-media-command",nativeHandler);
  const clearNative=()=>{if(typeof window!=="undefined")window.removeEventListener("fm-native-media-command",nativeHandler);nativeMessage({type:"clear"});nativeState={title:"",artist:"",playing:false};};
  if(!media)return clearNative;
  const register=(action:MediaSessionAction,handler:MediaSessionActionHandler|null)=>{
    try{media.setActionHandler(action,handler);}catch{/* The browser may not support a particular action. */}
  };
  const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
    ["play",()=>actions.play()],
    ["pause",()=>actions.pause()],
    ["previoustrack",()=>actions.previous()],
    ["nexttrack",()=>actions.next()],
    ["stop",()=>actions.stop()],
    ["seekto",details=>{if(Number.isFinite(details.seekTime))actions.seek(details.seekTime!);}],
    ["seekbackward",details=>actions.seekBy(-(details.seekOffset||10))],
    ["seekforward",details=>actions.seekBy(details.seekOffset||10)],
  ];
  for(const [name,handler] of handlers)register(name,handler);
  return ()=>{
    clearNative();
    for(const [name] of handlers)register(name,null);
    media.playbackState="none";
    media.metadata=null;
  };
}
export function updateSystemMediaTrack(track:{title:string;artist:string;artwork?:string}):void {
  const media=session();
  const image=track.artwork||"/branding/fackts-music-logo.png";
  const imageUrl=(()=>{try{return new URL(image,location.origin).href;}catch{return "";}})();
  nativeState={...nativeState,...track,artwork:imageUrl,position:0,duration:undefined};publishNative();
  if(!media || typeof MediaMetadata==="undefined")return;
  media.metadata=new MediaMetadata({
    title:track.title,
    artist:track.artist,
    album:"FACKTS Music",
    artwork:imageUrl?[{src:imageUrl,sizes:"512x512"}]:[],
  });
}
export function updateSystemPlaybackState(playing:boolean):void {
  nativeState={...nativeState,playing};publishNative();
  const media=session();
  if(media)media.playbackState=playing?"playing":"paused";
}
export function updateSystemPlaybackPosition(audio:HTMLAudioElement):void {
  const media=session();
  const duration=audio.duration;
  if(!Number.isFinite(duration)||duration<=0)return;
  nativeState={...nativeState,duration,position:audio.currentTime,rate:audio.playbackRate};publishNative();
  if(!media || typeof media.setPositionState!=="function")return;
  try{media.setPositionState({
    duration,
    playbackRate:audio.playbackRate,
    position:Math.min(duration,Math.max(0,audio.currentTime)),
  });}catch{/* Android may not expose position updates in all contexts. */}
}
