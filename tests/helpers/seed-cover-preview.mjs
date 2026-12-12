// One isolated artist, no public endpoint and no replacement of existing objects.
import {S3Client,PutObjectCommand,GetObjectCommand} from '@aws-sdk/client-s3';
import {createClient} from '@supabase/supabase-js';
import sharp from 'sharp';
import {wavHeader} from './mock-production-r2.mjs';
const env=process.env;
if(env.VERCEL_ENV==='preview'&&env.VERCEL_GIT_COMMIT_REF==='feat/artist-covers'&&
   env.NEXT_PUBLIC_SUPABASE_URL==='https://ainbrrwunprlntofvmob.supabase.co'&&env.COVER_PREVIEW_ACCESS){
 const id='9a0354db-44fc-4996-8e20-65329c7c9291',image_id='80ff41e3-17b8-429e-ba4a-8fe015b40948',song='c1ac063e-210a-44cd-9e97-f23996836144';
 const client=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  {global:{headers:{'x-cover-preview':env.COVER_PREVIEW_ACCESS}}});
 const profile=await client.from('profiles').select('id').eq('id',id).single();
 if(!profile.data)throw Error('Could not confirm isolated artist: '+profile.error?.code);
 const store=new S3Client({endpoint:'https://'+env.R2_ACCOUNT_ID+'.r2.cloudflarestorage.com',region:'auto',
  credentials:{accessKeyId:env.R2_ACCESS_KEY_ID,secretAccessKey:env.R2_SECRET_ACCESS_KEY},requestChecksumCalculation:'WHEN_REQUIRED'});
 async function seed(Key,Body,ContentType){
  const params={Bucket:env.R2_BUCKET_NAME,Key};
  try{await store.send(new PutObjectCommand({...params,Body,ContentType,IfNoneMatch:'*'}))}
  catch(e){if(e.$metadata?.httpStatusCode!==412)throw Error('R2 sample upload: '+e.name)}
  const result=await store.send(new GetObjectCommand(params));
  if(!Buffer.from(await result.Body.transformToByteArray()).equals(Body))throw Error('R2 sample mismatch');
  console.log('R2 verified',ContentType,Body.length);
 }
 const cover=await sharp('public/branding/fackts-creator-red-wide.jpg').resize({width:1600,withoutEnlargement:true}).webp({quality:78}).toBuffer();
 await seed('artists/'+id+'/covers/'+image_id+'.webp',cover,'image/webp');
 const row=await client.from('artist_covers').select('id').eq('id',id).maybeSingle();
 if(row.error)throw Error('Preview cover read: '+row.error.code);
 if(!row.data){
  const write=await client.from('artist_covers').insert({id,image_id,x:50,y:51,version:crypto.randomUUID()});
  if(write.error)throw Error('Preview cover write: '+write.error.code);
 }
 const samples=Buffer.alloc(16000*16);
 for(let i=0;i<samples.length/2;i++){
  const note=[220,261.63,329.63,293.66][Math.floor(i/4000)%4];
  samples.writeInt16LE(Math.round(1800*Math.sin(2*Math.PI*note*i/8000)*Math.sin(Math.PI*(i%4000)/4000)),i*2);
 }
 await seed('releases/'+id+'/'+song+'/audio.wav',Buffer.concat([wavHeader(samples.length),samples]),'audio/wav');
}
