import sharp from 'sharp';
import {viewer,uuidPattern} from '../../../lib/community';
import {createAdminClient} from '../../../lib/supabase/admin';
import {canEditCover,artistCover} from '../../../lib/artistCover';
import {putArtistCover,readReleaseShareCover} from '../../../lib/r2';

const fail=(status:number)=>new Response(null,{status});
const key=(id:string,image:string)=>'artists/'+id+'/covers/'+image+'.webp';
async function visible(id:string){
 const {data}=await createAdminClient().from('profiles').select('id,creator_types').eq('id',id)
  .eq('account_status','active').eq('profile_visibility','public').maybeSingle();
 return !!data?.creator_types?.includes('Artist');
}
export async function GET(request:Request){
 const query=new URL(request.url).searchParams,id=query.get('id')||'',image=query.get('image')||'';
 if(!uuidPattern.test(id)||!uuidPattern.test(image))return fail(404);
 const [profile,cover]=await Promise.all([visible(id),artistCover(id)]);
 if(!profile||cover.data?.image_id!==image)return fail(404);
 try{
  const bytes=await readReleaseShareCover(key(id,image));
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'image/webp','Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff'}});
 }catch{return fail(503)}
}

export async function POST(request:Request){
 if(request.headers.get('x-artist-cover')!=='1')return fail(403);
 const user=await viewer();
 if(!user)return fail(401);
 const id=new URL(request.url).searchParams.get('id')||'';
 if(!uuidPattern.test(id)||!await canEditCover(user.id,id)||!await visible(id))return fail(403);
 if(Number(request.headers.get('content-length'))>4200000)return fail(413);
 const form=await request.formData().catch(()=>null);
 if(!form||!form.has('x')||!form.has('y'))return fail(400);
 const x=Number(form.get('x')),y=Number(form.get('y')),file=form.get('photo'),remove=form.get('remove')==='1';
 if(![x,y].every(n=>Number.isInteger(n)&&n>=0&&n<=100))return fail(400);
 const {data:previous,error}=await artistCover(id);
 if(error)return fail(503);
 if((previous?.version||'')!==form.get('version'))return fail(409);
 let image_id=remove?null:previous?.image_id;
 if(!remove&&file instanceof File){
  if(file.size>4000000)return fail(413);
  let bytes:Buffer;
  try{
   const image=sharp(await file.arrayBuffer(),{limitInputPixels:24000000});
   const meta=await image.metadata();
   if(!['jpeg','png','webp'].includes(meta.format)|| (meta.pages||1)>1)return fail(415);
   bytes=await image.rotate().resize(1600,1200,{fit:'inside',withoutEnlargement:true}).webp({quality:78}).toBuffer();
  }catch{return fail(415)}
  image_id=crypto.randomUUID();
  try{await putArtistCover(key(id,image_id),bytes)}catch{return fail(502)}
 }else if(!remove&&!image_id)return fail(400);
 const row={image_id,x,y,version:crypto.randomUUID()};
 const table=createAdminClient().from('artist_covers');
 const write=previous?table.update(row).eq('id',id).eq('version',previous.version):table.insert({id,...row});
 const saved=await write.select('version').maybeSingle();
 if(saved.error||!saved.data)return fail(saved.error&&saved.error.code!=='23505'?503:409);
 return Response.json(row);
}
