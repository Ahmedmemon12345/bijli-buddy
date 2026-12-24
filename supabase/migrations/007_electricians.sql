-- Har area ka electrician, users ki shikayatein, aur area ka live haal.
alter table public.areas
  add column live_status text not null default 'normal' check (live_status in ('normal', 'outage', 'working')),
  add column live_note text not null default '',
  add column live_eta timestamptz,
  add column live_at timestamptz,
  add column live_by text not null default '';

create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  area_id bigint not null references public.areas (id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index staff_area_idx on public.staff (area_id);

create table public.complaints (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id bigint references public.areas (id) on delete set null,
  area_name text not null default '',
  kind text not null check (kind in ('Bijli nahi aa rahi', 'Voltage kam ya zyada', 'Taar ya khamba', 'Transformer', 'Meter kharab', 'Doosra masla')),
  detail text not null default '' check (length(detail) <= 500),
  name text not null default '',
  phone text not null default '',
  address text not null default '',
  status text not null default 'new' check (status in ('new', 'accepted', 'working', 'done', 'cancelled')),
  assigned_to uuid references auth.users (id) on delete set null,
  assigned_name text not null default '',
  assigned_phone text not null default '',
  eta timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  done_at timestamptz
);
create index complaints_user_idx on public.complaints (user_id, created_at desc);
create index complaints_area_idx on public.complaints (area_id, status);
create index complaints_assigned_idx on public.complaints (assigned_to);

create table public.complaint_events (
  id bigint generated always as identity primary key,
  complaint_id bigint not null references public.complaints (id) on delete cascade,
  status text not null,
  note text not null default '',
  by_role text not null,
  by_name text not null default '',
  created_at timestamptz not null default now()
);
create index complaint_events_idx on public.complaint_events (complaint_id, created_at);

create function private.staff_area() returns bigint
language sql stable security definer set search_path = '' as $$
  select area_id from public.staff where user_id = (select auth.uid()) and active $$;
revoke all on function private.staff_area() from public;
grant execute on function private.staff_area() to authenticated;

-- App login ke baad isi se poochti hai ke kaunsa dashboard kholna hai.
create function public.my_role() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('admin', private.is_admin(), 'staff_area', private.staff_area()) $$;

alter table public.staff enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_events enable row level security;
revoke all on public.staff, public.complaints, public.complaint_events from anon, authenticated;
grant select, insert, update, delete on public.staff to authenticated;
grant select on public.complaints, public.complaint_events to authenticated;
grant insert (area_id, kind, detail) on public.complaints to authenticated;

create policy "staff dekhna" on public.staff for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_admin()));
create policy "staff admin likhe" on public.staff for insert to authenticated with check ((select private.is_admin()));
create policy "staff admin badle" on public.staff for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "staff admin hataye" on public.staff for delete to authenticated using ((select private.is_admin()));

-- Shikayat: likhne wala, us area ka electrician, aur admin.
create policy "shikayat dekhna" on public.complaints for select to authenticated
  using ((select auth.uid()) = user_id or area_id = (select private.staff_area()) or (select private.is_admin()));
create policy "shikayat likhna" on public.complaints for insert to authenticated
  with check ((select auth.uid()) = user_id and area_id is not null);
create policy "record dekhna" on public.complaint_events for select to authenticated
  using (exists (select 1 from public.complaints c where c.id = complaint_id));

create function private.new_complaint() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.settings;
begin
  if (select count(*) from public.complaints where user_id = new.user_id and status in ('new', 'accepted', 'working')) >= 5 then
    raise exception 'Aapki 5 shikayatein pehle se khuli hain. Pehle unka hal hone dein.';
  end if;
  select * into s from public.settings where user_id = new.user_id;
  new.name := s.full_name; new.phone := s.phone; new.address := concat_ws(', ', nullif(s.address, ''), nullif(s.city, ''));
  select name into new.area_name from public.areas where id = new.area_id;
  return new;
end $$;
revoke all on function private.new_complaint() from public;
create trigger new_complaint before insert on public.complaints for each row execute function private.new_complaint();

create function private.first_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.complaint_events (complaint_id, status, note, by_role, by_name) values (new.id, 'new', new.detail, 'user', new.name);
  return null;
end $$;
revoke all on function private.first_event() from public;
create trigger first_event after insert on public.complaints for each row execute function private.first_event();

