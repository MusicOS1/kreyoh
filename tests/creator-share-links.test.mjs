import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const load=async p=>import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText).toString('base64'));
const {creatorSlugs}=await load('lib/creatorLinks.ts');
const {creatorShareMetadata}=await load('lib/creatorShareMetadata.ts');
test('old artist IDs get readable handles without overwriting persisted handles',()=>{
 const rows=[{id:'1',stage_name:'Jamez',public_slug:'jamez'},{id:'2',stage_name:'Nastie Nastie'},{id:'3',stage_name:'Nastie Nastie'}];
 const slugs=creatorSlugs(rows);
 assert.equal(slugs.get('1'),'jamez');assert.equal(slugs.get('2'),'nastie-nastie');assert.equal(slugs.get('3'),'nastie-nastie-3');
});
test('artist-specific metadata names the correct artist and profile image',()=>{
 const m=creatorShareMetadata({name:'Nastie Nastie',slug:'nastie-nastie',avatar:'https://example.com/nastie.jpg'});
 assert.equal(m.title.absolute,'Nastie Nastie | FACKTS Music');
 assert.equal(m.openGraph.title,'Nastie Nastie — FACKTS Music');
 assert.equal(m.openGraph.url,'https://music.facktsafrica.co.ke/creators/nastie-nastie');
 assert.equal(m.openGraph.images[0].url,'https://example.com/nastie.jpg');
 const route=read('app/creators/[userId]/page.tsx');
 assert.match(route,/generateMetadata/);
 assert.match(route,/eq\("profile_visibility","public"\).eq\("account_status","active"\)/);
 assert.match(route,/redirect\("\/creators\/"\+encodeURIComponent\(slug\)/);
});
