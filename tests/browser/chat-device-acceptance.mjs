import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {mockSupabase,userId} from '../helpers/mock-supabase.mjs';
const peer='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',id1='77777777-7777-4777-8777-777777777771',id2='77777777-7777-4777-8777-777777777772';
const projectNotificationId='88888888-8888-4888-8888-888888888881';
const notifications=[{id:projectNotificationId,user_id:userId,type:'project_updated',title:'Project update',created_at:'2026-12-08T00:00:00Z',read_at:null}];
const {server,state}=mockSupabase({handleRest:({req,res,url,send,state,table})=>{
 if(table==='notifications'&&(req.method==='GET'||req.method==='HEAD')){
  let rows=notifications.filter(row=>row.user_id===url.searchParams.get('user_id')?.slice(3));
  if(url.searchParams.get('type')==='neq.chat_message')rows=rows.filter(row=>row.type!=='chat_message');
  if(url.searchParams.get('read_at')==='is.null')rows=rows.filter(row=>!row.read_at);
  rows.sort((a,b)=>b.created_at.localeCompare(a.created_at));
  if(req.headers.prefer?.includes('count=exact')||req.method==='HEAD')res.setHeader('Content-Range',rows.length?`0-${rows.length-1}/${rows.length}`:'*/0');
  if(req.method==='HEAD'){send(200);return true;}
  if(url.searchParams.has('limit'))rows=rows.slice(0,Number(url.searchParams.get('limit')));
  send(200,req.headers.accept?.includes('application/vnd.pgrst.object+json')?rows[0]||null:rows);return true;
 }
 if(table!=='member_messages'||req.method!=='GET'&&req.method!=='HEAD')return false;
 let rows=[...state.messages];
 for(const field of ['sender_id','recipient_id']){const filter=url.searchParams.get(field);if(filter?.startsWith('eq.'))rows=rows.filter(r=>r[field]===filter.slice(3));}
 if(url.searchParams.get('read_at')==='is.null')rows=rows.filter(r=>!r.read_at);
 rows.sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));
 if(req.headers.prefer?.includes('count=exact')||req.method==='HEAD')res.setHeader('Content-Range',rows.length?`0-${rows.length-1}/${rows.length}`:'*/0');
 if(req.method==='HEAD'){send(200);return true;}
 if(url.searchParams.has('offset'))rows=rows.slice(Number(url.searchParams.get('offset')));
 if(url.searchParams.has('limit'))rows=rows.slice(0,Number(url.searchParams.get('limit')));
 send(200,req.headers.accept?.includes('application/vnd.pgrst.object+json')?rows[0]||null:rows);return true;
}});
state.conversation=true;state.publicArtist=true;
state.messages=[{id:id1,body:'Hello from the fixture',sender_id:peer,recipient_id:userId,created_at:'2026-12-08T00:00:00Z',read_at:'2026-12-08T00:01:00Z'}];
await new Promise(r=>server.listen(54329,'127.0.0.1',r));
const origin='http://localhost:3100',dir='/tmp/chat-device-acceptance';await mkdir(dir,{recursive:true});
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3100'],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:54329',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'local-test-publishable-key',SUPABASE_SERVICE_ROLE_KEY:'local-test-service-key',NEXT_PUBLIC_SITE_URL:origin},stdio:['ignore','pipe','pipe']});
let logs='',browser;child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);
try{
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin+'/offline.html',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,300));}assert.ok(ready,'Next ready');
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 page.setDefaultTimeout(15000);
 await page.addInitScript(()=>{window.__alertToneStarts=0;const start=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...args){window.__alertToneStarts++;return start.apply(this,args);};});
 const target='/messages/'+peer;
 await page.goto(origin+'/auth/callback?token_hash=fixture&type=signup&next='+encodeURIComponent(target));
 await page.waitForURL(origin+target);
 await page.locator('.fm-chat-timeline:visible').getByText('Hello from the fixture',{exact:true}).waitFor();
 assert.equal(await page.locator('[data-fm-header]:visible').count(),0,'individual chat does not render full workspace');
 const start=Date.now();await page.reload({waitUntil:'domcontentloaded'});await page.locator('.fm-chat-timeline:visible').getByText('Hello from the fixture',{exact:true}).waitFor();console.log('Fixture conversation reload '+(Date.now()-start)+' ms (not live latency)');
 // Verify a real image selection, preview, confirmed save, reload and navigation.
 await page.getByRole('button',{name:'Change chat background'}).click();
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=480;c.height=360;const ctx=c.getContext('2d');ctx.fillStyle='#ff6600';ctx.fillRect(0,0,480,360);ctx.fillStyle='#125599';ctx.fillRect(0,0,200,200);return c.toDataURL('image/png').split(',')[1];});
 await page.getByLabel('Upload a chat background photo').setInputFiles({name:'test-background.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await page.getByAltText('Selected chat background preview').waitFor();
 await page.getByRole('button',{name:'Save background',exact:true}).click();
 await page.getByText('Background saved for all conversations.',{exact:true}).waitFor();
 const timeline=page.locator('.fm-chat-timeline:visible');
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('.fm-chat-timeline')).some(e=>e.getBoundingClientRect().width>0&&e.classList.contains('fm-wallpaper-custom')));
 const background=await timeline.evaluate(e=>getComputedStyle(e).backgroundImage);assert.ok(background.includes('data:image/jpeg;base64,'),background);
 await page.getByRole('button',{name:'Close background settings'}).click();
 await page.reload();await page.waitForFunction(()=>Array.from(document.querySelectorAll('.fm-chat-timeline')).some(e=>e.getBoundingClientRect().width>0&&e.classList.contains('fm-wallpaper-custom')));
 assert.equal(await timeline.evaluate(e=>getComputedStyle(e).backgroundImage),background);
 await page.screenshot({path:dir+'/Wallpaper-after-reload.png'});
 console.log('PASS real PNG selected, previewed, saved, rendered and restored after reload');
 // Verify the actual alerts API with authenticated cookies; then test sound and an incoming message.
 const alert=await page.request.get(origin+'/api/message-alerts');assert.equal(alert.status(),200);assert.equal((await alert.json()).viewerId,userId);
 await page.locator('summary[aria-label="Conversation options"]').click();
 await page.getByLabel('Notification sound',{exact:true}).selectOption('chime');
 await page.getByText('Notification sound saved.',{exact:true}).waitFor();
 const tones=await page.evaluate(()=>window.__alertToneStarts);assert.ok(tones>=1);
 await page.locator('summary[aria-label="Conversation options"]').click();
 // Ensure a baseline exists, then insert a new incoming fixture message.
 await page.waitForResponse(r=>r.url().endsWith('/api/message-alerts')&&r.status()===200,{timeout:16000});
 state.messages.push({id:id2,body:'Incoming message sound fixture',sender_id:peer,recipient_id:userId,created_at:new Date().toISOString(),read_at:null});
 notifications.push({id:'88888888-8888-4888-8888-888888888882',user_id:userId,type:'chat_message',title:'New private message',entity_id:id2,created_at:new Date().toISOString(),read_at:null});
 await page.locator('.fm-chat-timeline:visible').getByText('Incoming message sound fixture',{exact:true}).waitFor({timeout:22000});
 await page.waitForFunction(n=>window.__alertToneStarts>n,tones,{timeout:22000});
 await page.locator('.fm-message-popup:visible').getByText('New message',{exact:true}).waitFor();
 assert.equal(await page.locator('.fm-message-popup:visible a').getAttribute('href'),target);
 const singleAlert=await (await page.request.get(origin+'/api/message-alerts')).json();
 assert.equal(singleAlert.notificationId,projectNotificationId,'duplicate chat record is not a second alert');
 assert.equal(singleAlert.unread,singleAlert.messageUnreadCount+1,'the real project notification counts separately');
 assert.equal(await page.evaluate(()=>window.__alertToneStarts),tones+1,'one sound for the message and its duplicate inbox row');
 console.log('PASS duplicate chat inbox row suppressed; one sound, project notification preserved');
 console.log('PASS actual incoming message appeared and WebAudio oscillator started; physical speaker output not measured');
 await page.getByRole('link',{name:'Back to conversations'}).click();await page.waitForURL(origin+'/messages');
 // The list must update without a manual reload, count every incoming unread message
 // and clear only the opened conversation.
 await page.waitForResponse(r=>r.url().endsWith('/api/message-alerts')&&r.status()===200,{timeout:16000});
 const id3='77777777-7777-4777-8777-777777777773',id4='77777777-7777-4777-8777-777777777774';
 state.messages.push({id:id3,body:'Unread message one',sender_id:peer,recipient_id:userId,created_at:new Date().toISOString(),read_at:null},{id:id4,body:'Unread message two',sender_id:peer,recipient_id:userId,created_at:new Date(Date.now()+1000).toISOString(),read_at:null});
 const thread=page.locator('.fm-inbox-thread').filter({hasText:'Unread message two'});
 await thread.waitFor({timeout:22000});
 await thread.getByLabel('2 unread messages').waitFor();
 await thread.click();await page.waitForURL(origin+target);
 await page.waitForFunction(()=>document.querySelector('.fm-chat-timeline')?.textContent?.includes('Unread message two'));
 await page.waitForTimeout(1800);
 await page.getByRole('link',{name:'Back to conversations'}).click();await page.waitForURL(origin+'/messages');
 await page.locator('.fm-inbox-thread').filter({hasText:'Unread message two'}).waitFor();
 await page.waitForFunction(()=>!document.querySelector('.fm-inbox-thread.has-unread'));
 console.log('PASS conversation list updates, counts both unread messages, and clears badge after reading');
 await page.goto(origin+target);await page.waitForFunction(()=>Array.from(document.querySelectorAll('.fm-chat-timeline')).some(e=>e.getBoundingClientRect().width>0&&e.classList.contains('fm-wallpaper-custom')));
 assert.equal(await page.locator('.fm-chat-timeline:visible').evaluate(e=>getComputedStyle(e).backgroundImage),background);
 console.log('PASS wallpaper restored after leaving and reopening chat');
 await page.goto(origin+'/messages/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('.fm-chat-timeline')).some(e=>e.getBoundingClientRect().width>0&&e.classList.contains('fm-wallpaper-custom')));
 assert.equal(await page.locator('.fm-chat-timeline:visible').evaluate(e=>getComputedStyle(e).backgroundImage),background);
 console.log('PASS shared wallpaper rendered in a different conversation');
}catch(error){console.error(error,logs.slice(-5000));process.exitCode=1;}finally{await browser?.close();child.kill('SIGTERM');server.closeAllConnections();server.close();}
