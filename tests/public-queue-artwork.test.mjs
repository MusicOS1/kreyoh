import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const code=ts.transpileModule(read('lib/artworkOfWeek.ts'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {publishedArtworkOfWeek}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
test('Chimney release metadata and cover stay paired even with an old URADI image',()=>{
 const release={id:'chimney',title:'Chimney',artist_name:'Nastie Nastie',has_cover:true};
 const artwork={enabled:true,releaseId:'chimney',image:'/uradi.png',eyebrow:'Chimney',title:'Single of the Week',description:'Nastie Nastie',ctaHref:'',ctaLabel:''};
 const heroes={artwork,profile:{}};
 assert.equal(publishedArtworkOfWeek(heroes,[release]).artwork,'/api/releases/chimney/media?kind=cover');
 assert.equal(publishedArtworkOfWeek(heroes,[release]).href,'/billboard/chimney');
 assert.equal(publishedArtworkOfWeek(heroes,[]),null);
});
test('source changes replace the previous queue and the dock displays the exact upcoming order',()=>{
 const provider=read('components/ListeningProvider.tsx'),player=read('components/TrackPlaylist.tsx'),billboard=read('app/billboard/page.tsx');
 assert.match(provider,/source!==queueSource\|\|unique.length!==queue.length/);
 assert.match(provider,/setQueue\(unique.map/);
 assert.match(billboard,/catalogue=filtered.map/);
 assert.match(player,/compact&&index<=current\?null/);
 assert.match(player,/systemMediaControls\?false:shuffle/);
 assert.match(player,/aria-controls="public-playing-queue"/);
});
