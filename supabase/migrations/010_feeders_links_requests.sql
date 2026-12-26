-- 1) Schedule feeder ke hisaab se. feeder khali = poore area ka waqt.
alter table public.outages add column feeder text not null default '' check (length(feeder) <= 80);
alter table public.outages drop constraint outages_area_id_user_id_days_start_time_end_time_key;
alter table public.outages add constraint outages_slot_key unique nulls not distinct (area_id, user_id, feeder, days, start_time, end_time);
alter table public.settings add column feeder text not null default '' check (length(feeder) <= 80);
create or replace function public.admin_import_schedule(p_rows jsonb, p_source text) returns integer
language plpgsql security invoker set search_path = '' as $$
declare v_area record; v_id bigint; n integer := 0; c integer;
begin
  if not private.is_admin() then raise exception 'Sirf admin schedule daal sakta hai.' using errcode = '42501'; end if;
  for v_area in select distinct trim(r->>'area') as name, trim(coalesce(r->>'city', '')) as city from jsonb_array_elements(p_rows) r loop
    insert into public.areas (name, city, source) values (v_area.name, v_area.city, left(trim(p_source), 200))
    on conflict (city, name) do update set source = excluded.source, updated_at = now()
    returning id into v_id;
    delete from public.outages where area_id = v_id;
    insert into public.outages (area_id, feeder, days, start_time, end_time)
    select distinct v_id, left(trim(coalesce(r->>'feeder', '')), 80), array(select d::smallint from jsonb_array_elements_text(r->'days') d order by 1), (r->>'start')::time, (r->>'end')::time
    from jsonb_array_elements(p_rows) r
    where trim(r->>'area') = v_area.name and trim(coalesce(r->>'city', '')) = v_area.city;
    get diagnostics c = row_count;
    n := n + c;
  end loop;
  return n;
end $$;

-- 2) Jis area mein koi banda duty par na ho, us ka kaam doosre area ke farigh bande ko.
create or replace function private.dispatch_new(p_role text) returns integer
language plpgsql security definer set search_path = '' as $$
declare c record; v_staff bigint; v_cover boolean; n integer := 0;
begin
  for c in select id, area_id, declined_by from public.complaints where status = 'new' order by (priority = 'urgent') desc, id for update skip locked loop
    v_cover := not exists (select 1 from public.staff where area_id = c.area_id and active);
    select s.id into v_staff from public.staff s
      where (s.area_id = c.area_id or v_cover) and s.active and not s.id = any (c.declined_by)
      order by (select count(*) from public.complaints o where o.assigned_staff = s.id and o.status in ('assigned', 'accepted', 'working')), s.id
      limit 1;
    if v_staff is not null then
      perform private.give(c.id, v_staff, case when v_cover then 'Is area mein apna banda nahi, is liye doosre area se' else '' end, p_role);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Purani "bijli band" ittila khud hat jati hai: andaza guzre 1 ghanta, ya ittila ko 6 ghante, aur area mein koi kaam jari na ho.
create or replace function private.agent_sweep() returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if not private.agent_active() then return 0; end if;
  update public.areas a set live_status = 'normal', live_note = 'Purani ittila ka waqt khatam ho gaya', live_eta = null, live_at = now(), live_by = 'Buddy agent'
    where a.live_status <> 'normal' and coalesce(a.live_eta + interval '1 hour', a.live_at + interval '6 hours') < now()
      and not exists (select 1 from public.complaints c where c.area_id = a.id and c.status in ('assigned', 'accepted', 'working'));
  return private.dispatch_new('agent');
end $$;

-- 3) Electrician ka apna khufia link. Login nahi chahiye; link admin WhatsApp par deta hai aur jab chahe badal sakta hai.
create table private.staff_links (
  staff_id bigint primary key references public.staff (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now(),
  opened_at timestamptz
);
create function private.staff_link(p_staff bigint, p_new boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  if not private.is_admin() then raise exception 'Link sirf admin bana sakta hai.'; end if;
  if p_new then delete from private.staff_links where staff_id = p_staff; end if;
  insert into private.staff_links (staff_id) values (p_staff) on conflict (staff_id) do nothing;
  select token into v from private.staff_links where staff_id = p_staff;
  return v;
end $$;
revoke all on function private.staff_link(bigint, boolean) from public;
grant execute on function private.staff_link(bigint, boolean) to authenticated;
create function public.staff_link(p_staff bigint, p_new boolean default false) returns text language sql security invoker set search_path = '' as $$ select private.staff_link(p_staff, p_new) $$;

create function private.link_owner(p_token text) returns bigint
language sql stable security definer set search_path = '' as $$
  select s.id from private.staff_links l join public.staff s on s.id = l.staff_id where l.token = p_token and length(p_token) = 48 and s.active $$;
revoke all on function private.link_owner(text) from public;

-- Banda sirf apne khule kaam dekhta hai. Hal hone ke baad user ka phone aur pata nazar nahi aata.
create function private.work_view(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v bigint := private.link_owner(p_token);
begin
  if v is null then return null; end if;
  update private.staff_links set opened_at = now() where staff_id = v;
  return (select jsonb_build_object('name', s.name, 'area', (select name from public.areas where id = s.area_id),
    'done', (select count(*) from public.complaints where assigned_staff = v and status = 'done'),
    'jobs', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'detail', c.detail, 'checks', c.checks, 'area_name', c.area_name, 'name', c.name, 'phone', c.phone,
        'address', c.address, 'status', c.status, 'priority', c.priority, 'eta', c.eta, 'created_at', c.created_at) order by (c.priority = 'urgent') desc, c.id)
      from public.complaints c where c.assigned_staff = v and c.status in ('assigned', 'accepted', 'working')), '[]'))
    from public.staff s where s.id = v);
