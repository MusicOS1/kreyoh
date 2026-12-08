import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync,readdirSync}from'node:fs';import ts from 'typescript';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const load=(p,deps={})=>{const out={};new Function('require','exports',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>deps[name]||{},out);return out;};
const folder='app/admin/(control)/releases/';
test('all release server action modules export only async runtime functions',()=>{
 for(const filename of readdirSync(new URL('../'+folder,import.meta.url)).filter(n=>n.endsWith('Actions.ts')||n==='actions.ts')){
  const p=folder+filename,source=read(p);
  if(!/^\s*["']use server["']/.test(source))continue;
  const exports=load(p);
  for(const [name,value] of Object.entries(exports))assert.equal(typeof value==='function'&&value.constructor.name==='AsyncFunction',true,p+': '+name);
 }
});
test('pending metadata save remains pending and preserves media and engagement',async()=>{
 const id='11111111-1111-4111-8111-111111111111';
 const release={id,status:'pending',title:'Old title',artist_name:'Fixture artist',collection:'',genre:'',description:'',credits:'',track_number:1,explicit:false,debut:false,release_at:'2026-12-12T09:00:00.000Z',audio_key:'unchanged-audio',cover_key:'unchanged-cover',source_track_id:null};
 const writes=[],audits=[],invalidations=[];
 const admin={from(table){if(table==='platform_events')return{insert:async event=>{audits.push(event);return{error:null};}};assert.equal(table,'music_releases');let changes;const filters=[];const q={select(){return q},eq(k,v){filters.push([k,v]);return q},update(v){changes=v;return q},async maybeSingle(){if(!changes)return{data:{...release},error:null};assert.ok(filters.some(([k,v])=>k==='status'&&v==='pending'));writes.push(changes);Object.assign(release,changes);return{data:{id},error:null};}};return q;}};
 const actions=load(folder+'editActions.ts',{'next/cache':{revalidatePath:p=>invalidations.push(p)},'../../../../lib/controlRoom':{requireControlRoomPermission:async p=>{assert.equal(p,'music');return{id:'admin'};}},'../../../../lib/supabase/admin':{createAdminClient:()=>admin},'../../../../lib/community':{uuidPattern:/^[0-9a-f-]{36}$/}});
 const fd=new FormData();for(const [key,value] of Object.entries({release_id:id,reason:'Correct title spelling',title:'Corrected title',artist_name:release.artist_name,collection:'',genre:'',description:'',credits:'',track_number:'1',explicit:'false',debut:'false',release_at:'2026-12-12T12:00'}))fd.set(key,value);
 const result=await actions.editAdminRelease({ok:false,message:''},fd);
 assert.equal(result.ok,true,result.message);assert.equal(release.title,'Corrected title');assert.equal(release.status,'pending');assert.equal(release.audio_key,'unchanged-audio');assert.equal(release.cover_key,'unchanged-cover');assert.equal(writes.length,1);assert.ok(!('status'in writes[0]));assert.deepEqual(audits.map(x=>x.event_name),['release_metadata_correction_requested','release_metadata_corrected']);assert.ok(invalidations.includes('/admin/releases'));
});
