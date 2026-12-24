-- Pata aur tafseel, bill ka clear hona, tabdeeli ka record, aur notices.

-- 1. Zyada fields
alter table public.settings
  add column phone text not null default '',
  add column address text not null default '',
  add column city text not null default '',
  add column meter_no text not null default '',
  add column phase text not null default 'Single phase' check (phase in ('Single phase', 'Three phase'));

alter table public.bills
  add column bill_no text not null default '',
  add column service_address text not null default '',
  add column issue_date date,
  add column prev_reading numeric(12,1) check (prev_reading >= 0),
  add column curr_reading numeric(12,1) check (curr_reading >= 0),
  add column late_surcharge numeric(12,2) not null default 0 check (late_surcharge >= 0),
  add column payment_method text not null default '',
  add column payment_ref text not null default '',
  add column cleared_at timestamptz,          -- sirf admin
  add column cleared_by uuid,
  add column review_note text not null default '',
  add constraint readings_order check (curr_reading is null or prev_reading is null or curr_reading >= prev_reading),
  add constraint cleared_needs_payment check (cleared_at is null or paid_on is not null);

create function private.today() returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Karachi')::date $$;
revoke all on function private.today() from public;
grant execute on function private.today() to authenticated;

-- Aakhri tareekh na likhi ho to bill ke mahine ka aakhri din
create function private.due_of(b public.bills) returns date language sql immutable set search_path = ''
as $$ select coalesce(b.due_date, (b.bill_month + interval '1 month')::date - 1) $$;
revoke all on function private.due_of(public.bills) from public;
grant execute on function private.due_of(public.bills) to authenticated;

-- 2. Bill ke qaide: "clear" sirf admin karta hai, aur clear bill phir nahi badalta.
create function private.guard_bill() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then
    raise exception 'Bill doosre user ko nahi diya ja sakta.';
  end if;
  if current_user <> 'authenticated' or private.is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.cleared_at := null; new.cleared_by := null; new.review_note := ''; new.created_at := now();
  else
    if old.cleared_at is not null then raise exception 'Clear ho chuka bill badla nahi ja sakta.'; end if;
    new.cleared_at := null; new.cleared_by := null; new.created_at := old.created_at;
    new.review_note := case when new.paid_on is not null then '' else old.review_note end;
  end if;
  return new;
end $$;
create trigger guard_bill before insert or update on public.bills
  for each row execute function private.guard_bill();

-- Bill tab tak nahi mit sakta jab tak clear na ho. Ghalti theek karne ke liye pehle 24 ghante mil jate hain.
drop policy "apna data" on public.bills;
create policy "apne bill dekhna" on public.bills for select to authenticated using ((select auth.uid()) = user_id);
create policy "bill likhna" on public.bills for insert to authenticated
  with check ((select auth.uid()) = user_id or (select private.is_admin()));
create policy "bill badalna" on public.bills for update to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()))
  with check ((select auth.uid()) = user_id or (select private.is_admin()));
create policy "bill hatana" on public.bills for delete to authenticated
  using (((select auth.uid()) = user_id or (select private.is_admin()))
    and (cleared_at is not null or created_at > now() - interval '24 hours'));

-- 3. Har tabdeeli ka record (sirf admin dekhta hai)
create table public.bill_history (
  id bigint generated always as identity primary key,
  bill_id bigint not null,
  user_id uuid not null,
  action text not null,
  changed_by uuid,
  changed_at timestamptz not null default now(),
  old_row jsonb,
  new_row jsonb
);
create index bill_history_user_idx on public.bill_history (user_id, changed_at desc);
alter table public.bill_history enable row level security;
revoke all on public.bill_history from anon, authenticated;
grant select on public.bill_history to authenticated;
create policy "sirf admin" on public.bill_history for select to authenticated using ((select private.is_admin()));

