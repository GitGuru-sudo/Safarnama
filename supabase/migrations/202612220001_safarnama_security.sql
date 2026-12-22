create extension if not exists pgcrypto;

alter table public.meetups add column if not exists idempotency_key uuid;
alter table public.meetup_requests add column if not exists idempotency_key uuid;
create unique index if not exists meetups_idempotency_key_unique on public.meetups(idempotency_key) where idempotency_key is not null;
create unique index if not exists meetup_requests_idempotency_key_unique on public.meetup_requests(idempotency_key) where idempotency_key is not null;
create unique index if not exists unlocks_user_destination_unique on public.unlocks(user_id, destination_id);
create unique index if not exists meetup_requests_meetup_user_unique on public.meetup_requests(meetup_id, user_id);
create index if not exists spots_destination_id_idx on public.spots(destination_id);
create index if not exists unlocks_user_destination_idx on public.unlocks(user_id, destination_id);
create index if not exists meetups_destination_created_idx on public.meetups(destination_id, created_at desc);
create index if not exists meetups_host_idx on public.meetups(host_id);
create index if not exists meetup_requests_meetup_idx on public.meetup_requests(meetup_id);
create index if not exists meetup_requests_user_idx on public.meetup_requests(user_id);

alter table public.profiles enable row level security;
alter table public.destinations enable row level security;
alter table public.spots enable row level security;
alter table public.unlocks enable row level security;
alter table public.meetups enable row level security;
alter table public.meetup_requests enable row level security;

drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles for select using (auth.uid() = id);
drop policy if exists profiles_self_update on public.profiles;
create or replace function public.profile_coins_unchanged(p_id uuid, p_coins int)
returns boolean language sql security definer set search_path = public as $$
  select coins = p_coins from public.profiles where id = p_id;
$$;
revoke execute on function public.profile_coins_unchanged(uuid, int) from public, anon;
grant execute on function public.profile_coins_unchanged(uuid, int) to authenticated;
revoke update on public.profiles from authenticated;
grant update (name, age, terrain, meet_pref) on public.profiles to authenticated;
create policy profiles_self_update on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists profiles_self_insert on public.profiles;
drop policy if exists destinations_read on public.destinations;
create policy destinations_read on public.destinations for select to authenticated, anon using (true);
drop policy if exists spots_read on public.spots;
create policy spots_read on public.spots for select to authenticated, anon using (true);
drop policy if exists unlocks_self_read on public.unlocks;
create policy unlocks_self_read on public.unlocks for select using (auth.uid() = user_id);
drop policy if exists meetups_unlocked_or_owned_read on public.meetups;
create policy meetups_unlocked_or_owned_read on public.meetups for select using (
  auth.uid() = host_id or exists (select 1 from public.unlocks u where u.user_id = auth.uid() and u.destination_id = meetups.destination_id)
);
revoke select on public.meetups from anon, authenticated;
grant select (id, host_id, destination_id, seats, gender_filter, travel_date, created_at) on public.meetups to authenticated;
create or replace view public.meetup_feed with (security_barrier = true) as
select m.id, m.host_id, m.destination_id, m.seats, m.gender_filter, m.travel_date, m.created_at,
       p.name as host_name, p.terrain as host_terrain, d.name as destination_name
from public.meetups m
join public.profiles p on p.id = m.host_id
join public.destinations d on d.id = m.destination_id
where auth.uid() = m.host_id or exists (select 1 from public.unlocks u where u.user_id = auth.uid() and u.destination_id = m.destination_id);
grant select on public.meetup_feed to authenticated;
drop policy if exists requests_self_or_host_read on public.meetup_requests;
create policy requests_self_or_host_read on public.meetup_requests for select using (
  auth.uid() = user_id or exists (select 1 from public.meetups m where m.id = meetup_id and m.host_id = auth.uid())
);
create or replace view public.host_request_feed with (security_barrier = true) as
select r.id, r.meetup_id, r.user_id, r.status, m.host_id, m.destination_id,
       p.name as requester_name, p.terrain as requester_terrain,
       m.travel_date, d.name as destination_name
from public.meetup_requests r
join public.meetups m on m.id = r.meetup_id
join public.profiles p on p.id = r.user_id
join public.destinations d on d.id = m.destination_id
where m.host_id = auth.uid();
grant select on public.host_request_feed to authenticated;

