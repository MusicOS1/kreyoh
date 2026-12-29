import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const code=ts.transpileModule(read('lib/releaseLikes.ts'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {optimisticLike,confirmedLike}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
test('a fifth like appears immediately, then reconciles with the authoritative count without double-incrementing',()=>{
 const before={liked:false,count:4,pending:false,error:''};
 const pending=optimisticLike(before);
 assert.equal(pending.count,5);assert.equal(pending.liked,true);
 const confirmed=confirmedLike(pending,{selected:true,count:5});
 assert.equal(confirmed.count,5);assert.equal(confirmed.pending,false);
 const unlike=optimisticLike(confirmed);
 assert.equal(unlike.count,4);assert.equal(unlike.liked,false);
 assert.equal(confirmedLike(unlike,{selected:false,count:4}).count,4);
});
test('all like surfaces share one provider and one canonical mutation',()=>{
 for(const path of ['components/TrackPlaylist.tsx','components/ReleaseControls.tsx','components/streaming/StreamTrackRow.tsx','components/ReleaseAudienceActions.tsx'])assert.match(read(path),/useReleaseLike\(/);
 const provider=read('components/ReleaseLikesProvider.tsx');
 assert.match(provider,/billboardInteraction\(\{action:"like"/);
 assert.match(provider,/locks.current.has\(key\)/);
 assert.match(provider,/confirmedLike\(next,result\)/);
 assert.match(provider,/put\(id,\{\.\.\.previous,pending:false/);
 assert.match(read('components/ListeningProvider.tsx'),/<ReleaseLikesProvider>\{children\}/);
 const route=read('app/api/billboard/engagement/route.ts');
 assert.match(route,/music_release_likes/);
 assert.match(route,/fan_music_library/);
 assert.match(route,/select\("votes,likes"\)/);
});
test('artist background comes from the chosen profile photo, not gallery art',()=>{
 const page=read('app/creators/[userId]/page.tsx');
 assert.match(page,/const portrait=imageUrl\(profile.avatar_url\)\|\|imageUrl\(profile.hero_image_url\)/);
 assert.match(page,/epk-page-background" aria-hidden="true"/);
 assert.doesNotMatch(page,/key:"support",label:"Support"/);
 assert.match(page,/supportHref=\{tabHref\("support"\)/);
});

test('artist biography and picks have a roomy desktop gutter and stack on narrow screens',()=>{
 const page=read('app/creators/[userId]/page.tsx');
 assert.match(page,/#artist-story\{display:grid!important;grid-template-columns:minmax\(0,1\.12fr\) minmax\(0,\.88fr\)!important;gap:clamp\(36px,5vw,76px\)!important/);
 assert.match(page,/@media\(max-width:820px\)\{\s*\.artist-epk #artist-story\{grid-template-columns:minmax\(0,1fr\)!important;gap:30px!important/);
 assert.match(page,/#artist-story>article\{[^}]*backdrop-filter:none!important/);
});
