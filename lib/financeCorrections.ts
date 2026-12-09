import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
const read=(fd:FormData,k:string)=>String(fd.get(k)||"").trim();
const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function reason(fd:FormData){const value=read(fd,"reason");if(value.length<5||value.length>500)throw new Error("Record a correction reason (5–500 characters).");return value;}
export async function editFinanceAccount(admin:SupabaseClient,actor:string,projectId:string,fd:FormData){
 const id=read(fd,"account_id"),code=read(fd,"member_code"),allocated=Number(read(fd,"allocated_amount")),note=read(fd,"allocation_note"),why=reason(fd);
 if(!uuid.test(id)||!uuid.test(projectId)||!code||code.length>60||!Number.isFinite(allocated)||allocated<0||allocated>10000000||Math.abs(allocated*100-Math.round(allocated*100))>0.001||note.length>500)throw new Error("Check account code, allocation and note.");
 const {data:before,error}=await admin.from("project_membership_accounts").select("id,member_code,allocated_amount,allocation_note,needs_reconciliation,updated_at").eq("project_id",projectId).eq("id",id).maybeSingle();
 if(error||!before)throw new Error("Member account not found.");
 const update={member_code:code,allocated_amount:allocated,allocation_note:note||null,needs_reconciliation:read(fd,"needs_reconciliation")==="yes",updated_at:new Date().toISOString()};
 const saved=await admin.from("project_membership_accounts").update(update).eq("id",id).eq("project_id",projectId).eq("updated_at",before.updated_at).select("id").maybeSingle();
 if(saved.error||!saved.data)throw new Error("Account could not be saved. Refresh before retrying.");
 await admin.from("platform_events").insert({user_id:actor,project_id:projectId,event_name:"finance_account_edited",category:"finance",entity_type:"membership_account",entity_id:id,metadata:{reason:why,before,after:update}});
}
export async function correctFinanceTransaction(admin:SupabaseClient,actor:string,projectId:string,fd:FormData){
 const id=read(fd,"transaction_id"),source=read(fd,"source"),op=read(fd,"operation"),why=reason(fd);
 if(!uuid.test(projectId)||!uuid.test(id))throw new Error("Invalid transaction.");
 if(op==="reclassify"){
  if(source!=="revenue"||!uuid.test(read(fd,"account_id"))||!/^\d{4}-(0[1-9]|1[0-2])$/.test(read(fd,"payment_period"))||read(fd,"proof_checked")!=="yes")throw new Error("Choose a member, month and confirm the receipt.");
  const {error}=await admin.rpc("finance_reclassify_membership",{p_actor:actor,p_project:projectId,p_revenue:id,p_account:read(fd,"account_id"),p_period:read(fd,"payment_period")+"-01",p_reference:read(fd,"payment_reference"),p_method:read(fd,"payment_method"),p_reason:why});
  if(error)throw new Error(error.message);return;
 }
 if(op!=="reverse"||read(fd,"proof_checked")!=="yes")throw new Error("Confirm the duplicate before reversing.");
 if(source==="membership"){
  const receipt=await admin.from("project_payment_receipts").select("id").eq("membership_transaction_id",id).maybeSingle();
  if(receipt.error||receipt.data)throw new Error("Provider-verified receipt requires settlement reconciliation.");
  const changed=await admin.from("project_membership_transactions").update({status:"reversed",reversal_reason:why,reversed_by:actor,reversed_at:new Date().toISOString()}).eq("id",id).eq("project_id",projectId).eq("status","posted").select("id").maybeSingle();
  if(changed.error||!changed.data)throw new Error("Transaction was already changed or is outside this project.");
 }else if(source==="revenue"){
  const receipt=await admin.from("project_payment_receipts").select("id").eq("revenue_record_id",id).maybeSingle();
  if(receipt.error||receipt.data)throw new Error("Provider-verified receipt requires settlement reconciliation.");
  const row=await admin.from("revenue_records").select("id,notes,payment_status").eq("id",id).eq("project_id",projectId).maybeSingle();
  if(row.error||!row.data||row.data.payment_status==="cancelled")throw new Error("Income record not available.");
  const changed=await admin.from("revenue_records").update({payment_status:"cancelled",notes:[row.data.notes,"Duplicate reversal: "+why].filter(Boolean).join("\n"),updated_at:new Date().toISOString()}).eq("id",id).eq("project_id",projectId).eq("payment_status",row.data.payment_status).select("id").maybeSingle();
  if(changed.error||!changed.data)throw new Error("Income record was already changed.");
 }else throw new Error("Choose a membership or income record.");
 await admin.from("platform_events").insert({user_id:actor,project_id:projectId,event_name:"finance_duplicate_reversed",category:"finance",entity_type:source==="membership"?"membership_transaction":"revenue_record",entity_id:id,metadata:{reason:why}});
}
