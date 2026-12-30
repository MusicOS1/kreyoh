import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const player=readFileSync("components/TrackPlaylist.tsx","utf8");
const page=readFileSync("app/billboard/[releaseId]/page.tsx","utf8");
const css=readFileSync("app/billboard/billboard.css","utf8");
test("public now playing title uses the release route, while private tracks remain plain text",()=>{
  assert.equal((player.match(/systemMediaControls\?<Link className="player-song-link" prefetch=\{false\} href=\{releasePath\(selected\)\}/g)||[]).length,2);
});
test("release cover is a page-level backdrop with a dark fallback",()=>{
  assert.match(page,/<div className="fm-song-page">\{r\.has_cover&&<div className="fm-song-page-background"/);
  assert.match(page,/<header className="billboard-hero fm-song-hero">/);
  assert.doesNotMatch(page,/className="fm-billboard-hero-art"/);
  assert.match(css,/\.fm-song-page\{[^}]*background:#0b0b0b/);
  assert.match(css,/\.fm-song-page-background\{position:fixed;inset:0/);
  assert.match(css,/\.fm-song-page-background img\{[^}]*object-fit:cover/);
});
