import "server-only";

import {
  GetObjectCommand,
  CopyObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  GetBucketCorsCommand,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type {CORSRule} from "@aws-sdk/client-s3";

type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

function readR2Config(): R2Config {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("Cloudflare R2 is not configured. Add all four R2 server variables.");
  }

  if (
    !/^[0-9a-f]{32}$/i.test(accountId) ||
    !/^[0-9a-f]{32}$/i.test(accessKeyId) ||
    !/^[0-9a-f]{64}$/i.test(secretAccessKey)
  ) {
    throw new Error(
      "The R2 variables are in the wrong fields. Account ID and Access Key ID are 32-character values; Secret Access Key is the 64-character value. Do not use the S3 endpoint URL as a key.",
    );
  }

  return { accountId, accessKeyId, secretAccessKey, bucket };
}

function createR2Client(config: R2Config, multipart = false) {
  // The local acceptance storage service uses the repository's synthetic credentials.
  const localStorage = !process.env.VERCEL && process.env.FACKTS_LOCAL_STORAGE === 'true'
    && config.accountId === '0'.repeat(32) && config.accessKeyId === '0'.repeat(32)
    && config.secretAccessKey === '0'.repeat(64) && config.bucket === 'fixture';
  const localPort = Number(process.env.FACKTS_R2_TEST_PORT || 54340);
  if (localStorage && (!Number.isInteger(localPort) || localPort < 1 || localPort > 65535)) {
    throw new Error('Invalid local fixture port.');
  }
  return new S3Client({
    region: "auto",
    // The presigner has no browser part body; never sign an empty CRC32 for it.
    ...(multipart ? { requestChecksumCalculation: "WHEN_REQUIRED" as const, maxAttempts: 2 } : {}),
    endpoint: localStorage ? `http://127.0.0.1:${localPort}` : `https://${config.accountId}.r2.cloudflarestorage.com`,
    forcePathStyle: localStorage,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

// Release uploads use browser presigned PUTs. Preserve existing R2 CORS rules
// (e.g. for beats/stems) and add only the exact known FACKTS origins if absent.
// Caching keeps the bucket check off the hot path after the first request.
let releaseCorsCheck: Promise<void> | null = null;
export function ensureReleaseUploadCors(): Promise<void> {
  if (releaseCorsCheck) return releaseCorsCheck;
  releaseCorsCheck = (async () => {
    const config = readR2Config();
    const client = createR2Client(config, true);
    let rules: CORSRule[] = [];
    try {
      const result = await client.send(new GetBucketCorsCommand({Bucket: config.bucket}));
      rules = result.CORSRules || [];
    } catch (error) {
      const name = error && typeof error === 'object' && 'name' in error ? String(error.name) : '';
      if (!['NoSuchCORSConfiguration','NoSuchCORS','NotFound'].includes(name)) {
        // Some R2 object-only tokens cannot inspect bucket settings.
        // Keep existing uploads available rather than rejecting all requests.
        console.warn('release-r2-cors-check-unavailable', name);
        return;
      }
    }
    const requiredOrigins = ['https://music.facktsafrica.co.ke','https://kreyoh.vercel.app','http://localhost:3000'];
    const supported = (origin:string) => rules.some(rule =>
      (rule.AllowedOrigins || []).includes(origin) &&
      (rule.AllowedMethods || []).includes('PUT') &&
      ((rule.AllowedHeaders || []).includes('*') ||
        (rule.AllowedHeaders || []).some(header => header.toLowerCase() === 'content-type'))
    );
    const missing = requiredOrigins.filter(origin => !supported(origin));
    if (!missing.length) return;
    try {
      await client.send(new PutBucketCorsCommand({
        Bucket: config.bucket,
        CORSConfiguration: {CORSRules: [...rules, {
          AllowedOrigins: missing,
          AllowedMethods: ['GET','HEAD','PUT'],
          AllowedHeaders: ['Content-Type'],
          ExposeHeaders: ['ETag'],
          MaxAgeSeconds: 3600,
        }]},
      }));
    } catch (error) {
      console.error('release-r2-cors-update-failed', error);
      throw new Error('Music storage needs its browser upload permissions repaired. Contact FACKTS Music support.');
    }
  })().catch(error => {releaseCorsCheck = null; throw error;});
  return releaseCorsCheck;
}

export function isR2Configured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.R2_BUCKET_NAME?.trim(),
  );
}

export function r2PublicUrl(key: string) {
  const base = process.env.R2_PUBLIC_BASE_URL?.trim().replace(/\/$/, "");
  return base ? `${base}/${key.split("/").map(encodeURIComponent).join("/")}` : null;
}

export async function assertR2BucketAccess() {
  const config = readR2Config();
  try {
    await createR2Client(config).send(new HeadBucketCommand({ Bucket: config.bucket }));
  } catch (cause) {
    const code = cause && typeof cause === "object" && "name" in cause ? String(cause.name) : "";
    if (code === "NoSuchBucket" || code === "NotFound") {
      throw new Error("The configured Cloudflare R2 bucket does not exist. Check R2_BUCKET_NAME.");
    }
    throw new Error(
      "Cloudflare rejected the R2 credentials. Use the R2 S3 Access Key ID and Secret Access Key from Manage R2 API Tokens, then restart or redeploy the app.",
    );
  }
}

export async function assertR2ObjectAccess(key: string) {
  const config = readR2Config();
  try {
    return await createR2Client(config).send(
      new HeadObjectCommand({
        Bucket: config.bucket,
        Key: key,
      }),
    );
  } catch {
    throw new Error(
      "The audio transfer did not finish in Cloudflare R2. Please choose the file and upload it again.",
    );
  }
}

export async function createR2PresignedUrl(
  method: "GET" | "PUT",
  key: string,
  expires = 900,
  contentType?: string,
  downloadName?: string,
) {
  const config = readR2Config();
  const client = createR2Client(config);
  const command =
    method === "PUT"
      ? new PutObjectCommand({
          Bucket: config.bucket,
          Key: key,
          ContentType: contentType || "application/octet-stream",
        })
      : new GetObjectCommand({
          Bucket: config.bucket,
          Key: key,
          ResponseContentDisposition: downloadName
            ? `attachment; filename="${downloadName.replace(/[^a-zA-Z0-9._ -]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(downloadName).replace(/['()*]/g, char => "%" + char.charCodeAt(0).toString(16).toUpperCase())}`
            : undefined,
        });

  return getSignedUrl(client, command, { expiresIn: expires });
}

// Freeze a reviewed submission under a key that was never exposed in an upload URL.
export async function finalizeReleaseObject(source: string, destination: string, signal?:AbortSignal) {
  const config = readR2Config();
  await createR2Client(config).send(new CopyObjectCommand({
    Bucket: config.bucket, Key: destination,
    CopySource: `${config.bucket}/${source.split('/').map(encodeURIComponent).join('/')}`,
  }),signal?{abortSignal:signal}:undefined);
}

// Multipart payloads travel from the browser straight to R2, never through Next.
export async function startR2Multipart(key: string, contentType: string) {
  const { CreateMultipartUploadCommand } = await import('@aws-sdk/client-s3');
  const config = readR2Config();
  const result = await createR2Client(config, true).send(new CreateMultipartUploadCommand({Bucket: config.bucket,Key:key,ContentType:contentType}),{abortSignal:AbortSignal.timeout(12000)});
  if (!result.UploadId) throw new Error('Storage did not create the transfer.');
  return result.UploadId;
}
export async function signR2Part(key: string, uploadId: string, part: number) {
  const { UploadPartCommand } = await import('@aws-sdk/client-s3');
  const config = readR2Config();
  return getSignedUrl(createR2Client(config, true), new UploadPartCommand({Bucket:config.bucket,Key:key,UploadId:uploadId,PartNumber:part}),{expiresIn:900});
}
export async function listR2Parts(key:string,uploadId:string){
 const {ListPartsCommand}=await import('@aws-sdk/client-s3');const config=readR2Config(),client=createR2Client(config,true);
 const signal=AbortSignal.timeout(12000);
 const parts:NonNullable<import('@aws-sdk/client-s3').ListPartsCommandOutput['Parts']>=[];
 let marker:string|undefined;
 // R2 can return a marker on the final page. Never follow it unless truncated,
 // and reject repeated or backwards markers instead of looping until timeout.
 for(let page=0;page<4;page++){
  const result=await client.send(new ListPartsCommand({Bucket:config.bucket,Key:key,UploadId:uploadId,PartNumberMarker:marker}),{abortSignal:signal});
  parts.push(...(result.Parts||[]));
  if(!result.IsTruncated)return parts.sort((a,b)=>(a.PartNumber||0)-(b.PartNumber||0));
  const next=result.NextPartNumberMarker;
  if(!next||!/^\d+$/.test(String(next))||Number(next)<=Number(marker||0))throw Error('Storage returned an invalid multipart cursor.');
  marker=next;
 }
 throw Error('Storage returned too many multipart pages.');
}
export async function finishR2Multipart(key:string,uploadId:string,parts:{PartNumber:number;ETag:string}[]) {
  const { CompleteMultipartUploadCommand }=await import('@aws-sdk/client-s3');
  const config=readR2Config();
  await createR2Client(config, true).send(new CompleteMultipartUploadCommand({Bucket:config.bucket,Key:key,UploadId:uploadId,MultipartUpload:{Parts:parts}}),{abortSignal:AbortSignal.timeout(15000)});
}
export async function abortR2Multipart(key:string,uploadId:string) {
  const {AbortMultipartUploadCommand}=await import('@aws-sdk/client-s3');const config=readR2Config();
  await createR2Client(config, true).send(new AbortMultipartUploadCommand({Bucket:config.bucket,Key:key,UploadId:uploadId}),{abortSignal:AbortSignal.timeout(8000)});
}

// Snapshot a large production master without sending its bytes through Next.js.
export async function freezeProductionReleaseObject(source:string,destination:string,size:number,contentType:string){
 if(size<=5*1024**3)return finalizeReleaseObject(source,destination);
 const {CreateMultipartUploadCommand,UploadPartCopyCommand,CompleteMultipartUploadCommand,AbortMultipartUploadCommand}=await import('@aws-sdk/client-s3');
 const config=readR2Config(),client=createR2Client(config,true);
 const {UploadId}=await client.send(new CreateMultipartUploadCommand({Bucket:config.bucket,Key:destination,ContentType:contentType}));
 if(!UploadId)throw Error('Release snapshot could not be started.');
 try{const parts=[];const slice=512*1024**2;for(let start=0,number=1;start<size;start+=slice,number++){
  const result=await client.send(new UploadPartCopyCommand({Bucket:config.bucket,Key:destination,UploadId,PartNumber:number,CopySource:`${config.bucket}/${source.split('/').map(encodeURIComponent).join('/')}`,CopySourceRange:`bytes=${start}-${Math.min(size-1,start+slice-1)}`}));
  if(!result.CopyPartResult?.ETag)throw Error('Release snapshot part failed.');parts.push({PartNumber:number,ETag:result.CopyPartResult.ETag});
 }await client.send(new CompleteMultipartUploadCommand({Bucket:config.bucket,Key:destination,UploadId,MultipartUpload:{Parts:parts}}));}
 catch(error){await client.send(new AbortMultipartUploadCommand({Bucket:config.bucket,Key:destination,UploadId})).catch(()=>{});throw error;}
}


/**
 * Private same-origin release transfer fallback.
 * Browsers send <=3 MiB chunks to Next.js when cross-origin R2 PUT fails.
 * Next.js stores each chunk in R2 and assembles pairs into >=5 MiB
 * multipart parts, avoiding both browser CORS and Vercel's body limit.
 */
export const RELEASE_RELAY_CHUNK_BYTES=3*1024*1024;
const relayKey=(target:string,index:number)=>target+'.relay/'+String(index).padStart(3,'0');

export async function uploadReleaseRelayChunk(target:string,index:number,data:Uint8Array){
 const config=readR2Config();
 await createR2Client(config,true).send(new PutObjectCommand({
  Bucket:config.bucket,Key:relayKey(target,index),
  Body:Buffer.from(data),ContentLength:data.byteLength,ContentType:'application/octet-stream'
 }));
}
export async function uploadReleaseRelayPart(
 target:string,uploadId:string,part:number,fileSize:number,chunkCount:number
):Promise<string>{
 const {UploadPartCommand}=await import('@aws-sdk/client-s3');
 const config=readR2Config(),client=createR2Client(config,true);
 const buffers:Buffer[]=[];
 for(let index=(part-1)*2;index<Math.min(part*2,chunkCount);index++){
  const expected=Math.min(RELEASE_RELAY_CHUNK_BYTES,fileSize-index*RELEASE_RELAY_CHUNK_BYTES);
  let object;
  try{object=await client.send(new GetObjectCommand({Bucket:config.bucket,Key:relayKey(target,index)}));}
  catch{throw new Error('Upload chunk missing. Retry uploading the file.');}
  const bytes=await object.Body?.transformToByteArray();
  if(!bytes||bytes.byteLength!==expected)throw new Error('Upload chunk incomplete. Retry uploading the file.');
  buffers.push(Buffer.from(bytes));
 }
 if(!buffers.length)throw Error('Upload part unavailable.');
 const data=Buffer.concat(buffers);
 const result=await client.send(new UploadPartCommand({
  Bucket:config.bucket,Key:target,UploadId:uploadId,PartNumber:part,
  Body:data,ContentLength:data.length
 }));
 if(!result.ETag)throw Error('Upload part could not be stored.');
 return result.ETag;
}
export async function finishReleaseRelay(
 target:string,uploadId:string,parts:{PartNumber:number;ETag:string}[],
 size:number,contentType:string,chunkCount:number
){
 const config=readR2Config(),client=createR2Client(config,true);
 try{
  await finishR2Multipart(target,uploadId,parts);
  const head=await client.send(new HeadObjectCommand({Bucket:config.bucket,Key:target}));
  if(head.ContentLength!==size||head.ContentType!==contentType)
   throw Error('The upload could not be verified. Retry the same draft.');
 }catch(error){
  await abortR2Multipart(target,uploadId).catch(()=>{});
  throw error;
 }
 const {DeleteObjectsCommand}=await import('@aws-sdk/client-s3');
 const keys=Array.from({length:chunkCount},(_,i)=>({Key:relayKey(target,i)}));
 await client.send(new DeleteObjectsCommand({Bucket:config.bucket,Delete:{Objects:keys,Quiet:true}}))
  .catch(error=>console.warn('release-relay-cleanup',error));
}


/**
 * Return successfully received relay chunks for a prepared R2 staging object.
 * Listing a prefix is one R2 request, rather than HEAD per chunk, and keeps
 * the recovery endpoint cheap even for a 150 MiB song.
 */
export async function listReleaseRelayChunks(target:string,size:number):Promise<number[]>{
 const {ListObjectsV2Command}=await import('@aws-sdk/client-s3');
 const config=readR2Config(),client=createR2Client(config,true);
 const count=Math.ceil(size/RELEASE_RELAY_CHUNK_BYTES);
 const prefix=target+'.relay/';
 const result=await client.send(new ListObjectsV2Command({
  Bucket:config.bucket,Prefix:prefix,MaxKeys:Math.min(1000,count+10)
 }));
 const found=new Set<number>();
 for(const item of result.Contents||[]){
  const suffix=(item.Key||'').slice(prefix.length);
  if(!/^\d{3}$/.test(suffix))continue;
  const index=Number(suffix);
  if(index<0||index>=count)continue;
  const expected=Math.min(RELEASE_RELAY_CHUNK_BYTES,size-index*RELEASE_RELAY_CHUNK_BYTES);
  if(item.Size===expected)found.add(index);
 }
 return [...found].sort((a,b)=>a-b);
}

/** A missing object is different from a denied or interrupted storage request. */
export function r2Missing(error:unknown){const e=error as {name?:string;Code?:string;$metadata?:{httpStatusCode?:number}};return !!e&&(['NoSuchUpload','NoSuchKey','NotFound'].includes(e.name||e.Code||'')||e.$metadata?.httpStatusCode===404);}
export async function probeProductionObject(key:string){
 const config=readR2Config();try{return await createR2Client(config,true).send(new HeadObjectCommand({Bucket:config.bucket,Key:key}),{abortSignal:AbortSignal.timeout(8000)});}catch(error){if(r2Missing(error))return null;throw error;}
}
const productionRelayKey=(key:string,index:number)=>key+'.production-relay/'+String(index).padStart(5,'0');
export async function putProductionRelayChunk(key:string,index:number,bytes:Uint8Array){
 const config=readR2Config();await createR2Client(config,true).send(new PutObjectCommand({Bucket:config.bucket,Key:productionRelayKey(key,index),Body:Buffer.from(bytes),ContentLength:bytes.byteLength,ContentType:'application/octet-stream'}),{abortSignal:AbortSignal.timeout(15000)});
}
export async function assembleProductionRelayPart(key:string,uploadId:string,part:number,size:number,partSize:number,chunkSize:number){
 const {UploadPartCommand}=await import('@aws-sdk/client-s3');const config=readR2Config(),client=createR2Client(config,true);
 const offset=(part-1)*partSize,end=Math.min(size,offset+partSize);
 const signal=AbortSignal.timeout(18000);
 const offsets=Array.from({length:Math.ceil((end-offset)/chunkSize)},(_,i)=>offset+i*chunkSize);
 const buffers=await Promise.all(offsets.map(async start=>{
  const index=start/chunkSize,expected=Math.min(chunkSize,end-start);
  const response=await client.send(new GetObjectCommand({Bucket:config.bucket,Key:productionRelayKey(key,index)}),{abortSignal:signal});
  const bytes=await response.Body?.transformToByteArray();if(!bytes||bytes.byteLength!==expected)throw Error('A saved upload chunk is missing. Resume the same file.');return Buffer.from(bytes);
 }));
 const body=Buffer.concat(buffers);if(body.length!==end-offset)throw Error('Incomplete upload part.');
 const result=await client.send(new UploadPartCommand({Bucket:config.bucket,Key:key,UploadId:uploadId,PartNumber:part,Body:body,ContentLength:body.length}),{abortSignal:signal});
 if(!result.ETag)throw Error('Storage did not acknowledge the upload part.');
 return {PartNumber:part,ETag:result.ETag};
}
export async function clearProductionRelay(key:string,size:number,chunkSize:number){
 const {DeleteObjectsCommand}=await import('@aws-sdk/client-s3');const config=readR2Config(),client=createR2Client(config,true);const count=Math.ceil(size/chunkSize);
 for(let i=0;i<count;i+=1000){await client.send(new DeleteObjectsCommand({Bucket:config.bucket,Delete:{Objects:Array.from({length:Math.min(1000,count-i)},(_,j)=>({Key:productionRelayKey(key,i+j)})),Quiet:true}}),{abortSignal:AbortSignal.timeout(5000)});}
}

/** Finalise an ordinary audio file without relying on the multipart list/complete API.
 * All bytes come from private, owner-scoped relay chunks; the resulting key has
 * never been exposed as a whole-file PUT URL.
 */
export async function finalizeSmallProductionRelay(key:string,size:number,mime:string,chunkSize:number){
 if(!Number.isSafeInteger(size)||size<1||size>16*1024**2)throw Error('Invalid small upload size.');
 const config=readR2Config(),client=createR2Client(config,true),signal=AbortSignal.timeout(22000);
 const buffers=await Promise.all(Array.from({length:Math.ceil(size/chunkSize)},async(_,index)=>{
  const result=await client.send(new GetObjectCommand({Bucket:config.bucket,Key:productionRelayKey(key,index)}),{abortSignal:signal});
  const bytes=await result.Body?.transformToByteArray();
  if(!bytes||bytes.byteLength!==Math.min(chunkSize,size-index*chunkSize))throw Error('A saved upload chunk is missing. Resume the same file.');
  return Buffer.from(bytes);
 }));
 const body=Buffer.concat(buffers);
 if(body.length!==size)throw Error('Incomplete audio transfer.');
 await client.send(new PutObjectCommand({Bucket:config.bucket,Key:key,Body:body,ContentLength:size,ContentType:mime}),{abortSignal:signal});
}

// Public sharing only: callers must first verify a published release and its exact cover key.
// Bound the input even if object metadata is incorrect. Never download recordings here.
export async function readReleaseShareCover(key:string){
 const config=readR2Config(),client=createR2Client(config,true),max=12*1024*1024,signal=AbortSignal.timeout(10000);
 const object=await client.send(new GetObjectCommand({Bucket:config.bucket,Key:key}),{abortSignal:signal});
 if(!object.Body)throw Error("Cover unavailable.");
 const stream=object.Body as AsyncIterable<Uint8Array>&{destroy?:()=>void};
 const mime=object.ContentType||"";
 if(!["image/jpeg","image/png","image/webp"].includes(mime)||!object.ContentLength||object.ContentLength>max){stream.destroy?.();throw Error("Unsupported cover image.");}
 let size=0;const chunks:Buffer[]=[];
 try{for await(const chunk of stream){size+=chunk.byteLength;if(size>max)throw Error("Cover too large.");chunks.push(Buffer.from(chunk));}}finally{stream.destroy?.();}
 if(size!==object.ContentLength)throw Error("Incomplete cover image.");
 return Buffer.concat(chunks);
}

/** Admin-uploaded profile media is stored privately in R2 and exposed only via a profile-aware route. */
export async function putManagedProfileImage(key:string,bytes:Uint8Array){
 const config=readR2Config();
 await createR2Client(config,true).send(new PutObjectCommand({Bucket:config.bucket,Key:key,Body:bytes,ContentType:"image/jpeg"}),{abortSignal:AbortSignal.timeout(15000)});
}
