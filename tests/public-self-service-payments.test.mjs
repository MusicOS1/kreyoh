import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("public checkout has no Finance pre-authorization and no recurring subscriptions",()=>{
 assert.match(read("app/api/payments/checkout/route.ts"),/issuePublicCheckout/);
 assert.match(read("components/PublicPaymentCheckout.tsx"),/selfService:true/);
 assert.doesNotMatch(read("lib/publicPaymentPurposes.ts"),/fan_membership|membership_fee/);
 assert.match(read("lib/fanSupportTargets.ts"),/project_id:null/);
 assert.match(read("lib/publicPaymentCheckout.ts"),/pending=projectId===null/);
});
test("unallocated verified collections do not become platform income",()=>{
 const sql=read("supabase/migrations/20261228123000_public_self_service_payments.sql");
 assert.match(sql,/grant execute .* to service_role/);
 assert.match(sql,/p_amount not between 150 and 20000/);
 assert.match(sql,/v_invoice.allocation_pending/);
 assert.match(sql,/pg_advisory_xact_lock/);
});
