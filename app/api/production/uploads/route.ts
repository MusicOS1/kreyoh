import {productionAccess,assertProductionOrigin,productionJson} from '../../../../lib/productionAccess';
import {PRODUCTION_PART_SIZE,PRODUCTION_RELAY_CHUNK_SIZE,partCount,productionFileError} from '../../../../lib/productionPolicy';
import {abortR2Multipart,assertR2ObjectAccess,finishR2Multipart,listR2Parts,signR2Part,startR2Multipart,probeProductionObject,r2Missing,putProductionRelayChunk,assembleProductionRelayPart,clearProductionRelay,finalizeSmallProductionRelay} from '../../../../lib/r2';
const headers={'Cache-Control':'private, no-store'};
export const runtime='nodejs';
export const maxDuration=60;
const send=(data:Record<string,unknown>)=>Response.json(data,{headers});
async function ownedUpload(id:string){const {admin,project,user}=await productionAccess(undefined,true);const {data:u,error}=await admin.from('production_uploads').select('*').eq('id',id).eq('project_id',project.id).eq('user_id',user.id).maybeSingle();if(error||!u)throw Error('Upload not found in your account and project.');return {admin,project,user,u};}
async function verifiedRegistration(admin:any,project:any,user:any,u:any,object:any){
 if(!object||object.ContentLength!==Number(u.byte_size)||object.ContentType!==u.mime_type||!object.ETag)throw Error('Stored file metadata does not match the authorised transfer.');
 const {data,error}=await admin.rpc('production_mutate',{p_project:project.id,p_actor:user.id,p_action:'register_upload',p_target:u.id,p_revision:0,p_data:{key:u.final_key,size:object.ContentLength,etag:object.ETag},p_request:u.id});
 if(error)throw Error('Audio stored safely; registration needs retry. Resume the same transfer.');
 return send({completed:true,assetId:data.asset_id});
}
function validTransfer(u:any){if(u.status!=='uploading'||new Date(u.expires_at).getTime()<Date.now())throw Error('This transfer expired or was cancelled. Start a new upload on the existing track.');}
async function relayBody(request:Request,expected:number){const reader=request.body?.getReader();if(!reader)throw Error('Missing upload chunk.');const data=new Uint8Array(expected);let offset=0;while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>expected){await reader.cancel();throw Error('Upload chunk exceeds its authorised size.');}data.set(value,offset);offset+=value.length;}if(offset!==expected)throw Error('Upload chunk incomplete.');return data;}
export async function PUT(request:Request){
 try{assertProductionOrigin(request);const params=new URL(request.url).searchParams;const {u}=await ownedUpload(params.get('id')||'');if(u.status==='completed')return send({completed:true,assetId:u.asset_id});validTransfer(u);
 const index=Number(params.get('index')),size=Number(u.byte_size),chunk=PRODUCTION_RELAY_CHUNK_SIZE;
 if(!params.has('index')||!Number.isSafeInteger(index)||index<0||index>=Math.ceil(size/chunk))throw Error('Invalid upload chunk.');
 const bytes=await relayBody(request,Math.min(chunk,size-index*chunk));await putProductionRelayChunk(u.storage_key,index,bytes);return send({ok:true,index});
 }catch(error){console.warn('production-relay-chunk-failed',error instanceof Error?error.name:'unknown');return Response.json({error:'Could not save this upload chunk. Resume the same file.'},{status:400,headers});}
}
export async function POST(request:Request) {
 try {
  assertProductionOrigin(request);
  const input=await productionJson(request,10000);
  const {admin,project,user}=await productionAccess(input.trackId,true);
  if(input.action==='start') {
   const issue=productionFileError(input.name,input.type,input.size,input.kind);if(issue)throw new Error(issue);
   if(!input.trackId)throw new Error('Select a track.');
   const id=crypto.randomUUID();
   const safeName=String(input.name).replace(/[^a-zA-Z0-9._-]/g,'-').slice(-180);
   const key=`${project.id}/tracks/${input.trackId}/${id}-${safeName}`;
   const multipart=input.size>PRODUCTION_PART_SIZE;
   const finalKey=key;
   const uploadId=input.size<=PRODUCTION_PART_SIZE?null:await startR2Multipart(key,input.type);
   const {error}=await admin.from('production_uploads').insert({id,project_id:project.id,track_id:input.trackId,user_id:user.id,storage_key:key,final_key:finalKey,upload_id:uploadId,file_name:input.name,mime_type:input.type,byte_size:input.size,asset_kind:input.kind,version_note:String(input.note||'').slice(0,280)});
   if(error){if(uploadId)await abortR2Multipart(key,uploadId);throw new Error(error.code==='42P01'||error.code==='PGRST205'?'Production uploads need the Session 3 database setup.':error.message);}
   return Response.json({id,multipart,relayRequired:!multipart,partSize:PRODUCTION_PART_SIZE},{headers});
  }
  const {data:u,error}=await admin.from('production_uploads').select('*').eq('id',input.id).eq('project_id',project.id).eq('user_id',user.id).maybeSingle();
  if(error||!u)throw new Error('Upload not found in your account and project.');
  if(u.status==='completed')return Response.json({completed:true,assetId:u.asset_id},{headers});
  if(u.status==='aborted')return Response.json({error:'This transfer was cancelled. Start again on the existing track.',code:'TRANSFER_EXPIRED'},{status:409,headers});
  if(input.action!=='abort'&&new Date(u.expires_at).getTime()<Date.now())return Response.json({error:'This transfer expired. Start again on the existing track.',code:'TRANSFER_EXPIRED'},{status:409,headers});
  if(input.action==='abort') {
   if(u.upload_id)await abortR2Multipart(u.storage_key,u.upload_id).catch(error=>{if(!r2Missing(error))throw error;});
   const {error}=await admin.from('production_uploads').update({status:'aborted'}).eq('id',u.id).eq('user_id',user.id).eq('status','uploading');if(error)throw new Error(error.message);
   await clearProductionRelay(u.storage_key,Number(u.byte_size),PRODUCTION_RELAY_CHUNK_SIZE).catch(()=>console.warn('production-relay-cleanup-failed'));
   return Response.json({ok:true},{headers});
  }
  if(input.action==='status') {
   if(Number(u.byte_size)<=PRODUCTION_PART_SIZE){const object=await probeProductionObject(u.final_key);if(object)return await verifiedRegistration(admin,project,user,u,object);return send({multipart:false,parts:[],partSize:PRODUCTION_PART_SIZE,relayRequired:true});}
   let parts;try{parts=await listR2Parts(u.storage_key,u.upload_id);}catch(error){
    console.warn('production-upload-list-parts',error instanceof Error?error.name:'unknown');
    const object=await probeProductionObject(u.final_key);
    if(object)return await verifiedRegistration(admin,project,user,u,object);
    if(r2Missing(error)){
      // A confirmed missing multipart session can be renewed without creating a track.
      const renewed=await startR2Multipart(u.storage_key,u.mime_type);
      const {data:changed,error:changeError}=await admin.from('production_uploads').update({upload_id:renewed}).eq('id',u.id).eq('project_id',project.id).eq('user_id',user.id).eq('status','uploading').eq('upload_id',u.upload_id).select('id').maybeSingle();
      if(changeError||!changed){await abortR2Multipart(u.storage_key,renewed).catch(()=>{});throw Error('Another session is recovering this transfer. Retry shortly.');}
      return send({multipart:true,parts:[],partSize:PRODUCTION_PART_SIZE,relayRequired:true});
    }
    // Small files can use a server-acknowledged single part even if listing is unavailable.
    if(Number(u.byte_size)<=PRODUCTION_PART_SIZE)return send({multipart:true,parts:[],partSize:PRODUCTION_PART_SIZE,relayRequired:true});
    throw Error('Storage could not verify this multipart session. Resume once the connection is restored; the existing track is safe.');
   }
   return Response.json({multipart:!!u.upload_id,parts:parts.filter(p=>p.PartNumber&&p.PartNumber<=partCount(Number(u.byte_size))&&p.Size===Math.min(PRODUCTION_PART_SIZE,Number(u.byte_size)-(p.PartNumber-1)*PRODUCTION_PART_SIZE)).map(p=>({number:p.PartNumber,size:p.Size})),partSize:PRODUCTION_PART_SIZE},{headers});
  }
  if(input.action==='part') {
   const part=Number(input.part);
   if(!Number.isInteger(part)||part<1||part>partCount(Number(u.byte_size)))throw new Error('Invalid upload part.');
   if(!u.upload_id)throw Error('Use the secure relay for this recording.');
   const url=await signR2Part(u.storage_key,u.upload_id,part);
   return Response.json({url},{headers});
  }
  if(input.action==='relay-part'){
   const part=Number(input.part),size=Number(u.byte_size);if(!Number.isSafeInteger(part)||part<1||part>partCount(size))throw Error('Invalid upload part.');
   const existing=await probeProductionObject(u.final_key);if(existing)return await verifiedRegistration(admin,project,user,u,existing);
   if(partCount(size)===1){
    // Ordinary mobile recordings bypass multipart entirely, including old stuck sessions.
    await finalizeSmallProductionRelay(u.final_key,size,u.mime_type,PRODUCTION_RELAY_CHUNK_SIZE);
    const object=await probeProductionObject(u.final_key);
    const result=await verifiedRegistration(admin,project,user,u,object);
    if(u.upload_id)await abortR2Multipart(u.storage_key,u.upload_id).catch(()=>console.warn('production-old-session-cleanup-failed'));
    await clearProductionRelay(u.storage_key,size,PRODUCTION_RELAY_CHUNK_SIZE).catch(()=>console.warn('production-relay-cleanup-failed'));
    return result;
   }
   await assembleProductionRelayPart(u.storage_key,u.upload_id,part,size,PRODUCTION_PART_SIZE,PRODUCTION_RELAY_CHUNK_SIZE);
   return send({ok:true,part});
  }
  if(input.action!=='complete')throw new Error('Invalid upload action.');
  // Completion is recoverable after a lost response: HEAD first, then use server-observed parts.
  let object;
  try{object=await probeProductionObject(u.final_key);if(!object)throw Error('Object not stored');}catch{
    if(!u.upload_id)throw Error('Audio transfer is incomplete. Resume this recording.');
    const parts=await listR2Parts(u.storage_key,u.upload_id);
    const count=partCount(Number(u.byte_size));
    if(parts.length!==count||parts.some((p,i)=>p.PartNumber!==i+1||p.Size!==Math.min(PRODUCTION_PART_SIZE,Number(u.byte_size)-i*PRODUCTION_PART_SIZE)||!p.ETag))throw new Error('Some upload parts are missing or incomplete. Resume the transfer.');
    try{await finishR2Multipart(u.storage_key,u.upload_id,parts.map(p=>({PartNumber:p.PartNumber!,ETag:p.ETag!})));}catch{ /* A concurrent completion may already have succeeded; verify HEAD below. */ }
    object=await probeProductionObject(u.final_key);
  }
  const registered=await verifiedRegistration(admin,project,user,u,object);
  if(input.relay===true)await clearProductionRelay(u.storage_key,Number(u.byte_size),PRODUCTION_RELAY_CHUNK_SIZE).catch(()=>console.warn('production-relay-cleanup-failed'));
  return registered;
 }catch(cause){console.warn('production-upload-action-failed',cause instanceof Error?cause.name:'unknown');return Response.json({error:cause instanceof Error&&/getaddrinfo|ENOTFOUND|ECONNREFUSED|EAI_AGAIN|ETIMEDOUT/.test(cause.message)?'Storage could not be reached. Check the connection and storage setup, then resume.':cause instanceof Error?cause.message:'Upload unavailable.'},{status:400,headers});}
}
