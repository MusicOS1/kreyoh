import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium,devices} from 'playwright';
import {mockSupabase,releaseId,secondId,userId} from '../helpers/mock-supabase.mjs';
const {server,state}=mockSupabase();
await new Promise(resolve=>server.listen(54329,'127.0.0.1',resolve));
const origin='http://localhost:3100';
const child=spawn(process.execPath,['node_modules/next/dist/bin/next',...(process.env.AUDIT_PRODUCTION==='1'?['start']:['dev','--webpack']),'--port','3100','--hostname','127.0.0.1'],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:54329',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'local-test-publishable-key',SUPABASE_SERVICE_ROLE_KEY:'local-test-service-key',NEXT_PUBLIC_SITE_URL:origin,NEXT_TELEMETRY_DISABLED:'1',LOCAL_DEMO_DATA:'true'},stdio:['ignore','pipe','pipe']});
let logs='';child.stdout.on('data',chunk=>{logs+=chunk;process.stdout.write(chunk)});child.stderr.on('data',chunk=>{logs+=chunk;process.stderr.write(chunk)});
let browser;
const report=[],browserErrors=[];const screenshotDir=process.env.SCREENSHOT_DIR||'/tmp/kreyoh-phase2-screenshots';
const pass=name=>{report.push(name);console.log('PASS '+name);};
const profile=await mkdtemp(path.join(tmpdir(),'kreyoh-session-'));
const options={headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']};
const wav=Buffer.alloc(44+8000*2*90);wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
async function media(context){context.on('page',page=>page.on('pageerror',error=>{browserErrors.push(error.message);console.error('Browser error at',page.url(),error.stack);}));await context.route('**/api/releases/*/media',route=>{
 const range=route.request().headers().range?.match(/bytes=(\d+)-(\d*)/);
 const start=range?Number(range[1]):0,end=range&&range[2]?Math.min(Number(range[2]),wav.length-1):wav.length-1;
 return route.fulfill({status:range?206:200,contentType:'audio/wav',headers:{'Accept-Ranges':'bytes',...(range?{'Content-Range':`bytes ${start}-${end}/${wav.length}`}:{})},body:wav.subarray(start,end+1)});
});}
async function overflow(page,label){const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));assert.ok(size.scroll<=size.width+1,`${label} overflow: ${JSON.stringify(size)}`);}
try{
 for(let attempt=0;attempt<90;attempt++){try{if((await fetch(origin+'/offline.html',{signal:AbortSignal.timeout(3000)})).ok)break;}catch{}await new Promise(resolve=>setTimeout(resolve,500));if(attempt===89)throw Error('Dev server did not start');}
 browser=await chromium.launchPersistentContext(profile,{...options,...devices['Pixel 7'],viewport:{width:390,height:844}});await media(browser);
 let page=await browser.newPage();page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(45000);
 await page.goto(origin+'/');
 await page.getByRole('heading',{name:'Discover music. Find your people. Be part of it.'}).waitFor();
 assert.equal(await page.locator('.fm-v3-project-001').count(),1);assert.equal(await page.locator('.fm-v3-flow li').count(),6);
 assert.equal(await page.locator('.fm-public-footer').count(),1);assert.equal(await page.locator('[data-fm-header]').count(),0);
 await page.getByRole('button',{name:'Toggle navigation',exact:true}).click();
 await page.getByRole('navigation',{name:'Mobile navigation',exact:true}).getByRole('link',{name:'Explore Music',exact:true}).click();
 await page.waitForURL('**/listen',{waitUntil:'domcontentloaded'});await page.getByRole('heading',{name:'Your next favourite sound starts here.',exact:true}).waitFor();
 pass('Public homepage marketing content and mobile Explore Music link lead to premium /listen');
 await page.goto(origin+'/signup?next=/fan');await page.getByLabel('Full Name',{exact:true}).fill('Test Listener');await page.getByLabel('Email Address',{exact:true}).fill('listener@example.test');
 // Form labels may evolve; keep the fixture tied to the existing field names.
 await page.locator('input[name="password"]').fill('Local test password 123!');await page.locator('input[name="confirm_password"]').fill('Local test password 123!');
 await page.getByRole('group',{name:'Choose your account type'}).getByRole('button',{name:/^Fan/}).click();await page.locator('input[name="public_name"]').fill('Listener Fixture 2026');await page.getByText('Name available',{exact:true}).waitFor();await page.locator('input[name="accepted_terms"]').check();await page.locator('button[type="submit"]').click();
 await page.getByRole('heading',{name:'Account created'}).waitFor();pass('Registration and confirmation instructions (mock auth, no email sent)');
 await page.goto(origin+'/auth/callback?token_hash=local-confirmation&type=signup&next=%2Ffan%3Ftab%3DArtists');
 await page.waitForURL('**/fan?tab=Artists');await page.getByRole('heading',{name:'Meet the artists.',exact:true}).waitFor();pass('Email token confirmation callback preserves deep link (mock verification)');
 await page.reload();await page.getByRole('heading',{name:'Meet the artists.',exact:true}).waitFor();pass('Authenticated refresh');
 await page.goto(origin+'/');await page.getByRole('button',{name:'Toggle navigation',exact:true}).click();await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('link',{name:'My Studio',exact:true}).waitFor();await page.keyboard.press('Escape');assert.equal(await page.getByRole('heading',{name:'Discover music. Find your people. Be part of it.'}).count(),1);assert.equal(await page.locator('[data-fm-header]').count(),0);pass('Signed-in homepage keeps original public content and one public header');
 const beforeRefresh=state.refreshes;
 const expiring=(await browser.cookies()).find(c=>c.name.endsWith('-auth-token')&&c.value.startsWith('base64-'));
 assert.ok(expiring);
 const session=JSON.parse(Buffer.from(expiring.value.slice(7),'base64url').toString());session.expires_at=Math.floor(Date.now()/1000)-60;
 await browser.addCookies([{...expiring,value:'base64-'+Buffer.from(JSON.stringify(session)).toString('base64url')}]);
 await page.reload();await page.getByRole('button',{name:'Toggle navigation',exact:true}).click();await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('link',{name:'My Studio',exact:true}).waitFor();await page.keyboard.press('Escape');assert.ok(state.refreshes>beforeRefresh);pass('Expired access session refresh rotates cookies (mock refresh endpoint)');
 await mkdir(screenshotDir,{recursive:true});
 const cookies=await browser.cookies();assert.ok(cookies.some(c=>/-auth-token(?:\.\d+)?$/.test(c.name)&&c.expires>Date.now()/1000+86400));pass('Auth cookies persist beyond browser session');
 await browser.close();browser=await chromium.launchPersistentContext(profile,{...options,...devices['Pixel 7'],viewport:{width:390,height:844}});await media(browser);page=await browser.newPage();page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(45000);
 await page.goto(origin+'/fan?tab=For%20You');await page.locator('.fs-track-cover').first().click();
 const audio=page.locator('.global-listening-player audio');await audio.waitFor({state:"attached"});await page.waitForFunction(()=>document.querySelector('.global-listening-player audio')?.readyState>=3);
 await audio.evaluate(element=>{element.currentTime=24;});await page.waitForFunction(()=>document.querySelector('.global-listening-player audio')?.currentTime>=23);await page.getByRole('button',{name:'Pause',exact:true}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('fm-listening:11111111-1111-4111-8111-111111111111:published'))?.position>=23);
 await page.getByLabel('Search FACKTS Music',{exact:true}).fill('Test');assert.equal(await page.locator('.global-listening-player').isVisible(),false);assert.equal(await page.locator('.global-listening-player audio').count(),1);await page.getByLabel('Search FACKTS Music',{exact:true}).fill('');await page.getByRole('heading',{name:'Your next favourite sound starts here.',exact:true}).click();pass('Mobile input focus hides floating controls without unmounting audio');
 await page.getByRole('button',{name:'Artists',exact:true}).first().click();assert.equal(await page.locator('.global-listening-player audio').count(),1);pass('Artist discovery keeps one shared audio element');
 await page.getByRole('button',{name:'Open account and creative spaces',exact:true}).click();await page.getByRole('link',{name:'My profile',exact:true}).click();await page.waitForURL('**/fan/profile');assert.equal(await page.locator('.global-listening-player audio').count(),1);pass('Shared player survives navigation to profile');
 const publicTransport=await page.locator('.global-listening-player audio').elementHandle();
 await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('.global-listening-player audio')?.paused);
 await page.getByRole('link',{name:'FACKTS Music home',exact:true}).click();await page.waitForURL(origin+'/',{waitUntil:'domcontentloaded'});
 await page.getByRole('heading',{name:'Discover music. Find your people. Be part of it.'}).waitFor();
 assert.equal(await publicTransport.evaluate(node=>node.isConnected),true);
 assert.equal(await publicTransport.evaluate(node=>node.paused),false,'Muted homepage animation must not interrupt music');
 await page.getByRole('link',{name:'Explore the music',exact:false}).click();await page.waitForURL('**/listen',{waitUntil:'domcontentloaded'});
 assert.equal(await publicTransport.evaluate(node=>node.isConnected),true);await page.getByRole('button',{name:'Pause',exact:true}).click();pass('Public homepage and /listen navigation preserve the same audio element and session');

 await browser.close();browser=await chromium.launchPersistentContext(profile,{...options,...devices['Pixel 7'],viewport:{width:390,height:844}});await media(browser);page=await browser.newPage();page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(45000);
 await page.goto(origin+'/?source=pwa');await page.getByRole('button',{name:'Resume Listening',exact:true}).waitFor();assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('fm-listening:11111111-1111-4111-8111-111111111111:published'))?.position>=23));assert.equal(await page.locator('.global-listening-player audio').evaluate(a=>a.paused),true);pass('Browser reopen / manifest startup preserves saved position without autoplay');
 await page.getByRole('button',{name:'Resume Listening',exact:true}).click();await page.waitForFunction(()=>{const audio=document.querySelector('.global-listening-player audio');return audio&&!audio.paused&&audio.currentTime>=23;});pass('Explicit Resume Listening starts audio at the saved position');
 await browser.setOffline(true);await page.getByRole('status').filter({hasText:'You’re offline'}).waitFor();await browser.setOffline(false);pass('Network loss and recovery notification');
 for(const width of [320,390,768,1440]){
 await page.setViewportSize({width,height:900});await overflow(page,`Homepage ${width}`);
 if(width===390||width===1440)await page.screenshot({path:path.join(screenshotDir,`PublicHomepage${width}.png`),fullPage:true,scale:'css'});
 }
 const branding=await page.locator('#top img[loading=eager],.fm-v3-project-image img').evaluateAll(images=>images.map(image=>({src:image.getAttribute('src'),loaded:image.complete&&image.naturalWidth>0})));
 assert.ok(branding.every(image=>image.loaded),JSON.stringify(branding));pass('Original homepage imagery loads at phone and desktop widths');
 await page.goto(origin+'/fan');for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:900});await overflow(page,`Fan ${width}`);}pass('Homepage and listener have no document overflow at 320/390/768/1440px');
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'/tmp/kreyoh-fan-mobile.png',fullPage:false,scale:'css'});
 state.publicArtist=true;
 await page.goto(origin+'/fan?tab=Artists');await page.waitForLoadState('networkidle');
 let delayedFollow;
 await page.route('**/api/fan/follow',route=>{delayedFollow=route;});
 await page.locator('.fm-artist-open').filter({hasText:'Unreleased fixture artist'}).first().click();
 await page.getByRole('button',{name:'+ Follow artist',exact:true}).click();
 const pendingFollow=page.getByRole('button',{name:'✓ Following',exact:true});
 await pendingFollow.waitFor();assert.equal(await pendingFollow.isDisabled(),true);
 await page.getByRole('button',{name:'← All artists',exact:true}).click();
 await page.locator('.fm-artist-open').filter({hasText:'Another fixture artist'}).first().click();
 assert.equal(await page.getByRole('button',{name:'+ Follow artist',exact:true}).isEnabled(),true);
 await page.getByRole('button',{name:'Home',exact:true}).first().click();
 await page.getByLabel('Search FACKTS Music',{exact:true}).fill('Test');
 assert.equal(await page.getByRole('button',{name:'Like Test song 1',exact:true}).isEnabled(),true);
 await page.getByLabel('Search FACKTS Music',{exact:true}).fill('');
 await page.getByRole('button',{name:'Artists',exact:true}).first().click();
 await delayedFollow.fulfill({status:400,contentType:'application/json',body:JSON.stringify({ok:false,error:'Fixture follow failed. Try again.'})});
 await page.locator('.fm-artist-open').filter({hasText:'Unreleased fixture artist'}).first().click();
 await page.getByRole('button',{name:'+ Follow artist',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'+ Follow artist',exact:true}).isEnabled(),true);
 assert.equal(state.library.some(item=>item.kind==='following'),false);
 await page.unroute('**/api/fan/follow');
 pass('Delayed follow updates instantly; navigation, search and save stay usable; failed follow rolls back');
 const followedResponse=page.waitForResponse(response=>response.url().endsWith('/api/fan/follow')&&response.request().method()==='POST');
 await page.getByRole('button',{name:'+ Follow artist',exact:true}).click();await followedResponse;
 await page.getByRole('button',{name:'✓ Following',exact:true}).waitFor();
 assert.ok(state.library.some(item=>item.kind==='following'&&item.item_id==='99999999-9999-4999-8999-999999999999'));
 await page.reload();
 const unfollowedResponse=page.waitForResponse(response=>response.url().endsWith('/api/fan/follow')&&response.request().method()==='POST');
 await page.locator('.fm-artist-open').filter({hasText:'Unreleased fixture artist'}).first().click();
 await page.getByRole('button',{name:'✓ Following',exact:true}).click();await unfollowedResponse;
 await page.getByRole('button',{name:'+ Follow artist',exact:true}).waitFor();
 assert.ok(!state.library.some(item=>item.kind==='following'));
 pass('Follow and unfollow a public artist without releases; following persists after reload');
 await page.goto(origin+'/fan?tab=For%20You');await page.waitForLoadState('networkidle');
 let delayedLike;
 await page.route('**/api/interactions/library',route=>{if(route.request().postDataJSON().kind==='saved')delayedLike=route;else void route.continue();});
 await page.getByRole('button',{name:'Like Test song 1',exact:true}).click();
 await page.getByRole('button',{name:'Remove like from Test song 1',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Like Test song 2',exact:true}).isEnabled(),true);
 await page.getByLabel('Search FACKTS Music',{exact:true}).fill('Test');await page.getByLabel('Search FACKTS Music',{exact:true}).fill('');
 await delayedLike.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,value:{ok:false,error:'Fixture save failure.'}})});
 await page.getByRole('button',{name:'Like Test song 1',exact:true}).waitFor();await page.getByRole('alert').filter({hasText:'Fixture save failure.'}).waitFor();await page.unroute('**/api/interactions/library');
 // Blur mobile search before retrying so floating playback controls have settled.
 await page.getByRole('heading',{name:'Your next favourite sound starts here.',exact:true}).click();
 const retrySave=page.getByRole('button',{name:'Like Test song 1',exact:true});
 await page.waitForFunction(()=>{const button=document.querySelector('button[aria-label="Like Test song 1"]');return button instanceof HTMLButtonElement&&!button.disabled;});
 await retrySave.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
 const likeSaved=page.waitForResponse(response=>response.url().endsWith('/api/interactions/library')&&response.request().postDataJSON()?.kind==='saved');
 await page.getByRole('button',{name:'Like Test song 1',exact:true}).click();await likeSaved;
 await page.reload();await page.getByRole('button',{name:'Remove like from Test song 1',exact:true}).waitFor();
 const firstSong=page.locator('.fs-track').filter({has:page.getByRole('link',{name:'Test song 1',exact:true})}).first();
 assert.equal(await firstSong.getByRole('button',{name:'Share Test song 1',exact:true}).isVisible(),true);
 await firstSong.getByRole('button',{name:/Comment/}).click();
 await firstSong.getByLabel('Join the conversation').fill('Fixture compact-card comment');
 const commentResponse=page.waitForResponse(response=>response.url().endsWith('/api/interactions/commentPost'));
 await firstSong.getByRole('button',{name:'Post comment',exact:true}).click();
 const commentResult=await (await commentResponse).json();assert.equal(commentResult.value?.ok,true,JSON.stringify(commentResult));
 await firstSong.locator('.fm-comment-body').filter({hasText:'Fixture compact-card comment'}).waitFor();
 await firstSong.getByRole('button',{name:'Delete',exact:true}).click();
 await firstSong.getByText('Comment deleted',{exact:true}).waitFor();
 await page.setViewportSize({width:390,height:844});await overflow(page,'Compact cards with comments open');
 const coverSize=await firstSong.getByRole('button',{name:/Play Test song 1|Pause Test song 1/}).first().boundingBox();assert.ok(coverSize.width<=90,'Compact artwork width');
 await page.screenshot({path:path.join(screenshotDir,'CompactSongMobile.png'),fullPage:false,scale:'css'});
 pass('Likes update per song, failure rolls back, saved state persists, and compact cards expose Share and working comments');
 state.publicArtist=false;
 state.creator=true;state.hasProject=true;
 await page.goto(origin+'/fan');await page.waitForLoadState('networkidle');
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:900});await page.getByRole('link',{name:'My Studio',exact:true}).waitFor();await overflow(page,'Artist shortcut '+width);}
 await page.getByRole('link',{name:'My Studio',exact:true}).click();await page.waitForURL('**/workspaces/artist');await page.getByRole('heading',{name:/Good morning|Good afternoon|Good evening|Welcome/}).waitFor();
 pass('Artist workspace shortcut is visible at mobile and desktop widths and opens without login');
 await page.setViewportSize({width:390,height:844});
 await page.goto(origin+'/home');await page.getByRole('heading',{name:/Good morning|Good afternoon|Good evening|Welcome/}).waitFor();
 await page.goto(origin+'/member-dashboard');await page.waitForLoadState('networkidle');assert.ok(!(await page.url()).includes('/login'));
 assert.equal((await browser.cookies()).find(c=>c.name==='fackts_project_id')?.value,undefined);
 await page.goto(origin+'/projects');const projectButton=page.getByRole('button',{name:'Enter project',exact:true});
 await projectButton.first().click();await page.waitForURL('**/production');assert.equal((await browser.cookies()).find(c=>c.name==='fackts_project_id')?.value,'66666666-6666-4666-8666-666666666666');await page.reload();assert.equal((await browser.cookies()).find(c=>c.name==='fackts_project_id')?.value,'66666666-6666-4666-8666-666666666666');pass('Selected project persists across refresh with active membership');
 for(const route of ['/home','/projects','/tracks','/billboard/submit','/messages','/fan/profile']){
  await page.goto(origin+route);await page.waitForLoadState('networkidle');assert.equal(await page.getByRole('heading',{name:'We couldn’t load this page.'}).count(),0,route);await overflow(page,route+' mobile');
 }
 pass('Creator workspace, projects, catalogue, upload, messages and profile render on mobile (mock data)');
 state.conversation=true;
 await page.goto(origin+'/messages/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');await page.waitForLoadState('networkidle');
 await page.getByRole('textbox',{name:'Your message',exact:true}).fill('Fixture background message');
 await page.getByRole('button',{name:'Send message',exact:true}).click();
 await page.getByText('Fixture background message',{exact:true}).waitFor();
 await page.getByRole('textbox',{name:'Your message',exact:true}).fill('Keep this unsent draft');
 const timelineNode=await page.locator('.fm-chat-timeline').elementHandle();
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 assert.equal(await page.getByRole('textbox',{name:'Your message',exact:true}).inputValue(),'Keep this unsent draft');
 assert.equal(await timelineNode.evaluate(node=>node.isConnected),true);
 pass('Private messages update only the conversation and preserve composer state');
 await page.goto(origin+'/fan/profile');await page.waitForLoadState('networkidle');

 await page.locator('.global-listening-player audio').waitFor({state:'attached'});
 const transport=await page.locator('.global-listening-player audio').elementHandle();
 await page.getByRole('navigation',{name:'Mobile primary navigation'}).getByRole('link',{name:'Discover',exact:true}).click();await page.waitForURL('**/fan');assert.equal(await transport.evaluate(node=>node.isConnected),true);pass('Listening and creator portal switch preserves the same audio element');await page.getByRole('button',{name:'Open account and creative spaces',exact:true}).click();await page.locator('button[name=workspace][value=artist]').click();await page.waitForURL('**/workspaces/artist');assert.equal(await transport.evaluate(node=>node.isConnected),true);pass('Workspace switch preserves playback element and authenticated identity');
 state.admin=true;await page.goto(origin+'/admin');await page.waitForLoadState('networkidle');assert.equal(await page.getByRole('heading',{name:'We couldn’t load this page.'}).count(),0);await overflow(page,'Control Room mobile');pass('Control Room mobile shell renders with mock admin grant');
 await page.goto(origin+'/fan');await page.waitForLoadState('networkidle');
 await page.evaluate(async()=>{const registration=await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));});
 await browser.setOffline(true);await page.goto(origin+'/projects?offline-test=1');await page.getByRole('heading',{name:'You’re offline.'}).waitFor();assert.equal(await page.locator('input[type=password]').count(),0);await browser.setOffline(false);await page.getByRole('button',{name:'Try again',exact:true}).click();await page.waitForURL('**/projects?offline-test=1');await page.waitForLoadState('networkidle');pass('Service worker offline navigation recovers exact URL without showing login');
 state.outage=true;const unavailable=await page.goto(origin+'/projects');assert.equal(unavailable.status(),503);await page.getByRole('heading',{name:'Let’s reconnect.'}).waitFor();assert.ok((await browser.cookies()).some(c=>/-auth-token(?:\.\d+)?$/.test(c.name)&&c.value));state.outage=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await page.waitForLoadState('networkidle');assert.ok(!(await page.url()).includes('/login'));pass('Auth outage shows recovery and retains session');
 state.types=['Artist','Producer','Engineer','Videographer','Songwriter'];state.roles=['Artist','Producer','Engineer','A&R','Manager','Project Lead','Studio Owner'];state.hasProject=true;
 await page.goto(origin+'/fan?tab=For%20You');await page.waitForLoadState('networkidle');
 // Start a listening session before measuring its dock after the offline recovery.
 if(!await page.locator('.global-listening-player').isVisible())await page.getByRole('button',{name:'Play Test song 1',exact:true}).first().click();
 await page.locator('.global-listening-player').waitFor();
 await page.setViewportSize({width:1440,height:1000});assert.ok((await page.locator('.global-listening-player').boundingBox()).height<150,'Desktop player must stay compact');await page.mouse.move(10,10);await page.screenshot({path:path.join(screenshotDir,'ListeningDesktop.png'),fullPage:false,scale:'css'});
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(screenshotDir,'ListeningMobile.png'),fullPage:false,scale:'css'});
 for(const kind of ['artist','producer','engineer','ar','visual','manager','coordinator','creative','studio']){
  await page.getByRole('button',{name:'Open account and creative spaces',exact:true}).click();
  await page.locator(`button[name="workspace"][value="${kind}"]`).click();await page.waitForURL(`**/workspaces/${kind}`);await page.waitForLoadState('networkidle');
  await page.locator('[data-fm-header]').waitFor({state:'visible'});assert.equal(await page.locator('[data-fm-header]').count(),1);assert.equal(await page.locator('.returning-actions').count(),0);await overflow(page,`${kind} workspace mobile`);
  if(['artist','producer','engineer','ar','visual','manager'].includes(kind))await page.screenshot({path:path.join(screenshotDir,kind+'Mobile.png'),fullPage:false,scale:'css'});
  if(kind==='artist'){await page.setViewportSize({width:1440,height:1000});assert.ok((await page.locator('.global-listening-player').boundingBox()).height<150,'Desktop workspace player must stay compact');await page.mouse.move(10,10);await page.screenshot({path:path.join(screenshotDir,'ArtistDesktop.png'),fullPage:false,scale:'css'});await page.setViewportSize({width:390,height:844});}
 }
 pass('All nine professional workspace choices switch through one account without another login');
 const productionTransport=await page.locator('.global-listening-player audio').elementHandle();
 await page.getByRole('button',{name:'Toggle workspace navigation',exact:true}).click();await page.locator('aside[aria-label="Mobile workspace navigation"]').getByRole('link',{name:'Production room',exact:true}).click();await page.waitForURL('**/production?workspace=studio');
 assert.equal(await productionTransport.evaluate(node=>node.isConnected),true);assert.equal(await page.locator('.global-listening-player audio').count(),1);await overflow(page,'Production navigation mobile');
 pass('Client-side production-room navigation preserves the same persistent public audio element and session');
 await page.getByRole('button',{name:'Open account and creative spaces',exact:true}).click();await page.screenshot({path:path.join(screenshotDir,'WorkspaceSwitcherMobile.png'),fullPage:false,scale:'css'});await page.keyboard.press('Escape');
 await page.goto(origin+'/documents');await page.waitForLoadState('networkidle');await page.locator('select[name=document_type]').selectOption('brief');await page.locator('input[name=title]').fill('Fixture visual brief');await page.locator('input[type=file][name=file]').setInputFiles({name:'FixtureBrief.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic visual production brief for local test only.')});const formAudio=await page.locator('.global-listening-player audio').elementHandle();const submitDocument=page.getByRole('button',{name:'Save Project Record',exact:true});await submitDocument.focus();assert.equal(await page.locator('.global-listening-player').isVisible(),false,'Mobile dock must stay hidden as focus moves from a field to form submit');assert.equal(await formAudio.evaluate(node=>node.isConnected),true);await Promise.all([page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/documents'),submitDocument.click()]);await page.getByRole('heading',{name:'Fixture visual brief',exact:true}).waitFor();assert.equal(await formAudio.evaluate(node=>node.isConnected),true);assert.equal(state.files.length,1);assert.equal(state.documents[0].file_name,'FixtureBrief.txt');const fileLink=page.getByRole('link',{name:'Open File ↗',exact:true});assert.ok((await fileLink.getAttribute('href')).includes('/storage/v1/object/sign/'));const downloaded=await browser.request.get(await fileLink.getAttribute('href'));assert.equal(downloaded.status(),200);assert.match(await downloaded.text(),/Synthetic project brief/);pass('Project-linked visual brief upload and signed file retrieval work against isolated fixture storage');

 state.types=['Fan'];state.roles=[];state.hasProject=false;await page.goto(origin+'/workspaces/ar');await page.getByRole('heading',{name:'404',exact:true}).waitFor();assert.equal(await page.getByRole('heading',{name:'Find what deserves to be heard.',exact:true}).count(),0);await page.goto(origin+'/home');await page.waitForURL('**/fan');pass('Revoked workspace assignment and stale preference cannot open privileged views');
 state.creator=true;state.hasProject=true;state.types=null;state.roles=null;
 await page.goto(origin+'/auth/signout');assert.ok((await browser.cookies()).some(c=>/-auth-token(?:\.\d+)?$/.test(c.name)));pass('GET signout requires explicit confirmation');
 await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL('**/login');assert.ok(!(await browser.cookies()).some(c=>/-auth-token(?:\.\d+)?$/.test(c.name)&&c.value));pass('Explicit POST logout clears session');
 await page.goto(origin+'/fan?tab=My%20Library');await page.waitForURL('**/login?next=*');assert.equal(new URL(new URL(page.url()).searchParams.get('next'),origin).searchParams.get('tab'),'My Library');
 await page.locator('input[name=email]').fill('listener@example.test');await page.locator('input[name=password]').fill('Local test password 123!');await page.getByRole('button',{name:'Sign In →',exact:true}).click();await page.waitForURL(url=>url.pathname==='/fan'&&url.searchParams.get('tab')==='My Library');assert.equal(await page.locator('.global-listening-player audio').count(),0);pass('Password login returns to exact protected deep link');
 state.revoked=true;await page.reload();await page.waitForURL('**/login?next=*');pass('Revoked session cannot load protected page');
 assert.deepEqual(browserErrors,[]);pass('No browser page errors across the tested flows');
 console.log(JSON.stringify({passed:report.length,tests:report},null,2));
}catch(error){console.error(error);console.error('Playback diagnostics',await browser?.pages().at(-1)?.evaluate(()=>({headings:[...document.querySelectorAll('h1')].map(h=>h.textContent),preferences:Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('fm-')).map(k=>[k,localStorage.getItem(k)])),audio:[...document.querySelectorAll('audio')].map(a=>({time:a.currentTime,duration:a.duration,paused:a.paused}))})).catch(()=>null));console.error(logs.slice(-6000));console.error('Fixture requests',state.requests.slice(-30));process.exitCode=1;}
finally{await browser?.close();child.kill('SIGTERM');server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(profile,{recursive:true,force:true});}
