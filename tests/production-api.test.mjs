import{test}from'node:test';import assert from'node:assert/strict';import ts from'typescript';import{readFileSync}from'node:fs';
const load=(path,deps={})=>{const out={};new Function('require','exports',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>deps[name]||{},out);return out;};
const policy=load('lib/productionPolicy.ts');
function fixture({actor='engineer',member=true,roles=['Engineer'],parts=[{PartNumber:1,Size:16*1024**2,ETag:'part1'},{PartNumber:2,Size:1024,ETag:'part2'}],head=false,listError=null}={}){
 const ledger=[],writes=[],storage=[];let objectExists=head,revision=0;const chunks=new Map();const metadata=()=>({ContentLength:ledger[0]?.byte_size,ContentType:ledger[0]?.mime_type,ETag:'server-etag'});
 const admin={from(table){const filters=[];let updateRow=null;const q={select(){return q},eq(k,v){filters.push([k,v]);return q},async maybeSingle(){if(table==='tracks')return{data:filters.some(([k,v])=>k==='id'&&v==='foreign')?null:{id:'track'},error:null};const target=ledger.find(r=>filters.every(([k,v])=>r[k]===v));if(target&&updateRow)Object.assign(target,updateRow);return{data:target||null,error:null}},async insert(row){ledger.push({...row,status:'uploading',expires_at:new Date(Date.now()+86400000).toISOString()});return{error:null}},update(row){updateRow=row;q.then=resolve=>{const target=ledger.find(r=>filters.every(([k,v])=>r[k]===v));if(target)Object.assign(target,row);resolve({error:null});};return q}};return q;},async rpc(name,args){writes.push({name,args});return{data:{asset_id:'saved'},error:null}}};
 const access=load('lib/productionAccess.ts',{'./workspace':{getWorkspace:async()=>({admin,user:{id:actor},project:{id:'project'},membership:member?{}:null,roles}),hasAnyRole:(roles,allowed)=>roles.some(r=>allowed.includes(r))},'./productionPolicy':policy});
 const r2={async startR2Multipart(){storage.push('start');return 'multipart-'+(++revision)},async signR2Part(){storage.push('sign');return 'https://storage.test/part'},async listR2Parts(){if(listError)throw listError;return parts},async probeProductionObject(){return objectExists?metadata():null},r2Missing(error){return error.name==='NoSuchUpload'},async putProductionRelayChunk(_key,index,bytes){chunks.set(index,bytes.length);storage.push('relay-chunk')},async assembleProductionRelayPart(_key,_id,part,size,partSize,chunkSize){for(let offset=(part-1)*partSize;offset<Math.min(size,part*partSize);offset+=chunkSize){if(chunks.get(offset/chunkSize)!==Math.min(chunkSize,size-offset))throw Error('Missing upload chunk');}storage.push('relay-part');return {PartNumber:part,ETag:'relay-etag'}},async finalizeSmallProductionRelay(_key,size,_mime,chunkSize){for(let offset=0;offset<size;offset+=chunkSize){if(chunks.get(offset/chunkSize)!==Math.min(chunkSize,size-offset))throw Error('Missing upload chunk');}objectExists=true;storage.push('small-finalize')},async clearProductionRelay(){storage.push('relay-cleanup')},async abortR2Multipart(){storage.push('abort')},async assertR2ObjectAccess(){if(!objectExists)throw Error('not uploaded');return metadata()},async finishR2Multipart(){objectExists=true;storage.push('complete')}};
 const route=load('app/api/production/uploads/route.ts',{'../../../../lib/productionAccess':access,'../../../../lib/productionPolicy':policy,'../../../../lib/r2':r2});
 const request=async(body,origin='https://music.test')=>{const response=await route.POST(new Request('https://music.test/api/production/uploads',{method:'POST',headers:{Origin:origin,Host:'music.test','Content-Type':'application/json'},body:JSON.stringify(body)}));return{status:response.status,data:await response.json()};};
 const put=async(id,index,bytes,origin='https://music.test')=>{const response=await route.PUT(new Request('https://music.test/api/production/uploads?id='+id+'&index='+index,{method:'PUT',headers:{Origin:origin,Host:'music.test'},body:new Uint8Array(bytes)}));return {status:response.status,data:await response.json()};};
 return{ledger,writes,storage,request,put};
}
const start={action:'start',trackId:'track',name:'mix.wav',size:16*1024**2+1024,type:'audio/wav',kind:'mix'};
test('upload endpoint denies cross-site, non-member, foreign track and unsupported file requests before storage',async()=>{
 for(const options of[{member:false},{roles:['Fan']},{actor:'outsider',member:false}]){const f=fixture(options);assert.equal((await f.request(start)).status,400);assert.deepEqual(f.storage,[]);}
 const f=fixture();for(const body of[{...start,trackId:'foreign'},{...start,size:21*1024**3},{...start,name:'page.html'}])assert.equal((await f.request(body)).status,400);assert.equal((await f.request(start,'https://attacker.test')).status,400);assert.deepEqual(f.storage,[]);
});
test('multipart endpoint binds upload to account/project and accepts only exact server-observed part lengths',async()=>{
 const f=fixture();const prepared=await f.request(start);assert.equal(prepared.status,200);const id=prepared.data.id;assert.equal(f.ledger[0].user_id,'engineer');
 assert.equal((await f.request({action:'part',id,part:0})).status,400);assert.equal((await f.request({action:'part',id,part:3})).status,400);assert.equal((await f.request({action:'part',id,part:1})).status,200);
 assert.equal((await f.request({action:'complete',id})).status,200);assert.equal(f.writes[0].args.p_actor,'engineer');assert.equal(f.writes[0].args.p_data.etag,'server-etag');assert.equal(f.writes[0].args.p_data.size,start.size);
 const broken=fixture({parts:[{PartNumber:1,Size:12,ETag:'bad'}]});const b=await broken.request(start);const failed=await broken.request({action:'complete',id:b.data.id});assert.equal(failed.status,400);assert.match(failed.data.error,/missing or incomplete/);assert.equal(broken.writes.length,0);
 f.ledger[0].user_id='another-user';assert.equal((await f.request({action:'part',id,part:1})).status,400);
});
test('a lost multipart-completion response recovers from verified HEAD without reupload; abort touches only owned transfer',async()=>{
 const f=fixture({head:true});const p=await f.request(start);assert.equal((await f.request({action:'complete',id:p.data.id})).status,200);assert.equal(f.storage.includes('complete'),false);
 const a=fixture();const prepared=await a.request(start);assert.equal((await a.request({action:'abort',id:prepared.data.id})).status,200);assert.equal(a.ledger[0].status,'aborted');const expired=await a.request({action:'part',id:prepared.data.id,part:1});assert.equal(expired.status,409);assert.equal(expired.data.code,'TRANSFER_EXPIRED');
});

