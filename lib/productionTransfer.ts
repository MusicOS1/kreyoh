import {PRODUCTION_PART_SIZE,PRODUCTION_RELAY_CHUNK_SIZE} from './productionPolicy';
type UploadReply={relayRequired?:boolean;code?:string;id?:string;url?:string;completed?:boolean;assetId?:string;transferComplete?:boolean;parts?:{number:number;size:number}[];error?:string};
export async function productionUploadRequest(body:Record<string,unknown>):Promise<UploadReply> {
 let response:Response;try{response=await fetch('/api/production/uploads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(55000)});}catch{throw Error('The storage request was interrupted. Your saved track is safe; resume the same recording.');}
 const result=await response.json().catch(()=>({error:'Connection interrupted. Resume the same file.'}));if(!response.ok||result.error){const error=new Error(result.error||'Storage action failed.');if(result.code)Object.assign(error,{code:result.code});throw error;}return result;
}
// Blob.slice bounds working memory to one 16 MiB part. Parts already observed by R2 are skipped.
export async function transferProductionFile(file:File,id:string,onProgress:(value:number)=>void,signal:AbortSignal) {
 const state=await productionUploadRequest({action:'status',id});
 if(state.completed){onProgress(100);return state;}
 let relay=Boolean(state.relayRequired);
 if(!state.transferComplete){
  const uploaded=new Set((state.parts||[]).map(p=>p.number));
  let done=(state.parts||[]).reduce((sum,p)=>sum+p.size,0);
  onProgress(Math.floor(done/file.size*100));
  for(let offset=0,number=1;offset<file.size;offset+=PRODUCTION_PART_SIZE,number++){
   if(uploaded.has(number))continue;
   const part=file.slice(offset,Math.min(offset+PRODUCTION_PART_SIZE,file.size));
   if(!relay)for(let attempt=0;;attempt++){
    signal.throwIfAborted();
    try{
     const signed=await productionUploadRequest({action:'part',id,part:number});
     signal.throwIfAborted();
     await uploadPart(signed.url!,part,file.type||'application/octet-stream',loaded=>onProgress(Math.min(99,Math.floor((done+loaded)/file.size*100))),signal);
     break;
    }catch(error){if(signal.aborted)throw error;if(attempt>=1){relay=true;break;}}
   }
   if(relay){
    // A blocked browser-to-R2 request falls back to bounded same-origin chunks.
    for(let start=offset;start<offset+part.size;start+=PRODUCTION_RELAY_CHUNK_SIZE){
     signal.throwIfAborted();const end=Math.min(offset+part.size,start+PRODUCTION_RELAY_CHUNK_SIZE);const index=start/PRODUCTION_RELAY_CHUNK_SIZE;
     for(let attempt=0;;attempt++){try{const response=await fetch('/api/production/uploads?id='+encodeURIComponent(id)+'&index='+index,{method:'PUT',body:file.slice(start,end),signal});const data=await response.json();if(data.completed){onProgress(100);return data;}if(!response.ok||!data.ok)throw Error(data.error||'Upload chunk failed.');break;}catch(error){if(signal.aborted||attempt>=1)throw error;}}
     onProgress(Math.min(99,Math.floor((done+end-offset)/file.size*100)));
    }
    const assembled=await productionUploadRequest({action:'relay-part',id,part:number});if(assembled.completed){onProgress(100);return assembled;}
   }
   done+=part.size;onProgress(Math.min(99,Math.floor(done/file.size*100)));
  }
 }
 signal.throwIfAborted();
 const result=await productionUploadRequest({action:'complete',id,relay});if(!result.completed)throw Error('Storage registration has not been confirmed. Resume this recording.');onProgress(100);return result;
}
function uploadPart(url:string,blob:Blob,type:string,progress:(loaded:number)=>void,signal:AbortSignal):Promise<void> {
 return new Promise((resolve,reject)=>{
  const request=new XMLHttpRequest();const abort=()=>request.abort();
  const finish=(error?:Error)=>{signal.removeEventListener('abort',abort);error?reject(error):resolve();};
  request.open('PUT',url);request.timeout=15*60*1000;request.setRequestHeader('Content-Type',type);
  request.upload.onprogress=e=>progress(e.loaded);
  request.onload=()=>finish(request.status>=200&&request.status<300?undefined:new Error(`Storage transfer failed (HTTP ${request.status}). Resume to retry the unfinished part.`));
  request.onerror=()=>finish(new Error('Storage could not be reached. Check your connection and storage CORS, then resume.'));
  request.ontimeout=()=>finish(new Error('Upload part timed out. Resume on a stable connection.'));
  request.onabort=()=>finish(new Error('Transfer paused. Resume to continue the remaining parts.'));
  signal.addEventListener('abort',abort,{once:true});if(signal.aborted){finish(new Error('Transfer paused.'));return;}
  request.send(blob);
 });
}

export function clearProductionRecovery(trackId:string) {
 try{
  localStorage.removeItem('fackts-production-transfer-v1:'+trackId);
  for(const key of Object.keys(localStorage)){
   if(!key.startsWith('fackts-production-intake-v1:'))continue;
   try{if(JSON.parse(localStorage.getItem(key)||'null')?.trackId===trackId)localStorage.removeItem(key);}catch{}
  }
 }catch{}
}