end $$;
create function private.work_action(p_token text, p_id bigint, p_action text, p_note text, p_minutes integer) returns void
language plpgsql security definer set search_path = '' as $$
declare v bigint := private.link_owner(p_token); c public.complaints; v_new text; v_note text := left(trim(coalesce(p_note, '')), 500);
begin
  if v is null then raise exception 'Yeh link ab nahi chalta. Admin se naya link lein.'; end if;
  select * into c from public.complaints where id = p_id and assigned_staff = v for update;
  if c.id is null or c.status not in ('assigned', 'accepted', 'working') then raise exception 'Yeh kaam ab aapke paas nahi.'; end if;
  v_new := case when p_action = 'accept' and c.status = 'assigned' then 'accepted'
    when p_action = 'start' and c.status in ('assigned', 'accepted') then 'working'
    when p_action = 'done' then 'done' when p_action = 'note' then c.status
    when p_action = 'decline' and c.status in ('assigned', 'accepted') then 'new' end;
  if v_new is null then raise exception 'Is waqt yeh kaam nahi ho sakta.'; end if;
  if p_action in ('done', 'note', 'decline') and v_note = '' then raise exception 'Kuch likhein, user ko nazar aayega.'; end if;
  update public.complaints set status = v_new, updated_at = now(), done_at = case when v_new = 'done' then now() else done_at end,
    eta = case when v_new in ('new', 'done') then null when p_minutes between 1 and 10080 then now() + make_interval(mins => p_minutes) else eta end,
    declined_by = case when v_new = 'new' then array_append(declined_by, v) else declined_by end,
    assigned_staff = case when v_new = 'new' then null else assigned_staff end, assigned_to = case when v_new = 'new' then null else assigned_to end,
    assigned_name = case when v_new = 'new' then '' else assigned_name end, assigned_phone = case when v_new = 'new' then '' else assigned_phone end
  where id = p_id;
  insert into public.complaint_events (complaint_id, status, note, by_role, by_name) values (p_id, v_new, v_note, 'electrician', c.assigned_name);
end $$;
revoke all on function private.work_view(text), private.work_action(text, bigint, text, text, integer) from public;
grant usage on schema private to anon;
grant execute on function private.work_view(text), private.work_action(text, bigint, text, text, integer) to anon, authenticated;
create function public.work_view(p_token text) returns jsonb language sql security invoker set search_path = '' as $$ select private.work_view(p_token) $$;
create function public.work_action(p_token text, p_id bigint, p_action text, p_note text default '', p_minutes integer default null) returns void
language sql security invoker set search_path = '' as $$ select private.work_action(p_token, p_id, p_action, p_note, p_minutes) $$;

-- 4) Email ke baghair: naya account ya password ki darkhwast. Account admin banata hai.
create table public.account_requests (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('new', 'password')),
  full_name text not null default '' check (length(full_name) <= 80),
  email text not null check (length(email) <= 200),
  phone text not null check (length(phone) between 7 and 30),
  address text not null default '' check (length(address) <= 200),
  city text not null default '' check (length(city) <= 60),
  created_at timestamptz not null default now()
);
create unique index account_requests_once on public.account_requests (kind, lower(email));
alter table public.account_requests enable row level security;
revoke all on public.account_requests from anon, authenticated;
grant select, delete on public.account_requests to authenticated;
create policy "darkhwast admin dekhe" on public.account_requests for select to authenticated using ((select private.is_admin()));
create policy "darkhwast admin hataye" on public.account_requests for delete to authenticated using ((select private.is_admin()));

create function private.request_account(p_kind text, p_email text, p_phone text, p_name text, p_address text, p_city text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(trim(coalesce(p_email, ''))); v_phone text := trim(coalesce(p_phone, ''));
begin
  if p_kind not in ('new', 'password') then raise exception 'Darkhwast theek nahi.'; end if;
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(v_email) > 200 then raise exception 'Sahi email likhein.'; end if;
  if length(regexp_replace(v_phone, '\D', '', 'g')) not between 7 and 15 or length(v_phone) > 30 then raise exception 'Sahi phone number likhein.'; end if;
  if p_kind = 'new' and trim(coalesce(p_name, '')) = '' then raise exception 'Naam likhein.'; end if;
  perform pg_advisory_xact_lock(hashtext('account_requests'));
  delete from public.account_requests where created_at < now() - interval '30 days';
  if (select count(*) from public.account_requests) >= 200 or (select count(*) from public.account_requests where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Abhi bohat darkhwastein aa chuki hain. Thori der baad karein.'; end if;
  insert into public.account_requests (kind, email, phone, full_name, address, city)
    values (p_kind, v_email, v_phone, left(trim(coalesce(p_name, '')), 80), left(trim(coalesce(p_address, '')), 200), left(trim(coalesce(p_city, '')), 60))
    on conflict (kind, lower(email)) do nothing;   -- pehli darkhwast hi rehti hai, koi doosra usay badal nahi sakta
end $$;
revoke all on function private.request_account(text, text, text, text, text, text) from public;
grant execute on function private.request_account(text, text, text, text, text, text) to anon, authenticated;
create function public.request_account(p_kind text, p_email text, p_phone text, p_name text default '', p_address text default '', p_city text default '') returns void
language sql security invoker set search_path = '' as $$ select private.request_account(p_kind, p_email, p_phone, p_name, p_address, p_city) $$;

revoke all on function public.staff_link(bigint, boolean), public.work_view(text), public.work_action(text, bigint, text, text, integer), public.request_account(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.staff_link(bigint, boolean) to authenticated;
grant execute on function public.work_view(text), public.work_action(text, bigint, text, text, integer), public.request_account(text, text, text, text, text, text) to anon, authenticated;
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then alter publication supabase_realtime add table public.account_requests; end if;
end $$;
