import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const load=(p,require=()=>({}))=>{const m={exports:{}};new Function('require','module','exports',ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(require,m,m.exports);return m.exports;};
const model=load('lib/androidRelease.ts',()=>load('lib/androidDownload.ts'));
test('APK version detection avoids ordinary Android browser and desktop',()=>{
 assert.equal(model.detectAndroidVersion('Android Chrome/130'),null);
 assert.equal(model.detectAndroidVersion('Windows Chrome/130'),null);
 assert.equal(model.detectAndroidVersion('Android; wv) Version/4.0 Chrome/130'),2);
 assert.equal(model.detectAndroidVersion('Android FacktsMusicAndroid/3'),3);
});
test('only validated official release assets can be published',()=>{
 const release={...model.fallbackAndroidRelease,publishedAt:'2026-12-09T00:00:00Z',announce:true};
 assert.ok(model.parseAndroidRelease(release));
 assert.equal(model.parseAndroidRelease({...release,downloadUrl:'https://evil.test/app.apk'}),null);
 assert.equal(model.parseAndroidRelease({...release,versionCode:0}),null);
 assert.equal(model.parseAndroidRelease({...release,sha256:'bad'}),null);
});
test('announcements apply only to older APKs and respect snooze',()=>{
 const v={...model.fallbackAndroidRelease,versionCode:3,announce:true};
 assert.equal(model.shouldAnnounce(v,2,0,1000),true);
 assert.equal(model.shouldAnnounce(v,3,0,1000),false);
 assert.equal(model.shouldAnnounce(v,null,0,1000),false);
 assert.equal(model.shouldAnnounce(v,2,2000,1000),false);
 assert.equal(model.shouldAnnounce({...v,announce:false},2,0,1000),false);
});
test('release publication verifies the GitHub asset and requires system permission',()=>{
 const action=read('app/admin/(control)/app-updates/actions.ts');
 assert.match(action,/requireControlRoomPermission\('system'\)/);
 assert.match(action,/verifyAndroidReleaseAsset/);
 assert.match(action,/form.get\('verified'\)/);
 assert.match(read('lib/androidReleaseServer.ts'),/SHA256SUMS\.txt/);
 assert.match(read('app/admin/(control)/actions.ts'),/key==="android_release_announcement"/);
});

test('the update is an accessible centered modal with no unverified download',()=>{
 const source=read('components/AndroidUpdateProvider.tsx'),css=read('components/AndroidUpdateProvider.module.css');
 assert.match(source,/<dialog ref=\{dialog\}/);assert.match(source,/node\.showModal\(\)/);
 assert.match(source,/aria-labelledby="fm-update-title"/);assert.match(source,/href=\{release.downloadUrl\}/);
 assert.match(source,/setSnooze\(readSnooze\(next\)\)/);assert.match(source,/Date.now\(\)\+86400000/);
 assert.match(css,/position:fixed;inset:0;margin:auto/);assert.match(css,/\.notice::backdrop/);
});
