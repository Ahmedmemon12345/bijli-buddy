-- Admin: sirf in emails wala (confirmed) account sab users ka data DEKH sakta hai.
-- Badalne ka haq phir bhi har user ko sirf apne data par hai.
create table private.admin_emails (email text primary key check (email = lower(email)));
-- Yahan apna admin email likhein, phir yeh migration chalayein.
insert into private.admin_emails values ('admin@example.com');

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join private.admin_emails a on a.email = lower(u.email)
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
  );
$$;
revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

-- App isi se poochti hai ke Admin page dikhana hai ya nahi.
create function public.is_admin() returns boolean
language sql stable security invoker set search_path = '' as $$ select private.is_admin(); $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- User ki email aur account ki tareekh (app se badli nahi ja sakti).
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
create policy "apna profile" on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

insert into public.profiles (user_id, email, created_at)
select id, coalesce(email, ''), coalesce(created_at, now()) from auth.users;

create function private.sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, email) values (new.id, coalesce(new.email, ''))
  on conflict (user_id) do update set email = excluded.email;
  return new;
end $$;
revoke all on function private.sync_profile() from public;
create trigger on_auth_user_profile_bijli
  after insert or update of email on auth.users
  for each row execute function private.sync_profile();

do $$
declare t text;
begin
  foreach t in array array['profiles', 'settings', 'tariff_slabs', 'readings', 'bills', 'appliances'] loop
    execute format('create policy "admin dekh sakta hai" on public.%I for select to authenticated
      using ((select private.is_admin()))', t);
  end loop;
end $$;

-- Har user ka khulasa. security_invoker: upar wali policies yahan bhi lagti hain.
create view public.user_overview with (security_invoker = true) as
select p.user_id, p.email, p.created_at, s.full_name, s.disco,
  (select count(*) from public.readings r where r.user_id = p.user_id) as readings_count,
  (select max(r.reading_date) from public.readings r where r.user_id = p.user_id) as last_reading_date,
  (select count(*) from public.bills b where b.user_id = p.user_id) as bills_count,
  (select coalesce(sum(b.amount), 0) from public.bills b where b.user_id = p.user_id and b.paid_on is null) as unpaid
from public.profiles p left join public.settings s on s.user_id = p.user_id;
revoke all on public.user_overview from anon, authenticated;
grant select on public.user_overview to authenticated;
