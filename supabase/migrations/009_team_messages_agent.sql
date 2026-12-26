-- 1) Electrician ka naam aur phone khud team mein: login ho ya na ho.
drop trigger free_work on public.staff;
drop function public.assign_complaint(bigint, uuid, text, text);
drop function private.assign_complaint(bigint, uuid, text, text);
drop function private.give(bigint, uuid, text, text);

alter table public.staff drop constraint staff_pkey;
alter table public.staff drop constraint staff_user_id_fkey, drop constraint staff_area_id_fkey;
alter table public.staff
  alter column user_id drop not null,
  alter column area_id drop not null,
  add column id bigint generated always as identity primary key,
  add column name text not null default '' check (length(name) <= 80),
  add column phone text not null default '' check (length(phone) <= 30),
  add constraint staff_user_key unique (user_id),
  add constraint staff_user_id_fkey foreign key (user_id) references auth.users (id) on delete set null,
  add constraint staff_area_id_fkey foreign key (area_id) references public.areas (id) on delete set null;
update public.staff s set name = coalesce(nullif(trim(x.full_name), ''), 'Electrician'), phone = x.phone from public.settings x where x.user_id = s.user_id;
alter table public.staff alter column name drop default, add constraint staff_name_check1 check (trim(name) <> '');

alter table public.complaints
  add column assigned_staff bigint references public.staff (id) on delete set null,
  add column declined_by bigint[] not null default '{}';   -- agent inhein dobara nahi bhejta
update public.complaints c set assigned_staff = s.id from public.staff s where s.user_id = c.assigned_to;
create index complaints_staff_idx on public.complaints (assigned_staff);

create function private.staff_id() returns bigint
language sql stable security definer set search_path = '' as $$
  select id from public.staff where user_id = (select auth.uid()) and active $$;
revoke all on function private.staff_id() from public;
grant execute on function private.staff_id() to authenticated;

create or replace function public.my_role() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('admin', private.is_admin(), 'staff_id', private.staff_id(), 'staff_area', private.staff_area()) $$;

drop policy "shikayat dekhna" on public.complaints;
create policy "shikayat dekhna" on public.complaints for select to authenticated
  using ((select auth.uid()) = user_id or assigned_staff = (select private.staff_id()) or (select private.is_admin()));

