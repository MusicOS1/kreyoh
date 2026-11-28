import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("primary booking dropdown uses registered artist directory",()=>{
 const page=read("app/studio-sessions/page.tsx");
 assert.match(page,/studioArtistOptions\(admin,memberOptions\)/);
 assert.ok(page.indexOf("options={artistOptions}")<page.indexOf("session-booking-optional"));
});
test("participants are validated separately from project roles",()=>{
 for(const path of ["app/studio-sessions/actions.ts","app/admin/(control)/studio-sessions/actions.ts"]){
  const source=read(path);
  assert.match(source,/await validateStudioInvitees\(/);
  assert.match(source,/await notifyStudioInvitees\(/);
  assert.match(source,/parseStudioTime\(/);
  assert.doesNotMatch(source,/from\(["']project_members["']\)\.insert/);
 }
 const helper=read("lib/studioInvitations.ts");
 assert.match(helper,/contains\("creator_types",\["Artist"\]\)/);
 assert.match(helper,/project_id:member\?opts.projectId:null/);
});
test("external share does not contain a private project link",()=>{
 const source=read("components/ShareStudioInvitation.tsx");
 assert.match(source,/https:\/\/wa\.me/);
 assert.match(source,/mailto:/);
 assert.doesNotMatch(source,/projectId|trackId/);
});
