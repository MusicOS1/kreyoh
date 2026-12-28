import Link from "next/link";
import PaymentLinkCopy from "../../../payments/PaymentLinkCopy";
import {loadFinanceOfficeData,fmtKES,formatDate} from "../../../../lib/financeOfficeData";
import styles from "../../financeUi.module.css";
import {paymentPurposeLabel} from "../../../../lib/paymentPurposeCatalog";
import {createCentralServiceInvoice} from "../../../admin/(control)/finance/actions";
import {createAdminClient} from "../../../../lib/supabase/admin";
import {financeWritesEnabled} from "../../../../lib/financeBackoffice";
import {paymentChoices} from "../../../../lib/paystackPaymentPolicy";
import PaymentInvoiceForm from "../../../../components/PaymentInvoiceForm";
import {financeAccountOptions} from "../../../../lib/financeAccountOptions";
export default async function CentralPayments({searchParams}:{
 searchParams:Promise<{status?:string;created?:string}>}){
 const data=await loadFinanceOfficeData("payments");
 const {status="all",created}=await searchParams;
 const newInvoice=data.invoices.find((i:any)=>i.public_token===created&&i.status==="open");
 const mode=process.env.PAYSTACK_MODE==="live"?"live":"test";
 const selected=["all","open","paid","cancelled","failed"].includes(status)?status:"all";
 const invoices=data.invoices.filter((i:any)=>selected==="all"||i.status===selected);
 const open=data.invoices.filter((i:any)=>i.status==="open").length;
 const paid=data.invoices.filter((i:any)=>i.status==="paid");
 return <main className={styles.root}>
  <header className={styles.head}><div><span className={styles.eyebrow}>FINANCE / PAYMENTS</span><h1>Payment requests & links</h1>
   <p>Public payers can initiate one-time collections themselves. Finance can still issue fixed invoices. Subscriptions are off.</p></div><div className={styles.pills}><Link className={styles.buttonSecondary} href="/pay">Public payment page</Link><Link className={styles.buttonSecondary} href="/finance-office/accounts">Choose a project</Link><Link className={styles.button} href="/finance-office/payment-requests">Create a payment request</Link><Link className={styles.buttonSecondary} href="/finance-office/fan-payments">Fan payment points</Link></div></header>
  <section className={styles.panel}><h2>Create payment link</h2><p>Choose the FACKTS Music business or an artist project. Only provider-approved purposes may collect live money.</p>{newInvoice&&<div role="status" className={styles.note}>Link created. <PaymentLinkCopy token={newInvoice.public_token}/></div>}<PaymentInvoiceForm action={createCentralServiceInvoice} choices={paymentChoices(mode)} projects={data.projects.filter((p:any)=>p.status==="active").map((p:any)=>({id:p.id,name:p.name}))} accounts={await financeAccountOptions(createAdminClient())} enabled={financeWritesEnabled()}/>{!financeWritesEnabled()&&<p>Finance writes are disabled in this environment.</p>}</section>
  <div className={styles.grid4}>
   <div className={styles.stat}><small>Paid invoices</small><strong>{paid.length}</strong><span>Marked paid after provider verification</span></div>
   <div className={styles.stat}><small>Recorded invoice face value</small><strong>{fmtKES(paid.reduce((sum:number,i:any)=>sum+Number(i.amount_kes||0),0))}</strong><span>Do not add again to project revenue</span></div>
   <div className={styles.stat}><small>Open requests</small><strong>{open}</strong><span>Not recorded as money received</span></div>
   <div className={styles.stat}><small>Projects</small><strong>{new Set(data.invoices.map((i:any)=>i.project_id)).size}</strong><span>With payment requests</span></div>
  </div>
  <div className={styles.note}>Payment links belong to the selected receiving account and purpose. Paid requests are closed. For fan support, open <Link href="/finance-office/fan-payments">Fan payment points</Link>. Unmatched verified support is recorded separately for allocation; no automatic artist payout. Sandbox links require the isolated preview.</div>
  <section className={styles.panel}><div className={styles.panelTop}><h2>Project payment requests</h2><span>{invoices.length} results</span></div>
   <nav className={styles.pills} aria-label="Filter payment requests">
    {["all","open","paid","cancelled"].map(s=><Link key={s} className={styles.pill+" "+(selected===s?styles.pillActive:"")} href={"/finance-office/payments?status="+s}>{s==="all"?"All":s[0].toUpperCase()+s.slice(1)}</Link>)}
   </nav>
   {!invoices.length?<div className={styles.empty}>No requests with that status. A project Finance account has a payment-link form for approved services.</div>:
    <div className={styles.tableWrap}><table className={styles.table}>
    <thead><tr><th>Service</th><th>Project</th><th>Amount</th><th>Status</th><th>Date</th><th>Link / action</th></tr></thead>
    <tbody>{invoices.map((i:any)=><tr key={i.id}>
     <td><strong>{i.description}</strong><small>{paymentPurposeLabel(i.purpose||"Service",i.project_id)}{i.public_self_service?" · Self-service":""}</small></td>
     <td>{i.allocation_pending?"Awaiting allocation":data.projects.find((p:any)=>p.id===i.project_id)?.name||(i.project_id?"Project unavailable":"FACKTS Music business")}</td>
     <td>{fmtKES(Number(i.amount_kes||0))}</td>
     <td><span className={i.status==="paid"?styles.status+" "+styles.statusGood:styles.status}>{i.status}</span></td>
     <td>{formatDate(i.created_at)}</td>
     <td>{i.status==="open"?<PaymentLinkCopy token={i.public_token}/>:<Link href={i.project_id?"/finance-office/projects/"+i.project_id:"/finance-office/platform"}>View account</Link>}</td>
    </tr>)}</tbody>
   </table></div>}
  </section>
 </main>;
}
