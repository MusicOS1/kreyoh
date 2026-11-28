export default function FinanceAccountEditForm({action,account,projectId,enabled=true}:{action:(fd:FormData)=>void|Promise<void>;account:any;projectId:string;enabled?:boolean}){
 return <details><summary>Edit account</summary><form action={action} className="operations-form" style={{display:"grid",gap:10}}>
 <input type="hidden" name="project_id" value={projectId}/><input type="hidden" name="account_id" value={account.id}/>
 <label>Member code<input name="member_code" required maxLength={60} defaultValue={account.member_code||""} disabled={!enabled}/></label>
 <label>Historic allocation (KES)<input name="allocated_amount" type="number" min={0} max={10000000} step="0.01" defaultValue={account.allocated_amount||0} required disabled={!enabled}/></label>
 <label>Account notes<textarea name="allocation_note" maxLength={500} defaultValue={account.allocation_note||""} disabled={!enabled}/></label>
 <label><input type="checkbox" name="needs_reconciliation" value="yes" defaultChecked={Boolean(account.needs_reconciliation)} disabled={!enabled}/> Needs reconciliation</label>
 <label>Reason for change<input name="reason" required minLength={5} maxLength={500} disabled={!enabled}/></label>
 <p>Editing the account does not change payments, ownership or the standard membership fee.</p><button disabled={!enabled}>Save account</button></form></details>;
}
