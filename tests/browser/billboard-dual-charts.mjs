import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
import {mockSupabase} from "../helpers/mock-supabase.mjs";
const {server}=mockSupabase();
await new Promise(resolve=>server.listen(54329,"127.0.0.1",resolve));
const origin="http://127.0.0.1:3137";
const child=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--webpack","--hostname","127.0.0.1","--port","3137"],{
 env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54329",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",SUPABASE_SERVICE_ROLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:origin,LOCAL_DEMO_DATA:"true",NEXT_TELEMETRY_DISABLED:"1"},
 stdio:["ignore","pipe","pipe"]
});
let browser,logs="",startupError;
child.on("exit",code=>{if(code)startupError=Error("Next exited "+code)});
child.stdout.on("data",data=>{logs+=data;process.stderr.write(data)});child.stderr.on("data",data=>{logs+=data;process.stderr.write(data)});
try{
 let ready=false;
 for(let i=0;i<120;i++){if(startupError)throw startupError;try{if((await fetch(origin+"/offline.html",{signal:AbortSignal.timeout(1000)})).ok){ready=true;break}}catch{}await new Promise(resolve=>setTimeout(resolve,500))}
 assert.ok(ready,"Next did not start");
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 await mkdir("/tmp/billboard-dual-charts",{recursive:true});
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:1000});
  const response=await page.goto(origin+"/billboard",{timeout:120000});
  assert.equal(response.status(),200);
  await page.getByRole("heading",{name:"ARTIST 10"}).waitFor({timeout:60000});
  await page.getByRole("heading",{name:"HOT 10"}).waitFor();
  assert.equal(await page.locator(".fc-artist-row:not(.fc-artist-label)").count(),1);
  assert.equal(await page.locator(".fc-chart-row").count(),2);
  assert.equal(await page.getByRole("heading",{name:"Chart records"}).count(),1);
  const overflow=await page.locator(".fm-chart-page").evaluate(el=>el.scrollWidth>el.clientWidth+2);
  assert.equal(overflow,false,"Billboard overflows at "+width);
  await page.screenshot({path:"/tmp/billboard-dual-charts/overview-"+width+".png",fullPage:true});
  for(const [tab,selector] of [["Artists",".fc-artists-panel"],["Tracks",".fc-tracks-panel"],["Records",".fc-records"]]){
   await page.getByRole("navigation",{name:"Billboard charts"}).getByRole("link",{name:tab,exact:true}).click();
   await page.locator(selector).waitFor();
   assert.equal(new URL(page.url()).searchParams.get("tab"),tab.toLowerCase());
   assert.equal(await page.getByRole("navigation",{name:"Billboard charts"}).getByRole("link",{name:tab}).getAttribute("aria-current"),"page");
  }
 }
 console.log("PASS dual charts, tab navigation and responsive widths");
}catch(err){console.error(err,logs.slice(-6000));process.exitCode=1;}
finally{await browser?.close();child.kill("SIGTERM");server.closeAllConnections();server.close();}
