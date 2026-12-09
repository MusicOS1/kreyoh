'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import type {MessageThread} from '../lib/messageThreads';
export default function MessageThreadList({initial,viewerId,term}:{initial:MessageThread[];viewerId:string;term:string}){
 const [threads,setThreads]=useState(initial);
 useEffect(()=>{setThreads(initial);},[initial]);
 useEffect(()=>{
  let alive=true,inFlight=false,queued=false;let controller:AbortController|undefined;
  const refresh=async()=>{
   if(!alive||document.visibilityState!=='visible'||!navigator.onLine)return;
   if(inFlight){queued=true;return;}
   inFlight=true;controller=new AbortController();const timeout=setTimeout(()=>controller?.abort(),10000);
   try{
    const res=await fetch('/api/message-threads',{cache:'no-store',signal:controller.signal});
    if(!res.ok)return;const next=await res.json();
    if(alive&&next.viewerId===viewerId&&Array.isArray(next.threads))setThreads(next.threads);
   }catch{}finally{clearTimeout(timeout);inFlight=false;if(alive&&queued){queued=false;void refresh();}}
  };
  const update=()=>void refresh();
  window.addEventListener('fm-message-list-change',update);window.addEventListener('fm-notification-read',update);window.addEventListener('online',update);document.addEventListener('visibilitychange',update);
  // Catch up after navigation, including messages received while the Android app was closed.
  const first=setTimeout(update,1000);
  const timer=setInterval(update,15000);
  return()=>{alive=false;controller?.abort();clearTimeout(first);clearInterval(timer);window.removeEventListener('fm-message-list-change',update);window.removeEventListener('fm-notification-read',update);window.removeEventListener('online',update);document.removeEventListener('visibilitychange',update);};
 },[viewerId]);
 const filtered=threads.filter(thread=>!term||thread.name.toLowerCase().includes(term));
 const total=threads.reduce((sum,t)=>sum+t.unread,0);
 return <>
  {total>0&&<p className="fm-inbox-unread-summary" role="status">{total} unread {total===1?'message':'messages'}</p>}
  {!filtered.length&&<p className="fm-inbox-empty">{term?'No conversations match your search.':'Your conversations will appear here. Pick an artist below to say hello.'}</p>}
  <div className="fm-inbox-thread-list">{filtered.map(({id,name,avatar,message,unread,blocked})=><Link className={'fm-inbox-thread'+(unread?' has-unread':'')} key={id} prefetch={false} href={'/messages/'+id}>
    <span className="fm-inbox-avatar">{avatar?<img src={avatar} alt=""/>:name.slice(0,1).toUpperCase()}</span>
    <span className="fm-inbox-thread-copy"><strong>{name}</strong><span>{message.sender_id===viewerId?'You: ':''}{message.body}</span></span>
    <span className="fm-inbox-thread-side"><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleDateString('en-CA',{timeZone:'Africa/Nairobi'})===new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Nairobi'})?new Date(message.created_at).toLocaleTimeString('en-KE',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Africa/Nairobi'}):new Date(message.created_at).toLocaleDateString('en-KE',{month:'short',day:'numeric',timeZone:'Africa/Nairobi'})}</time>{unread>0&&<b className="fm-inbox-unread-count" aria-label={unread+' unread '+(unread===1?'message':'messages')}>{unread>99?'99+':unread}</b>}{blocked&&<small>Blocked</small>}</span>
  </Link>)}</div>
 </>;
}
