
import type {ChatAppearance} from '../components/MemberConversation';
type Stored={appearance:ChatAppearance;savedAt:number};
const database='fackts-chat-appearance',store='wallpapers';
const prefix=(viewer:string)=>'fackts:chat:appearance:v2:'+viewer+':';
export const sharedWallpaperKey=(viewer:string)=>prefix(viewer)+'all';
function open():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(database,1);let expired=false;
  const timer=setTimeout(()=>{expired=true;reject(Error('Photo storage is busy'));},2500);
  const fail=()=>{clearTimeout(timer);expired=true;reject(Error('Photo storage unavailable'));};
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(store))request.result.createObjectStore(store);};
  request.onsuccess=()=>{clearTimeout(timer);if(expired)request.result.close();else resolve(request.result);};request.onerror=fail;request.onblocked=fail;
 });
}
async function access(key:string,value?:Stored,prunePrefix?:string):Promise<Stored|undefined>{
 const db=await open();
 try{return await new Promise<Stored|undefined>((resolve,reject)=>{
  const tx=db.transaction(store,value?'readwrite':'readonly'),table=tx.objectStore(store);
  const request=value?table.put(value,key):table.get(key);
  if(value&&prunePrefix){const cursor=table.openCursor(IDBKeyRange.bound(prunePrefix,prunePrefix+'\uffff'));cursor.onsuccess=()=>{const c=cursor.result;if(!c)return;if(c.key!==key)c.delete();c.continue();};}
  const timer=setTimeout(()=>{try{tx.abort();}catch{}reject(Error('Photo storage timed out'));},2500);
  tx.oncomplete=()=>{clearTimeout(timer);resolve(value??request.result);};tx.onerror=()=>{clearTimeout(timer);reject(tx.error);};tx.onabort=()=>{clearTimeout(timer);reject(tx.error);};
 });}finally{db.close();}
}
function readLocal(key:string):Stored|undefined{try{return JSON.parse(localStorage.getItem(key)||'null')||undefined;}catch{return undefined;}}
async function read(key:string):Promise<Stored|undefined>{
 const local=readLocal(key);let stored:Stored|undefined;try{stored=await access(key);}catch{}
 return stored&&(!local||stored.savedAt>=local.savedAt)?stored:local;
}
export async function loadChatAppearance(key:string,sharedKey?:string):Promise<ChatAppearance|undefined>{
 const [own,shared]=await Promise.all([read(key),sharedKey?read(sharedKey):Promise.resolve(undefined)]);
 return (shared&&(!own||shared.savedAt>=own.savedAt)?shared:own)?.appearance;
}
export async function saveChatAppearance(key:string,appearance:ChatAppearance,allViewer?:string):Promise<boolean>{
 const value={appearance,savedAt:Date.now()};const prune=allViewer?prefix(allViewer):undefined;
 // One stored image for all chats. Prefer IndexedDB, fall back to localStorage; never deliberately keep two copies.
 try{await access(key,value,prune);const saved=await access(key);if(!saved||saved.savedAt!==value.savedAt||saved.appearance.image!==appearance.image)throw Error('Save verification failed');
  try{localStorage.removeItem(key);if(prune)Object.keys(localStorage).filter(k=>k.startsWith(prune)&&k!==key).forEach(k=>localStorage.removeItem(k));}catch{}
  return true;
 }catch{}
 try{localStorage.setItem(key,JSON.stringify(value));const saved=readLocal(key);if(!saved||saved.savedAt!==value.savedAt||saved.appearance.image!==appearance.image)return false;
  if(prune)Object.keys(localStorage).filter(k=>k.startsWith(prune)&&k!==key).forEach(k=>localStorage.removeItem(k));
  return true;
 }catch{return false;}
}
