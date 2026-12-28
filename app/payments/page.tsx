import Link from "next/link";
import {TUKO_PROJECT_ID} from "../../lib/financeBackoffice";
import {TUKO_MEMBERSHIP_HREF} from "../../lib/tukoMembershipPayment";
import {paymentPurposeLabel} from "../../lib/paymentPurposeCatalog";
import AppShell from "../../components/AppShell";
import {getWorkspace} from "../../lib/workspace";
import {canEditProjectFinance,canViewProjectFinanceReport} from "../../lib/financeAccess";
import {paymentChoices,isolatedFinancePreview} from "../../lib/paystackPaymentPolicy";
import PaymentInvoiceForm from "../../components/PaymentInvoiceForm";
import {financeAccountOptions} from "../../lib/financeAccountOptions";
import {createPaymentInvoice} from "./actions";
import PaymentLinkCopy from "./PaymentLinkCopy";
import styles from "./payments.module.css";

const choices=[
 ["recording_session","Recording session"],
 ["project_contribution","Project contribution"],
 ["camera_hire","Camera hire"],
 ["set_design","Studio set design"],
 ["production_service","Production service"]
];

export default async function ProjectPayments({searchParams}:{searchParams:Promise<{created?:string}>}){
  const {admin,project,roles,membership,user}=await getWorkspace();
  if(!project||!membership)
    return <AppShell><main className={styles.panel}><h1>Payments</h1><p>Pay directly without a payment link.</p><Link href="/pay">Make a payment</Link><p>Join an authorised project to access project records.</p><Link href="/projects">My projects</Link></main></AppShell>;
  if(!canEditProjectFinance(roles))
    return <AppShell><main className={styles.root}>
      <div className={styles.eyebrow}>FACKTS MUSIC / {project.code} / PAYMENTS</div>
      <header className={styles.header}><div><h1>Payments & payment links</h1><p>{project.name} · See how payments for project services work.</p></div><span className={styles.tag}>PROJECT MEMBER VIEW</span></header>
      {project.id===TUKO_PROJECT_ID&&<section className={styles.panel}><h2>Membership</h2><p>Studio rent for Tuko Watu Wengi.</p><Link className={styles.primary} href={TUKO_MEMBERSHIP_HREF}>Pay membership</Link></section>}
      <section className={styles.panel}><h2>Make a payment</h2><Link href="/pay" className={styles.primary}>Pay now</Link>
        <p>Anyone can make a one-time payment using the public checkout. Authorised Finance users can still issue formal fixed invoices.</p>
        <p>No recurring artist or fan charges are enabled.</p>
        <div className={styles.shortcuts}><Link href="/messages">Message your project team</Link>{canViewProjectFinanceReport(roles)&&<Link href="/finance">Open project finance</Link>}<Link href="/billboard/submit">Release & fan support</Link></div>
      </section>
      <section className={styles.panel}><h2>What happens after someone pays?</h2>
        <p>Paystack collects the payment. FACKTS confirms the provider result on the server before recording it. Pending, cancelled or unsuccessful attempts must not count as money received. Project collections do not automatically become artist earnings.</p>
        <p>One-time support can be collected directly on artist and release pages. Recurring subscriptions and automatic artist payouts remain disabled.</p>
      </section>
    </main></AppShell>;
  const [invoiceResult,sessionResult]=await Promise.all([
    admin.from("project_payment_invoices").select("id,public_token,purpose,description,amount_kes,status,payer_email,created_at,created_by")
      .eq("project_id",project.id).order("created_at",{ascending:false}).limit(40),
    admin.from("studio_sessions").select("id,starts_at,location,status").eq("project_id",project.id)
      .order("starts_at",{ascending:false}).limit(100)
  ]);
  const invoices=invoiceResult.data||[];
  const sessions=sessionResult.data||[];
  const {created}=await searchParams;
  const newInvoice=invoices.find((row:any)=>row.public_token===created&&row.created_by===user.id&&row.status==="open");
  const enabled=process.env.PAYSTACK_PAYMENTS_ENABLED==="true";
  const mode=process.env.PAYSTACK_MODE==="live"?"live":"test";
  return <AppShell><main className={styles.root}>
    <div className={styles.eyebrow}>FACKTS MUSIC / {project.code} / FINANCE</div>
    <header className={styles.header}><div><h1>Project payments</h1><p>Issue invoices and collect through Paystack M-PESA. Verified receipts post to the existing finance tracker.</p></div>
      <div className={styles.tag}>{enabled?(mode==="test"?"SANDBOX — NO REAL MONEY":"LIVE COLLECTIONS"):"CHECKOUT DISABLED"}</div>
    </header>
    {project.id===TUKO_PROJECT_ID&&<section className={styles.panel}><h2>Membership</h2><p>Studio rent for Tuko Watu Wengi.</p><Link className={styles.primary} href={TUKO_MEMBERSHIP_HREF}>Pay membership</Link></section>}
    {newInvoice&&<section className={styles.success}><strong>Payment request created.</strong><p>Share the link below with the payer.</p><PaymentLinkCopy token={newInvoice.public_token}/></section>}
    {invoiceResult.error&&<p role="alert">Unable to load payment requests. Do not assume any invoice was saved; please check again.</p>}
    <section className={styles.panel} aria-label="How project payment links work"><h2>Who issues payment links?</h2><p>Project finance administrators, including authorised Project Leads, create links for approved one-time recording and production services. The amount is fixed on the server, not chosen by the payer.</p><p>A Paystack redirect does not prove payment. Only server-verified receipts count as collected funds. Settlement goes to the registered merchant account; this is not an artist payout service.</p><div className={styles.shortcuts}><Link href="/finance">Open project finance</Link><Link href="/billboard/submit">Release & fan support</Link></div></section>
    <section className={styles.panel}><h2>Create a payment request</h2><div className={styles.shortcuts}><Link href="/pay">Make a public payment</Link></div>
      <p>Only approved project finance roles create links. Enter the agreed service and amount. This is a one-time payment request, not an automatic subscription or artist payout.</p>
      <PaymentInvoiceForm action={createPaymentInvoice} choices={paymentChoices(mode)} projects={[]} projectId={project.id} accounts={await financeAccountOptions(admin,project.id)} enabled={process.env.VERCEL_ENV!=="preview"||isolatedFinancePreview()} sessions={sessions.map((s:any)=>({id:s.id,name:new Date(s.starts_at).toLocaleString("en-KE",{timeZone:"Africa/Nairobi"})+" · "+(s.location||"Studio")}))}/>
    </section>
    <section className={styles.panel}><h2>Project payment requests</h2>
      <div className={styles.invoiceList}>{invoices.length?invoices.map((row:any)=><div key={row.id} className={styles.invoiceRow}>
        <div><strong>{row.description}</strong><small>{paymentPurposeLabel(row.purpose,project.id)} · {row.status} · {new Date(row.created_at).toLocaleDateString("en-KE")}</small></div>
        <div><strong>KES {Number(row.amount_kes).toLocaleString("en-KE")}</strong>{row.status==="open"?<PaymentLinkCopy token={row.public_token}/>:<small>{row.status==="paid"?"Verified paid · no further payment required":"No active checkout link"}</small>}</div>
      </div>):<p>No invoices yet. Create your first above.</p>}</div>
    </section>
    <p className={styles.note}>No automatic payouts or artist wallets. Money settles to the merchant account registered with Paystack. <Link href="/finance">Open project finance →</Link></p>
  </main></AppShell>;
}
