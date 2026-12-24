-- Rozana subah 8:47 (Pakistan) par notice check, phir email function ko bulawa.
-- Naye Supabase project mein neeche URL ko apne project ke URL se badlein.
create extension if not exists pg_cron;
create extension if not exists pg_net schema extensions;

-- Yeh key sirf "ruke hue notice ki email bhejo" kehne ke kaam aati hai.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'notice_cron_key');

create function private.check_cron_key(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'notice_cron_key' and decrypted_secret = p_key) $$;
revoke all on function private.check_cron_key(text) from public;
grant usage on schema private to service_role;
grant execute on function private.check_cron_key(text) to service_role;
create function public.check_cron_key(p_key text) returns boolean
language sql stable security invoker set search_path = '' as $$ select private.check_cron_key(p_key) $$;
revoke all on function public.check_cron_key(text) from public, anon, authenticated;
grant execute on function public.check_cron_key(text) to service_role;

create function private.daily_notices() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.issue_due_notices();
  if exists (select 1 from public.notices where email_status = 'pending' or (email_status = 'failed' and email_attempts < 3)) then
    perform net.http_post(
      url := 'https://wrzrwspohywtrkbftpqr.supabase.co/functions/v1/send-notices',
      headers := jsonb_build_object('Content-Type', 'application/json',
        'x-cron-key', (select decrypted_secret from vault.decrypted_secrets where name = 'notice_cron_key')),
      body := '{}'::jsonb);
  end if;
end $$;
revoke all on function private.daily_notices() from public;

select cron.schedule('bijli-daily-notices', '47 3 * * *', 'select private.daily_notices()');