-- Kaam ek bande ko dena.
create function private.give(p_id bigint, p_staff bigint, p_note text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.staff; v_by text;
begin
  select * into s from public.staff where id = p_staff;
  v_by := case when p_role = 'agent' then 'Buddy agent' else (select full_name from public.settings where user_id = auth.uid()) end;
  update public.complaints set status = 'assigned', assigned_staff = s.id, assigned_to = s.user_id, assigned_name = s.name, assigned_phone = s.phone,
    eta = null, updated_at = now() where id = p_id;
  insert into public.complaint_events (complaint_id, status, note, by_role, by_name)
    values (p_id, 'assigned', concat_ws('. ', s.name || ' ko bheja', nullif(left(trim(coalesce(p_note, '')), 400), '')), p_role, coalesce(v_by, ''));
end $$;
revoke all on function private.give(bigint, bigint, text, text) from public;

create function private.assign_complaint(p_id bigint, p_staff bigint, p_note text, p_priority text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.complaints;
begin
  if not private.is_admin() then raise exception 'Kaam sirf admin bhej sakta hai.'; end if;
  select * into c from public.complaints where id = p_id for update;
  if c.id is null then raise exception 'Shikayat nahi mili.'; end if;
  if c.status in ('done', 'cancelled') then raise exception 'Yeh shikayat band ho chuki hai.'; end if;
  if not exists (select 1 from public.staff where id = p_staff and active) then raise exception 'Yeh banda abhi duty par nahi.'; end if;
  if c.assigned_staff = p_staff then raise exception 'Yeh kaam pehle se isi bande ke paas hai.'; end if;
  if p_priority in ('normal', 'urgent') then update public.complaints set priority = p_priority where id = p_id; end if;
  perform private.give(p_id, p_staff, p_note, 'admin');
end $$;
revoke all on function private.assign_complaint(bigint, bigint, text, text) from public;
grant execute on function private.assign_complaint(bigint, bigint, text, text) to authenticated;
create function public.assign_complaint(p_id bigint, p_staff bigint, p_note text default '', p_priority text default null) returns void
language sql security invoker set search_path = '' as $$ select private.assign_complaint(p_id, p_staff, p_note, p_priority) $$;

-- Nayi shikayatein area ke us bande ko jis ke paas sab se kam kaam ho.
create function private.dispatch_new(p_role text) returns integer
language plpgsql security definer set search_path = '' as $$
declare c record; v_staff bigint; n integer := 0;
begin
  for c in select id, area_id, declined_by from public.complaints where status = 'new' order by (priority = 'urgent') desc, id for update skip locked loop
    select s.id into v_staff from public.staff s
      where s.area_id = c.area_id and s.active and not s.id = any (c.declined_by)
      order by (select count(*) from public.complaints o where o.assigned_staff = s.id and o.status in ('assigned', 'accepted', 'working')), s.id
      limit 1;
    if v_staff is not null then perform private.give(c.id, v_staff, '', p_role); n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function private.dispatch_new(text) from public;
create or replace function private.assign_all() returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Kaam sirf admin bhej sakta hai.'; end if;
  return private.dispatch_new('admin');
end $$;

-- Team ko areas mein barabar baantna. Jin ke hath mein kaam ho woh apni jagah rehte hain.
create function private.divide_team() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_who bigint; v_from integer; v_to bigint; v_low integer; n integer := 0;
begin
  if not private.is_admin() then raise exception 'Team sirf admin baant sakta hai.'; end if;
  if not exists (select 1 from public.areas) then raise exception 'Pehle Areas page par area dalein.'; end if;
  loop
    select a.id, count(s.id) into v_to, v_low from public.areas a left join public.staff s on s.area_id = a.id and s.active group by a.id order by count(s.id), a.id limit 1;
    select s.id into v_who from public.staff s where s.area_id is null and s.active order by s.id limit 1;
    if v_who is null then
      select s.id, x.n into v_who, v_from from public.staff s
        join (select area_id, count(*)::int n from public.staff where active and area_id is not null group by area_id) x on x.area_id = s.area_id
        where s.active and x.n > v_low + 1
          and not exists (select 1 from public.complaints c where c.assigned_staff = s.id and c.status in ('assigned', 'accepted', 'working'))
        order by x.n desc, s.id desc limit 1;
    end if;
    exit when v_who is null;
    update public.staff set area_id = v_to where id = v_who;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.divide_team() from public;
grant execute on function private.divide_team() to authenticated;
create function public.divide_team() returns integer language sql security invoker set search_path = '' as $$ select private.divide_team() $$;

-- Chutti, hatana, ya login lagna.
create or replace function private.free_work() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.active then
    update public.complaints set assigned_to = new.user_id, assigned_name = new.name, assigned_phone = new.phone
      where assigned_staff = new.id and status in ('assigned', 'accepted', 'working')
        and (assigned_to, assigned_name, assigned_phone) is distinct from (new.user_id, new.name, new.phone);
    return null;
  end if;
  with back as (
    update public.complaints set status = 'new', assigned_staff = null, assigned_to = null, assigned_name = '', assigned_phone = '', eta = null, updated_at = now()
    where assigned_staff = old.id and status in ('assigned', 'accepted', 'working') returning id)
  insert into public.complaint_events (complaint_id, status, note, by_role) select id, 'new', 'Electrician duty par nahi, kaam wapas admin ke paas', 'admin' from back;
  return old;
end $$;
create trigger free_work after update on public.staff for each row execute function private.free_work();
create trigger free_work_gone before delete on public.staff for each row execute function private.free_work();

-- Admin us bande ki taraf se status likh sakta hai (jab bande ne phone par bataya ho).
create or replace function private.complaint_action(p_id bigint, p_action text, p_note text, p_minutes integer) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.complaints; v_name text; v_role text; v_new text; v_note text := left(trim(coalesce(p_note, '')), 500);
begin
  select * into c from public.complaints where id = p_id for update;
  v_role := case when c.id is null then null when private.is_admin() then 'admin'
    when c.assigned_staff = private.staff_id() then 'electrician' when c.user_id = auth.uid() then 'user' end;
  if v_role is null then raise exception 'Shikayat nahi mili.'; end if;

  if p_action in ('accept', 'start') and (v_role = 'electrician' or (v_role = 'admin' and c.assigned_staff is not null)) then
    if p_action = 'accept' and c.status <> 'assigned' then raise exception 'Yeh kaam pehle hi qabool ho chuka hai.'; end if;
    if p_action = 'start' and c.status not in ('assigned', 'accepted') then raise exception 'Yeh kaam abhi shuru nahi ho sakta.'; end if;
    v_new := case p_action when 'accept' then 'accepted' else 'working' end;
  elsif p_action = 'decline' and v_role = 'electrician' then
    if c.status not in ('assigned', 'accepted') then raise exception 'Kaam shuru ho chuka hai, ab wapas nahi ho sakta.'; end if;
    if v_note = '' then raise exception 'Likhein ke kaam wapas kyun kar rahe hain.'; end if;
    v_new := 'new';
  elsif p_action in ('done', 'note') and v_role in ('admin', 'electrician') then
    if c.status in ('done', 'cancelled') then raise exception 'Yeh shikayat band ho chuki hai.'; end if;
    if p_action = 'done' and v_note = '' then raise exception 'Likhein ke masla kaise hal hua.'; end if;
    if p_action = 'note' and v_note = '' then raise exception 'Jawab likhein.'; end if;
    v_new := case p_action when 'done' then 'done' else c.status end;
  elsif p_action = 'cancel' and c.user_id = auth.uid() and c.status in ('new', 'assigned', 'accepted') then v_new := 'cancelled'; v_role := 'user';
  elsif p_action = 'reopen' and c.user_id = auth.uid() and c.status = 'done' and c.done_at > now() - interval '7 days' then
    if v_note = '' then raise exception 'Likhein ke masla abhi kya hai.'; end if;
    v_new := 'new'; v_role := 'user';
  else raise exception 'Is waqt yeh kaam nahi ho sakta.'; end if;

  v_name := case when v_role = 'electrician' then c.assigned_name else (select full_name from public.settings where user_id = auth.uid()) end;
  update public.complaints set status = v_new, updated_at = now(),
    done_at = case when v_new = 'done' then now() when p_action = 'reopen' then null else done_at end,
    rating = case when p_action = 'reopen' then null else rating end,
    feedback = case when p_action = 'reopen' then '' else feedback end,
    eta = case when v_new in ('new', 'done', 'cancelled') then null
      when p_minutes between 1 and 10080 then now() + make_interval(mins => p_minutes) else eta end,
    declined_by = case p_action when 'decline' then array_append(declined_by, assigned_staff) when 'reopen' then '{}' else declined_by end,
    assigned_staff = case when v_new = 'new' then null else assigned_staff end,
    assigned_to = case when v_new = 'new' then null else assigned_to end,
    assigned_name = case when v_new = 'new' then '' else assigned_name end,
    assigned_phone = case when v_new = 'new' then '' else assigned_phone end
  where id = p_id;
  insert into public.complaint_events (complaint_id, status, note, by_role, by_name) values (p_id, v_new, v_note, v_role, coalesce(v_name, ''));
end $$;

-- 2) User aur admin ki baat-cheet. Har user ki apni ek baat-cheet.
create table public.messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  sender text not null check (sender in ('user', 'admin', 'agent')),
  body text not null check (length(body) between 1 and 1500),
  action text not null default '' check (length(action) <= 60),   -- agent ka mashwara, jaise 'shikayat:Meter kharab'
  needs_admin boolean not null default false,
  seen boolean not null default false,                            -- samne wale ne parh liya
  created_at timestamptz not null default now()
);
create index messages_user_idx on public.messages (user_id, id);
create index messages_unseen_idx on public.messages (user_id) where not seen;
alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
create policy "baat dekhna" on public.messages for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));

