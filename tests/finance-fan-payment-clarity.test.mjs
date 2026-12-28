import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("Finance distinguishes uncreated operating ledgers from empty bank balances",()=>{
 const accounts=read("app/finance-office/(portal)/accounts/page.tsx");
 const book=read("app/admin/(control)/finance/books/[slug]/page.tsx");
 assert.match(accounts,/Setup pending/);
 assert.match(accounts,/This does not mean the organisation has no money/);
 assert.match(book,/This does not mean the organisation has no money/);
 assert.doesNotMatch(accounts,/>Not activated</);
});
test("Third Culture members render complete mobile cards and clear missing record wording",()=>{
 const members=read("app/finance-office/(portal)/members/page.tsx");
 const css=read("app/finance-office/financeUi.module.css");
 assert.match(members,/mobileMemberList/);
 assert.match(members,/mobileMemberCard/);
 assert.match(members,/Record missing/);
 assert.match(members,/not an unpaid bill or a blocked login/);
 assert.match(css,/@media\(max-width:740px\)/);
 assert.match(css,/\.memberDesktopTable\{display:none\}/);
 assert.match(css,/overflow-wrap:anywhere/);
 assert.match(members,/href=\{"\/finance-office\/members\/"\+m.userId\}/);
});
test("Public fan support uses server-verified targets without per-payment Finance approval",()=>{
 const nav=read("components/FinancePortalShell.tsx");
 const financial=read("app/finance-office/(portal)/fan-payments/page.tsx");
 const point=read("components/FanPaymentPoint.tsx");
 const checkout=read("app/api/payments/checkout/route.ts");
 assert.match(nav,/Fan payments/);
 assert.match(financial,/requireControlRoomPermission/);
 assert.match(financial,/configureSupportTarget/);
 assert.match(point,/getSupportTarget/);
 assert.match(point,/FanSupportCheckout/);
 assert.match(checkout,/validPaymentAmount/);
 assert.match(checkout,/issuePublicCheckout/);
 assert.match(read("lib/publicPaymentCheckout.ts"),/target.project_id/);
 assert.match(read("lib/fanSupportTargets.ts"),/PUBLIC_SUPPORT_TERMS/);
 assert.match(read("app/creators/[userId]/page.tsx"),/<FanPaymentPoint artistName=\{name\} targetId=\{profile.id\}/);
 assert.match(read("app/billboard/[releaseId]/page.tsx"),/fan-support\?release=/);
 assert.match(read("app/fan-support/page.tsx"),/kind="release" targetId=\{release\}/);
});
test("All new TS/TSX files parse cleanly",()=>{
 for(const p of ["app/finance-office/(portal)/fan-payments/page.tsx","app/fan-support/page.tsx",
  "components/FanPaymentPoint.tsx","components/FinancePortalShell.tsx",
  "app/finance-office/(portal)/members/page.tsx","app/creators/[userId]/page.tsx",
  "app/billboard/[releaseId]/page.tsx","app/finance-office/(portal)/accounts/page.tsx"]){
  const ast=ts.createSourceFile(p,read(p),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  assert.equal(ast.parseDiagnostics.length,0,p+": "+ast.parseDiagnostics.map(d=>d.messageText).join(";"));
 }
});
