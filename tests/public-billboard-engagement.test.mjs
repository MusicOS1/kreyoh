import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
const db=new PGlite();
const migration=name=>readFileSync(new URL("../supabase/migrations/"+name,import.meta.url),"utf8");
const uuid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const [artist,fan,release,draft,future]=[1,2,3,4,5].map(uuid);
const guest="a".repeat(64),other="b".repeat(64),network="c".repeat(64);
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema auth;create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
create table public.profiles(id uuid primary key,account_status text,profile_visibility text);
create table public.project_members(project_id uuid,user_id uuid,status text);
grant usage on schema auth to service_role;grant select on auth.users,public.profiles,public.project_members to service_role;
insert into auth.users values('${artist}',now()),('${fan}',now());
insert into profiles values('${artist}','active','public'),('${fan}','active','public');`);
await db.exec(migration("20261010191541_public_releases_and_member_messages.sql"));
await db.exec(migration("20261011195500_music_release_comments.sql"));
await db.exec(migration("20261222104000_public_billboard_engagement.sql"));
await db.exec(`insert into music_releases(id,artist_id,title,artist_name,audio_key,audio_type,status,rights_confirmed_at,release_at) values
('${release}','${artist}','Released','Artist','release','audio/mpeg','published',now(),now()),
('${draft}','${artist}','Draft','Artist','draft','audio/mpeg','draft',null,now()),
('${future}','${artist}','Scheduled','Artist','future','audio/mpeg','published',now(),now()+interval '1 day');`);
const engage=(action,{who=guest,id=release,enabled=null,body=null,parent=null,comment=null,net=network}={})=>
 db.query("select billboard_guest_engage($1,$2,$3,$4,$5,$6,$7,$8)",[id,who,net,action,enabled,body,parent,comment]);
const totals=async()=> (await db.query("select votes,likes from music_weekly_chart where id=$1",[release])).rows[0];
test("guest and member votes coexist, retries are idempotent, weekly reset is retained",async()=>{
 await db.exec("set role service_role");
 await db.query("select set_music_vote($1,$2,true)",[fan,release]);
 await engage("vote",{enabled:true});await engage("vote",{enabled:true});
 assert.deepEqual(await totals(),{votes:2,likes:0});
 await engage("vote",{enabled:false});assert.equal((await totals()).votes,1);
 await engage("vote",{enabled:true});await db.exec("reset role");
 await db.exec("update billboard_guest_reactions set period=period-7 where kind='vote'");
 assert.equal((await totals()).votes,1);
});
test("like/unlike, unavailable releases, comment replies, ownership and spam limits",async()=>{
 await db.exec("set role service_role");
 await engage("like",{enabled:true});await engage("like",{enabled:true});assert.equal((await totals()).likes,1);
 await engage("like",{enabled:false});assert.equal((await totals()).likes,0);
 await assert.rejects(engage("vote",{id:draft,enabled:true}),/unavailable/);
 await assert.rejects(engage("like",{id:future,enabled:true}),/unavailable/);
 await engage("comment",{body:"Great song!"});
 const {rows:[root]}=await db.query("select id,author_id from music_release_comments");
 assert.equal(root.author_id,null);
 await engage("comment",{who:other,body:"Agreed",parent:root.id});
 await assert.rejects(engage("deleteComment",{who:other,comment:root.id}),/own comments/);
 await engage("comment",{body:"Second!"});
 await assert.rejects(engage("comment",{body:"Third!"}),/Too many comments/);
 await assert.rejects(engage("comment",{body:"https://example.com"}),/cannot contain links/);
 await engage("deleteComment",{comment:root.id});
 assert.ok((await db.query("select deleted_at from music_release_comments where id=$1",[root.id])).rows[0].deleted_at);
 await db.exec("reset role");
 for(const role of ["anon","authenticated"]){
  assert.equal((await db.query("select has_function_privilege($1,'billboard_guest_engage(uuid,text,text,text,boolean,text,uuid,uuid)','execute') allowed",[role])).rows[0].allowed,false);
  assert.equal((await db.query("select has_table_privilege($1,'billboard_guest_reactions','select') allowed",[role])).rows[0].allowed,false);
 }
});
test("only Billboard's dedicated mutation endpoint is made public",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("lib/supabase/proxy.ts"),/"\/api\/billboard\/engagement"/);
 assert.doesNotMatch(read("lib/supabase/proxy.ts"),/pathname\.startsWith\("\/api\/interactions/);
 assert.match(read("app/api/billboard/engagement/route.ts"),/assertProductionOrigin\(request\)/);
 assert.doesNotMatch(read("components/BillboardChart.tsx"),/Sign in to vote/);
 assert.match(read("app/billboard/[releaseId]/page.tsx"),/initialOpen publicBillboard/);
});
