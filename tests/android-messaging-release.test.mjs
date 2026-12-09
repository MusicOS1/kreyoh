import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('chat refresh and appearance persistence use scoped storage',()=>{
 const chat=read('components/MemberConversation.tsx');
 assert.match(chat,/viewerId\+":"\+other/);
 assert.match(chat,/inFlight\.current/);
 assert.match(chat,/appendSent\(result.message\)/);
 assert.match(read('lib/chatAppearanceStorage.ts'),/indexedDB/);
});
test('foreground alerts are private and do not overlap requests',()=>{
 const alert=read('app/api/message-alerts/route.ts');
 assert.match(alert,/auth.getUser\(\)/);
 assert.match(alert,/eq\('recipient_id',user.id\)/);
 assert.match(alert,/private, no-store/);
 assert.match(read('components/useMessageAlerts.ts'),/inFlight/);
 assert.match(read('components/ecosystem/GlobalHeader.tsx'),/useMessageAlerts\(identity/);
});
test('versioned Android build and permanent certificate guard',()=>{
 assert.match(read('android/app/build.gradle'),/versionCode 5/);
 assert.match(read('android/app/src/main/java/ke/co/facktsafrica/music/PlatformActivity.java'),/FacktsMusicAndroid\/" \+ BuildConfig.VERSION_CODE/);
 const workflow=read('.github/workflows/android-permanent-signing.yml');
 assert.match(workflow,/environment: android-release/);
 assert.match(workflow,/b286cc79479904c953a6fdb0fac7dd47d6108e7b504e1491884ff114d4e20990/);
 assert.match(workflow,/apksigner" verify/);
 assert.match(read('components/AndroidUpdateProvider.tsx'),/one-time reinstall/);
});

test('native push delivery is not disabled in foreground and release requires FCM config',()=>{
 const native=read('android/app/src/main/java/ke/co/facktsafrica/music/MusicMessagingService.java');assert.doesNotMatch(native,/if\s*\(PushRegistration.foreground\)\s*return/);assert.match(native,/ACTION_CHANNEL_NOTIFICATION_SETTINGS/);assert.match(read('android/app/src/main/AndroidManifest.xml'),/POST_NOTIFICATIONS/);assert.match(read('.github/workflows/android-permanent-signing.yml'),/FACKTS_ANDROID_GOOGLE_SERVICES_JSON_B64/);assert.match(read('android/app/build.gradle'),/requireFacktsPush/);
});
test('one shared wallpaper and user-facing notification controls',()=>{assert.match(read('lib/chatAppearanceStorage.ts'),/sharedWallpaperKey/);assert.match(read('components/ChatAppearanceControl.tsx'),/Apply to all conversations/);assert.match(read('components/useMessageAlerts.ts'),/Enable desktop notifications/);assert.doesNotMatch(read('components/useMessageAlerts.ts'),/Enable \/ test notification sound/);});

test('native brand resources are adaptive and startup has no fixed minimum wait',()=>{
 const base='android/app/src/main/';
 const manifest=read(base+'AndroidManifest.xml');
 assert.match(manifest,/android:icon="@mipmap\/ic_launcher"/);
 assert.match(manifest,/android:roundIcon="@mipmap\/ic_launcher"/);
 assert.match(read(base+'res/mipmap-anydpi-v26/ic_launcher.xml'),/<adaptive-icon/);
 assert.match(read(base+'res/values-v31/fackts_themes.xml'),/windowSplashScreenAnimatedIcon/);
 assert.match(read(base+'res/values/fackts_themes.xml'),/fackts_legacy_splash/);
 const activity=read(base+'java/ke/co/facktsafrica/music/PlatformActivity.java');
 assert.match(activity,/onPageCommitVisible[\s\S]*?dismissStartupBrand\(\)/);
 assert.match(activity,/private void showError\(\) \{\s*dismissStartupBrand\(\)/);
 assert.match(activity,/setTheme\(R.style.Theme_FacktsMusic\)/);
 const bytes=readFileSync(new URL('../'+base+'res/drawable-nodpi/fackts_music_foreground.png',import.meta.url));
 assert.equal(bytes.readUInt32BE(16),491); assert.equal(bytes.readUInt32BE(20),512); assert.equal(bytes[25],6);
});
