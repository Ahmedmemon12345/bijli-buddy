-- Edge function `admin-users` ke liye: naye user ki tafseel likhna, aur admin account ko pehchanna.
grant select, update on public.settings to service_role;

create function private.is_admin_account(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u join private.admin_emails a on a.email = lower(u.email) where u.id = p_user) $$;
revoke all on function private.is_admin_account(uuid) from public;
grant execute on function private.is_admin_account(uuid) to service_role;
create function public.is_admin_account(p_user uuid) returns boolean
language sql stable security invoker set search_path = '' as $$ select private.is_admin_account(p_user) $$;
revoke all on function public.is_admin_account(uuid) from public, anon, authenticated;
grant execute on function public.is_admin_account(uuid) to service_role;
