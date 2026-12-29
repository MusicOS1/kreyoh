import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('artist sees all authorised projects, while tracks remain scoped to current',()=>{
 const home=read('components/ecosystem/ArtistHomePremium.tsx');
 const dash=read('lib/workspaceDashboard.ts');
 const nav=read('components/ProjectTracksNavigator.tsx');
 const action=read('app/projects/actions.ts');
 assert.match(home,/workspace\.activeProjects\.filter\(Boolean\)/);
 assert.match(home,/projectLink\(p.id,"\/production"\)/);
 assert.match(dash,/availableProjects:.*permittedIds.includes/);
 assert.match(nav,/action=\{selectProject\}/);
 assert.match(nav,/overviewPeriod\?`\/workspaces\/artist\?period=\$\{overviewPeriod\}`:"\/tracks"/);
 assert.match(action,/activeProjects\.some\(\(project:any\)=>project\.id===projectId\)/);
 const workspace=read('lib/workspace.ts');
 assert.match(workspace,/from\("project_members"\)[\s\S]*?\.eq\("user_id", user\.id\)[\s\S]*?\.eq\("status", "active"\)/);
 assert.match(workspace,/activeProjects = activeMemberships\.map/);
 assert.match(workspace,/activeMemberships = .*membershipRows.*\.filter/);
 assert.match(dash,/const projectIds = selectedId && permittedIds.includes\(selectedId\)/);
});
test('project player persists independently and no other project audio is queried',()=>{
 const tracks=read('app/tracks/page.tsx');
 assert.match(tracks,/\.eq\("project_id", project\.id\)/);
 assert.match(tracks,/fackts-project-player:/);
 assert.match(tracks,/id="project-player"/);
 assert.match(tracks,/id="project-tracks"/);
 assert.match(tracks,/No playable recordings in \{project\.name\} yet/);
 assert.match(tracks,/tracksError\|\|assetsResult.error/);
});
test('visible artist navigation exposes Tracks on phone and workspace',()=>{
 assert.match(read('components/ecosystem/EcosystemFrame.tsx'),/label: 'Tracks', href: '\/tracks#project-player'/);
 assert.match(read('lib/workspaceExperience.ts'),/\['My project tracks', '\/tracks#project-player'\]/);
 assert.match(read('components/ecosystem/ArtistHeroGallery.tsx'),/Open tracks & player/);
});
test('modified TypeScript and TSX parse',()=>{
 for(const path of ["lib/workspaceDashboard.ts","components/ecosystem/WorkspaceDashboard.tsx","components/ecosystem/ArtistHomePremium.tsx","components/ecosystem/ArtistHeroGallery.tsx","components/ecosystem/EcosystemShell.tsx","components/ecosystem/EcosystemFrame.tsx","lib/workspaceExperience.ts","app/tracks/page.tsx","components/MusicQueue.tsx","components/ProjectTracksNavigator.tsx"]){
 const ast=ts.createSourceFile(path,read(path),ts.ScriptTarget.Latest,true,path.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
 assert.deepEqual(ast.parseDiagnostics,[],path);
 }
});

test('project switching rejects unauthorised projects before changing context',async()=>{
 const code=ts.transpileModule(read('app/projects/actions.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const writes=[],destinations=[],exports={};
 new Function('require','exports',code)(name=>name==='next/headers'?{cookies:async()=>({set:(...args)=>writes.push(args)})}:name==='next/navigation'?{redirect:path=>{destinations.push(path);}}:name==='../../lib/workspace'?{getWorkspace:async()=>({activeProjects:[{id:'allowed'}]})}:name==='../../lib/navigation'?{safeNext:()=>'/workspaces/artist'}:name==='next/cache'?{revalidatePath:()=>{throw Error('Unexpected full invalidation')}}:{},exports);
 const denied=new FormData();denied.set('project_id','not-allowed');
 await assert.rejects(exports.selectProject(denied),/do not have access/);assert.equal(writes.length,0);
 const allowed=new FormData();allowed.set('project_id','allowed');await exports.selectProject(allowed);
 assert.equal(writes.length,1);assert.equal(writes[0][0],'fackts_project_id');assert.equal(writes[0][1],'allowed');assert.deepEqual(destinations,['/workspaces/artist']);
});
