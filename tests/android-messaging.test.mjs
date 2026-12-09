import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(path,'utf8');
test('native push has permission and non-exported receiver',()=>{
 const xml=read('android/app/src/main/AndroidManifest.xml');
 assert.match(xml,/POST_NOTIFICATIONS/);assert.match(xml,/MusicMessagingService" android:exported="false"/);
 const service=read('android/app/src/main/java/ke/co/facktsafrica/music/MusicMessagingService.java');
 assert.match(service,/PushRegistration.validPath/);assert.match(service,/PushRegistration.foreground/);assert.match(service,/FLAG_IMMUTABLE/);
});
test('push is server-only, generic and scoped to authenticated device owner',()=>{
 const sender=read('lib/androidPush.ts'),register=read('app/api/android-push/register/route.ts'),schema=read('supabase/push-notifications-schema.sql');
 assert.match(sender,/import 'server-only'/);assert.match(sender,/data:\{recipient:input.recipient,eventId:input.eventId,path\}/);
 assert.match(register,/auth.getUser/);assert.match(register,/auth.getClaims/);assert.match(register,/user_id:user.id/);
 assert.match(schema,/enable row level security/g);assert.match(schema,/revoke all on public.android_push_devices from public,anon,authenticated/);
 assert.match(read('app/auth/signout/route.ts'),/eq\('session_id',sessionId\)/);
});
test('public APK stays unchanged until a tested signed release',()=>{
 assert.match(read('android/app/build.gradle'),/versionCode 3/);
 assert.match(read('lib/androidDownload.ts'),/ANDROID_PUBLISHED_VERSION = 2/);
});
