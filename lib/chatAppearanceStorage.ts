import type {ChatAppearance} from '../components/MemberConversation';
type Stored={appearance:ChatAppearance;savedAt:number};
const database='fackts-chat-appearance';
const store='wallpapers';
function open():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(database,1);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(store))request.result.createObjectStore(store);};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(new Error('Storage unavailable'));
 });
}
async function access(key:string,value?:Stored):Promise<Stored|undefined>{
 const db=await open();
 try{return await new Promise<Stored|undefined>((resolve,reject)=>{
  const tx=db.transaction(store,value?'readwrite':'readonly');
  const request=value?tx.objectStore(store).put(value,key):tx.objectStore(store).get(key);
  tx.oncomplete=()=>resolve(value??request.result);
  tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });}finally{db.close();}
}
export async function loadChatAppearance(key:string):Promise<ChatAppearance|undefined>{
 let local:Stored|undefined;try{local=JSON.parse(localStorage.getItem(key)||'null')||undefined;}catch{}
 let stored:Stored|undefined;try{stored=await access(key);}catch{}
 return (stored&&(!local||stored.savedAt>=local.savedAt)?stored:local)?.appearance;
}
export async function saveChatAppearance(key:string,appearance:ChatAppearance):Promise<boolean>{
 const value={appearance,savedAt:Date.now()};
 try{await access(key,value);try{localStorage.removeItem(key);}catch{}return true;}catch{}
 try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}
}
