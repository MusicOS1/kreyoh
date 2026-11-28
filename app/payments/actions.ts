"use server";
import {redirect} from "next/navigation";
import {getWorkspace} from "../../lib/workspace";
import {canEditProjectFinance} from "../../lib/financeAccess";
import {issuePaymentInvoice} from "../../lib/paymentInvoiceCreation";
export async function createPaymentInvoice(fd:FormData){const {admin,user,project,roles}=await getWorkspace();if(!project||!canEditProjectFinance(roles))throw new Error("Project finance administrator access required.");const token=await issuePaymentInvoice(admin,user.id,project.id,fd);redirect("/payments?created="+token);}
