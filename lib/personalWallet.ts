import "server-only";
import {getWorkspace} from "./workspace";
import {readAllRows} from "./recordReads";
import {TUKO_PROJECT_ID} from "./financeBackoffice";
// Only settled live receipts addressed to this account or its releases are included.
// Gross support collected is not a payable balance or an allocation.
export async function loadPersonalWallet(){
 const {admin,user,activeProjects}=await getWorkspace();
 const owned=await readAllRows(()=>admin.from("music_releases").select("id").eq("artist_id",user.id).order("id"));
 const hasMembership=activeProjects.some((p:any)=>p?.id===TUKO_PROJECT_ID);
 const readSupport=(kind:string,ids:string[])=>readAllRows(()=>admin.from("project_payment_receipts")
  .select("id,amount_kes,verified_at,project_payment_invoices!inner(support_kind,support_target_id,description,purpose)")
  .eq("mode","live").eq("project_payment_invoices.support_kind",kind)
  .eq("project_payment_invoices.purpose",kind+"_support").in("project_payment_invoices.support_target_id",ids).order("id"));
 const ids=(owned.data||[]).map(row=>String(row.id)),batches:string[][]=[];
 for(let i=0;i<ids.length;i+=50)batches.push(ids.slice(i,i+50));
 const [artist,releases,member]=await Promise.all([
  readSupport("artist",[user.id]),
  Promise.all(batches.map(ids=>readSupport("release",ids))),
  hasMembership?readAllRows(()=>admin.from("project_membership_transactions").select("id,amount,transaction_date,payment_period").eq("project_id",TUKO_PROJECT_ID).eq("member_user_id",user.id).eq("status","posted").eq("currency","KES").order("id")):Promise.resolve({data:[],error:null})
 ]);
 const supportError=Boolean(owned.error||artist.error||releases.some(r=>r.error));
 const receipts=supportError?[]:[...(artist.data||[]),...releases.flatMap(r=>r.data||[])];
 const supportRows=receipts.map(row=>{
  const invoice=Array.isArray(row.project_payment_invoices)?row.project_payment_invoices[0]:row.project_payment_invoices;
  return {id:String(row.id),title:invoice?.support_kind==="release"?"Release support":"Artist support",amount:Number(row.amount_kes),date:String(row.verified_at)};
 }).sort((a,b)=>b.date.localeCompare(a.date));
 return {support:supportError?null:supportRows.reduce((s,r)=>s+r.amount,0),supportRows,hasMembership,
  membership:member.error?null:(member.data||[]).reduce((s,r)=>s+Number(r.amount),0)};
}
