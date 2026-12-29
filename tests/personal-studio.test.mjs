import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('personal studio does not load selected-project dashboard or expose a selected project in its shell',()=>{
 assert.match(read('components/ecosystem/WorkspaceDashboard.tsx'),/if\(kind==='artist'\)return <EcosystemShell active=\{kind\} personal>/);
 assert.match(read('components/ecosystem/EcosystemFrame.tsx'),/!personal && projects.length/);
 assert.match(read('app/projects/choose/page.tsx'),/projectLink\(p.id,tool.href\)/);
});
test('wallet is scoped to account, owned releases and verified live receipts',()=>{
 const wallet=read('lib/personalWallet.ts');
 assert.match(wallet,/\.eq\("artist_id",user.id\)/);
 assert.match(wallet,/\.eq\("mode","live"\)/);
 assert.match(wallet,/readSupport\("artist",\[user.id\]\)/);
 assert.match(wallet,/\.eq\("member_user_id",user.id\)/);
 assert.doesNotMatch(wallet,/\.insert\(|\.update\(|\.delete\(/);
 assert.match(read('components/ecosystem/StudioWallet.tsx'),/not a withdrawable balance/);
});
test('new membership writes guarded by exact Third Culture ID',()=>{
 assert.match(read('app/finance/actions.ts'),/project.id!==TUKO_PROJECT_ID/);
 assert.match(read('app/finance/page.tsx'),/if\(!isThirdCulture\|\|params.view==='summary'\)/);
});
test('new studio files parse',()=>{
 for(const path of ['lib/studioNavigation.ts','lib/personalWallet.ts','components/ecosystem/StudioClock.tsx','components/ecosystem/StudioWallet.tsx','app/wallet/page.tsx','app/projects/choose/page.tsx','components/ecosystem/ArtistHomePremium.tsx','components/ecosystem/EcosystemFrame.tsx']){
  const ast=ts.createSourceFile(path,read(path),ts.ScriptTarget.Latest,true,path.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  assert.deepEqual(ast.parseDiagnostics,[],path);
 }
});
