import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {artist} from '../helpers/production-database.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox']});
const origin='http://127.0.0.1:3121',url=origin+'/creators/soundcheck-artist';
const endpoint=origin+'/api/artist-cover?id='+artist;
async function open(user){
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(12000);
 page.on('pageerror',err=>console.error(err.message.slice(0,120)));
 if(user){
  await page.goto(origin+'/login?next=/creators/soundcheck-artist');
  await page.locator('input[name=email]').fill(user+'@example.test');
  await page.locator('input[name=password]').fill('isolated-password');
  await page.getByRole('button',{name:'Sign In →',exact:true}).click();
  await page.waitForURL(u=>u.pathname!=='/login',{timeout:40000});
 }
 await page.goto(url);
 console.log(user,page.url(),(await page.locator('body').innerText()).slice(0,250));
 return page;
}
const shot=async(p,name)=>{if(process.env.SCREENSHOTS)await p.screenshot({path:process.env.SCREENSHOTS+'/'+name+'.png'})};
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const image=p=>p.locator('img[src*="api/artist-cover"]');
const loaded=async p=>{await image(p).waitFor();await image(p).evaluate(e=>e.decode());return image(p).getAttribute('src')};
try{
 const p=await open('artist');
 const editor=origin+'/workspaces/artist/profile';
 assert.equal(await button(p,'Edit cover').count(),0);
 await shot(p,'empty');
 await p.goto(editor);
 const click=name=>button(p,name).click();
 const photo=async file=>{await p.locator('input[type=file][accept*=jpeg]').first().setInputFiles('public/branding/'+file+'.jpg');await p.locator('img[src^="blob:"]').first().waitFor()};
 let version='';
 const save=async()=>{const result=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('/api/artist-cover'));await click('Save cover');assert.equal((await result).status(),200);version=(await (await result).json()).version;await button(p,'Edit cover').waitFor()};
 await click('Edit cover');await photo('fackts-creator-red-wide');
 await p.getByLabel('Vertical',{exact:true}).press('ArrowRight');
 await shot(p,'edit');await save();
 const src=await loaded(p);await p.reload();assert.equal(await loaded(p),src);
 console.log('bytes',(await (await p.request.get(origin+src)).body()).length);
 assert.equal(await image(p).evaluate(e=>e.style.objectPosition),'50% 51%');
 await shot(p,'owner');
 await p.getByText(/View Public Profile/).click();
 assert.equal(await loaded(p),src);
 assert.equal(await button(p,'Edit cover').count(),0);
 await p.goto(editor);
 await click('Edit cover');await p.getByLabel('Vertical',{exact:true}).press('ArrowLeft');await save();
 await p.reload();assert.equal(await loaded(p),src);assert.equal(await image(p).evaluate(e=>e.style.objectPosition),'50% 50%');
 await click('Edit cover');await photo('fackts-creator-sky');await click('Cancel');assert.equal(await loaded(p),src);
 const post=(page,multipart={remove:'1'})=>page.request.post(endpoint,{headers:{'x-artist-cover':'1'},multipart});
 assert.equal((await post(p,{x:'50',y:'50',version:new URL(origin+src).searchParams.get('image'),photo:{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('broken')}})).status(),409);
 assert.equal((await post(p,{x:'50',y:'50',version,photo:{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('broken')}})).status(),415);
 await p.route('**/api/artist-cover?*',r=>r.request().method()==='POST'?r.fulfill({status:502}):r.continue());
 await click('Edit cover');await photo('fackts-creator-sky');await click('Save cover');await p.getByText(/Could not confirm/).waitFor();await p.reload();assert.equal(await loaded(p),src);await p.unrouteAll();
 for(const user of [null,'fan']){
  const fan=await open(user);assert.equal(await loaded(fan),src);
  assert.equal(await button(fan,'Edit cover').count(),0);assert.equal((await post(fan)).status(),user?403:401);
  if(!user){
   for(const [name,width,height] of [['fan',390,844],['android',412,915],['desktop',1440,900]]){
    await fan.setViewportSize({width,height});await fan.waitForTimeout(450);await shot(fan,name);
    assert(await fan.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   await button(fan,'Play').click();
   assert.equal(await fan.waitForFunction(()=>Array.from(document.querySelectorAll('audio')).some(a=>a.currentTime>0&&!a.paused),null,{timeout:6000}).then(()=>true,()=>false),true);
  }
  await fan.goto(editor+'?artist='+artist);
  assert.equal(await button(fan,'Edit cover').count(),0);
  assert.equal(await fan.locator('input[type=file]').count(),0);
 }
 await click('Edit cover');await photo('fackts-creator-sky');await save();assert.notEqual(await loaded(p),src);
 await click('Edit cover');await click('Remove cover');await save();await p.reload();assert.equal(await image(p).count(),0);
 assert.equal((await p.request.get(origin+src)).status(),404);
 await p.context().clearCookies();await p.reload();assert.equal(await button(p,'Edit cover').count(),0);
 console.log('cover checks passed');
}finally{await browser.close()}