-- Status badalne ka ek hi rasta. Kaun kya kar sakta hai, yahin tay hota hai.
create function private.complaint_action(p_id bigint, p_action text, p_note text, p_minutes integer) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.complaints; s public.settings; v_role text; v_new text; v_note text := left(trim(coalesce(p_note, '')), 500);
begin
  select * into c from public.complaints where id = p_id for update;
  v_role := case when c.id is null then null when private.is_admin() then 'admin'
    when c.area_id = private.staff_area() then 'electrician' when c.user_id = auth.uid() then 'user' end;
  if v_role is null then raise exception 'Shikayat nahi mili.'; end if;

  if p_action in ('accept', 'start', 'done', 'note') and v_role in ('admin', 'electrician') then
    if c.status in ('done', 'cancelled') then raise exception 'Yeh shikayat band ho chuki hai.'; end if;
    v_new := case p_action when 'accept' then 'accepted' when 'start' then 'working' when 'done' then 'done' else c.status end;
    if p_action = 'done' and v_note = '' then raise exception 'Likhein ke masla kaise hal hua.'; end if;
    if p_action = 'note' and v_note = '' then raise exception 'Jawab likhein.'; end if;
    if p_action = 'accept' and c.status <> 'new' then raise exception 'Yeh shikayat pehle hi qabool ho chuki hai.'; end if;
  elsif p_action = 'cancel' and c.user_id = auth.uid() and c.status in ('new', 'accepted') then v_new := 'cancelled'; v_role := 'user';
  elsif p_action = 'reopen' and c.user_id = auth.uid() and c.status = 'done' and c.done_at > now() - interval '7 days' then
    if v_note = '' then raise exception 'Likhein ke masla abhi kya hai.'; end if;
    v_new := 'new'; v_role := 'user';
  else raise exception 'Is waqt yeh kaam nahi ho sakta.'; end if;

  select * into s from public.settings where user_id = auth.uid();
  update public.complaints set status = v_new, updated_at = now(),
    done_at = case when v_new = 'done' then now() when p_action = 'reopen' then null else done_at end,
    eta = case when v_new in ('done', 'cancelled') or p_action = 'reopen' then null
      when p_minutes between 1 and 10080 then now() + make_interval(mins => p_minutes) else eta end,
    assigned_to = case when v_role = 'electrician' then auth.uid() when p_action = 'reopen' then null else assigned_to end,
    assigned_name = case when v_role = 'electrician' then s.full_name else assigned_name end,
    assigned_phone = case when v_role = 'electrician' then s.phone else assigned_phone end
  where id = p_id;
  insert into public.complaint_events (complaint_id, status, note, by_role, by_name) values (p_id, v_new, v_note, v_role, s.full_name);
end $$;
revoke all on function private.complaint_action(bigint, text, text, integer) from public;
grant execute on function private.complaint_action(bigint, text, text, integer) to authenticated;
create function public.complaint_action(p_id bigint, p_action text, p_note text default '', p_minutes integer default null) returns void
language sql security invoker set search_path = '' as $$ select private.complaint_action(p_id, p_action, p_note, p_minutes) $$;

-- Area ka live haal: us area ka electrician ya admin.
create function private.set_area_status(p_area bigint, p_status text, p_note text, p_minutes integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (private.is_admin() or p_area is not distinct from private.staff_area()) then
    raise exception 'Aap sirf apne area ka haal badal sakte hain.';
  end if;
  update public.areas set live_status = p_status, live_note = left(trim(coalesce(p_note, '')), 200), live_at = now(),
    live_eta = case when p_status <> 'normal' and p_minutes between 1 and 10080 then now() + make_interval(mins => p_minutes) end,
    live_by = (select full_name from public.settings where user_id = auth.uid())
  where id = p_area;
end $$;
revoke all on function private.set_area_status(bigint, text, text, integer) from public;
grant execute on function private.set_area_status(bigint, text, text, integer) to authenticated;
create function public.set_area_status(p_area bigint, p_status text, p_note text default '', p_minutes integer default null) returns void
language sql security invoker set search_path = '' as $$ select private.set_area_status(p_area, p_status, p_note, p_minutes) $$;

revoke all on function public.my_role(), public.complaint_action(bigint, text, text, integer), public.set_area_status(bigint, text, text, integer) from public, anon;
grant execute on function public.my_role(), public.complaint_action(bigint, text, text, integer), public.set_area_status(bigint, text, text, integer) to authenticated;

-- Live updates
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.complaints, public.areas;
  end if;
end $$;
