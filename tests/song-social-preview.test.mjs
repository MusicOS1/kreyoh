import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import ts from 'typescript';import sharp from 'sharp';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
function load(p,deps={}){const out={};new Function('require','exports',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(n=>deps[n]||{},out);return out;}
const id='0005ba5e-92a5-44e4-abee-e7d0644a1333',artist='artist-fixture',key='releases/'+artist+'/'+id+'/cover.png';
test('shared links carry actual song metadata and absolute public image, not homepage branding',()=>{
 const m=load('lib/songShareMetadata.ts',{'./releaseLinks':load('lib/releaseLinks.ts'),'./bulkReleaseProject':{readBulkProjectDescription:()=>null}});
 const song={id,title:'Uradi',artist_name:'SCARL TEE',has_cover:true,public_slug:'uradi'};
 const result=m.songShareMetadata(song);
 assert.equal(result.openGraph.title,'Uradi — SCARL TEE');assert.equal(result.openGraph.url,'https://music.facktsafrica.co.ke/billboard/uradi');
 assert.equal(result.openGraph.images[0].url,'https://music.facktsafrica.co.ke/api/releases/'+id+'/share-cover');
 assert.equal(result.twitter.images[0],result.openGraph.images[0].url);assert.match(result.description,/Listen to Uradi by SCARL TEE/);
 assert.match(m.songShareMetadata({...song,has_cover:false}).openGraph.images[0].url,/branding/);
});
test('public cover returns an actual 600-square JPEG without redirects and denies private or future releases',async()=>{
 const source=await sharp({create:{width:80,height:60,channels:3,background:'#ff6a00'}}).png().toBuffer();let reads=0,eligible=true;
 let release={id,artist_id:artist,status:'published',release_at:'2020-01-01T00:00:00Z',cover_key:key};
 const db={from(table){assert.equal(table,'music_releases');return{select(columns){assert.equal(columns,'*','Must support legacy live schema with no source_track_id column');return this},eq(col,value){assert.equal(value,id);return this},async maybeSingle(){return{data:release,error:null}}}},async rpc(){return{data:eligible,error:null}}};
 const route=load('app/api/releases/[releaseId]/share-cover/route.ts',{'../../../../../lib/supabase/admin':{createAdminClient:()=>db},'../../../../../lib/community':{uuidPattern:/^[a-f0-9-]{36}$/i},'../../../../../lib/r2':{readReleaseShareCover:async k=>{assert.equal(k,key);reads++;return source},r2Missing:()=>false},sharp});
 const get=()=>route.GET(new Request('https://music.test/cover'),{params:Promise.resolve({releaseId:id})});
 const response=await get();assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/jpeg');assert.equal(response.headers.get('location'),null);const info=await sharp(Buffer.from(await response.arrayBuffer())).metadata();assert.equal(info.width,600);assert.equal(info.height,600);
 const saved={...release};
 for(const changes of [{status:'pending'},{status:'withdrawn'},{release_at:'2099-01-01T00:00:00Z'},{cover_key:'private/audio.wav'}]){release={...saved,...changes};assert.equal((await get()).status,404);}
 release={...saved,source_track_id:'track'};eligible=false;assert.equal((await get()).status,404);assert.equal(reads,1);
 eligible=true;assert.equal((await get()).status,200);assert.equal(reads,2);
});
test('metadata lookup avoids play-count dependency',()=>{const p=read('app/billboard/[releaseId]/page.tsx');const metadata=p.slice(p.indexOf('const getRelease=cache'),p.indexOf('export default async function Release'));assert.doesNotMatch(metadata,/public_release_play_counts/);assert.match(metadata,/songShareMetadata\(r\)/);});
