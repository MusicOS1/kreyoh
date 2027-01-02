import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';

const id='00000000-0000-4000-8000-000000000001';
const release={id,artist_id:'artist',artist_name:'Test Artist',title:'Fixture song',audio_key:`releases/artist/${id}/original-audio`,audio_type:'audio/mpeg'};
const source=readFileSync(new URL('../app/api/releases/[releaseId]/download/route.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function setup({user={id:'admin'},permission=true,row=release,error=null,fail=false}={}){
 const calls=[];let reads=0;const exports={};
 const query={select(){return this},eq(){return this},async maybeSingle(){reads++;return{data:row,error}}};
 new Function('require','exports',code)(name=>{
  if(name.includes('supabase/admin'))return{createAdminClient:()=>({from:()=>query})};
  if(name.includes('controlRoom'))return{hasControlRoomPermission:async(uid,scope)=>uid===user?.id&&scope==='music'&&permission};
  if(name.includes('community'))return{viewer:async()=>user,uuidPattern:/^[0-9a-f-]{36}$/};
  return{createR2PresignedUrl:async(...args)=>{calls.push(args);if(fail)throw Error('fixture');return 'https://storage.example/signed/'+calls.length}};
 },exports);
 return{calls,get reads(){return reads},request:(releaseId=id)=>exports.GET(new Request('https://music.example/download'),{params:Promise.resolve({releaseId})})};
}
test('admin release downloads sign a fresh attachment on every click and preserve original audio format',async()=>{
 const ctx=setup();
 for(let click=1;click<=2;click++){
  const response=await ctx.request();
  assert.equal(response.status,303);
  assert.equal(response.headers.get('location'),'https://storage.example/signed/'+click);
  assert.equal(response.headers.get('cache-control'),'private, no-store');
 }
 assert.deepEqual(ctx.calls,[1,2].map(()=>['GET',release.audio_key,900,undefined,'Test Artist - Fixture song.mp3']));
 const wav=setup({row:{...release,audio_type:'audio/x-wav',title:'A/B: C'}});
 assert.equal((await wav.request()).status,303);
 assert.equal(wav.calls[0][4],'Test Artist - A B  C.wav');
});
test('downloads require the music control-room permission, a valid ID and a release-scoped key',async()=>{
 for(const ctx of [setup({user:null}),setup({permission:false})]){
  assert.equal((await ctx.request()).status,404);assert.equal(ctx.reads,0);assert.equal(ctx.calls.length,0);
 }
 const badId=setup();assert.equal((await badId.request('not-id')).status,404);assert.equal(badId.reads,0);
 for(const row of [null,{...release,audio_key:null},{...release,audio_key:'private-project/audio.wav'}]){
  const ctx=setup({row});assert.equal((await ctx.request()).status,404);assert.equal(ctx.calls.length,0);
 }
});
test('download failures return retryable responses without exposing storage URLs',async()=>{
 for(const ctx of [setup({error:{message:'fixture'}}),setup({fail:true})]){
  const r=await ctx.request();assert.equal(r.status,503);assert.equal(r.headers.get('location'),null);
 }
});
test('the admin row has a dedicated download link and keeps the existing player',()=>{
 const row=readFileSync(new URL('../components/AdminReleaseRow.tsx',import.meta.url),'utf8');
 assert.match(row,/release\.audio_key&&<p><a href=\{"\/api\/releases\/".*\+"\/download"\}>Download original audio/);
 assert.match(row,/<audio controls preload="none" src=\{"\/api\/releases\/".*\+"\/media"\}/);
});
