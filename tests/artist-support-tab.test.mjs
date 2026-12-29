import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("artist support has one hero entry and a separate payment view",()=>{
 const profile=read("app/creators/[userId]/page.tsx");
 assert.doesNotMatch(profile,/key:"support",label:"Support"/);
 assert.match(profile,/activeTab==="support"[^\n]+<FanPaymentPoint/);
 assert.doesNotMatch(profile,/activeTab==="music"[^\n]+<FanPaymentPoint/);
 assert.match(profile,/supportHref=\{tabHref\("support"\)\+"#artist-support"\}/);
 assert.match(read("components/ReleaseAudienceActions.tsx"),/href=\{supportHref\}[^>]*>Support</);
});
test("payment consent stays compact and explicit",()=>{
 const form=read("components/FanSupportCheckout.tsx"),css=read("app/payments/payments.module.css");
 assert.match(form,/name="agreed" value="yes" required/);
 assert.match(form,/<details className=\{styles.termsDetails\}/);
 assert.match(form,/agreed:fd.get\("agreed"\)==="yes"/);
 assert.match(css,/\.form \.consent input\[type="checkbox"\].*width:16px;height:16px/);
});
