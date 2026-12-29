import {test} from "node:test";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import ts from "typescript";
const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("one public creator route is used by discovery, fan links and Billboard",()=>{
 const directory=source("components/ArtistDiscovery.tsx"),listener=source("components/ListenerExperience.tsx"),profile=source("app/creators/[userId]/page.tsx");
 assert.match(directory,/href="\/creators\/"\+encodeURIComponent/);
 assert.doesNotMatch(directory,/setSelected|MixtapeArtistStage|Open full profile|fm-artist-detail/);
 assert.match(listener,/router\.push\('\/creators\/'\+encodeURIComponent/);
 assert.match(listener,/verifiedArtistForRelease\(release\)!\.id/);
 assert.match(profile,/redirect\("\/creators\/"\+encodeURIComponent/);
 assert.match(profile,/epk-section-tabs/);
 assert.match(source("components/BillboardChart.tsx"),/href=\{releaseArtistHref\(r\.id,r\.artistProfileHref\)\}/);
 assert.match(source("app/billboard/[releaseId]/page.tsx"),/href=\{primary\.href\}/);
});
test("unlinked catalogue tracks are playable but never shown as a second profile",()=>{
 const directory=source("components/ArtistDiscovery.tsx");
 assert.match(directory,/releaseHasArtist\(release,artist\.id,artist\.name\)/);
 assert.match(directory,/Unlinked catalogue releases/);
 assert.match(directory,/onPlay\(release,tracks\)/);
 assert.doesNotMatch(directory,/catalogueOnly|onFollow\(/);
});
test("public creator mapping retains verified role, visibility and release attribution",()=>{
 const model=source("lib/musicArtists.ts");
 assert.match(model,/eq\("profile_visibility","public"\)/);
 assert.match(model,/eq\("account_status","active"\)/);
 assert.match(model,/if\(!includePublicCreators\)query=query\.contains\("creator_types",\["Artist"\]\)/);
 assert.match(source("components/ListenerExperience.tsx"),/artist\.roles\.includes\('Artist'\)\|\|releases\.some/);
 for(const p of ["app/fan/page.tsx","components/ecosystem/PublicMusicPage.tsx"])assert.match(source(p),/publicMusicArtists\(true\)/);
 const links=source("lib/publicReleaseProfiles.ts");
 assert.match(links,/eq\("credit_verified",true\)/);
 assert.match(links,/releaseHasArtist\(release,main\.id,main\.name\)/);
});
test("updated profile and discovery modules parse",()=>{
 for(const path of ["components/ArtistDiscovery.tsx","components/ListenerExperience.tsx","lib/musicArtists.ts","lib/publicReleaseProfiles.ts","app/creators/[userId]/page.tsx","app/billboard/[releaseId]/page.tsx","app/billboard/page.tsx"]){
  const file=ts.createSourceFile(path,source(path),ts.ScriptTarget.Latest,true,path.endsWith(".tsx")?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  assert.equal(file.parseDiagnostics.length,0,path);
 }
});
