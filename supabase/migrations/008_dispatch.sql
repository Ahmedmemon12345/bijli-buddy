-- Kaam bhejne ka nizam (dispatch).
-- Nayi shikayat pehle admin ke paas aati hai. Admin usay area ke bande ko bhejta hai.
-- Electrician ko sirf wohi shikayatein nazar aati hain jo admin ne usay di hain.
alter table public.complaints drop constraint complaints_status_check;
alter table public.complaints
  add constraint complaints_status_check check (status in ('new', 'assigned', 'accepted', 'working', 'done', 'cancelled')),
  add column priority text not null default 'normal' check (priority in ('normal', 'urgent')),
  add column checks text not null default '' check (length(checks) <= 600),
  add column rating smallint check (rating between 1 and 5),
  add column feedback text not null default '' check (length(feedback) <= 300);
grant insert (checks) on public.complaints to authenticated;

drop policy "shikayat dekhna" on public.complaints;
create policy "shikayat dekhna" on public.complaints for select to authenticated
  using ((select auth.uid()) = user_id
    or ((select auth.uid()) = assigned_to and (select private.staff_area()) is not null)
    or (select private.is_admin()));

-- Khatre wale masle khud ba khud "Zaroori" ho jate hain.
create or replace function private.new_complaint() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.settings;
begin
  if (select count(*) from public.complaints where user_id = new.user_id and status in ('new', 'assigned', 'accepted', 'working')) >= 5 then
    raise exception 'Aapki 5 shikayatein pehle se khuli hain. Pehle unka hal hone dein.';
  end if;
  select * into s from public.settings where user_id = new.user_id;
  new.name := s.full_name; new.phone := s.phone; new.address := concat_ws(', ', nullif(s.address, ''), nullif(s.city, ''));
  select name into new.area_name from public.areas where id = new.area_id;
  new.priority := case when new.kind in ('Taar ya khamba', 'Transformer') then 'urgent' else 'normal' end;
  return new;
end $$;

