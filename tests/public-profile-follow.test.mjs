import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const source=readFileSync(new URL("../app/fan/actions.ts",import.meta.url),"utf8");
const helperSource=readFileSync(new URL("../lib/community.ts",import.meta.url),"utf8");
const viewer="00000000-0000-0000-0000-000000000001";
const creator="00000000-0000-0000-0000-000000000002";
const privateCreator="00000000-0000-0000-0000-000000000003";
const another="00000000-0000-0000-0000-000000000004";
const profiles=[{id:viewer,profile_visibility:"public",account_status:"active",creator_types:["Artist"]},{id:creator,profile_visibility:"public",account_status:"active",creator_types:["Songwriter","Composer"]},{id:privateCreator,profile_visibility:"private",account_status:"active",creator_types:["Artist"]}];
let rows=[{user_id:another,kind:"following",item_id:creator}];
let countFailed=false;
const admin={from(table){
 let filters=[],mode="select",payload,head=false;
 const q={select(_,opts){head=!!opts?.head;return q},eq(k,v){filters.push(r=>r[k]===v);return q},neq(k,v){filters.push(r=>r[k]!==v);return q},contains(){throw Error("Artist-only filter rejected")},upsert(r){mode="upsert";payload=r;return q},delete(){mode="delete";return q},maybeSingle(){const data=profiles.find(r=>filters.every(f=>f(r)));return Promise.resolve({data:data||null,error:null})},then(resolve,reject){
  if(table!=="fan_music_library")return Promise.reject(Error("Unexpected query")).then(resolve,reject);
  const matching=rows.filter(r=>filters.every(f=>f(r)));
  if(mode==="upsert"){rows=rows.filter(r=>!(r.user_id===payload.user_id&&r.kind===payload.kind&&r.item_id===payload.item_id));rows.push(payload);}
  if(mode==="delete")rows=rows.filter(r=>!filters.every(f=>f(r)));
  return Promise.resolve(head?{count:countFailed?null:matching.length,error:countFailed?Error("count unavailable"):null}:{error:null}).then(resolve,reject);
 }};
 return q;
}};
const fixture={communityAccount:async()=>({user:{id:viewer},admin}),uuidPattern:/^[0-9a-f-]{36}$/i};
globalThis.__publicFollowFixture=fixture;
// Execute the actual action and aggregate helper with an isolated in-memory client.
const helper=helperSource.slice(helperSource.indexOf("export async function publicFollowerCount"));
const body=source.replace(/import \{[^\n]+\} from ['"][^'"]+['"];?/, "const {communityAccount,uuidPattern}=globalThis.__publicFollowFixture;");
const code=ts.transpileModule(body+"\n"+helper,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {updateFanLibrary}=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
test("public songwriter can be followed, count is authoritative, repeated requests are idempotent, unfollow reverses it",async()=>{
 assert.deepEqual(await updateFanLibrary("following",creator,true),{ok:true,followerCount:2});
 assert.deepEqual(await updateFanLibrary("following",creator,true),{ok:true,followerCount:2});
 assert.deepEqual(await updateFanLibrary("following",creator,false),{ok:true,followerCount:1});
 assert.deepEqual(await updateFanLibrary("following",creator,false),{ok:true,followerCount:1});
});
test("private and self follows are rejected; private unfollow does not disclose counts",async()=>{
 assert.equal((await updateFanLibrary("following",privateCreator,true)).ok,false);
 assert.equal((await updateFanLibrary("following",viewer,true)).ok,false);
 assert.deepEqual(await updateFanLibrary("following",privateCreator,false),{ok:true,followerCount:null});
});
test("aggregate failure does not misreport a successful follow as failed",async()=>{
 countFailed=true;
 assert.deepEqual(await updateFanLibrary("following",creator,true),{ok:true,followerCount:null});
 countFailed=false;
 assert.deepEqual(await updateFanLibrary("following",creator,false),{ok:true,followerCount:1});
});
