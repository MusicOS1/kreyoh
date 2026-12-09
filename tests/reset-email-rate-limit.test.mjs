import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("recovery distinguishes throttling without bypassing provider protections",()=>{
 assert.match(read("app/forgot-password/actions.ts"),/if\(reason==="rate_limited"\)redirect\("\/forgot-password\?rate=1"\)/);
 assert.match(read("app/forgot-password/page.tsx"),/Too many reset requests/);
 assert.match(read("components/ResetSubmitButton.tsx"),/disabled=\{pending\|\|seconds>0\}/);
});
