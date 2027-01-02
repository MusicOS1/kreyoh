import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {mockSupabase,releaseId} from '../helpers/mock-supabase.mjs';
import {mkdir} from 'node:fs/promises';
const fixture='[00:02.00]The first sample line\n[00:08.00]The second sample line\n[00:15.00]The third sample line';
let lyricReads=0;
const {server}=mockSupabase({handleRest:({url,table,send})=>{
 if(table==='music_release_lyrics'){lyricReads++;assert.equal(url.searchParams.get('authorized_at'),'not.is.null');send(200,url.searchParams.get('release_id')==='eq.'+releaseId?[{lrc:fixture}]:[]);return true;}
}});
await new Promise(resolve=>server.listen(54329,'127.0.0.1',resolve));
const origin='http://127.0.0.1:3138';
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port','3138'],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:54329',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'fixture',SUPABASE_SERVICE_ROLE_KEY:'fixture',NEXT_PUBLIC_SITE_URL:origin,LOCAL_DEMO_DATA:'true',NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','pipe']});
child.stdout.on('data',d=>process.stderr.write(d));child.stderr.on('data',d=>process.stderr.write(d));
let browser;
const wav=Buffer.alloc(44+8000*2*90);wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
try{
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+'/offline.html',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,500));}assert.ok(ready);
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(25000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/music/plays',route=>route.fulfill({json:{ok:true}}));
 await page.route('**/api/releases/*/media',route=>{
  const match=route.request().headers().range?.match(/bytes=(\d+)-(\d*)/);
  const start=match?Number(match[1]):0,end=match&&match[2]?Math.min(Number(match[2]),wav.length-1):wav.length-1;
  return route.fulfill({status:match?206:200,contentType:'audio/wav',headers:{'Accept-Ranges':'bytes',...(match?{'Content-Range':`bytes ${start}-${end}/${wav.length}`}:{})},body:wav.subarray(start,end+1)});
 });
 await page.goto(origin+'/listen');
 await page.getByRole('button',{name:'Play Test song 1',exact:true}).first().click();
 const audio=page.locator('.global-listening-player audio');await audio.waitFor({state:'attached'});
 await page.waitForFunction(()=>document.querySelector('.global-listening-player audio')?.readyState>=3);
 const original=await audio.elementHandle();
 assert.equal(lyricReads,0);
 await page.getByRole('button',{name:'Open lyrics',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Synchronized lyrics'});
 await dialog.getByRole('button',{name:'The second sample line',exact:true}).waitFor();
 assert.equal(lyricReads,1);
 assert.equal(await audio.count(),1);assert.ok(await original.evaluate(el=>el.isConnected&&!el.paused));
 await dialog.getByRole('button',{name:'The second sample line',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('dialog [aria-current="true"]')?.textContent==='The second sample line');
 assert.ok(await audio.evaluate(el=>el.currentTime>=8&&el.currentTime<15));
 await dialog.getByRole('button',{name:'Pause',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.global-listening-player audio')?.paused);
 await dialog.getByRole('button',{name:'The first sample line',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('dialog [aria-current="true"]')?.textContent==='The first sample line');
 await mkdir('/tmp/fackts-lyrics-preview',{recursive:true});
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:844});
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(width===390||width===1440)await page.screenshot({path:`/tmp/fackts-lyrics-preview/lyrics-${width}.png`});
 }
 await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 assert.ok(await original.evaluate(el=>el.isConnected&&el.paused));
 await page.getByRole('button',{name:'Open lyrics',exact:true}).click();await dialog.getByRole('button',{name:'The first sample line',exact:true}).waitFor();assert.equal(lyricReads,1);
 await dialog.getByRole('button',{name:'Next track',exact:true}).click();await dialog.getByText('Lyrics have not been published for this song yet.').waitFor();
 assert.equal(lyricReads,2);
 assert.equal(await audio.count(),1);await dialog.getByRole('button',{name:'Close lyrics'}).click();
 await page.getByRole('button',{name:/Queue/}).first().click();
 assert.equal((await page.request.get(origin+'/api/releases/aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaaa/lyrics')).status(),200);
 assert.equal(lyricReads,2,'Unavailable release must not query lyric storage');
 assert.deepEqual(errors,[]);
 console.log('PASS: lazy lyrics, cache, existing playback, seeking, pause, next, empty state, responsive dialog, close and queue');
}finally{await browser?.close();child.kill('SIGTERM');server.closeAllConnections();server.close();}
