import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const mod={exports:{}};
new Function("module","exports",ts.transpileModule(read("lib/billboardArtists.ts"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod,mod.exports);
const {rankBillboardArtists}=mod.exports;
const r=(id,artist_name,plays,votes=0)=>({id,artist_name,title:id,plays,votes,has_cover:false});
test("artist chart aggregates verified performer, not uploader; credited names remain distinct",()=>{
 const releases=[r("a","Artist A",10,3),r("b","Artist A",12,1),r("c","Artist B",15,2)];
 const identity={id:"verified",name:"Artist A",href:"/creators/artist-a",image:"https://example.test/a.jpg"};
 const rows=rankBillboardArtists(releases,new Map([["a",identity],["b",identity]]));
 assert.equal(rows.length,2);assert.equal(rows[0].name,"Artist A");assert.equal(rows[0].plays,22);assert.equal(rows[0].votes,4);assert.equal(rows[0].tracks,2);assert.equal(rows[0].image,identity.image);
 assert.equal(rows[1].name,"Artist B");assert.equal(rows[1].href,undefined);
});
test("normalized unlinked credits are grouped without claiming a profile; unknown plays are not fabricated",()=>{
 const rows=rankBillboardArtists([r("1","Nastie Nastie",null,3),r("2"," nastie   nastie ",2,4),r("3","Another artist",12,1)],new Map());
 assert.equal(rows.length,2);assert.equal(rows[0].votes,7);assert.equal(rows[0].plays,null);assert.equal(rows[1].plays,null);
 assert.equal(rows[0].href,undefined);
});
test("ties use weekly votes, then deterministic credit order",()=>{
 assert.deepEqual(rankBillboardArtists([r("a","Zulu",3,2),r("b","Aqua",3,2),r("c","Beta",3,4)],new Map()).map(a=>a.name),["Beta","Aqua","Zulu"]);
});
test("both charts use real data and retain original fan actions and queue",()=>{
 const page=read("app/billboard/page.tsx"),track=read("components/BillboardChart.tsx"),artist=read("components/ArtistBillboard.tsx");
 assert.match(page,/loadBillboardArtists\(releases\)/);assert.match(page,/BillboardRecords artists=\{artists\} releases=\{releases\}/);assert.match(page,/tab:"tracks"/);
 for(const action of ["VoteButton","BillboardLike","ShareRelease","song-comments","useListening"])assert.ok(track.includes(action));
 assert.match(artist,/Official historical positions, peak ranks and weeks at No. 1 are not available yet/);
});
test("public artist navigation keeps verified profile links and resolves other credits server-side",()=>{
 const mod={exports:{}};
 new Function("module","exports",ts.transpileModule(read("lib/artistNavigation.ts"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod,mod.exports);
 const {artistCreditHref,releaseArtistHref}=mod.exports;
 assert.equal(releaseArtistHref("song","/creators/kish254"),"/creators/kish254");
 assert.equal(releaseArtistHref("song","//evil.test"),"/artist-for-release/song");
 assert.equal(releaseArtistHref("song"),"/artist-for-release/song");
 assert.equal(artistCreditHref("Kish & Co"),"/creators?q=Kish%20%26%20Co");
 const route=read("app/artist-for-release/[id]/page.tsx");
 assert.match(route,/from\("music_weekly_chart"\)/);assert.match(route,/publicReleaseProfiles\(\[release\]\)/);
 assert.match(read("components/TrackPlaylist.tsx"),/releaseArtistHref\(selected.id,selected.artistProfileHref\)/);
 assert.match(read("components/ArtistBillboard.tsx"),/<Link className="fc-artist-row fc-artist-row-link"/);
 assert.match(read("app/billboard/billboard.css"),/fc-chart-cover>img\{position:absolute;inset:0/);
});
