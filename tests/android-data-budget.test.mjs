import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('authenticated server header is not erased by stale client guest session',()=>{
 assert.match(read('components/ecosystem/GlobalHeader.tsx'),/initialIdentity \? \(ready && live\?\.id === initialIdentity\.id/);
 assert.match(read('components/SessionExperience.tsx'),/recheck\.current\(\)/);
});
test('homepage does not query collapsed artist insights or preload audio',()=>{
 assert.match(read('components/ecosystem/ArtistHomePremium.tsx'),/insightsOpen&&<section[\s\S]*?<Suspense/);
 assert.match(read('components/ecosystem/ArtistHomePremium.tsx'),/const data=await loadStudioNumbers\(\)/);
 assert.match(read('components/TrackPlaylist.tsx'),/preload="none"/);
 assert.match(read('components/HeroCoverWall.tsx'),/light \? 4 : 12/);
 assert.ok(readFileSync(new URL('../public/branding/fackts-music-mark.webp',import.meta.url)).length<4096);
});
test('APK link points to the full beta rather than the diagnostic build',()=>{
 assert.match(read('app/android/page.tsx'),/android-beta-0\.2\.0\/FACKTS-Music-0\.2\.0-beta\.apk/);
 assert.match(read('app/page.tsx'),/<AndroidDownloadLink/);
});
