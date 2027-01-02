#!/usr/bin/env bash
# Tests the schema on plain Postgres. Usage: PGURL=postgres://... bash supabase/tests/run.sh (needs an empty database)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
q() { psql "$PGURL" -v ON_ERROR_STOP=1 -qtA "$@"; }
q -f "$here/local_stubs.sql" >/dev/null
q -f "$here/../migrations/20261229120000_core.sql" >/dev/null
q -f "$here/../migrations/20270102120000_helper_profile.sql" >/dev/null
q -f "$here/../migrations/20270102130000_long_experience.sql" >/dev/null
ok() { if [ "$2" = "$3" ]; then echo "PASS $1"; else echo "FAIL $1: got '$2', want '$3'"; exit 1; fi; }
F=00000000-0000-0000-0000-0000000000f1; F2=00000000-0000-0000-0000-0000000000f2
q >/dev/null <<SQL
insert into auth.users select ('00000000-0000-0000-0000-0000000000f'||i)::uuid from generate_series(1,2) i;
insert into auth.users select ('00000000-0000-0000-0000-0000000001'||lpad(i::text,2,'0'))::uuid from generate_series(1,20) i;
insert into public.people (id, role, lang, field) values ('$F','founder','ta','food'),('$F2','founder','en','food');
insert into public.people (id, role, lang, field, verified) select id,'helper','en','food',true from auth.users where id::text like '%00000001__';
insert into public.conversations (person_id) select id from public.people;
SQL
new_request() { q -c "with r as (insert into public.requests (founder_id, kind, summary) values ('$1','advice','test') returning id) select id from r" | head -1; }
R=$(new_request $F)
q -c "insert into public.offers (request_id, helper_id) select '$R', id from public.people where role='helper'"
H1=00000000-0000-0000-0000-000000000101
ok "no consent means no chat" "$(q -c "select coalesce(public.accept_offer('$R','$H1')::text,'none')")" none
q -c "update public.offers set status='sent'; insert into public.consents (person_id,purpose,ref_id,granted) values ('$F','connect','$R',true)"
tmp=$(mktemp -d)
for i in $(seq 1 20); do n=$(printf %02d "$i"); q -c "set role service_role; select public.accept_offer('$R','00000000-0000-0000-0000-0000000001$n')" >"$tmp/$i" & done; wait
ok "20 helpers accept at once, one wins" "$(cat "$tmp"/* | grep -c -- '-')" 1
ok "one chat row" "$(q -c "select count(*) from public.chats")" 1
ok "others marked late" "$(q -c "select count(*) from public.offers where status='late'")" 19
ok "both people moved to chat" "$(q -c "select count(*) from public.conversations where step='CHAT'")" 2
R2=$(new_request $F2)
q -c "insert into public.offers (request_id, helper_id) values ('$R2','$H1'); update public.requests set expires_at=now()-interval '1 second' where id='$R2'"
for i in 1 2 3 4; do q -c "select public.expire_requests()" >"$tmp/e$i" & done; wait
ok "4 workers, request expired once" "$(q -c "select count(*) from public.messages where text_key='nobody_free'")" 1
q -c "insert into public.followups (founder_id, due_at, simulated) values ('$F2', now(), true)"
for i in 1 2 3 4; do q -c "select public.ask_due_followups()" >"$tmp/d$i" & done; wait
ok "4 workers, day 5 asked once" "$(q -c "select count(*) from public.messages where text_key='day5_ask'")" 1
as() { q -c "set role authenticated" -c "set request.jwt.claim.sub='$1'" -c "$2"; }
ok "founder reads own feed" "$(as $F2 'select count(*) from public.messages')" 2
ok "founder cannot read another feed" "$(as $F 'select count(*) from public.messages')" 0
ok "browser cannot write" "$(as $F "insert into public.messages (feed_id, who) values ('$F','me')" 2>&1 | grep -c 'permission denied')" 1
ok "browser cannot verify itself" "$(as $H1 'update public.people set verified=true' 2>&1 | grep -c 'permission denied')" 1
ok "browser cannot read stories" "$(as $F 'select count(*) from public.stories' 2>&1 | grep -c 'permission denied')" 1
ok "browser cannot call server functions" "$(as $F "select public.accept_offer('$R','$H1')" 2>&1 | grep -c 'permission denied')" 1
ok "live channel hears only its owner" "$(q -c "set role authenticated" -c "set request.jwt.claim.sub='$F2'" -c "set realtime.topic='feed:$F'" -c 'select count(*) from realtime.messages')" 0
for i in $(seq 1 30); do q -c "select public.allow_action('$F','say',20,3600)" >"$tmp/r$i" & done; wait
ok "rate limit lets 20 of 30 through" "$(cat "$tmp"/r* | grep -c t)" 20
for i in $(seq 1 30); do q -c "select public.spend('sarvam',1,10)" >"$tmp/s$i" & done; wait
ok "daily cap stops at 10" "$(cat "$tmp"/s* | grep -c t)" 10
q -c "insert into public.messages (feed_id, who, client_id) values ('$F','me','$R')"
ok "same message twice is refused" "$(q -c "insert into public.messages (feed_id, who, client_id) values ('$F','me','$R')" 2>&1 | grep -c 'duplicate key')" 1
q -c "delete from auth.users where id='$F2'"
ok "deleting a person removes their rows" "$(q -c "select count(*) from public.messages where feed_id='$F2'")" 0
q -c "update public.people set work_kind='marketing', sectors='{food}', solved='{customers}' where id='$H1'"
ok "new kinds of helper are kept" "$(q -c "select work_kind || sectors[1] || solved[1] from public.people where id='$H1'")" marketingfoodcustomers
q -c "update public.people set experience=repeat('a',5000) where id='$H1'"
ok "a long experience is kept" "$(q -c "select char_length(experience) from public.people where id='$H1'")" 5000
ok "an unknown kind is refused" "$(q -c "update public.people set work_kind='wizard' where id='$H1'" 2>&1 | grep -c people_work_kind_check)" 1
ok "browser cannot claim experience" "$(as $H1 "update public.people set solved='{pricing}'" 2>&1 | grep -c 'permission denied')" 1
echo "All schema tests passed"
