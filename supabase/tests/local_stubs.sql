-- Stand-ins for the parts Supabase provides, so the schema can be tested on plain Postgres.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema realtime; create schema storage;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table realtime.messages (id bigserial, topic text, extension text, event text, payload jsonb, private boolean);
alter table realtime.messages enable row level security;
create function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic', true) $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
$$ insert into realtime.messages (topic, extension, event, payload, private) values (topic, 'broadcast', event, payload, private) $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
grant usage on schema auth, realtime, public to anon, authenticated, service_role;
grant select on realtime.messages to authenticated;