create function private.log_bill() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(new) = to_jsonb(old) then return null; end if;
  insert into public.bill_history (bill_id, user_id, action, changed_by, old_row, new_row)
  values (coalesce(new.id, old.id), coalesce(new.user_id, old.user_id), lower(tg_op), auth.uid(),
    case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end $$;
revoke all on function private.log_bill() from public;
create trigger log_bill after insert or update or delete on public.bills
  for each row execute function private.log_bill();

-- 4. Idare ki settings (ek hi row)
create table public.app_settings (
  id boolean primary key default true check (id),
  org_name text not null default 'Bijli Buddy' check (length(trim(org_name)) > 0),
  org_phone text not null default '',
  org_email text not null default '',
  org_address text not null default '',
  auto_notice boolean not null default true,
  notice_after_months smallint not null default 3 check (notice_after_months between 1 and 24),
  repeat_days smallint not null default 30 check (repeat_days between 7 and 365),
  pay_within_days smallint not null default 10 check (pay_within_days between 1 and 90)
);
insert into public.app_settings default values;
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select, update on public.app_settings to authenticated;
create policy "sab dekh sakte hain" on public.app_settings for select to authenticated using (true);
create policy "sirf admin badle" on public.app_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- 5. Notices. Bhejte waqt ki tafseel notice ke andar mehfooz rehti hai.
create table public.notices (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid,                            -- null = system ne khud bheja
  message text not null default '',
  bills jsonb not null,
  total numeric(14,2) not null,
  pay_by date not null,
  recipient jsonb not null,
  sender jsonb not null,
  read_at timestamptz,
  email_status text not null default 'pending' check (email_status in ('pending', 'sending', 'sent', 'failed')),
  email_attempts smallint not null default 0,
  email_error text not null default '',
  email_sent_at timestamptz
);
create index notices_user_idx on public.notices (user_id, created_at desc);
alter table public.notices enable row level security;
revoke all on public.notices from anon, authenticated;
grant select on public.notices to authenticated;
create policy "apne notice" on public.notices for select to authenticated using ((select auth.uid()) = user_id);
create policy "admin dekh sakta hai" on public.notices for select to authenticated using ((select private.is_admin()));

create function private.create_notice(p_user uuid, p_message text, p_by uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare s public.settings; a public.app_settings; v_bills jsonb; v_total numeric; v_email text; v_id bigint;
begin
  select * into s from public.settings where user_id = p_user;
  select * into a from public.app_settings;
  select email into v_email from public.profiles where user_id = p_user;
  select jsonb_agg(jsonb_build_object('id', b.id, 'bill_month', b.bill_month, 'bill_no', b.bill_no, 'units', b.units,
           'amount', b.amount, 'late_surcharge', b.late_surcharge, 'due_date', private.due_of(b),
           'service_address', b.service_address) order by b.bill_month),
         sum(b.amount + b.late_surcharge)
    into v_bills, v_total
    from public.bills b where b.user_id = p_user and b.paid_on is null and private.due_of(b) < private.today();
  if v_bills is null then raise exception 'Is user ka koi late bill nahi hai.'; end if;
  insert into public.notices (user_id, created_by, message, bills, total, pay_by, recipient, sender)
  values (p_user, p_by, left(trim(coalesce(p_message, '')), 1000), v_bills, v_total, private.today() + a.pay_within_days,
    jsonb_build_object('name', s.full_name, 'email', v_email, 'phone', s.phone, 'address', s.address, 'city', s.city,
      'reference_no', s.reference_no, 'meter_no', s.meter_no, 'disco', s.disco),
    jsonb_build_object('name', a.org_name, 'phone', a.org_phone, 'email', a.org_email, 'address', a.org_address))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function private.create_notice(uuid, text, uuid) from public;

-- Admin ka notice bhejna
create function private.admin_send_notice(p_user uuid, p_message text) returns bigint
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Sirf admin notice bhej sakta hai.' using errcode = '42501'; end if;
  return private.create_notice(p_user, p_message, auth.uid());
end $$;
revoke all on function private.admin_send_notice(uuid, text) from public;
grant execute on function private.admin_send_notice(uuid, text) to authenticated;
create function public.admin_send_notice(p_user uuid, p_message text) returns bigint
language sql security invoker set search_path = '' as $$ select private.admin_send_notice(p_user, p_message) $$;

-- Admin: payment ki tasdeeq (clear) ya wapas
create function public.admin_review_bill(p_bill bigint, p_approve boolean, p_note text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Sirf admin bill clear kar sakta hai.' using errcode = '42501'; end if;
  if p_approve then
    update public.bills set paid_on = coalesce(paid_on, private.today()), cleared_at = now(), cleared_by = auth.uid(), review_note = '' where id = p_bill;
  else
    update public.bills set paid_on = null, cleared_at = null, cleared_by = null, review_note = left(trim(p_note), 300) where id = p_bill;
  end if;
  if not found then raise exception 'Bill nahi mila.'; end if;
end $$;

create function private.mark_notice_read(p_id bigint) returns void
language sql security definer set search_path = '' as $$
  update public.notices set read_at = now() where id = p_id and user_id = auth.uid() and read_at is null $$;
revoke all on function private.mark_notice_read(bigint) from public;
grant execute on function private.mark_notice_read(bigint) to authenticated;
create function public.mark_notice_read(p_id bigint) returns void
language sql security invoker set search_path = '' as $$ select private.mark_notice_read(p_id) $$;

revoke all on function public.admin_send_notice(uuid, text), public.admin_review_bill(bigint, boolean, text), public.mark_notice_read(bigint) from public, anon;
grant execute on function public.admin_send_notice(uuid, text), public.admin_review_bill(bigint, boolean, text), public.mark_notice_read(bigint) to authenticated;

-- 6. Khud-kar notice: jis user ka bill N mahine se late ho aur pichle N din mein notice na gaya ho
create function private.issue_due_notices() returns integer
language plpgsql security definer set search_path = '' as $$
declare a public.app_settings; u uuid; n integer := 0;
begin
  select * into a from public.app_settings;
  if not a.auto_notice then return 0; end if;
  for u in
    select distinct b.user_id from public.bills b
    where b.paid_on is null
      and private.due_of(b) <= (private.today() - make_interval(months => a.notice_after_months))::date
      and not exists (select 1 from public.notices x where x.user_id = b.user_id and x.created_at > now() - make_interval(days => a.repeat_days))
  loop
    perform private.create_notice(u, '', null);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.issue_due_notices() from public;

-- 7. Email function (service_role) ke liye
create function public.claim_notice_emails(p_id bigint default null) returns setof public.notices
language sql security invoker set search_path = '' as $$
  update public.notices set email_status = 'sending', email_attempts = email_attempts + 1
  where id in (select id from public.notices
    where (p_id is not null and id = p_id and email_status in ('pending', 'failed'))
       or (p_id is null and (email_status = 'pending' or (email_status = 'failed' and email_attempts < 3)))
    order by id limit 40 for update skip locked)
  returning * $$;
revoke all on function public.claim_notice_emails(bigint) from public, anon, authenticated;
grant execute on function public.claim_notice_emails(bigint) to service_role;
grant select, update on public.notices to service_role;

-- 8. Admin ki list
drop view public.user_overview;
create view public.user_overview with (security_invoker = true) as
select p.user_id, p.email, p.created_at, s.full_name, s.disco, s.phone, s.city, s.address, s.reference_no,
  (select count(*) from public.readings r where r.user_id = p.user_id) as readings_count,
  (select max(r.reading_date) from public.readings r where r.user_id = p.user_id) as last_reading_date,
  b.bills_count, b.unpaid, b.unpaid_count, b.to_verify, b.oldest_due,
  (b.oldest_due <= (private.today() - make_interval(months => (select notice_after_months from public.app_settings)))::date) is true as notice_due,
  (select max(n.created_at) from public.notices n where n.user_id = p.user_id) as last_notice_at
from public.profiles p
left join public.settings s on s.user_id = p.user_id
left join lateral (
  select count(*) as bills_count,
    coalesce(sum(x.amount) filter (where x.cleared_at is null), 0) as unpaid,
    count(*) filter (where x.paid_on is null) as unpaid_count,
    count(*) filter (where x.paid_on is not null and x.cleared_at is null) as to_verify,
    min(private.due_of(x)) filter (where x.paid_on is null) as oldest_due
  from public.bills x where x.user_id = p.user_id
) b on true;
revoke all on public.user_overview from anon, authenticated;
grant select on public.user_overview to authenticated;
