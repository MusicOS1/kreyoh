import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
test('push device records are service-only and removed with their session',async()=>{
 const db=new PGlite();
 try{
 await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create table auth.sessions(id uuid primary key);");
 await db.exec(readFileSync(new URL('../supabase/push-notifications-schema.sql',import.meta.url),'utf8'));
 assert.equal((await db.query("select relrowsecurity from pg_class where relname='android_push_devices'")).rows[0].relrowsecurity,true);
 for(const role of ['anon','authenticated'])for(const privilege of ['select','insert','update','delete'])assert.equal((await db.query("select has_table_privilege($1,'public.android_push_devices',$2) as allowed",[role,privilege])).rows[0].allowed,false);
 const user='00000000-0000-4000-8000-000000000001',session='00000000-0000-4000-8000-000000000002',installation='00000000-0000-4000-8000-000000000003';
 await db.query('insert into auth.users values($1)',[user]);await db.query('insert into auth.sessions values($1)',[session]);
 await db.exec('set role service_role');await db.query('insert into public.android_push_devices(token,installation_id,user_id,session_id) values($1,$2,$3,$4)',['synthetic-token-at-least-20-characters',installation,user,session]);await db.exec('reset role');
 await db.query('delete from auth.sessions where id=$1',[session]);assert.equal((await db.query('select * from public.android_push_devices')).rows.length,0);
 }finally{await db.close();}
});
