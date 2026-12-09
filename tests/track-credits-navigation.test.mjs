import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("credits editor lives in selected split proposal and direct credits link targets it",()=>{
 assert.match(read("app/splits/page.tsx"),/<TrackRightsPanel/);
 assert.match(read("components/TrackRightsPanel.tsx"),/<TrackCreditsEditor/);
 assert.match(read("components/SplitPanel.tsx"),/href="#credits"/);
 assert.match(read("components/TrackCreditsEditor.tsx"),/id="credits"/);
 assert.match(read("app/track-records/[trackId]/page.tsx"),/\/splits\?track=\$\{trackId\}#credits/);
});
test("saving credits uses background interaction rather than navigation",()=>{
 const source=read("components/TrackCreditsEditor.tsx");
 assert.match(source,/event\.preventDefault\(\)/);
 assert.match(source,/\(source==="member"\?"trackCredit":"externalTrackCredit",data\)/);
 assert.match(read("app/api/interactions/[action]/route.ts"),/trackCredit: saveTrackCredit/);
});
test("credit mutations require project scope and do not overwrite allocations",()=>{
 const source=read("app/splits/actions.ts").split("export async function saveTrackCredit")[1];
 assert.match(source,/project\.id!==projectId/);
 assert.match(source,/hasAnyRole\(roles,creditManageRoles\)/);
 assert.match(source,/\.eq\("id",creditId\)\.eq\("track_id",trackId\)/);
 assert.doesNotMatch(source,/from\("track_splits"\)|\.delete\(/);
 assert.match(source,/approved:false/);
});
