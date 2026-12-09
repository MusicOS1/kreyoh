import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("Third Culture membership is explicit but reuses membership settlement",()=>{
 const catalog=read("lib/paymentPurposeCatalog.ts");
 assert.match(catalog,/id==="membership_fee"&&projectId===TUKO_PROJECT_ID\)return "Third Culture Membership"/);
 assert.match(read("components/PaymentInvoiceForm.tsx"),/paymentPurposeLabel\(p.id,project\)/);
 assert.match(read("lib/paymentInvoiceCreation.ts"),/\.eq\("project_id",projectId\)\.eq\("status","active"\)/);
 assert.match(read("app/payments/pay/[token]/page.tsx"),/paymentPurposeLabel\(invoice.purpose,invoice.project_id\)/);
});
