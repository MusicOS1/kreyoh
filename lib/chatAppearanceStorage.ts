import type {ChatAppearance} from '../components/MemberConversation';
type Stored={appearance:ChatAppearance;savedAt:number};
const database='fackts-chat-appearance',store='wallpapers';
function open():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(database,1);let expired=false;
  const timer=setTimeout(()=>{expired=true;reject(Error('Photo storage is busy'));},2500);
  const fail=()=>{clearTimeout(timer);expired=true;reject(request.error||Error('Photo storage unavailable'));};
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(store))request.result.createObjectStore(store);};
  request.onsuccess=()=>{clearTimeout(timer);if(expired)request.result.close();else resolve(request.result);};request.onerror=fail;request.onblocked=()=>{clearTimeout(timer);expired=true;reject(Error('Photo storage blocked'));};
 });
}
async function access(key:string,value?:Stored):Promise<Stored|undefined>{
 const db=await open();
 try{return await new Promise<Stored|undefined>((resolve,reject)=>{
  const tx=db.transaction(store,value?'readwrite':'readonly');const request=value?tx.objectStore(store).put(value,key):tx.objectStore(store).get(key);
  const timer=setTimeout(()=>{try{tx.abort();}catch{}reject(Error('Photo storage timed out'));},2500);
  tx.oncomplete=()=>{clearTimeout(timer);resolve(value??request.result);};
  tx.onerror=()=>{clearTimeout(timer);reject(tx.error);};tx.onabort=()=>{clearTimeout(timer);reject(tx.error);};
 });}finally{db.close();}
}
function readLocal(key:string):Stored|undefined{try{return JSON.parse(localStorage.getItem(key)||'null')||undefined;}catch{return undefined;}}
export async function loadChatAppearance(key:string):Promise<ChatAppearance|undefined>{
 const local=readLocal(key);let stored:Stored|undefined;
 try{stored=await access(key);}catch{}
 return (stored&&(!local||stored.savedAt>local.savedAt)?stored:local)?.appearance;
}
export async function saveChatAppearance(key:string,appearance:ChatAppearance):Promise<boolean>{
 const value={appearance,savedAt:Date.now()};let localSaved=false;
 // Commit the compressed image synchronously in the WebView's local storage first.
 try{localStorage.setItem(key,JSON.stringify(value));localSaved=readLocal(key)?.savedAt===value.savedAt&&readLocal(key)?.appearance.image===appearance.image;}catch{}
 // Independent IndexedDB fallback protects against a full localStorage quota.
 try{await access(key,value);const stored=await access(key);return localSaved||Boolean(stored&&stored.savedAt===value.savedAt&&stored.appearance.image===appearance.image);}catch{return localSaved;}
}
