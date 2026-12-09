"use client";
import {createContext,useContext,useEffect,useRef,useState,useCallback,type FormEvent} from 'react';
import {backgroundInteraction} from '../lib/backgroundInteraction';
import {loadChatAppearance,saveChatAppearance} from '../lib/chatAppearanceStorage';
export type ChatMessage={id:string;body:string;sender_id:string;created_at:string;read_at:string|null};
type Snapshot={messages:ChatMessage[];disabled:boolean;blocked:boolean;muted?:boolean};
export type ChatWallpaper="studio"|"embers"|"midnight"|"graphite"|"custom";
export type ChatAppearance={wallpaper:ChatWallpaper;image?:string};
const WALLPAPERS:ChatWallpaper[]=["studio","embers","midnight","graphite","custom"];
const Context=createContext<{snapshot:Snapshot;refresh:(force?:boolean)=>Promise<void>;appendSent:(message:ChatMessage)=>void;appearance:ChatAppearance;setAppearance:(next:ChatAppearance)=>Promise<boolean>}|null>(null);
export const useConversation=()=>useContext(Context);
export function ConversationProvider({other,viewerId,initial,before,children}:{other:string;viewerId:string;initial:Snapshot;before?:string;children:React.ReactNode}){
 const[snapshot,setSnapshot]=useState(initial),[error,setError]=useState('');
 const[appearance,setAppearanceState]=useState<ChatAppearance>({wallpaper:"studio"});
 const revision=useRef(0),alive=useRef(true),inFlight=useRef(false),queued=useRef(false);
 const appearanceRevision=useRef(0);
 const storageKey="fackts:chat:appearance:v2:"+viewerId+":"+other;
 useEffect(()=>{
  let cancelled=false;const version=appearanceRevision.current;
  void loadChatAppearance(storageKey).then(saved=>{
   if(!cancelled&&version===appearanceRevision.current&&saved&&WALLPAPERS.includes(saved.wallpaper)&&(saved.wallpaper!=="custom"||saved.image?.startsWith("data:image/jpeg;base64,")))setAppearanceState(saved);
  });
  return()=>{cancelled=true;};
 },[storageKey]);
 const setAppearance=useCallback(async(next:ChatAppearance)=>{
  const version=++appearanceRevision.current;
  const saved=await saveChatAppearance(storageKey,next);
  if(saved&&alive.current&&version===appearanceRevision.current)setAppearanceState(next);
  return saved;
 },[storageKey]);
 const appendSent=useCallback((message:ChatMessage)=>{
  revision.current++;
  setSnapshot(previous=>previous.messages.some(item=>item.id===message.id)?previous:{...previous,messages:[...previous.messages,message].slice(-100)});
 },[]);
 const refresh=useCallback(async(force=false):Promise<void>=>{
  if(inFlight.current){if(force)queued.current=true;return;}
  inFlight.current=true;
  try{
   do{
    queued.current=false;const current=++revision.current;
    try{
     const next=await backgroundInteraction<Snapshot>('conversation',{other,before});
     if(alive.current&&current===revision.current){
      setSnapshot(previous=>previous.disabled===next.disabled&&previous.blocked===next.blocked&&previous.muted===next.muted&&previous.messages.length===next.messages.length&&previous.messages.every((m,i)=>m.id===next.messages[i].id&&m.read_at===next.messages[i].read_at&&m.body===next.messages[i].body)?previous:next);
      setError('');
     }
    }catch{if(alive.current&&current===revision.current)setError('Messages could not be refreshed. Reconnect to retry.');}
   }while(queued.current&&alive.current);
  }finally{inFlight.current=false;}
 },[other,before]);
 useEffect(()=>{
  alive.current=true;
  const visible=()=>{if(!before&&document.visibilityState==='visible'&&navigator.onLine)void refresh(true);};
  if(!before)void refresh();
  const timer=setInterval(()=>{if(!before&&document.visibilityState==='visible'&&navigator.onLine)void refresh();},15000);
  window.addEventListener('fm-new-message',visible);window.addEventListener('online',visible);document.addEventListener('visibilitychange',visible);
  return()=>{alive.current=false;revision.current++;clearInterval(timer);window.removeEventListener('fm-new-message',visible);window.removeEventListener('online',visible);document.removeEventListener('visibilitychange',visible);};
 },[refresh,before]);
 return <Context.Provider value={{snapshot,refresh,appendSent,appearance,setAppearance}}>{children}{error&&<p role="status">{error} <button onClick={()=>void refresh()}>Retry</button></p>}</Context.Provider>;
}

