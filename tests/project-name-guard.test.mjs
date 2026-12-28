import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const source=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
function load(path,dependencies={}){
 const code=ts.transpileModule(source(path),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};new Function("require","module","exports",code)(key=>dependencies[key]||{},mod,mod.exports);return mod.exports;
}
const names=load("lib/projectNames.ts");
test("project names normalize case and repeated whitespace without prohibiting singles",()=>{
 assert.equal(names.projectNameKey("  COBALT    SS  "),"cobalt ss");
 assert.equal(names.projectNameKey("Cobalt ss"),"cobalt ss");
 assert.notEqual(names.projectNameKey("Cobalt SS II"),"cobalt ss");
 assert.equal(names.normalizeProjectName("Single title"),"Single title");
});
test("duplicate creation returns a friendly error with no extra memberships or cookie writes",async()=>{
 const tables=[],redirects=[];
 const q={insert(){return q},select(){return q},single:async()=>({data:null,error:{code:"23505",message:"You already have a project with this name. Open the existing project instead."}})};
 const actions=load("app/projects/actions.ts",{"next/navigation":{redirect(url){redirects.push(url);throw Error("redirect")}},"../../lib/workspace":{getWorkspace:async()=>({user:{id:"owner"},admin:{from(table){tables.push(table);return q}}})},"../../lib/projectNames":names});
 const fd=new FormData();fd.set("name","   Cobalt   SS   ");fd.set("project_type","Single");
 await assert.rejects(actions.createProject(fd),/redirect/);
 assert.deepEqual(tables,["projects"]);assert.match(decodeURIComponent(redirects[0]),/already have a project with this name/);
});
test("archived projects stay out of workspace and public join requests; removals do not delete data",()=>{
 assert.match(source("lib/workspace.ts"),/project.status!=="archived"/);
 assert.ok(source("app/projects/actions.ts").includes('.neq("status","archived")'));
 assert.ok(source("app/projects/page.tsx").includes('<CreateProjectSubmit/>'));
 const a=source("app/admin/(control)/projectManagementActions.ts").split("export async function setManagedProjectArchived")[1];
 assert.ok(a.includes('requireControlRoomPermission("projects")'));assert.ok(a.includes('project_archived'));assert.ok(!a.includes('.delete('));
 assert.ok(source("app/admin/(control)/projects/page.tsx").includes("Duplicate names"));
});