create function private.send_message(p_body text, p_user uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_body text := trim(coalesce(p_body, '')); v_to uuid := coalesce(p_user, auth.uid());
begin
  if auth.uid() is null then raise exception 'Pehle login karein.'; end if;
  if v_body = '' then raise exception 'Paigham likhein.'; end if;
  if length(v_body) > 1000 then raise exception 'Paigham bohat lamba hai (1000 huroof tak).'; end if;
  if p_user is not null and not private.is_admin() then raise exception 'Doosre user ko sirf admin likh sakta hai.'; end if;
  if p_user is null and (select count(*) from public.messages where user_id = v_to and sender = 'user' and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Bohat zyada paigham ho gaye. Thori der baad likhein.';
  end if;
  insert into public.messages (user_id, sender, body) values (v_to, case when p_user is null then 'user' else 'admin' end, v_body) returning id into v_id;
  if p_user is not null then update public.messages set needs_admin = false, seen = true where user_id = v_to and sender <> 'admin' and (needs_admin or (sender = 'user' and not seen)); end if;
  return v_id;
end $$;
create function private.read_messages(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null then update public.messages set seen = true where user_id = auth.uid() and sender <> 'user' and not seen;
  elsif private.is_admin() then update public.messages set seen = true where user_id = p_user and sender = 'user' and not seen;
  end if;
end $$;
revoke all on function private.send_message(text, uuid), private.read_messages(uuid) from public;
grant execute on function private.send_message(text, uuid), private.read_messages(uuid) to authenticated;
create function public.send_message(p_body text, p_user uuid default null) returns bigint language sql security invoker set search_path = '' as $$ select private.send_message(p_body, p_user) $$;
create function public.read_messages(p_user uuid default null) returns void language sql security invoker set search_path = '' as $$ select private.read_messages(p_user) $$;

-- 3) Agent: admin busy ya ghair hazir ho to kaam sambhalta hai.
alter table public.app_settings
  add column agent_mode text not null default 'auto' check (agent_mode in ('auto', 'on', 'off')),
  add column admin_busy boolean not null default false;
create table private.admin_state (id boolean primary key default true check (id), seen_at timestamptz);
insert into private.admin_state default values;

create function private.admin_here() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select seen_at > now() - interval '3 minutes' from private.admin_state), false) $$;
create function private.agent_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select agent_mode = 'on' or (agent_mode = 'auto' and (admin_busy or not private.admin_here())) from public.app_settings $$;
create function private.admin_ping(p_here boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then return false; end if;
  update private.admin_state set seen_at = case when p_here then now() end;
  return private.agent_active();
end $$;
revoke all on function private.admin_here(), private.agent_active(), private.admin_ping(boolean) from public;
grant execute on function private.admin_ping(boolean) to authenticated;
create function public.admin_ping(p_here boolean default true) returns boolean language sql security invoker set search_path = '' as $$ select private.admin_ping(p_here) $$;

-- User ke kaam ki maloomat: apne area ki team (sirf naam aur haazri), admin hai ya nahi, raabta.
create function private.area_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'admin_here', private.admin_here() and not a.admin_busy, 'agent', private.agent_active(),
    'office', a.org_name, 'phone', a.org_phone, 'email', a.org_email,
    'area', (select name from public.areas where id = me.area_id),
    'team', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'active', s.active) order by s.active desc, s.name) from public.staff s where s.area_id = me.area_id), '[]'),
    'open', (select count(*) from public.complaints c where c.area_id = me.area_id and c.status in ('new', 'assigned', 'accepted', 'working')),
    'minutes', (select round(avg(extract(epoch from c.done_at - c.created_at)) / 60) from public.complaints c where c.area_id = me.area_id and c.status = 'done'))
  from public.app_settings a, (select area_id from public.settings where user_id = auth.uid()) me
  where auth.uid() is not null $$;
