import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const module={exports:{}};
new Function('module','exports',ts.transpileModule(read('lib/androidDownloadVisibility.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(module,module.exports);
const {shouldShowAndroidDownload}=module.exports;
const browser='Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36';
const webview='Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP3A; wv) AppleWebKit/537.36 Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36';
const input={userAgent:browser,standalone:false,requested:false};
test('only eligible browsers show APK promotions',()=>{
 assert.equal(shouldShowAndroidDownload(input),true);
 assert.equal(shouldShowAndroidDownload({...input,requested:true}),false);
 assert.equal(shouldShowAndroidDownload({...input,standalone:true}),false);
 assert.equal(shouldShowAndroidDownload({...input,userAgent:webview}),false);
 assert.equal(shouldShowAndroidDownload({...input,userAgent:browser+' FacktsMusicAndroid'}),false);
});
test('actual download click marks preference, landing-page visit does not',()=>{
 assert.match(read('components/AndroidApkFileLink.tsx'),/onClick=\{markAndroidDownloadRequested\}/);
 assert.doesNotMatch(read('components/AndroidDownloadLink.tsx'),/markAndroidDownloadRequested/);
 assert.match(read('components/useAndroidDownloadVisibility.ts'),/localStorage\.setItem\(APK_DOWNLOAD_KEY,"1"\)/);
});
test('all prominent APK links obey the same visibility rule',()=>{
 for(const path of ['components/AndroidDownloadLink.tsx','components/PublicNavigationClient.tsx','components/ecosystem/GlobalHeader.tsx','components/ecosystem/EcosystemFrame.tsx'])assert.match(read(path),/useAndroidDownloadVisibility\(\)/,path);
 assert.match(read('components/ecosystem/ArtistHomePremium.tsx'),/<AndroidDownloadLink\/>/);
});

test('anonymous browser users can reach the APK landing page',()=>{assert.match(read('lib/supabase/proxy.ts'),/PUBLIC_ROUTES\s*=\s*\[[\s\S]*?"\/android"/);});