/** Uses the visible viewport so iOS/Android keyboards never cover the composer. */
export function MobileChatViewport(){
 useEffect(()=>{
  const stage=document.querySelector<HTMLElement>(".fm-chat-stage");
  if(!stage)return;
  const viewport=window.visualViewport;
  const sync=()=>{
   stage.style.setProperty("--fm-chat-visible-height",Math.round(viewport?.height||window.innerHeight)+"px");
   stage.style.setProperty("--fm-chat-visible-top",Math.round(viewport?.offsetTop||0)+"px");
  };
  sync();
  viewport?.addEventListener("resize",sync);
  viewport?.addEventListener("scroll",sync);
  window.addEventListener("orientationchange",sync);
  return()=>{
   viewport?.removeEventListener("resize",sync);
   viewport?.removeEventListener("scroll",sync);
   window.removeEventListener("orientationchange",sync);
   stage.style.removeProperty("--fm-chat-visible-height");
   stage.style.removeProperty("--fm-chat-visible-top");
  };
 },[]);
 return null;
}
export function ConversationRefresh(_props:{other:string;latest:string}){return null;}
export function ConversationAvailability(){const context=useConversation();return context?.snapshot.disabled?<div className="fm-chat-disabled" role="status">Messaging is unavailable. Check your email confirmation or block settings.</div>:null;}
const EMOJI_GROUPS=[
 {name:"Smileys",items:[["😀","grinning"],["😄","smile"],["😁","beaming"],["😂","laughing"],["🤣","rolling laughing"],["🥹","happy tears"],["😊","blush"],["😍","heart eyes"],["🥰","love"],["😘","kiss"],["😎","cool"],["🤩","star struck"],["🥳","party"],["😭","crying"],["🥲","smiling tear"],["😢","sad"],["😅","nervous"],["😤","huff"],["😡","angry"],["🤔","thinking"],["🙄","eye roll"],["😴","sleeping"],["🤯","mind blown"],["🫠","melting"]]},
 {name:"Gestures",items:[["👍","thumbs up"],["👎","thumbs down"],["👏","clap"],["🙌","hands up"],["🙏","thank you prayer"],["👊","fist bump"],["🤝","handshake"],["💪","strong"],["✌️","peace"],["👌","okay"],["🫶","heart hands"],["👀","eyes"],["🔥","fire"],["💯","hundred"],["✅","check"],["🎉","celebration"]]},
 {name:"Hearts & symbols",items:[["❤️","red heart"],["🧡","orange heart"],["💛","yellow heart"],["💚","green heart"],["💙","blue heart"],["💜","purple heart"],["🖤","black heart"],["💔","broken heart"],["✨","sparkles"],["⭐","star"],["⚡","lightning"],["🌍","world"],["🌹","rose"],["💬","speech bubble"]]},
 {name:"Music & culture",items:[["🎶","music notes"],["🎵","note"],["🎧","headphones"],["🎤","microphone"],["🎹","keyboard"],["🎸","guitar"],["🥁","drums"],["🎼","score"],["🎙️","studio microphone"],["📀","disc"],["🎬","film"],["📸","camera"],["🚀","rocket"],["🇰🇪","Kenya flag"]]}
] as const;
export function MessageComposer({other,disabled}:{other:string;disabled:boolean}){
 const context=useConversation();const unavailable=context?.snapshot.disabled??disabled;
 const[draft,setDraft]=useState(''),[pending,setPending]=useState(false),[error,setError]=useState('');
 const[emojiOpen,setEmojiOpen]=useState(false),[emojiSearch,setEmojiSearch]=useState('');
 const input=useRef<HTMLTextAreaElement>(null),form=useRef<HTMLFormElement>(null),lock=useRef(false),emojiArea=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const area=input.current;if(!area)return;
  area.style.height="44px";
  area.style.height=Math.min(area.scrollHeight,136)+"px";
 },[draft]);
 useEffect(()=>{
  if(!emojiOpen)return;
  const close=(event:PointerEvent)=>{if(!emojiArea.current?.contains(event.target as Node))setEmojiOpen(false);};
  const escape=(event:KeyboardEvent)=>{if(event.key==="Escape")setEmojiOpen(false);};
  document.addEventListener("pointerdown",close);
  document.addEventListener("keydown",escape);
  return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",escape);};
 },[emojiOpen]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(unavailable||lock.current||!draft.trim())return;
  const body=draft;lock.current=true;setPending(true);setError('');
  const data=new FormData();data.set('recipient',other);data.set('body',body);
  try{const result=await backgroundInteraction<{error:string;sent:number;message?:ChatMessage}>('messageSend',data);if(result.error)throw new Error(result.error);setDraft(current=>current===body?'':current);if(result.message)context?.appendSent(result.message);void context?.refresh(true);input.current?.focus();}
  catch(error){setError(error instanceof Error?error.message:'Message could not be sent. Your text is kept.');}
  finally{lock.current=false;setPending(false);}
 }
 function insertEmoji(emoji:string){
  const area=input.current;if(!area)return;
  const start=area.selectionStart,end=area.selectionEnd;
  setDraft(current=>current.slice(0,start)+emoji+current.slice(end));
  setEmojiOpen(false);
  requestAnimationFrame(()=>{area.focus();const caret=start+emoji.length;area.setSelectionRange(caret,caret);});
 }
 const search=emojiSearch.trim().toLowerCase();
 return <form ref={form} onSubmit={submit} className="message-composer fm-chat-composer">
  <div className="fm-chat-emoji-area" ref={emojiArea}>
   <button type="button" className="fm-chat-emoji" disabled={unavailable} onClick={()=>{setEmojiOpen(current=>!current);setEmojiSearch('');}} aria-label="Choose emoji" aria-haspopup="dialog" aria-expanded={emojiOpen}>☺</button>
   {emojiOpen&&<div className="fm-chat-emoji-picker" role="dialog" aria-label="Choose an emoji">
    <label className="fm-chat-emoji-search"><span className="sr-only">Search emojis</span><input type="search" value={emojiSearch} onChange={event=>setEmojiSearch(event.target.value)} onKeyDown={event=>{if(event.key==="Enter")event.preventDefault();}} placeholder="Search emojis" autoComplete="off"/></label>
    <div className="fm-chat-emoji-scroll">{EMOJI_GROUPS.map(group=>{
     const items=group.items.filter(([emoji,name])=>!search||name.includes(search)||emoji.includes(search));
     return items.length>0?<section key={group.name}><h3>{group.name}</h3><div className="fm-chat-emoji-grid">{items.map(([emoji,name])=><button key={name} type="button" title={name} aria-label={name} onClick={()=>insertEmoji(emoji)}>{emoji}</button>)}</div></section>:null;
    })}{search&&!EMOJI_GROUPS.some(group=>group.items.some(([emoji,name])=>name.includes(search)||emoji.includes(search)))&&<p>No matching emojis</p>}</div>
   </div>}
  </div>
  <label className="fm-chat-input-wrap"><span className="sr-only">Your message</span><textarea ref={input} name="body" maxLength={2000} rows={1} value={draft} onChange={event=>setDraft(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();if(!pending)form.current?.requestSubmit();}}} required disabled={unavailable} placeholder={unavailable?'Messaging unavailable':'Message…'} /></label>
  <button className="fm-chat-send" type="submit" disabled={unavailable||pending||!draft.trim()} aria-label={pending?'Sending message':'Send message'}>{pending?'…':'➤'}</button>
  {error&&<p className="fm-chat-composer-status" role="alert">{error}</p>}
 </form>;
}
export function MemberBlock({other,blocked}:{other:string;blocked:boolean}){
 const context=useConversation();const current=context?.snapshot.blocked??blocked;
 const[pending,setPending]=useState(false),[notice,setNotice]=useState('');
 return <form className="fm-chat-block" onSubmit={async event=>{event.preventDefault();if(pending)return;setPending(true);const data=new FormData();data.set('recipient',other);data.set('operation',current?'unblock':'block');try{const result=await backgroundInteraction<{message:string}>('memberBlock',data);setNotice(result.message);await context?.refresh(true);}catch{setNotice('Could not change block settings. Try again.');}finally{setPending(false);}}}><button disabled={pending}>{current?'Unblock member':'Block member'}</button>{notice&&<p role="status">{notice}</p>}</form>;
}

export function ConversationMute({other}:{other:string}){
 const context=useConversation();const [pending,setPending]=useState(false),[error,setError]=useState('');
 return <div><button type="button" disabled={pending} onClick={async()=>{
  setPending(true);setError('');
  try{await backgroundInteraction('conversationMute',{other,muted:!context?.snapshot.muted});await context?.refresh(true);}
  catch{setError('Could not change mute setting. Try again.');}finally{setPending(false);}
 }}>{context?.snapshot.muted?'Unmute notifications':'Mute notifications'}</button>{error&&<small role="alert">{error}</small>}</div>;
}
