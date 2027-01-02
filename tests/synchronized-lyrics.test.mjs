import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const code=ts.transpileModule(file('lib/synchronizedLyrics.ts'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {parseLrc,activeLyricIndex,loadLyrics}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
test('LRC sorts and handles fractional timestamps, repeated tags, metadata, offsets and empty cues',()=>{
 const lines=parseLrc('[ar:Artist]\n[offset:-500]\n[00:12.50][00:30.500]Fourth\n[00:00.20]First\n[00:06.2]Second\n[00:10.00]\n[00:99]Invalid');
 assert.deepEqual(lines,[{time:0,text:'First'},{time:5.7,text:'Second'},{time:9.5,text:''},{time:12,text:'Fourth'},{time:30,text:'Fourth'}]);
 assert.deepEqual(parseLrc('random text'),[]);
 assert.deepEqual(parseLrc('a'.repeat(32769)),[]);
});
test('active lyric uses real position including rewind, exact boundaries and prelude',()=>{
 const lines=[{time:3,text:'one'},{time:8,text:'two'}];
 for(const [time,index] of [[0,-1],[2.99,-1],[3,0],[8,1],[100,1],[4,0],[NaN,-1]])assert.equal(activeLyricIndex(lines,time),index);
});
test('on-demand cache deduplicates calls, keeps release IDs separate and retries failures',async()=>{
 const original=globalThis.fetch;let count=0;
 globalThis.fetch=async url=>{count++;if(url.includes('fail')&&count===3)return new Response('',{status:503});return Response.json({lines:[{time:0,text:url}]});};
 try{
  const [a,b]=await Promise.all([loadLyrics('one'),loadLyrics('one')]);assert.deepEqual(a,b);assert.equal(count,1);
  assert.deepEqual(await loadLyrics('one'),a);assert.equal(count,1);
  assert.notDeepEqual(await loadLyrics('two'),a);assert.equal(count,2);
  await assert.rejects(loadLyrics('fail'));await loadLyrics('fail');assert.equal(count,4);
 }finally{globalThis.fetch=original;}
});
test('public gating uses the existing eligible release view and explicit authorization',()=>{
 const route=file('app/api/releases/[releaseId]/lyrics/route.ts');
 assert.match(route,/music_weekly_chart/);assert.match(route,/\.not\("authorized_at","is",null\)/);
 const migration=file('supabase/migrations/20270102210000_public_release_lyrics.sql');
 assert.match(migration,/enable row level security/);assert.match(migration,/revoke all .* from public,anon,authenticated/);
 assert.match(file('components/TrackPlaylist.tsx'),/systemMediaControls&&lyricsOpen&&<SynchronizedLyrics/);
});
