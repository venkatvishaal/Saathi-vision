-- Saathi core schema. The browser may only read its own rows. Every write goes through the server.
create schema if not exists private;

create table public.people (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('founder', 'helper')),
  lang text not null check (lang in ('ta', 'en')),
  display_name text check (char_length(display_name) <= 60),
  work_kind text not null default 'founder' check (work_kind in ('founder', 'banker', 'other')),
  field text,
  district text, state text, country text not null default 'India',
  years int not null default 0 check (years between 0 and 80),
  verified boolean not null default false,
  free_until timestamptz,
  asked_count int not null default 0,
  helped_count int not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index people_free_helpers_idx on public.people (work_kind, field, free_until)
  where role = 'helper' and verified;

create table public.conversations (
  person_id uuid primary key references public.people (id) on delete cascade,
  step text not null default 'PROBLEM',
  data jsonb not null default '{}',
  version int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.people (id) on delete cascade,
  kind text not null check (kind in ('money', 'advice')),
  field text, problem text, cause text,
  summary text not null check (char_length(summary) <= 300),
  is_local boolean not null default false,
  status text not null default 'asking' check (status in ('asking', 'connected', 'closed', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '3 minutes'
);
create unique index requests_one_open_idx on public.requests (founder_id) where status in ('asking', 'connected');
create index requests_expiry_idx on public.requests (expires_at) where status = 'asking';

create table public.offers (
  request_id uuid not null references public.requests (id) on delete cascade,
  helper_id uuid not null references public.people (id) on delete cascade,
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined', 'late')),
  why text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (request_id, helper_id)
);
create index offers_helper_idx on public.offers (helper_id, status);

create table public.chats (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.requests (id) on delete cascade,
  founder_id uuid not null references public.people (id) on delete cascade,
  helper_id uuid not null references public.people (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  reported boolean not null default false
);
-- A helper can be in one open chat at a time.
create unique index chats_one_open_helper_idx on public.chats (helper_id) where ended_at is null;
create index chats_founder_idx on public.chats (founder_id);
create index chats_helper_idx on public.chats (helper_id);

-- One row per person who sees it. A live chat message is written twice, once in each feed.
create table public.messages (
  id bigint generated always as identity primary key,
  feed_id uuid not null references public.people (id) on delete cascade,
  chat_id uuid references public.chats (id) on delete cascade,
  who text not null check (who in ('me', 'saathi', 'other')),
  kind text not null default 'text' check (kind in ('text', 'account', 'story', 'request', 'notice')),
  text_key text,
  body text check (char_length(body) <= 2000),
  body_original text check (char_length(body_original) <= 2000),
  voice_path text,
  data jsonb not null default '{}',
  client_id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unique (feed_id, client_id)
);
create index messages_feed_idx on public.messages (feed_id, id);
create index messages_chat_idx on public.messages (chat_id);

create table public.checks (
  id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.people (id) on delete cascade,
  input jsonb not null, result jsonb not null, cause text not null,
  created_at timestamptz not null default now()
);
create index checks_founder_idx on public.checks (founder_id, created_at desc);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  helper_id uuid references public.people (id) on delete set null,
  kind text not null check (kind in ('story', 'lesson')),
  field text not null, problem text not null, stage text not null,
  text_en text not null check (char_length(text_en) <= 600),
  text_ta text not null check (char_length(text_ta) <= 900),
  teller_name text,
  approved boolean not null default false,
  worked_count int not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index stories_find_idx on public.stories (problem, field, worked_count desc) where approved;
create index stories_helper_idx on public.stories (helper_id);

create table public.followups (
  id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.people (id) on delete cascade,
  story_id uuid references public.stories (id) on delete set null,
  helper_id uuid references public.people (id) on delete set null,
  due_at timestamptz not null default now() + interval '5 days',
  status text not null default 'waiting' check (status in ('waiting', 'asked', 'done')),
  outcome text check (outcome in ('worked', 'partly', 'not_tried', 'failed')),
  simulated boolean not null default false
);
create index followups_due_idx on public.followups (due_at) where status = 'waiting';
create index followups_founder_idx on public.followups (founder_id);
create index followups_story_idx on public.followups (story_id);
create index followups_helper_idx on public.followups (helper_id);

create table public.consents (
  id bigint generated always as identity primary key,
  person_id uuid not null references public.people (id) on delete cascade,
  purpose text not null check (purpose in ('join', 'connect', 'share_story')),
  ref_id uuid,
  granted boolean not null,
  created_at timestamptz not null default now()
);
create index consents_person_idx on public.consents (person_id, purpose, ref_id);

create table public.rate_limits (
  person_id uuid not null references public.people (id) on delete cascade,
  action text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (person_id, action, window_start)
);

create table public.usage_daily (
  provider text not null,
  day date not null,
  units numeric not null default 0,
  primary key (provider, day)
);

-- Access rules. Reading your own rows is all a browser can do.
do $$
declare t text;
begin
  foreach t in array array['people','conversations','requests','offers','chats','messages','checks',
    'stories','followups','consents','rate_limits','usage_daily'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

grant select on public.people, public.messages, public.checks to authenticated;
create policy "read own profile" on public.people for select to authenticated using ((select auth.uid()) = id);
create policy "read own feed" on public.messages for select to authenticated using ((select auth.uid()) = feed_id);
create policy "read own checks" on public.checks for select to authenticated using ((select auth.uid()) = founder_id);

-- First helper wins. The row lock taken by UPDATE makes the second helper wait, then find it taken.
create function public.accept_offer(p_request uuid, p_helper uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_founder uuid; v_chat uuid;
begin
  if not exists (select 1 from public.offers where request_id = p_request and helper_id = p_helper and status = 'sent') then
    return null;
  end if;
  if exists (select 1 from public.chats where helper_id = p_helper and ended_at is null) then
    return null;
  end if;
  update public.requests r set status = 'connected'
   where r.id = p_request and r.status = 'asking' and r.expires_at > now()
     and exists (select 1 from public.consents c where c.person_id = r.founder_id
                 and c.purpose = 'connect' and c.ref_id = r.id and c.granted)
  returning r.founder_id into v_founder;
  if v_founder is null then
    update public.offers set status = 'late' where request_id = p_request and helper_id = p_helper and status = 'sent';
    return null;
  end if;
  insert into public.consents (person_id, purpose, ref_id, granted) values (p_helper, 'connect', p_request, true);
  insert into public.chats (request_id, founder_id, helper_id) values (p_request, v_founder, p_helper) returning id into v_chat;
  update public.offers set status = case when helper_id = p_helper then 'accepted' else 'late' end
   where request_id = p_request and status = 'sent';
  update public.conversations set step = 'CHAT', version = version + 1, updated_at = now(),
    data = data || jsonb_build_object('chat_id', v_chat) where person_id in (v_founder, p_helper);
  return v_chat;
end $$;

-- Several workers can run these at once: each skips rows another worker holds.
create function public.expire_requests() returns int
language plpgsql security invoker set search_path = '' as $$
declare n int;
begin
  with due as (
    select id from public.requests where status = 'asking' and expires_at <= now()
    order by expires_at limit 200 for update skip locked
  ), done as (
    update public.requests r set status = 'expired' from due where r.id = due.id returning r.id, r.founder_id
  ), closed as (
    update public.offers o set status = 'late' from done where o.request_id = done.id and o.status = 'sent' returning 1
  ), moved as (
    update public.conversations c set step = 'NOBODY_FREE', version = version + 1, updated_at = now()
      from done where c.person_id = done.founder_id returning 1
  )
  insert into public.messages (feed_id, who, kind, text_key) select founder_id, 'saathi', 'notice', 'nobody_free' from done;
  get diagnostics n = row_count;
  return n;
end $$;

create function public.ask_due_followups() returns int
language plpgsql security invoker set search_path = '' as $$
declare n int;
begin
  with due as (
    select id from public.followups where status = 'waiting' and due_at <= now()
    order by due_at limit 200 for update skip locked
  ), asked as (
    update public.followups f set status = 'asked' from due where f.id = due.id returning f.id, f.founder_id, f.simulated
  ), moved as (
    update public.conversations c set step = 'DAY5', version = version + 1, updated_at = now(),
      data = c.data || jsonb_build_object('followup_id', asked.id)
      from asked where c.person_id = asked.founder_id returning 1
  )
  insert into public.messages (feed_id, who, kind, text_key, data)
    select founder_id, 'saathi', 'notice', 'day5_ask', jsonb_build_object('simulated', simulated) from asked;
  get diagnostics n = row_count;
  return n;
end $$;

-- Limits live in the database, so they hold however many servers are running.
create function public.allow_action(p_person uuid, p_action text, p_max int, p_seconds int) returns boolean
language sql security invoker set search_path = '' as $$
  insert into public.rate_limits as r (person_id, action, window_start)
  values (p_person, p_action, to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds))
  on conflict (person_id, action, window_start) do update set hits = r.hits + 1
  returning r.hits <= p_max;
$$;

create function public.spend(p_provider text, p_units numeric, p_daily_cap numeric) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare ok boolean;
begin
  if p_units > p_daily_cap then return false; end if;
  insert into public.usage_daily as u (provider, day, units) values (p_provider, current_date, p_units)
  on conflict (provider, day) do update set units = u.units + excluded.units
    where u.units + excluded.units <= p_daily_cap
  returning true into ok;
  return coalesce(ok, false);
end $$;

revoke execute on function public.accept_offer(uuid, uuid), public.expire_requests(), public.ask_due_followups(),
  public.allow_action(uuid, text, int, int), public.spend(text, numeric, numeric) from public, anon, authenticated;
grant execute on function public.accept_offer(uuid, uuid), public.expire_requests(), public.ask_due_followups(),
  public.allow_action(uuid, text, int, int), public.spend(text, numeric, numeric) to service_role;

-- Live updates: every new message goes to its owner's private channel.
create function private.push_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('id', new.id), 'message', 'feed:' || new.feed_id::text, true);
  return null;
end $$;
revoke execute on function private.push_message() from public;
create trigger messages_push after insert on public.messages for each row execute function private.push_message();

create policy "listen to own feed" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and (select realtime.topic()) = 'feed:' || (select auth.uid())::text);

insert into storage.buckets (id, name, public, file_size_limit)
  values ('voice', 'voice', false, 4000000) on conflict (id) do nothing;
