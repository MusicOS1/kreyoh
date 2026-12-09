import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('download APK is a direct release link in homepage hero actions and menus',()=>{
 assert.match(read('lib/androidDownload.ts'),/https:\/\/github\.com\/MusicOS1\/kreyoh\/releases\/download\/android-beta-0\.2\.0\/FACKTS-Music-0\.2\.0-beta\.apk/);
 assert.match(read('app/page.tsx'),/fm-v3-hero-actions[\s\S]*?<AndroidDownloadLink\s*\/>/);
 for(const path of ['components/AndroidDownloadLink.tsx','components/PublicNavigationClient.tsx','components/ecosystem/GlobalHeader.tsx','components/ecosystem/EcosystemFrame.tsx']){
  assert.match(read(path),/<a[^>]*href=\{ANDROID_APK_URL\}/);
 }
});
