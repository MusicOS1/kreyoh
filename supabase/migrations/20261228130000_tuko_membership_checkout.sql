-- One-time self-service studio rent. Existing membership ledger remains the source of truth.
create function public.create_tuko_membership_invoice(p_project uuid,p_email text,p_period date,p_amount integer,p_ip_hash text,p_mode text)
returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare v_account uuid; v_actor uuid; v_token uuid; v_count integer;
begin
 if p_project is null or p_mode is null or p_mode not in ('test','live') or p_email is null or length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or p_period is null or p_period not between date '2000-01-01' and date '2100-12-01' or extract(day from p_period)<>1 or p_amount is null or p_amount not between 150 and 20000 or (p_ip_hash is not null and p_ip_hash !~ '^[a-f0-9]{64}$') then raise exception 'Invalid membership payment';end if;
 if not exists(select 1 from public.projects where id=p_project and code='PROJECT 001' and upper(name)='TUKO WATU WENGI' and status='active') then raise exception 'Membership unavailable';end if;
 perform pg_advisory_xact_lock(hashtextextended('public-payment-email:'||lower(p_email),0));
 if p_ip_hash is not null then perform pg_advisory_xact_lock(hashtextextended('public-payment-ip:'||p_ip_hash,0));end if;
 if (select count(*) from public.project_payment_invoices where public_self_service and payer_email=lower(p_email) and created_at>now()-interval '10 minutes')>=5 or (p_ip_hash is not null and (select count(*) from public.project_payment_invoices where public_self_service and public_checkout_ip_hash=p_ip_hash and created_at>now()-interval '10 minutes')>=20) then raise exception 'Too many payment attempts';end if;
 select count(*), (array_agg(m.id))[1] into v_count,v_account from public.project_membership_accounts m join public.profiles p on p.id=m.member_user_id where m.project_id=p_project and m.status='active' and lower(trim(p.email))=lower(p_email);
 if v_count<>1 or v_account is null then raise exception 'Membership unavailable';end if;
 select a.user_id into v_actor from public.control_room_admins a join public.profiles p on p.id=a.user_id where a.active=true and 'all'=any(a.permissions) order by a.user_id limit 1;
 if v_actor is null and p_mode='test' then select id into v_actor from public.profiles order by id limit 1;end if;
 if v_actor is null then raise exception 'Membership unavailable';end if;
 insert into public.project_payment_invoices(project_id,purpose,description,amount_kes,payer_email,created_by,member_account_id,member_period,public_self_service,public_checkout_ip_hash)
 values(p_project,'membership_fee','Tuko Watu Wengi membership - '||to_char(p_period,'YYYY-MM'),p_amount,lower(p_email),v_actor,v_account,p_period,true,p_ip_hash) returning public_token into v_token;
 return v_token;
end;$$;
revoke all on function public.create_tuko_membership_invoice(uuid,text,date,integer,text,text) from public,anon,authenticated;
grant execute on function public.create_tuko_membership_invoice(uuid,text,date,integer,text,text) to service_role;
