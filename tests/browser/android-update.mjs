import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {mockSupabase} from '../helpers/mock-supabase.mjs';
const {server}=mockSupabase();
await new Promise(r=>server.listen(54329,'127.0.0.1',r));
const origin='http://localhost:3100',dir='/tmp/android-update-modal';await mkdir(dir,{recursive:true});
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3100'],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:54329',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'local-test-publishable-key',SUPABASE_SERVICE_ROLE_KEY:'local-test-service-key',NEXT_PUBLIC_SITE_URL:origin},stdio:['ignore','pipe','pipe']});
let logs='',browser;child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);
const oldUA='Mozilla/5.0 (Linux; Android 13; Test Build/TEST; wv) AppleWebKit/537.36 Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36';
const currentUA=oldUA+' FacktsMusicAndroid/3';
const published={versionCode:3,versionName:'0.3.0',downloadUrl:'https://github.com/MusicOS1/kreyoh/releases/download/android-beta-0.3.0/FACKTS-Music-0.3.0-beta.apk',tag:'android-beta-0.3.0',sha256:'a'.repeat(64),size:2200000,title:'A better experience awaits.',notes:'Faster chats\nImproved notifications',mode:'optional',revision:123,publishedAt:'2026-12-09T00:00:00Z',announce:true};
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin+'/offline.html',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,300));}assert.ok(ready,'Next server ready');
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 async function make(ua,release=published){
  const page=await browser.newPage({userAgent:ua,viewport:{width:390,height:844},serviceWorkers:'block'});page.setDefaultTimeout(15000);
  await page.route('**/api/android-update',route=>route.fulfill({json:release}));
  return page;
 }
 const page=await make(oldUA);await page.goto(origin+'/about');
 const modal=page.getByRole('dialog',{name:published.title});await modal.waitFor();
 assert.equal(await modal.evaluate(e=>e.matches(':modal')),true);
 const bounds=await modal.boundingBox();assert.ok(bounds&&Math.abs(bounds.x+bounds.width/2-195)<3&&Math.abs(bounds.y+bounds.height/2-422)<3,'dialog centered');
 assert.equal(await modal.getByRole('link',{name:/Download update/}).getAttribute('href'),published.downloadUrl);
 await page.screenshot({path:dir+'/update-390.png'});
 await modal.getByRole('button',{name:'Maybe later'}).click();await modal.waitFor({state:'detached'});
 const until=await page.evaluate(()=>Number(localStorage.getItem('fm-apk-snooze:3:123')));assert.ok(until>Date.now()+23*3600000);
 await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/android-update')),page.reload()]);await page.waitForTimeout(300);assert.equal(await modal.count(),0);
 await page.evaluate(()=>localStorage.setItem('fm-apk-snooze:3:123','1'));await page.reload();await modal.waitFor();
 await page.keyboard.press('Escape');await modal.waitFor({state:'detached'});await page.close();
 for(const [ua,release] of [[currentUA,published],[oldUA,{...published,announce:false}],['Mozilla/5.0 (Linux; Android 13) Chrome/130.0.0.0 Mobile Safari/537.36',published]]){
  const p=await make(ua,release);await Promise.all([p.waitForResponse(r=>r.url().endsWith('/api/android-update')),p.goto(origin+'/about')]);await p.waitForTimeout(300);assert.equal(await p.getByRole('dialog',{name:published.title}).count(),0);await p.close();
 }
 // Public song visitors get a non-modal install banner, including third-party WebViews.
 for(const ua of [oldUA,'Mozilla/5.0 (Linux; Android 13) Chrome/130.0.0.0 Mobile Safari/537.36']){
  const guest=await make(ua);await guest.goto(origin+'/billboard');
  const banner=guest.getByRole('complementary',{name:'Get the FACKTS Music Android app'});await banner.waitFor();
  assert.equal(await guest.getByRole('dialog',{name:published.title}).count(),0);
  assert.equal(await banner.getByRole('link',{name:/Download/}).getAttribute('href'),published.downloadUrl);
  await guest.evaluate(()=>document.body.classList.add('has-music-player'));await banner.waitFor({state:'hidden'});
  await guest.evaluate(()=>document.body.classList.remove('has-music-player'));await banner.waitFor({state:'visible'});
  await banner.getByRole('button',{name:'Dismiss Android app suggestion'}).click();await banner.waitFor({state:'detached'});
  await guest.reload();await guest.waitForTimeout(300);assert.equal(await banner.count(),0);await guest.close();
 }
 for(const ua of [currentUA,'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1','Mozilla/5.0 (Windows NT 10.0) Chrome/130.0.0.0']){
  const p=await make(ua);await p.goto(origin+'/billboard');await p.waitForTimeout(300);assert.equal(await p.getByRole('complementary',{name:'Get the FACKTS Music Android app'}).count(),0);await p.close();
 }
 const required=await make(oldUA,{...published,mode:'required'});await required.goto(origin+'/privacy');const important=required.getByRole('dialog',{name:published.title});await important.waitFor();await important.getByRole('button',{name:/Continue temporarily/}).click();await important.waitFor({state:'detached'});await required.reload();await important.waitFor();await required.close();
 console.log('PASS centered Android launch modal; download link; 24-hour snooze; expired snooze; current version, browser, paused release; required reopen');
}catch(error){console.error(error,logs.slice(-4000));process.exitCode=1;}finally{await browser?.close();child.kill('SIGTERM');server.closeAllConnections();server.close();}