test('storage status error never falsely reports a missing audio file',async()=>{
 const f=fixture({listError:new Error('AccessDenied')});
 const started=await f.request({...start,size:9727751,name:'song.mp3',type:'audio/mpeg',kind:'demo'});
 const status=await f.request({action:'status',id:started.data.id});
 assert.equal(status.status,200);assert.equal(status.data.relayRequired,true);assert.equal(f.writes.length,0);
});
test('a completed object is recovered even when multipart status is unavailable',async()=>{
 const f=fixture({listError:new Error('AccessDenied'),head:true});const started=await f.request(start);
 const status=await f.request({action:'status',id:started.data.id});assert.equal(status.status,200);assert.equal(status.data.completed,true);assert.equal(f.writes.length,1);assert.equal(f.storage.includes('complete'),false);
});

test('9.73 MB phone upload completes through bounded relay even when ListParts is denied',async()=>{
 const f=fixture({listError:new Error('AccessDenied')});const size=9727751;const started=await f.request({...start,size,name:'song.mp3',type:'audio/mpeg',kind:'demo'});const id=started.data.id;
 assert.equal((await f.request({action:'status',id})).data.relayRequired,true);
 assert.equal((await f.put(id,0,1)).status,400);assert.equal((await f.put(id,0,2097152,'https://attacker.test')).status,400);
 assert.equal((await f.request({action:'relay-part',id,part:1})).status,400);assert.equal(f.writes.length,0);
 for(let offset=0,index=0;offset<size;offset+=2097152,index++)assert.equal((await f.put(id,index,Math.min(2097152,size-offset))).status,200);
 const result=await f.request({action:'relay-part',id,part:1});assert.equal(result.status,200);assert.equal(result.data.completed,true);assert.equal(f.writes.length,1);assert.equal(f.writes[0].args.p_data.size,size);assert.ok(f.storage.includes('relay-cleanup'));assert.ok(f.storage.includes('small-finalize'));assert.ok(!f.storage.includes('complete'));assert.ok(!f.storage.includes('start'));
});
test('missing multipart session is renewed on the same ledger and track, rather than registering a duplicate',async()=>{
 const f=fixture({listError:Object.assign(new Error('missing'),{name:'NoSuchUpload'})});const started=await f.request({...start,size:9727751,name:'song.mp3',type:'audio/mpeg',kind:'demo'});f.ledger[0].byte_size=start.size;f.ledger[0].upload_id='old-multipart';const original=f.ledger[0].upload_id;const state=await f.request({action:'status',id:started.data.id});assert.equal(state.status,200);assert.equal(state.data.relayRequired,true);assert.equal(f.ledger.length,1);assert.notEqual(f.ledger[0].upload_id,original);assert.equal(f.ledger[0].track_id,'track');assert.equal(f.writes.length,0);
});
