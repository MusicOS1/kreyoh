import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('creator background belongs to the full shell, prioritises profile photos and falls back on image error',()=>{
 const shell=read('components/ecosystem/EcosystemFrame.tsx'),background=read('components/ecosystem/StudioPageBackground.tsx'),css=read('components/ecosystem/EcosystemFrame.module.css');
 assert.match(shell,/creatorBackground && <StudioPageBackground photo=\{identity\?\.avatar \|\| null\}/);
 assert.match(shell,/active !== 'listener' && active !== 'admin'/);
 assert.match(background,/photo!==failedPhoto/);
 assert.match(background,/onError=\{\(\)=>setFailedPhoto\(photo\)\}/);
 assert.match(css,/\.creatorScene\{position:fixed;inset:0;z-index:-1/);
 assert.doesNotMatch(background,/animation|setInterval|setTimeout/);
 assert.doesNotMatch(read('components/ecosystem/ArtistHomePremium.tsx'),/studioBackdrop/);
 for(const file of ['creator-background.webp','creator-background-mobile.webp'])assert.ok(existsSync(new URL('../public/images/'+file,import.meta.url)));
});