revoke all on function private.area_info() from public;
grant execute on function private.area_info() to authenticated;
create function public.area_info() returns jsonb language sql stable security invoker set search_path = '' as $$ select private.area_info() $$;

-- Agent ka jawab sirf server function likh sakta hai, aur sirf jab aakhri paigham user ka ho.
create function private.agent_reply(p_user uuid, p_body text, p_action text, p_needs_admin boolean) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('agent' || p_user::text));
  if not private.agent_active() then return null; end if;
  if (select sender from public.messages where user_id = p_user order by id desc limit 1) is distinct from 'user' then return null; end if;
  insert into public.messages (user_id, sender, body, action, needs_admin)
    values (p_user, 'agent', left(p_body, 1500), left(coalesce(p_action, ''), 60), coalesce(p_needs_admin, false)) returning id into v_id;
  return v_id;
end $$;
revoke all on function private.agent_reply(uuid, text, text, boolean) from public;
grant usage on schema private to service_role;
grant execute on function private.agent_reply(uuid, text, text, boolean) to service_role;
create function public.agent_reply(p_user uuid, p_body text, p_action text default '', p_needs_admin boolean default false) returns bigint
language sql security invoker set search_path = '' as $$ select private.agent_reply(p_user, p_body, p_action, p_needs_admin) $$;

-- Nayi shikayat aate hi, aur har 2 minute baad, agent area ke bande ko kaam bhejta hai.
create function private.agent_sweep() returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if not private.agent_active() then return 0; end if;
  return private.dispatch_new('agent');
end $$;
create function private.agent_on_new() returns trigger
language plpgsql security definer set search_path = '' as $$ begin perform private.agent_sweep(); return null; end $$;
revoke all on function private.agent_sweep(), private.agent_on_new() from public;
create trigger new_dispatch after insert on public.complaints for each row execute function private.agent_on_new();

revoke all on function public.assign_complaint(bigint, bigint, text, text), public.divide_team(), public.send_message(text, uuid), public.read_messages(uuid),
  public.admin_ping(boolean), public.area_info(), public.agent_reply(uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.assign_complaint(bigint, bigint, text, text), public.divide_team(), public.send_message(text, uuid), public.read_messages(uuid),
  public.admin_ping(boolean), public.area_info() to authenticated;
grant execute on function public.agent_reply(uuid, text, text, boolean) to service_role;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then alter publication supabase_realtime add table public.messages; end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('bijli-agent', '*/2 * * * *', 'select private.agent_sweep()'); end if;
end $$;
