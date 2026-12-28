-- Public collections are created by the server on demand, not by Finance.
alter table public.project_payment_invoices add column public_self_service boolean not null default false,
 add column allocation_pending boolean not null default false,
 add column public_checkout_ip_hash text;
alter table public.project_payment_invoices add constraint public_payment_pending_scope check(
 not allocation_pending or (public_self_service and project_id is null and purpose in ('artist_support','release_support','project_contribution'))
);
alter table public.project_payment_invoices drop constraint payment_scope_target;
alter table public.project_payment_invoices add constraint payment_scope_target check(
 (purpose not in ('artist_support','release_support','project_contribution') or project_id is not null or allocation_pending)
 and (purpose not in ('platform_access','artist_onboarding','fan_membership') or project_id is null)
);
create index public_payment_email_recent on public.project_payment_invoices(payer_email,created_at) where public_self_service;
create index public_payment_ip_recent on public.project_payment_invoices(public_checkout_ip_hash,created_at) where public_self_service and public_checkout_ip_hash is not null;

create function public.create_public_payment_invoice(p_project uuid,p_purpose text,p_description text,p_amount integer,p_email text,p_kind text,p_target uuid,p_terms text,p_pending boolean,p_ip_hash text,p_mode text)
returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare v_actor uuid; v_token uuid;
begin
 if p_mode is null or p_amount is null or p_description is null or p_purpose is null or p_mode not in ('test','live') or p_amount not between 150 and 20000 or p_email is null or length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or length(trim(p_description)) not between 3 and 240
 or p_purpose not in ('platform_access','artist_onboarding','artist_service','recording_session','production_service','mix_mastering','camera_hire','set_design','project_contribution','sponsorship','commercial_opportunity','licensing','other_approved','artist_support','release_support') then
  raise exception 'Invalid public payment';
 end if;
 if p_purpose in ('artist_support','release_support') and (p_kind is null or p_target is null or p_terms is null or p_purpose<>(p_kind||'_support')) then raise exception 'Invalid named support'; end if;
 if p_pending is distinct from (p_project is null and p_purpose in ('artist_support','release_support','project_contribution')) then raise exception 'Invalid allocation scope';end if;
 if p_project is not null and not exists(select 1 from public.projects where id=p_project and status='active') then raise exception 'Project unavailable';end if;
 if p_ip_hash is not null and p_ip_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid limit key';end if;
 -- Serialize rate-limit decisions across concurrent requests.
 perform pg_advisory_xact_lock(hashtextextended('public-payment-email:'||lower(p_email),0));
 if p_ip_hash is not null then perform pg_advisory_xact_lock(hashtextextended('public-payment-ip:'||p_ip_hash,0));end if;
 if (select count(*) from public.project_payment_invoices where public_self_service and payer_email=lower(p_email) and created_at>now()-interval '10 minutes')>=5
 or (p_ip_hash is not null and (select count(*) from public.project_payment_invoices where public_self_service and public_checkout_ip_hash=p_ip_hash and created_at>now()-interval '10 minutes')>=20) then raise exception 'Too many payment attempts';end if;
 -- The existing invoice schema requires an accounting custodian, not the payer.
 -- Explicit public_self_service indicates that no human issued this invoice.
 select a.user_id into v_actor from public.control_room_admins a join public.profiles p on p.id=a.user_id where a.active=true and 'all'=any(a.permissions) order by a.user_id limit 1;
 if v_actor is null and p_mode='test' then select id into v_actor from public.profiles order by id limit 1;end if;
 if v_actor is null then raise exception 'Accounting custodian unavailable';end if;
 if p_mode='live' and not p_pending and p_project is null and not exists(select 1 from public.finance_books where slug='fackts_music_platform') then raise exception 'Platform finance book unavailable';end if;
 insert into public.project_payment_invoices(project_id,purpose,description,amount_kes,payer_email,created_by,support_kind,support_target_id,support_terms,public_self_service,allocation_pending,public_checkout_ip_hash)
 values(p_project,p_purpose,trim(p_description),p_amount,lower(p_email),v_actor,p_kind,p_target,p_terms,true,p_pending,p_ip_hash)
 returning public_token into v_token;
 return v_token;
end;$$;
revoke all on function public.create_public_payment_invoice(uuid,text,text,integer,text,text,uuid,text,boolean,text,text) from public,anon,authenticated;
grant execute on function public.create_public_payment_invoice(uuid,text,text,integer,text,text,uuid,text,boolean,text,text) to service_role;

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
  if p_mode='live' and v_invoice.allocation_pending then
    -- A named support or contribution awaiting allocation is a verified collection,
    -- not platform-owned income or a project credit. The receipt is the clearing record.
    null;
  elsif p_mode='live' and v_invoice.project_id is null then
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
revoke all on function public.project_paystack_confirm(text,bigint,text,text,text,text) from public,anon,authenticated;
grant execute on function public.project_paystack_confirm(text,bigint,text,text,text,text) to service_role;
