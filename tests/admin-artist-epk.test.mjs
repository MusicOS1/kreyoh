import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const source=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const photo="/api/profile-media/"+id+"/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg";
const other="/api/profile-media/"+id+"/cccccccc-cccc-4ccc-8ccc-cccccccccccc.jpg";
function load(p,dependencies){
 const code=ts.transpileModule(source(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function("require","module","exports",code)(name=>dependencies[name]||{},mod,mod.exports);
 return mod.exports;
}
const path=load("lib/profileMediaPath.ts",{});
function fixture({allowed=true,fail=false,storageFail=false}={}){
 const writes=[],uploads=[],audit=[],current={id,avatar_url:photo,hero_image_url:other,photo_catalog:[photo,other],public_slug:"artist",updated_at:"2026-12-28"};
 const admin={from(table){
  let updating=false;
  const q={select(){return q},eq(){return q},is(){return q},update(v){updating=true;writes.push(v);return q},maybeSingle:async()=>updating?(fail?{data:null,error:{message:"conflict"}}:{data:{id},error:null}):{data:current,error:null},insert:async v=>{audit.push(v);return {error:null}}};
  return q;
 }};
 const lib=load("app/admin/(control)/users/profileMediaActions.ts",{
  "../../../../lib/controlRoom":{requireControlRoomPermission:async p=>{assert.equal(p,"people");if(!allowed)throw Error("Your Control Room access does not include this permission.");return{id:"actor"}}},
  "../../../../lib/supabase/admin":{createAdminClient:()=>admin},
  "../../../../lib/r2":{putManagedProfileImage:async(k,b)=>{if(storageFail)throw Error("R2 unavailable");uploads.push([k,b.length]);}},
  "../../../../lib/profileMediaPath":path,"../../../../lib/managedProfile":{refreshManagedProfile:()=>{}}
 });
 return {run:lib.updateManagedProfileMedia,writes,uploads,audit};
}
function fd(target,operation){const f=new FormData();f.set("user_id",id);f.set("target",target);f.set("operation",operation);if(operation==="upload")f.set("image",new Blob([new Uint8Array([255,216,255,1,255,217])],{type:"image/jpeg"}),"image.jpg");return f;}
test("authorized image replacement updates only the requested field and uploads to R2",async()=>{
 const f=fixture(),r=await f.run(fd("cover","upload"));assert.equal(r.ok,true);assert.equal(f.uploads.length,1);assert.ok(f.uploads[0][0].startsWith("artists/"+id+"/profile/"));assert.equal(f.writes[0].avatar_url,undefined);assert.equal(f.writes[0].photo_catalog,undefined);assert.ok(path.isManagedProfileMedia(r.media.cover));assert.equal(r.media.avatar,photo);assert.equal(f.audit[0].user_id,"actor");
});
test("denied access and failed storage never update a profile",async()=>{
 for(const options of [{allowed:false},{storageFail:true}]){const f=fixture(options);assert.equal((await f.run(fd("avatar","upload"))).ok,false);assert.equal(f.writes.length,0);}
});
test("removing a gallery item does not remove the separate profile cover",async()=>{
 const f=fixture(),form=fd("gallery","remove");form.set("photo",other);const r=await f.run(form);assert.equal(r.ok,true);assert.equal(r.media.cover,other);assert.deepEqual(r.media.photos,[photo]);assert.equal(f.writes[0].hero_image_url,undefined);
});
test("media path rejects arbitrary relative paths and profile route requires current reference and visibility",()=>{
 assert.equal(path.isProfileImageUrl(photo),true);assert.equal(path.isProfileImageUrl("/api/finance"),false);
 const route=source("app/api/profile-media/[userId]/[file]/route.ts");assert.ok(route.includes(".includes(url)"));assert.ok(route.includes('profile.profile_visibility==="public"'));assert.ok(route.includes('hasControlRoomPermission(user.id,"people")'));assert.ok(route.includes("private, no-store"));
});
test("full profile editor preserves existing profile identity and exposes EPK fields",()=>{
 const page=source("app/admin/(control)/users/[userId]/page.tsx"),actions=source("app/admin/(control)/actions.ts");
 for(const field of ["bio","epk_tagline","skills_genres","profile_visibility","interview_url","social_url","streaming_url"])assert.ok(page.includes('name="'+field+'"'),field);
 assert.ok(page.includes("<AdminProfileMedia"));assert.ok(actions.includes('requireControlRoomPermission("people")'));assert.ok(actions.includes("refreshManagedProfile(userId,existing.public_slug)"));
 const action=actions.slice(actions.indexOf("export async function updateManagedCreatorProfile"),actions.indexOf("export async function updateEnquiryStatus"));
 assert.ok(!action.includes("public_slug:"));assert.ok(!action.includes("member_roles.insert"));
});
