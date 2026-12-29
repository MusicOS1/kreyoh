import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const css=read('components/ecosystem/ArtistHomePremium.module.css');
const home=read('components/ecosystem/ArtistHomePremium.tsx');
test('personal studio retains project artwork, copy and arrow',()=>{
 assert.match(home,/studio\.project/);
 assert.match(home,/p.artwork_url/);
 assert.match(home,/studio\.arrow/);
 assert.match(css,/\.recentRow\{[^}]*grid-template-columns:48px minmax\(0,1fr\) 20px/);
 assert.match(css,/\.recentCopy\{[^}]*min-width:0/);
});
test('recent project music is scoped to selected project and mobile layout',()=>{
 const source=read('lib/workspaceDashboard.ts');
 assert.match(source,/const projectIds = selectedId && permittedIds.includes\(selectedId\) \? \[selectedId\] : \[\]/);
 assert.doesNotMatch(home,/hasCurrentProject/);
 assert.match(home,/Your first project starts here/);
 assert.match(css,/@media\(max-width:850px\).*recentGrid\{grid-template-columns:minmax\(0,1fr\)/);
});