-- Ek shikayat ek bande ko dena. Sirf andar istemal hota hai.
create function private.give(p_id bigint, p_staff uuid, p_note text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.settings; v_by text;
begin
  select * into s from public.settings where user_id = p_staff;
  select full_name into v_by from public.settings where user_id = auth.uid();
  update public.complaints set status = 'assigned', assigned_to = p_staff, assigned_name = s.full_name, assigned_phone = s.phone,
    eta = null, updated_at = now() where id = p_id;
  insert into public.complaint_events (complaint_id, status, note, by_role, by_name)
    values (p_id, 'assigned', concat_ws('. ', s.full_name || ' ko bheja', nullif(left(trim(coalesce(p_note, '')), 400), '')), p_role, coalesce(v_by, ''));
end $$;
revoke all on function private.give(bigint, uuid, text, text) from public;

create function private.assign_complaint(p_id bigint, p_staff uuid, p_note text, p_priority text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.complaints;
begin
  if not private.is_admin() then raise exception 'Kaam sirf admin bhej sakta hai.'; end if;
  select * into c from public.complaints where id = p_id for update;
  if c.id is null then raise exception 'Shikayat nahi mili.'; end if;
  if c.status in ('done', 'cancelled') then raise exception 'Yeh shikayat band ho chuki hai.'; end if;
  if not exists (select 1 from public.staff where user_id = p_staff and active) then raise exception 'Yeh banda abhi duty par nahi.'; end if;
  if c.assigned_to = p_staff then raise exception 'Yeh kaam pehle se isi bande ke paas hai.'; end if;
  if p_priority in ('normal', 'urgent') then update public.complaints set priority = p_priority where id = p_id; end if;
  perform private.give(p_id, p_staff, p_note, 'admin');
end $$;
revoke all on function private.assign_complaint(bigint, uuid, text, text) from public;
grant execute on function private.assign_complaint(bigint, uuid, text, text) to authenticated;
create function public.assign_complaint(p_id bigint, p_staff uuid, p_note text default '', p_priority text default null) returns void
language sql security invoker set search_path = '' as $$ select private.assign_complaint(p_id, p_staff, p_note, p_priority) $$;

-- Sab nayi shikayatein ek sath: har shikayat apne area ke us bande ko jis ke paas sab se kam kaam ho.
create function private.assign_all() returns integer
language plpgsql security definer set search_path = '' as $$
declare c record; v_staff uuid; n integer := 0;
begin
  if not private.is_admin() then raise exception 'Kaam sirf admin bhej sakta hai.'; end if;
  for c in select id, area_id from public.complaints where status = 'new' order by (priority = 'urgent') desc, id for update loop
    select s.user_id into v_staff from public.staff s
      where s.area_id = c.area_id and s.active
      order by (select count(*) from public.complaints o where o.assigned_to = s.user_id and o.status in ('assigned', 'accepted', 'working')), s.created_at
      limit 1;
    if v_staff is not null then perform private.give(c.id, v_staff, '', 'admin'); n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function private.assign_all() from public;
grant execute on function private.assign_all() to authenticated;
create function public.assign_all() returns integer
language sql security invoker set search_path = '' as $$ select private.assign_all() $$;

-- Status badalne ka rasta, naye nizam ke mutabiq.
create or replace function private.complaint_action(p_id bigint, p_action text, p_note text, p_minutes integer) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.complaints; s public.settings; v_role text; v_new text; v_note text := left(trim(coalesce(p_note, '')), 500);
begin
  select * into c from public.complaints where id = p_id for update;
  v_role := case when c.id is null then null when private.is_admin() then 'admin'
    when c.assigned_to = auth.uid() and private.staff_area() is not null then 'electrician' when c.user_id = auth.uid() then 'user' end;
  if v_role is null then raise exception 'Shikayat nahi mili.'; end if;

  if p_action in ('accept', 'start', 'decline') and v_role = 'electrician' then
    if p_action = 'accept' and c.status <> 'assigned' then raise exception 'Yeh kaam pehle hi qabool ho chuka hai.'; end if;
    if p_action = 'start' and c.status not in ('assigned', 'accepted') then raise exception 'Yeh kaam abhi shuru nahi ho sakta.'; end if;
    if p_action = 'decline' and c.status not in ('assigned', 'accepted') then raise exception 'Kaam shuru ho chuka hai, ab wapas nahi ho sakta.'; end if;
    if p_action = 'decline' and v_note = '' then raise exception 'Likhein ke kaam wapas kyun kar rahe hain.'; end if;
    v_new := case p_action when 'accept' then 'accepted' when 'start' then 'working' else 'new' end;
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

  select * into s from public.settings where user_id = auth.uid();
  update public.complaints set status = v_new, updated_at = now(),
    done_at = case when v_new = 'done' then now() when p_action = 'reopen' then null else done_at end,
    rating = case when p_action = 'reopen' then null else rating end,
    feedback = case when p_action = 'reopen' then '' else feedback end,
    eta = case when v_new in ('new', 'done', 'cancelled') then null
      when p_minutes between 1 and 10080 then now() + make_interval(mins => p_minutes) else eta end,
    assigned_to = case when v_new = 'new' then null else assigned_to end,
    assigned_name = case when v_new = 'new' then '' else assigned_name end,
    assigned_phone = case when v_new = 'new' then '' else assigned_phone end
  where id = p_id;
  insert into public.complaint_events (complaint_id, status, note, by_role, by_name) values (p_id, v_new, v_note, v_role, s.full_name);
end $$;

-- Kaam poora hone par user ki raaye.
create function private.rate_complaint(p_id bigint, p_rating integer, p_feedback text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_rating is null or p_rating not between 1 and 5 then raise exception '1 se 5 tak number dein.'; end if;
  update public.complaints set rating = p_rating, feedback = left(trim(coalesce(p_feedback, '')), 300)
    where id = p_id and user_id = auth.uid() and status = 'done';
  if not found then raise exception 'Raaye sirf hal ho chuki shikayat par di ja sakti hai.'; end if;
end $$;
revoke all on function private.rate_complaint(bigint, integer, text) from public;
grant execute on function private.rate_complaint(bigint, integer, text) to authenticated;
create function public.rate_complaint(p_id bigint, p_rating integer, p_feedback text default '') returns void
language sql security invoker set search_path = '' as $$ select private.rate_complaint(p_id, p_rating, p_feedback) $$;

-- Banda chutti par jaye ya hat jaye to us ka khula kaam wapas admin ke paas.
create function private.free_work() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.active then return null; end if;
  with back as (
    update public.complaints set status = 'new', assigned_to = null, assigned_name = '', assigned_phone = '', eta = null, updated_at = now()
    where assigned_to = old.user_id and status in ('assigned', 'accepted', 'working') returning id)
  insert into public.complaint_events (complaint_id, status, note, by_role) select id, 'new', 'Electrician duty par nahi, kaam wapas admin ke paas', 'admin' from back;
  return null;
end $$;
revoke all on function private.free_work() from public;
create trigger free_work after update of active or delete on public.staff for each row execute function private.free_work();

revoke all on function public.assign_complaint(bigint, uuid, text, text), public.assign_all(), public.rate_complaint(bigint, integer, text) from public, anon;
grant execute on function public.assign_complaint(bigint, uuid, text, text), public.assign_all(), public.rate_complaint(bigint, integer, text) to authenticated;

-- Purane nizam mein electrician ne khud qabool ki hui shikayatein jaisi hain waisi rahengi (assigned_to pehle se likha hai).
