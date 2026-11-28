-- Finance correction and expanded payment invoices. Preserve prior receipts and ledger rows.
alter table public.project_payment_invoices alter column project_id drop not null;
alter table public.project_payment_invoices add column member_account_id uuid references public.project_membership_accounts(id) on delete restrict,add column member_period date;
alter table public.project_payment_invoices drop constraint project_payment_invoices_purpose_check;
alter table public.project_payment_invoices add constraint project_payment_invoices_purpose_check check(purpose in ('recording_session','production_service','camera_hire','set_design','project_contribution','membership_fee','platform_access','artist_onboarding','artist_service','mix_mastering','fan_membership','artist_support','release_support','sponsorship','commercial_opportunity','licensing','other_approved'));
alter table public.project_payment_invoices add constraint payment_membership_target check((purpose='membership_fee' and project_id is not null and member_account_id is not null and member_period is not null and extract(day from member_period)=1) or (purpose<>'membership_fee' and member_account_id is null and member_period is null));
alter table public.project_payment_invoices add constraint payment_scope_target check((purpose not in ('artist_support','release_support','project_contribution') or project_id is not null) and (purpose not in ('platform_access','artist_onboarding','fan_membership') or project_id is null));
alter table public.project_payment_receipts add column book_entry_id uuid unique references public.finance_book_entries(id) on delete restrict,add column membership_transaction_id uuid unique references public.project_membership_transactions(id) on delete restrict;
alter table public.revenue_records add column reclassified_membership_id uuid unique references public.project_membership_transactions(id) on delete restrict;
create or replace function public.finance_reclassify_membership(p_actor uuid,p_project uuid,p_revenue uuid,p_account uuid,p_period date,p_reference text,p_method text,p_reason text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare src public.revenue_records%rowtype; acct public.project_membership_accounts%rowtype; existing public.project_membership_transactions%rowtype; dest uuid;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Server access required';end if;
 if length(btrim(coalesce(p_reason,'')))<5 or length(p_reason)>500 or length(btrim(coalesce(p_reference,'')))<3 or length(p_reference)>120 or p_period is null or extract(day from p_period)<>1 or p_method not in ('M-PESA','Bank transfer','Cash','Paystack / M-PESA','Other') then raise exception 'Provide receipt, month, method and correction reason';end if;
 perform id from public.projects where id=p_project for update;
 select * into src from public.revenue_records where id=p_revenue and project_id=p_project for update;
 if not found then raise exception 'Income record not found';end if;
 if src.reclassified_membership_id is not null then return src.reclassified_membership_id;end if;
 if src.payment_status<>'paid' or src.currency<>'KES' or src.amount<=0 or src.received_date is null then raise exception 'Only actual paid KES receipts with a date can be moved';end if;
 select * into acct from public.project_membership_accounts where id=p_account and project_id=p_project and status='active' for update;
 if not found then raise exception 'Choose an active account in the same project';end if;
 if exists(select 1 from public.project_payment_receipts where revenue_record_id=src.id and lower(reference)<>lower(btrim(p_reference))) then raise exception 'Use the original verified Paystack reference';end if;
 if (select count(*) from public.project_membership_transactions where project_id=p_project and status='posted' and lower(btrim(payment_reference))=lower(btrim(p_reference)))>1 then raise exception 'Multiple matching receipts; reverse duplicates first';end if;
 select * into existing from public.project_membership_transactions where project_id=p_project and status='posted' and lower(btrim(payment_reference))=lower(btrim(p_reference));
 if found then
  if existing.account_id<>acct.id or existing.amount<>src.amount or existing.currency<>src.currency or existing.payment_period is distinct from p_period then raise exception 'Existing receipt does not match account, month and amount';end if;
  dest:=existing.id;
 else
  insert into public.project_membership_transactions(account_id,project_id,member_user_id,transaction_code,amount,currency,transaction_date,payment_period,payment_method,payment_reference,note,status,recorded_by)
  values(acct.id,p_project,acct.member_user_id,'RECLASS-'||replace(src.id::text,'-',''),src.amount,src.currency,src.received_date,p_period,p_method,btrim(p_reference),'Reclassified income '||src.id::text||': '||p_reason,'posted',p_actor) returning id into dest;
 end if;
 update public.revenue_records set payment_status='cancelled',reclassified_membership_id=dest,updated_at=now(),notes=concat_ws(E'\n',notes,'Reclassified to membership '||dest::text||': '||p_reason) where id=src.id;
 insert into public.platform_events(user_id,project_id,event_name,category,entity_type,entity_id,metadata) values(p_actor,p_project,'finance_membership_reclassified','finance','revenue_record',src.id,jsonb_build_object('membership_id',dest,'reason',p_reason,'previous',to_jsonb(src)));
 return dest;
end;$$;
revoke all on function public.finance_reclassify_membership(uuid,uuid,uuid,uuid,date,text,text,text) from public,anon,authenticated;
grant execute on function public.finance_reclassify_membership(uuid,uuid,uuid,uuid,date,text,text,text) to service_role;
CREATE OR REPLACE FUNCTION public.project_paystack_confirm(p_reference text, p_amount_minor bigint, p_currency text, p_mode text, p_payer_email text, p_provider_transaction_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_attempt public.project_payment_attempts%rowtype;
  v_invoice public.project_payment_invoices%rowtype;
  v_revenue_id uuid;
  v_book_entry_id uuid;
  v_member_entry_id uuid;
  v_member_account public.project_membership_accounts%rowtype;
begin
  select * into v_attempt from public.project_payment_attempts
    where reference=p_reference for update;
  if not found then raise exception 'Payment reference not found'; end if;
  select * into v_invoice from public.project_payment_invoices
    where id=v_attempt.invoice_id for update;
  if not found or v_invoice.status='void' then raise exception 'Invoice unavailable'; end if;

  if p_currency <> 'KES' or p_mode<>v_attempt.mode or p_amount_minor<>v_invoice.amount_kes::bigint*100
    or lower(trim(p_payer_email)) <> lower(v_attempt.payer_email)
    or (v_invoice.payer_email is not null and lower(trim(v_invoice.payer_email)) <> lower(v_attempt.payer_email))
  then
    raise exception 'Payment verification mismatched invoice';
  end if;

  if v_attempt.status='succeeded' then
    return jsonb_build_object('state','already_recorded','invoice_id',v_invoice.id);
  end if;
  if v_invoice.status='paid' then
    -- A second verified charge for the same invoice must be reviewed/refunded.
    update public.project_payment_attempts set status='requires_review',
      provider_status='success_duplicate',updated_at=now() where id=v_attempt.id;
    return jsonb_build_object('state','invoice_already_paid','invoice_id',v_invoice.id);
  end if;

  -- Sandbox receipts are retained for QA, but NEVER increase actual finance income.
  if p_mode='live' and v_invoice.project_id is null then
    insert into public.finance_book_entries(book_id,entry_type,amount_kes,category,description,entry_date,reference,status,created_by,posted_by,posted_at)
    select id,'income',v_invoice.amount_kes,v_invoice.purpose,v_invoice.description,(now() at time zone 'Africa/Nairobi')::date,v_attempt.reference,'posted',v_invoice.created_by,v_invoice.created_by,now()
    from public.finance_books where slug='fackts_music_platform'
    returning id into v_book_entry_id;
    if v_book_entry_id is null then raise exception 'Platform finance book unavailable'; end if;
  elsif p_mode='live' and v_invoice.purpose='membership_fee' then
    select * into v_member_account from public.project_membership_accounts where id=v_invoice.member_account_id and project_id=v_invoice.project_id for update;
    if not found then raise exception 'Membership account unavailable'; end if;
    insert into public.project_membership_transactions(account_id,project_id,member_user_id,transaction_code,amount,currency,transaction_date,payment_period,payment_method,payment_reference,note,status,recorded_by)
    values(v_member_account.id,v_invoice.project_id,v_member_account.member_user_id,'PAY-'||replace(v_invoice.id::text,'-',''),v_invoice.amount_kes,'KES',(now() at time zone 'Africa/Nairobi')::date,v_invoice.member_period,'Paystack / M-PESA',v_attempt.reference,'Verified Paystack live membership payment','posted',v_invoice.created_by)
    returning id into v_member_entry_id;
  elsif p_mode='live' then
    insert into public.revenue_records (
      project_id, revenue_source, amount, currency, received_date, payment_status, notes, created_by
    ) values (
      v_invoice.project_id,
      'Paystack · ' || replace(v_invoice.purpose,'_',' '),
      v_invoice.amount_kes, 'KES', current_date, 'paid',
      'Verified Paystack LIVE payment. Invoice: '||v_invoice.id::text||'. Reference: '||v_attempt.reference||'.',
      v_invoice.created_by
    ) returning id into v_revenue_id;
  end if;

  insert into public.project_payment_receipts (
    invoice_id,attempt_id,revenue_record_id,book_entry_id,membership_transaction_id,reference,provider_transaction_id,payer_email,amount_kes,mode
  ) values (
    v_invoice.id,v_attempt.id,v_revenue_id,v_book_entry_id,v_member_entry_id,v_attempt.reference,p_provider_transaction_id,v_attempt.payer_email,v_invoice.amount_kes,v_attempt.mode
  );

  update public.project_payment_attempts set status='succeeded',provider_status='success',updated_at=now() where id=v_attempt.id;
  update public.project_payment_invoices set status='paid',paid_at=now() where id=v_invoice.id;
  return jsonb_build_object('state','recorded','invoice_id',v_invoice.id,'revenue_record_id',v_revenue_id);
end $function$
;