create or replace function public.create_meetup(
  p_destination int, p_seats int, p_gender_filter text, p_contact_type text,
  p_contact_value text, p_travel_date timestamptz, p_idempotency_key uuid default null
) returns public.meetups language plpgsql security definer set search_path = public, pg_temp as $$
declare result public.meetups;
begin
  if auth.uid() is null then raise exception 'session expired'; end if;
  if p_seats < 1 or p_seats > 10 then raise exception 'invalid seats'; end if;
  if p_gender_filter not in ('male','female','any') then raise exception 'invalid gender filter'; end if;
  if p_contact_type not in ('instagram','whatsapp') or length(trim(p_contact_value)) < 3 then raise exception 'invalid contact'; end if;
  if p_travel_date <= now() then raise exception 'travel date must be future'; end if;
  if not exists (select 1 from public.unlocks where user_id = auth.uid() and destination_id = p_destination) then raise exception 'destination locked'; end if;
  if p_idempotency_key is not null then
    select * into result from public.meetups where idempotency_key = p_idempotency_key and host_id = auth.uid();
    if result.id is not null then return result; end if;
  end if;
  insert into public.meetups(host_id, destination_id, seats, gender_filter, contact_type, contact_value, travel_date, idempotency_key)
  values (auth.uid(), p_destination, p_seats, p_gender_filter, p_contact_type, trim(p_contact_value), p_travel_date, p_idempotency_key)
  returning * into result;
  return result;
end; $$;

create or replace function public.request_join(p_meetup int, p_idempotency_key uuid default null)
returns public.meetup_requests language plpgsql security definer set search_path = public as $$
declare result public.meetup_requests; meetup_row public.meetups;
begin
  if auth.uid() is null then raise exception 'session expired'; end if;
  select * into meetup_row from public.meetups where id = p_meetup for update;
  if meetup_row.id is null then raise exception 'meetup not found'; end if;
  if meetup_row.host_id = auth.uid() then raise exception 'cannot join own meetup'; end if;
  if not exists (select 1 from public.unlocks where user_id = auth.uid() and destination_id = meetup_row.destination_id) then raise exception 'destination locked'; end if;
  if (select count(*) from public.meetup_requests where meetup_id = p_meetup and status = 'approved') >= meetup_row.seats then raise exception 'meetup full'; end if;
  if p_idempotency_key is not null then
    select * into result from public.meetup_requests where idempotency_key = p_idempotency_key and user_id = auth.uid();
    if result.id is not null then return result; end if;
  end if;
  if exists (select 1 from public.meetup_requests where meetup_id = p_meetup and user_id = auth.uid()) then
    select * into result from public.meetup_requests where meetup_id = p_meetup and user_id = auth.uid();
    return result;
  end if;
  insert into public.meetup_requests(meetup_id, user_id, status, idempotency_key)
  values (p_meetup, auth.uid(), 'pending', p_idempotency_key)
  returning * into result;
  return result;
end; $$;

create or replace function public.respond_request(p_request int, p_status text)
returns public.meetup_requests language plpgsql security definer set search_path = public as $$
declare result public.meetup_requests; host_id uuid;
begin
  if p_status not in ('approved','rejected') then raise exception 'invalid request status'; end if;
  select m.host_id into host_id from public.meetup_requests r join public.meetups m on m.id = r.meetup_id where r.id = p_request;
  if host_id <> auth.uid() then raise exception 'host only'; end if;
  update public.meetup_requests set status = p_status where id = p_request returning * into result;
  return result;
end; $$;

create or replace function public.get_meetup_contact(p_meetup int)
returns table(contact_type text, contact_value text) language sql security definer set search_path = public as $$
  select m.contact_type, m.contact_value from public.meetups m where m.id = p_meetup and (
    m.host_id = auth.uid() or exists (select 1 from public.meetup_requests r where r.meetup_id = m.id and r.user_id = auth.uid() and r.status = 'approved')
  );
$$;

create or replace function public.get_home_data()
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'profile', (select to_jsonb(p) - 'coins' from public.profiles p where p.id = auth.uid()),
    'unlocks', coalesce((select jsonb_agg(u.destination_id) from public.unlocks u where u.user_id = auth.uid()), '[]'::jsonb),
    'destinations', (select coalesce(jsonb_agg(d order by d.id), '[]'::jsonb) from public.destinations d)
  );
$$;

revoke all on function public.create_meetup from public;
revoke all on function public.request_join from public;
revoke all on function public.respond_request from public;
revoke all on function public.get_meetup_contact from public;
grant execute on function public.create_meetup, public.request_join, public.respond_request, public.get_meetup_contact, public.get_home_data to authenticated;
