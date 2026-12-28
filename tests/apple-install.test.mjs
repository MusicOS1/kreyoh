import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("Apple web install is advertised alongside Android in homepage and navigation",()=>{
  const home=read("app/page.tsx");
  assert.match(home,/fm-v3-hero-actions[\s\S]*?<AndroidDownloadLink\s*\/>[\s\S]*?<AppleInstallLink\s*\/>/);
  for(const path of ["components/PublicNavigationClient.tsx","components/ecosystem/GlobalHeader.tsx","components/ecosystem/EcosystemFrame.tsx"])assert.match(read(path),/<AppleInstallLink\b/);
  const link=read("components/AppleInstallLink.tsx");
  assert.match(link,/href="\/ios"/);
  assert.match(link,/Download for Apple/);
  assert.match(link,/display-mode: standalone/);
  assert.match(link,/standalone===true/);
});
test("Apple install page is publicly accessible and gives honest Safari instructions",()=>{
  assert.match(read("lib/supabase/proxy.ts"),/PUBLIC_ROUTES\s*=\s*\[[\s\S]*?"\/ios"/);
  const page=read("app/ios/page.tsx");
  for(const phrase of ["Safari","Add to Home Screen","Open as Web App","not an App Store download"])assert.ok(page.includes(phrase));
  assert.match(read("app/manifest.ts"),/display:\s*"standalone"/);
  assert.match(read("app/layout.tsx"),/appleWebApp:\{capable:true/);
});
