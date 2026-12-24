-- Load-shedding ka schedule: area ka (admin likhta hai) ya ghar ka apna (user likhta hai).
create table public.areas (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) between 1 and 80),
  city text not null default '' check (length(city) <= 60),
  source text not null default '' check (length(source) <= 200),  -- schedule kahan se liya
  updated_at timestamptz not null default now(),
  unique (city, name)
);

create table public.outages (
  id bigint generated always as identity primary key,
  area_id bigint references public.areas (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  days smallint[] not null check (cardinality(days) between 1 and 7 and days <@ array[0,1,2,3,4,5,6]::smallint[]), -- 0 = Itwar
  start_time time not null,
  end_time time not null,   -- start se pehle ho to agle din tak
  check (start_time <> end_time),
  check (num_nonnulls(area_id, user_id) = 1),
  unique nulls not distinct (area_id, user_id, days, start_time, end_time)
);
create index outages_area_idx on public.outages (area_id);
create index outages_user_idx on public.outages (user_id);

alter table public.settings
  add column area_id bigint references public.areas (id) on delete set null,
  add column remind_minutes smallint not null default 15 check (remind_minutes in (0, 5, 15, 30, 60));
create index settings_area_idx on public.settings (area_id);

alter table public.areas enable row level security;
alter table public.outages enable row level security;
revoke all on public.areas, public.outages from anon, authenticated;
grant select, insert, update, delete on public.areas, public.outages to authenticated;

create policy "area sab dekhein" on public.areas for select to authenticated using (true);
create policy "area admin likhe" on public.areas for insert to authenticated with check ((select private.is_admin()));
create policy "area admin badle" on public.areas for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "area admin hataye" on public.areas for delete to authenticated using ((select private.is_admin()));

-- Area ka schedule sab dekhte hain; apna ghar ka sirf khud (aur admin) dekhta hai.
create policy "schedule dekhna" on public.outages for select to authenticated
  using (area_id is not null or (select auth.uid()) = user_id or (select private.is_admin()));
create policy "schedule likhna" on public.outages for insert to authenticated
  with check ((select auth.uid()) = user_id or (area_id is not null and (select private.is_admin())));
create policy "schedule hatana" on public.outages for delete to authenticated
  using ((select auth.uid()) = user_id or (area_id is not null and (select private.is_admin())));

-- Admin ek dafa mein poora schedule daal sakta hai; us area ka purana schedule badal jata hai.
create function public.admin_import_schedule(p_rows jsonb, p_source text) returns integer
language plpgsql security invoker set search_path = '' as $$
declare v_area record; v_id bigint; n integer := 0; c integer;
begin
  if not private.is_admin() then raise exception 'Sirf admin schedule daal sakta hai.' using errcode = '42501'; end if;
  for v_area in select distinct trim(r->>'area') as name, trim(coalesce(r->>'city', '')) as city from jsonb_array_elements(p_rows) r loop
    insert into public.areas (name, city, source) values (v_area.name, v_area.city, left(trim(p_source), 200))
    on conflict (city, name) do update set source = excluded.source, updated_at = now()
    returning id into v_id;
    delete from public.outages where area_id = v_id;
    insert into public.outages (area_id, days, start_time, end_time)
    select distinct v_id, array(select d::smallint from jsonb_array_elements_text(r->'days') d order by 1), (r->>'start')::time, (r->>'end')::time
    from jsonb_array_elements(p_rows) r
    where trim(r->>'area') = v_area.name and trim(coalesce(r->>'city', '')) = v_area.city;
    get diagnostics c = row_count;
    n := n + c;
  end loop;
  return n;
end $$;
revoke all on function public.admin_import_schedule(jsonb, text) from public, anon;
grant execute on function public.admin_import_schedule(jsonb, text) to authenticated;

-- Bonus: bill ki photo. Har user din mein 20 photo parhwa sakta hai. Photo save nahi hoti.
create table public.bill_scans (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index bill_scans_user_idx on public.bill_scans (user_id, created_at);
alter table public.bill_scans enable row level security;
revoke all on public.bill_scans from anon, authenticated;
grant select, insert, delete on public.bill_scans to service_role;
create policy "sirf server" on public.bill_scans for all to service_role using (true) with check (true);

create function public.use_bill_scan(p_user uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_user::text));
  delete from public.bill_scans where user_id = p_user and created_at < now() - interval '1 day';
  if (select count(*) from public.bill_scans where user_id = p_user) >= 20 then return false; end if;
  insert into public.bill_scans (user_id) values (p_user);
  return true;
end $$;
revoke all on function public.use_bill_scan(uuid) from public, anon, authenticated;
grant execute on function public.use_bill_scan(uuid) to service_role;
