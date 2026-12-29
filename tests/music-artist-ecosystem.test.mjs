import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";

const read=(name)=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
const sourceFiles=[
 "components/ArtistDiscovery.tsx","components/ListenerExperience.tsx",
 "components/FanMobileTabs.tsx","components/FanShell.tsx","components/ShellLayout.tsx",
 "lib/musicArtists.ts","lib/musicArtistsTypes.ts","lib/releaseArtistMatch.ts","lib/fanHeroConfig.ts",
 "app/fan/page.tsx","app/listen/page.tsx","app/creators/page.tsx",
 "app/creators/[userId]/page.tsx","app/auth/callback/route.ts",
 "app/signup/actions.ts","app/billboard/submit/page.tsx"
];

test("unified artist listening and routes parse as TypeScript/TSX",()=>{
 for(const name of sourceFiles){
  const file=ts.createSourceFile(name,read(name),ts.ScriptTarget.Latest,true,name.endsWith(".tsx")?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  assert.equal(file.parseDiagnostics.length,0,name+": "+file.parseDiagnostics.map(d=>d.messageText).join("; "));
 }
});
test("fans browse canonical artist profiles without leaving the current audio tree",()=>{
 const experience=read("components/ListenerExperience.tsx");
 const discovery=read("components/ArtistDiscovery.tsx");
 assert.match(experience,/tab==="Artists"&&<div className="fs-main-view">\{hero&&<ConfiguredFanHero[\s\S]*?<ArtistDiscovery/);
 assert.match(experience,/onPlay=\{\(r,tracks\)=>play\(r,tracks,r.artist_name\)\}/);
 assert.match(read("components/ListeningProvider.tsx"),/started&&queue\.length>0/);
 assert.match(experience,/router\.push\(\x27\/creators\/\x27\+encodeURIComponent/);
 assert.match(discovery,/onPlay\(release,tracks\)/);
 assert.match(discovery,/Unlinked catalogue releases/);
});
test("only explicitly public artist profiles can be used for rich discovery",()=>{
 const model=read("lib/musicArtists.ts");
 assert.match(model,/eq\("profile_visibility","public"\)/);
 assert.match(model,/eq\("account_status","active"\)/);
 assert.match(model,/contains\("creator_types",\["Artist"\]\)/);
 assert.match(read("app/creators/[userId]/page.tsx"),/chart\(\)/);
 assert.match(read("lib/community.ts"),/music_weekly_chart/);
});
test("fan authentication preserves return locations without taking artists out of workspace",()=>{
 const fan=read("app/fan/page.tsx");
 const login=read("app/login/actions.ts");
 const callback=read("app/auth/callback/route.ts");
 assert.match(fan,/return <FanShell/);
 assert.match(read("components/AppShell.tsx"),/EcosystemShell/);
 assert.match(login,/next==="\u002fhome"&&isFanProfile/);
 assert.match(callback,/next==="\u002fhome"&&isFanProfile/);
});
test("artists have a phone tab and an editable hero location",()=>{
 assert.match(read("components/FanMobileTabs.tsx"),/key:"Artists"/);
 assert.match(read("lib/fanHeroConfig.ts"),/id:"artists"/);
 assert.match(read("components/ShellLayout.tsx"),/Explore artists/);
});

test("release artist identity is not confused with a multi-artist uploader",async()=>{
 const source=read("lib/releaseArtistMatch.ts");
 const transpiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 const {creditedToArtist}=await import("data:text/javascript;base64,"+Buffer.from(transpiled).toString("base64"));
 assert.equal(creditedToArtist("Joe Millz","Joe Millz"),true);
 assert.equal(creditedToArtist("Joe Millz & Artist Two","Joe Millz"),true);
 assert.equal(creditedToArtist("Artist Two","Joe Millz"),false);
 assert.equal(creditedToArtist("Fackts Music","Joe Millz"),false);
 const component=read("components/ListenerExperience.tsx");
 assert.match(component,/verifiedArtistForRelease\(release\)/);
});
