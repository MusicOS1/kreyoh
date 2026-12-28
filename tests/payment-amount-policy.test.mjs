import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const text=ts.transpileModule(read("lib/paymentAmount.ts"),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {validPaymentAmount}=await import("data:text/javascript;base64,"+Buffer.from(text).toString("base64"));
test("KES boundaries, no fractions or untrusted input",()=>{
 for(const v of [150,151,1000,20000])assert.equal(validPaymentAmount(v),true);
 for(const v of [0,149,20001,150.5,Infinity,NaN,"150",null])assert.equal(validPaymentAmount(v),false);
});
test("new invoices and checkout share server validation",()=>{
 assert.match(read("lib/paymentInvoiceCreation.ts"),/validPaymentAmount\(amount\)/);
 assert.match(read("app/api/payments/checkout/route.ts"),/validPaymentAmount\(invoice.amount_kes\)/);
 assert.match(read("app/api/payments/checkout/route.ts"),/validPaymentAmount\(input.amountKes\)/);
});
