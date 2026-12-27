-- ============================================================================
-- 0120 — the people of a business, their PIN, and who signs each thing.
--
-- Section 1 the wall. 2 who is a person already. 3 adding, changing, removing. 4 the PIN.
-- 5 who signs. 6 a turn that arrives later. 7 the same person with an account. 8 who leaves.
--
-- Every call is made AS THE PERSON, under `set role authenticated`.
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK, so `now()` is one moment throughout.
-- ============================================================================
\set ON_ERROR_STOP on
\timing off

begin;

create table public._verify (n serial, label text, passed boolean, detail text);

create function public.chk(p_label text, p_cond boolean, p_detail text default '')
returns void language sql as $$
  insert into public._verify (label, passed, detail) values (p_label, coalesce(p_cond, false), p_detail);
  select null::void;
$$;

create table public._answer (who text primary key, body jsonb);
grant all on public._answer to authenticated;
create function public._call_as_me(p_who text, p_sql text)
returns text language plpgsql as $$
declare v_body jsonb;
begin
  execute p_sql into v_body;
  insert into public._answer (who, body) values (p_who, v_body)
  on conflict (who) do update set body = excluded.body;
  return 'ok';
exception when others then
  return sqlstate;
end;
$$;
grant execute on function public._call_as_me(text, text) to authenticated;
create function public._es(p_who uuid)
returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_who), true);
  select null::void;
$$;
create function public._body(p_who text)
returns jsonb language sql as $$ select body from public._answer where who = p_who $$;
-- As `p_who`: the call's answer kept under `p_as`, or its refusal's code answered.
create function public._as(p_who uuid, p_as text, p_sql text)
returns text language plpgsql as $$
declare v text;
begin
  perform public._es(p_who);
  set local role authenticated;
  v := public._call_as_me(p_as, p_sql);
  reset role;
  return v;
end;
$$;
-- An id a phone would make, readable here: a letter for the kind, then its number.
create function public._id(p_kind text, p_n integer)
returns uuid language sql immutable as $$
  select (lpad(to_hex(ascii(p_kind)), 8, '0') || '-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid
$$;
create function public._take(p_who uuid, p_as text, p_ws uuid, p_order jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.take_order(%L, %L::jsonb)', p_ws, p_order))
$$;
-- Order `p_n`, one line of its own number, with whatever `p_more` says over it.
create function public._order(p_n integer, p_more jsonb default '{}', p_line jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('o', p_n), 'channel', 'mostrador', 'eat', 'aqui', 'lines',
           jsonb_build_array(jsonb_build_object('id', public._id('l', p_n), 'name', 'Tamal', 'price', '20') || p_line)) || p_more
$$;
create function public._state(p_who uuid, p_as text, p_ws uuid, p_n integer, p_state text, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.set_order_state(%L, %L, %L, %L)', p_ws, public._id('o', p_n), p_state, p_at))
$$;

\set mari    '\'0120aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0120aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0120aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0120aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0120aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0120@example.mx', jsonb_build_object('full_name', n || ' 0120')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0120', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0120', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0120') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0120', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0120'), (:'ws', :otro, 'staff', 'Otro 0120');
-- Cook works at the first place; Otro at the second alone.
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, case when m.user_id = :cook then :'loc'::uuid else :'loc2'::uuid end, m.workspace_id
  from public.workspace_member m where m.workspace_id = :'ws' and m.user_id in (:cook, :otro);


create function public._change(p_who uuid, p_as text, p_ws uuid, p_n integer, p_change jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.change_order(%L, %L, %L::jsonb)', p_ws, public._id('o', p_n), p_change))
$$;
create function public._cancel(p_who uuid, p_as text, p_ws uuid, p_n integer, p_reason text, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.cancel_order(%L, %L, %L, %L)', p_ws, public._id('o', p_n), p_reason, p_at))
$$;
-- A line numbered `p_n`; and line `p_n` of the answer kept under `p_as`.
create function public._line(p_n integer, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('l', p_n), 'name', 'Tamal', 'price', '20') || p_more
$$;
create function public._of(p_as text, p_n integer)
returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'lines') e where e ->> 'id' = public._id('l', p_n)::text
$$;
update servicio.feature_switch set is_on = true where name = 'pedidos';


create function public._deletes(p_sql text)
returns text language plpgsql as $$
begin
  execute p_sql;
  return 'deleted';
exception when others then return sqlstate; end;
$$;
create function public._pay(p_who uuid, p_as text, p_ws uuid, p_n integer, p_payments jsonb, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.pay_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', p_n), p_payments, p_at))
$$;
-- Payment `p_n`, in cash unless `p_more` says otherwise.
create function public._cash(p_n integer, p_amount text, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('y', p_n), 'method', 'efectivo', 'amount', p_amount) || p_more
$$;
create function public._back(p_who uuid, p_as text, p_ws uuid, p_pay integer, p_n integer, p_amount text, p_more jsonb default '{}')
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.refund_payment(%L, %L, %L::jsonb)', p_ws, public._id('y', p_pay),
    jsonb_build_object('id', public._id('y', p_n), 'amount', p_amount, 'reason', 'Me equivoqué') || p_more))
$$;
create function public._off(p_who uuid, p_as text, p_ws uuid, p_n integer, p_discount jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.discount_order(%L, %L, %L::jsonb)', p_ws, public._id('o', p_n), p_discount))
$$;
-- total, paid and due of the answer kept under `p_as`.
create function public._tpd(p_as text)
returns text language sql as $$
  select concat_ws(' ', public._body(p_as) ->> 'total', public._body(p_as) ->> 'paid', public._body(p_as) ->> 'due')
$$;
create function public._pago(p_as text, p_n integer)
returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'payments') e where e ->> 'id' = public._id('y', p_n)::text
$$;


update public.workspace_member set role = 'manager' where workspace_id = :'ws' and user_id = :otro;
create function public._team(p_who uuid, p_as text, p_ws uuid)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.my_team(%L)', p_ws)) $$;
create function public._save(p_who uuid, p_as text, p_ws uuid, p_n integer, p_more jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_person(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('p', p_n)) || p_more))
$$;
create function public._setpin(p_who uuid, p_as text, p_ws uuid, p_person uuid, p_pin text)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.set_person_pin(%L, %L, %L)', p_ws, p_person, p_pin)) $$;
create function public._enter(p_who uuid, p_as text, p_ws uuid, p_n integer, p_person uuid, p_more jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.open_turn(%L, %L::jsonb)', p_ws,
    jsonb_build_object('id', public._id('t', p_n), 'person_id', p_person) || p_more))
$$;
create function public._link(p_who uuid, p_as text, p_ws uuid, p_person uuid, p_account uuid)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.link_person(%L, %L, %L)', p_ws, p_person, p_account)) $$;
-- The person of a login.
create function public._p(p_ws uuid, p_user uuid)
returns uuid language sql as $$ select id from servicio.person where workspace_id = p_ws and user_id = p_user $$;
create function public._of_team(p_as text, p_id uuid)
returns jsonb language sql as $$ select e from jsonb_array_elements(public._body(p_as) -> 'people') e where e ->> 'id' = p_id::text $$;
-- An order taken in a turn.
create function public._in(p_who uuid, p_as text, p_ws uuid, p_n integer, p_turn uuid)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.take_order(%L, %L::jsonb, %L)', p_ws, public._order(p_n), p_turn))
$$;


-- ---- 1. the wall -----------------------------------------------------------------------------
select public.chk('1.1 Wera''s switch is written, off', (select not is_on from servicio.feature_switch where name = 'equipo'));
select public.chk('1.2 ⚠️ no client role reads or writes any of the five tables, nor runs anything of servicio here',
  not exists (select 1 from (values ('anon'), ('authenticated')) r (r),
    (values ('person'), ('person_pin'), ('person_turn'), ('person_turn_missing'), ('apartado_handover')) t (t)
    where has_table_privilege(r, 'servicio.' || t, 'select, insert, update, delete, truncate, references, trigger'))
  and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'servicio' and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))
      and p.proname in ('sign_as', 'signer', 'sign_later', 'sign_row', 'signatures', 'sign_completed', 'person_name', 'person_level',
        'person_works', 'signed', 'signed_how', 'person_answer', 'person_mine', 'person_pin_mixed', 'pin_refused', 'is_device', 'person_of_a_member', 'person_of_no_member',
        'take_order', 'set_order_state', 'change_order', 'cancel_order', 'pay_order', 'refund_payment', 'discount_order', 'hand_over_reservation')));
select public.chk('1.3 who has not signed in runs none of the seven, and each write is there once: its turn is never ambiguous',
  not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
    and p.proname in ('my_team', 'save_person', 'remove_person', 'set_person_pin', 'link_person', 'open_turn', 'close_turn'))
  and (select count(*) = 8 and count(distinct proname) = 8 from pg_proc where pronamespace = 'public'::regnamespace
    and proname in ('take_order', 'set_order_state', 'change_order', 'cancel_order', 'pay_order', 'refund_payment', 'discount_order', 'hand_over_reservation')
    and pg_get_function_arguments(oid) like '%p\_turn uuid DEFAULT NULL::uuid%'));


-- ---- 2. who is a person already --------------------------------------------------------------
select public._team(:cook, 'eq', :'ws') as r2 \gset
select public.chk('2.1 each login is a person, with her membership''s name and level; any member reads them; not offered', :'r2' = 'ok'
  and public._body('eq') -> 'offered' = 'false'::jsonb and jsonb_array_length(public._body('eq') -> 'people') = 3
  and public._of_team('eq', public._p(:'ws', :cook)) @> '{"name": "Cook 0120", "level": "staff", "posts": [], "me": true, "has_account": true, "has_pin": false, "works": true}'
  and public._of_team('eq', public._p(:'ws', :mari)) @> '{"level": "owner", "me": false}'
  and public._of_team('eq', public._p(:'ws', :otro)) ->> 'level' = 'manager', public._body('eq')::text);
select public._team(:tendera, 'aj', :'ws') as r2b \gset
select public._team(:tendera, 'ti', :'ws_t') as r2c \gset
select public.chk('2.2 another business''s owner reads nothing of it, and a shop has its people too', :'r2b' = '42501' and :'r2c' = 'ok'
  and jsonb_array_length(public._body('ti') -> 'people') = 1);
update public.workspace_member set display_name = 'Cocinera 0120' where workspace_id = :'ws' and user_id = :cook;
select public._team(:cook, 'eq', :'ws') as r2d \gset
select public.chk('2.3 her name changed is changed here: it is read, never copied', public._of_team('eq', public._p(:'ws', :cook)) ->> 'name' = 'Cocinera 0120'
  and (select name is null and level is null from servicio.person where id = public._p(:'ws', :cook)));
select public._team(:mari, 'du', :'ws') as r2e \gset
select public.chk('2.4 only the owner is told whose membership each is, to end it; an owner''s is told to nobody', :'r2e' = 'ok'
  and public._of_team('du', public._p(:'ws', :cook)) ->> 'user_id' = :cook::text and public._of_team('du', public._p(:'ws', :otro)) ->> 'user_id' = :otro::text
  and public._of_team('du', public._p(:'ws', :mari)) ->> 'user_id' is null and public._of_team('du', public._p(:'ws', :mari)) ? 'user_id'
  and not exists (select 1 from jsonb_array_elements(public._body('eq') -> 'people') e where e ->> 'user_id' is not null), public._body('du')::text);


-- ---- 3. adding, changing, removing -----------------------------------------------------------
select public._save(:mari, 'x', :'ws', 1, '{"name": "Lupe"}') as r3 \gset
select public._setpin(:mari, 'x', :'ws', public._p(:'ws', :mari), '1234') as r3b \gset
select public.chk('3.1 ⚠️ off, nobody is added and no PIN is set', :'r3' = 'TD024' and :'r3b' = 'TD024' and not exists (select 1 from servicio.person_pin where workspace_id = :'ws')
  and not exists (select 1 from servicio.person where user_id is null and workspace_id = :'ws'), :'r3' || ' ' || :'r3b');
-- The owner lets her manager keep the team (`0121`, whose suite holds that she must).
insert into servicio.manager_rule (workspace_id, what, set_by) values (:'ws', 'equipo', :mari);
update servicio.feature_switch set is_on = true where name = 'equipo';
select public._save(:mari, 'lupe', :'ws', 1, '{"name": " Lupe ", "posts": ["mesas", "caja", "mesas"]}') as r3c \gset
select public._save(:mari, 'lupe2', :'ws', 1, '{"posts": ["cocina"]}') as r3d \gset
select public.chk('3.2 the owner adds one with no account, of the team unless said; a key left out stays', :'r3c' = 'ok' and :'r3d' = 'ok'
  and public._body('lupe') @> '{"name": "Lupe", "level": "staff", "posts": ["caja", "mesas"], "has_account": false, "me": false, "works": true}'
  and public._body('lupe2') @> '{"name": "Lupe"}' and public._body('lupe2') -> 'posts' = '["cocina"]', public._body('lupe')::text);
select string_agg(r, ' ' order by i) as r3e from (values
  (1, public._save(:cook, 'x', :'ws', 2, '{"name": "Yo"}')),
  (2, public._save(:otro, 'x', :'ws', 2, '{"name": "Beto"}')),
  (3, public._save(:otro, 'x', :'ws', 3, '{"name": "Jefe", "level": "manager"}')),
  (4, public._save(:mari, 'x', :'ws', 3, '{"name": "Jefe", "level": "manager"}')),
  (5, public._save(:otro, 'x', :'ws', 3, '{"name": "Otro nombre"}')),
  (6, public._save(:otro, 'x', :'ws', 1, '{"level": "manager"}')),
  (7, public._save(:tendera, 'x', :'ws', 4, '{"name": "Ajena"}'))) x (i, r) \gset
select public.chk('3.3 ⚠️ staff adds nobody; a manager adds staff, and neither makes nor touches a manager', :'r3e' = '42501 ok 42501 ok 42501 42501 42501', :'r3e');
select string_agg(r, ' ' order by i) as r3f from (values
  (1, public._save(:mari, 'x', :'ws', 5, '{}')), (2, public._save(:mari, 'x', :'ws', 5, '{"name": "A", "level": "owner"}')),
  (3, public._save(:mari, 'x', :'ws', 5, '{"name": "A", "posts": ["jefa"]}')), (4, public._save(:mari, 'x', :'ws', 5, '{"name": "A", "rfc": "x"}')),
  (5, public._save(:mari, 'x', :'ws', 5, '{"name": "   "}'))) x (i, r) \gset
select public._as(:mari, 'suyo', format('select public.save_person(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._p(:'ws', :cook), 'name', 'Otra'))) as r3g \gset
select public._as(:mari, 'suyo', format('select public.save_person(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._p(:'ws', :cook), 'posts', '["cocina"]'::jsonb))) as r3h \gset
select public.chk('3.4 what is not a person is refused; of who has an account only her posts are changed here', :'r3f' = '22023 22023 22023 22023 22023'
  and :'r3g' = '22023' and :'r3h' = 'ok' and public._body('suyo') @> '{"name": "Cocinera 0120", "level": "staff", "posts": ["cocina"]}', :'r3f' || ' ' || :'r3g' || ' ' || :'r3h');


-- ---- 4. the PIN ------------------------------------------------------------------------------
select string_agg(r, ' ' order by i) as r4 from (values
  (1, public._setpin(:mari, 'l', :'ws', public._id('p', 1), '4821')), (2, public._setpin(:mari, 'x', :'ws', public._id('p', 2), '4821')),
  (3, public._setpin(:cook, 'c', :'ws', public._p(:'ws', :cook), '654321')), (4, public._setpin(:cook, 'x', :'ws', public._id('p', 1), '1111')),
  (5, public._setpin(:otro, 'x', :'ws', public._id('p', 3), '1111')), (6, public._setpin(:otro, 'x', :'ws', public._p(:'ws', :mari), '1111')),
  (7, public._setpin(:mari, 'x', :'ws', public._id('p', 1), '123')), (8, public._setpin(:mari, 'x', :'ws', public._id('p', 1), '1234567')),
  (9, public._setpin(:mari, 'x', :'ws', public._id('p', 1), '12a4')), (10, public._setpin(:mari, 'x', :'ws', public._id('p', 9), '1234'))) x (i, r) \gset
select public.chk('4.1 the owner sets anybody''s and each account her own; a manager''s is the owner''s alone; four to six digits',
  :'r4' = 'ok ok ok 42501 42501 42501 22023 22023 22023 22023' and public._body('l') -> 'has_pin' = 'true'::jsonb, :'r4');
select public.chk('4.2 ⚠️ nobody can read a PIN: the same one is kept differently for two people, hashed with the secret, and is in no answer',
  (select count(distinct hash) = 3 and bool_and(hash like '$2a$10$%') from servicio.person_pin where workspace_id = :'ws')
  and not exists (select 1 from servicio.person_pin where hash = extensions.crypt('4821', hash))
  and (select hash = extensions.crypt(servicio.person_pin_mixed('4821'), hash) from servicio.person_pin where person_id = public._id('p', 1))
  and not exists (select 1 from public._answer where body::text ~ '4821|654321|\$2a\$|hash'));
select public._enter(:cook, 'e1', :'ws', 1, public._id('p', 1), '{"pin": "4821"}') as r4b \gset
select public._enter(:cook, 'e1b', :'ws', 1, public._id('p', 1), '{"pin": "4821"}') as r4c \gset
select public._enter(:cook, 'x', :'ws', 1, public._id('p', 2), '{"pin": "4821"}') as r4d \gset
select public.chk('4.3 her PIN opens her turn under the login of the device; sent again it is the same; its id is nobody else''s', :'r4b' = 'ok' and :'r4c' = 'ok' and :'r4d' = '22023'
  and public._body('e1') @> '{"entered": true, "checked": "pin"}' and public._body('e1') = public._body('e1b')
  and (select count(*) = 1 and bool_and(by_user = :cook) from servicio.person_turn where workspace_id = :'ws'), public._body('e1')::text);
-- Wrong, one after another: what each answers.
create function public._wrong(p_n integer)
returns text language plpgsql as $$
declare v text := '';
begin
  for i in 1 .. p_n loop
    perform public._enter('0120aaaa-0000-4000-8000-000000000002', 'w', (select workspace_id from servicio.person where id = public._id('p', 1)), 100 + i, public._id('p', 1), '{"pin": "0000"}');
    v := v || coalesce(public._body('w') ->> 'tries_left', left(public._body('w') ->> 'why', 1));
  end loop;
  return v;
end;
$$;
select public._wrong(6) as w1 \gset
select public._enter(:cook, 'buena', :'ws', 200, public._id('p', 1), '{"pin": "4821"}') as r4e \gset
select public.chk('4.4 ⚠️ five wrong close it for a minute, and then not even the right one is tried', :'w1' = '43210c'
  and public._body('buena') @> '{"entered": false, "why": "cerrado", "person": {"pin_closed": "un_rato"}}'
  and (select wrong = 5 and closed_until = now() + interval '1 minute' from servicio.person_pin where person_id = public._id('p', 1))
  and not exists (select 1 from servicio.person_turn where id = public._id('t', 200)), :'w1');
update servicio.person_pin set closed_until = now() where person_id = public._id('p', 1);
select public._wrong(5) as w2 \gset
select closed_until - now() as c2 from servicio.person_pin where person_id = public._id('p', 1) \gset
update servicio.person_pin set closed_until = now() where person_id = public._id('p', 1);
select public._wrong(5) as w3 \gset
select closed_until - now() as c3 from servicio.person_pin where person_id = public._id('p', 1) \gset
update servicio.person_pin set closed_until = now() where person_id = public._id('p', 1);
select public._wrong(6) as w4 \gset
select public._team(:cook, 'eq', :'ws') as r4f \gset
select public.chk('4.5 ten for five minutes, fifteen for fifteen, and at twenty until a new one is set', :'w2' = '43210' and :'c2' = '00:05:00'
  and :'w3' = '43210' and :'c3' = '00:15:00' and :'w4' = '43210c' and public._of_team('eq', public._id('p', 1)) @> '{"pin_closed": "hasta_cambiarlo", "pin_closed_until": null}',
  concat_ws(' ', :'w2', :'c2', :'w3', :'c3', :'w4'));
select public._setpin(:otro, 'n', :'ws', public._id('p', 1), '7070') as r4g \gset
select public._wrong(2) as w5 \gset
select public._enter(:cook, 'nueva', :'ws', 201, public._id('p', 1), '{"pin": "7070"}') as r4h \gset
select public.chk('4.6 a manager sets staff a new one and it opens; entering clears the wrong ones', :'r4g' = 'ok' and public._body('nueva') -> 'entered' = 'true'::jsonb
  and (select wrong = 0 from servicio.person_pin where person_id = public._id('p', 1)));
select public._enter(:cook, 'sin', :'ws', 202, public._p(:'ws', :otro), '{"pin": "7070"}') as r4i \gset
select string_agg(r, ' ' order by i) as r4j from (values
  (1, public._enter(:tendera, 'x', :'ws', 203, public._id('p', 1), '{"pin": "7070"}')), (2, public._enter(:cook, 'x', :'ws', 203, public._id('p', 1), '{}')),
  (3, public._enter(:cook, 'x', :'ws', 203, public._id('p', 1), '{"checked": "pin"}')), (4, public._enter(:cook, 'x', :'ws', 203, public._id('p', 1), '{"pin": "7070", "checked": "aparato"}')),
  (5, public._enter(:cook, 'x', :'ws', 203, public._p(:'ws_t', :tendera), '{"checked": "aparato"}'))) x (i, r) \gset
select public.chk('4.7 with no PIN nobody enters; a device never says that the PIN was checked here; another business''s person is nobody',
  public._body('sin') = '{"entered": false, "why": "sin_pin"}' and :'r4j' = '42501 22023 22023 22023 22023', :'r4j');


update servicio.feature_switch set is_on = false where name = 'equipo';
select public._enter(:cook, 'apagado', :'ws', 204, public._id('p', 1), '{"pin": "7070"}') as r4k \gset
update servicio.feature_switch set is_on = true where name = 'equipo';
select public.chk('4.8 with the team switched off no PIN opens anything', public._body('apagado') = '{"entered": false, "why": "sin_pin"}');


-- ---- 5. who signs ----------------------------------------------------------------------------
-- Whoever runs the kitchen, so that what her posts may do (`0121`) is not what is read here.
update servicio.person set level = 'manager' where id = public._id('p', 1);
update servicio.person set posts = '{}' where workspace_id = :'ws' and user_id = :cook;
select public._in(:cook, 'o1', :'ws', 1, null) as r5 \gset
select public._in(:cook, 'o2', :'ws', 2, public._id('t', 1)) as r5b \gset
select public.chk('5.1 with no turn her login''s person, with one the person of the turn: on the order and on its line', :'r5' = 'ok' and :'r5b' = 'ok'
  and public._body('o1') @> '{"taken_by": "Cocinera 0120", "taken_how": "cuenta"}' and public._body('o2') @> '{"taken_by": "Lupe", "taken_how": "pin"}'
  and public._of('o2', 2) @> '{"added_by": "Lupe", "added_how": "pin"}'
  and (select by_user = :cook and by_person = public._id('p', 1) and by_turn = public._id('t', 1) from servicio.kitchen_order where id = public._id('o', 2)), public._body('o2')::text);
select string_agg(r, ' ' order by i) as r5c from (values
  (1, public._as(:cook, 'a', format('select public.set_order_state(%L, %L, %L, null, %L)', :'ws', public._id('o', 2), 'preparando', public._id('t', 1)))),
  (2, public._as(:cook, 'b', format('select public.discount_order(%L, %L, %L::jsonb, %L)', :'ws', public._id('o', 2), jsonb_build_object('id', public._id('d', 1), 'amount', '5', 'reason', 'x'), public._id('t', 1)))),
  (3, public._as(:cook, 'c', format('select public.pay_order(%L, %L, %L::jsonb, null, %L)', :'ws', public._id('o', 2), jsonb_build_array(public._cash(1, '15')), public._id('t', 1)))),
  (4, public._as(:cook, 'd', format('select public.refund_payment(%L, %L, %L::jsonb, %L)', :'ws', public._id('y', 1), jsonb_build_object('id', public._id('y', 2), 'amount', '15', 'reason', 'x'), public._id('t', 1)))),
  (5, public._as(:cook, 'e', format('select public.change_order(%L, %L, %L::jsonb, %L)', :'ws', public._id('o', 2), jsonb_build_object('add', jsonb_build_array(public._line(22)), 'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 2), 'reason', 'x'))), public._id('t', 1)))),
  (6, public._as(:cook, 'f', format('select public.cancel_order(%L, %L, %L, null, %L)', :'ws', public._id('o', 2), 'Se fue', public._id('t', 1))))) x (i, r) \gset
select public.chk('5.2 ⚠️ every one of the others signs too: the state, a discount, a payment, what is given back, a line added and cancelled, the order cancelled',
  :'r5c' = 'ok ok ok ok ok ok' and public._body('f') @> '{"state_by": "Lupe", "state_how": "pin", "cancelled_by": "Lupe", "cancelled_how": "pin"}'
  and not exists (select 1 from jsonb_array_elements((public._body('f') -> 'payments') || (public._body('f') -> 'discounts')) e where e ->> 'by' <> 'Lupe' or e ->> 'how' <> 'pin')
  and jsonb_array_length(public._body('f') -> 'payments') = 2 and jsonb_array_length(public._body('f') -> 'discounts') = 1
  and public._of('f', 2) @> '{"cancelled_by": "Lupe", "cancelled_how": "pin"}' and public._of('f', 22) ->> 'added_by' = 'Lupe', :'r5c' || public._body('f')::text);
select public._in(:mari, 'aj', :'ws', 3, public._id('t', 1)) as r5d \gset
select public.chk('5.3 ⚠️ another login''s turn signs nothing: it is her own, and waits for nothing', :'r5d' = 'ok'
  and public._body('aj') @> '{"taken_how": "cuenta"}' and (select by_person = public._p(:'ws', :mari) from servicio.kitchen_order where id = public._id('o', 3))
  and not exists (select 1 from servicio.person_turn_missing));
select public.chk('5.4 a payment is still never edited: neither its turn, nor its login, nor with nothing changed',
  public._deletes('update servicio.kitchen_payment set by_turn = null') = '42501' and public._deletes('update servicio.kitchen_payment set by_user = by_person') = '42501'
  and public._deletes('update servicio.kitchen_payment set by_person = by_person') = '42501' and public._deletes('update servicio.kitchen_payment set by_person = null') = '42501'
  and public._deletes('update servicio.kitchen_payment set by_person = gen_random_uuid(), amount = 1') = '42501');


select (now() at time zone 'America/Tijuana')::date as hoy \gset
insert into public.listing (id, workspace_id, location_id, pickup_start, pickup_end, created_by) values
  (public._id('q', 1), :'ws', :'loc', now() - interval '1 hour', now() + interval '3 hours', :mari),
  (public._id('q', 3), :'ws', :'loc2', now() - interval '1 hour', now() + interval '3 hours', :mari);
insert into public.listing_line (id, listing_id, workspace_id, location_id, line_no, name, unit_price, quantity)
  select public._id('z', n), public._id('q', n), l.workspace_id, l.location_id, 1, 'Comida corrida', 85.50, 50
    from (values (1), (3)) g (n) join public.listing l on l.id = public._id('q', n);
-- Apartado `p_n` of offer `p_q`: two plates with their desechable, 2 × (85.50 + 5) = 181.00.
create function public._aparta(p_n integer, p_q integer, p_pay text, p_day date, p_until interval default interval '3 hours')
returns void language sql as $$
  insert into public.reservation (id, workspace_id, location_id, listing_id, buyer_id, code, pickup_at, pickup_day, held_until, payment, eat, created_at)
    select public._id('r', p_n), l.workspace_id, l.location_id, l.id, '0120aaaa-0000-4000-8000-000000000005', 100 + p_n,
           now() + p_until - interval '2 hours', p_day, now() + p_until, p_pay, 'llevar', now() - interval '5 hours'
      from public.listing l where l.id = public._id('q', p_q);
  insert into public.reservation_line (reservation_id, line_no, workspace_id, location_id, listing_line_id, quantity, unit_price, container_price)
    select r.id, 1, r.workspace_id, r.location_id, public._id('z', p_q), 2, 85.50, 5 from public.reservation r where r.id = public._id('r', p_n);
$$;
select public._aparta(n, 1, 'efectivo', :'hoy') from generate_series(1, 4) n \g /dev/null
create function public._hand(p_who uuid, p_as text, p_n integer, p_turn uuid)
returns text language sql as $$
  select public._as(p_who, p_as, format('select to_jsonb(public.hand_over_reservation(%L, null, %L))', public._id('r', p_n), p_turn))
$$;
select public._as(:cook, 'h1', format('select to_jsonb(public.hand_over_reservation(%L, null))', public._id('r', 1))) as r5e \gset
select public._hand(:cook, 'h2', 2, public._id('t', 1)) as r5f \gset
select public._hand(:mari, 'h2b', 2, null) as r5g \gset
select public._as(:mari, 'usa', format('select public.set_kitchen_features(%L, %L)', :'ws', '{"pedidos": "on"}')) as r5h \gset
select public._hand(:cook, 'h3', 3, public._id('t', 1)) as r5i \gset
select public._hand(:cook, 'h4', 4, public._id('t', 77)) as r5j \gset
select public._as(:cook, 'dia', format('select public.kitchen_day(%L)', :'ws')) as r5k \gset
create function public._row(p_as text, p_n integer)
returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'rows') e where e ->> 'id' = public._id('r', p_n)::text
$$;
select public.chk('5.5 ⚠️ an apartado as an installed build hands it over, with no turn, answers the same and keeps no row; in a turn it is that person''s, once, and so is its payment',
  concat_ws(' ', :'r5e', :'r5f', :'r5g', :'r5h', :'r5i', :'r5j', :'r5k') = 'ok ok ok ok ok ok ok'
  and public._body('h1') = '"recogido"'::jsonb and public._body('h4') = '"recogido"'::jsonb
  and not exists (select 1 from servicio.apartado_handover where id = public._id('r', 1))
  and (select by_user = :cook and by_person = public._id('p', 1) from servicio.apartado_handover where id = public._id('r', 2))
  and public._row('dia', 3) @> '{"state_by": "Lupe", "state_how": "pin"}' and public._row('dia', 3) #>> '{payments,0,by}' = 'Lupe'
  and public._row('dia', 4) @> '{"state_by": "Cocinera 0120", "state_how": "pendiente"}'
  and public._row('dia', 1) @> '{"state_by": "Cocinera 0120", "state_how": "cuenta"}', coalesce(public._row('dia', 4)::text, public._body('dia')::text));
delete from servicio.person_turn_missing;


-- ---- 6. a turn that arrives later ------------------------------------------------------------
select public._in(:cook, 'tarde', :'ws', 4, public._id('t', 40)) as r6 \gset
select public._as(:cook, 'tarde-p', format('select public.pay_order(%L, %L, %L::jsonb, null, %L)', :'ws', public._id('o', 4), jsonb_build_array(public._cash(4, '20')), public._id('t', 40))) as r6b \gset
select public.chk('6.1 ⚠️ a turn not known yet refuses nothing: the order and its payment are kept, signed by the login, and wait', :'r6' = 'ok' and :'r6b' = 'ok'
  and public._body('tarde-p') @> '{"taken_by": "Cocinera 0120", "taken_how": "pendiente"}' and public._body('tarde-p') #>> '{payments,0,how}' = 'pendiente'
  and (select count(*) = 3 and bool_and(by_user = :cook) from servicio.person_turn_missing));
select public._enter(:mari, 'm40', :'ws', 40, public._id('p', 1), '{"checked": "aparato"}') as r6c \gset
select public.chk('6.2 ⚠️ the same turn sent by another login completes nothing', :'r6c' = 'ok' and (select count(*) = 3 from servicio.person_turn_missing)
  and (select by_person = public._p(:'ws', :cook) from servicio.kitchen_order where id = public._id('o', 4)));
delete from servicio.person_turn where id = public._id('t', 40);
select public._enter(:cook, 'c40', :'ws', 40, public._id('p', 1), jsonb_build_object('checked', 'aparato', 'at', now() - interval '2 hours')) as r6d \gset
select public._as(:cook, 'lista', format('select public.kitchen_orders(%L)', :'ws')) as r6e \gset
select public.chk('6.3 it arrives, and all of it is that person''s, checked by the device; its hour is the device''s', :'r6d' = 'ok' and :'r6e' = 'ok'
  and public._body('c40') ->> 'checked' = 'aparato' and not exists (select 1 from servicio.person_turn_missing)
  and (select e @> '{"taken_by": "Lupe", "taken_how": "aparato"}' and e #> '{payments,0}' @> '{"by": "Lupe", "how": "aparato"}' and e #>> '{lines,0,added_by}' = 'Lupe'
         from jsonb_array_elements(public._body('lista') -> 'orders') e where e ->> 'id' = public._id('o', 4)::text)
  and (select opened_at = now() - interval '2 hours' from servicio.person_turn where id = public._id('t', 40)));
select public._enter(:cook, 'nunca', :'ws', 41, public._id('p', 2), '{"checked": "aparato", "at": "2099-01-01T00:00:00Z"}') as r6f \gset
select public._enter(:cook, 'toco', :'ws', 42, public._id('p', 1), '{"checked": "sin_revisar"}') as r6g \gset
select public._in(:cook, 'o5', :'ws', 5, public._id('t', 42)) as r6h \gset
select public.chk('6.4 a device that says it checked who never entered there with her PIN is not believed: kept, and it says so',
  public._body('nunca') @> '{"entered": true, "checked": "sin_revisar"}' and (select opened_at = now() from servicio.person_turn where id = public._id('t', 41))
  and public._body('o5') @> '{"taken_by": "Lupe", "taken_how": "sin_revisar"}');
select public._as(:mari, 'cierra', format('select to_jsonb(public.close_turn(%L, %L))', :'ws', public._id('t', 42))) as r6i \gset
select public._as(:cook, 'cierra2', format('select to_jsonb(public.close_turn(%L, %L))', :'ws', public._id('t', 42))) as r6j \gset
select public._in(:cook, 'o6', :'ws', 6, public._id('t', 42)) as r6k \gset
select public.chk('6.5 only its login closes a turn, and what was done in it and arrives later is still hers', public._body('cierra') = 'false' and public._body('cierra2') = 'true'
  and (select closed_at = now() from servicio.person_turn where id = public._id('t', 42)) and public._body('o6') ->> 'taken_by' = 'Lupe');


-- ---- 7. the same person, with an account -----------------------------------------------------
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :tere, 'staff', 'Guadalupe R');
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, :'loc', m.workspace_id from public.workspace_member m where m.workspace_id = :'ws' and m.user_id = :tere;
select public._in(:tere, 'o7', :'ws', 7, null) as r7 \gset
select public._p(:'ws', :tere) as nueva \gset
select public._enter(:tere, 'x', :'ws', 70, :'nueva', '{"checked": "sin_revisar"}') as r70 \gset
select string_agg(r, ' ' order by i) as r7b from (values
  (1, public._link(:otro, 'x', :'ws', public._id('p', 1), :'nueva')), (2, public._link(:tendera, 'x', :'ws', public._id('p', 1), :'nueva')),
  (3, public._link(:mari, 'x', :'ws', public._p(:'ws', :cook), :'nueva')), (4, public._link(:mari, 'x', :'ws', public._id('p', 1), public._id('p', 2))),
  (5, public._link(:mari, 'l', :'ws', public._id('p', 1), :'nueva')), (6, public._link(:mari, 'l2', :'ws', public._id('p', 1), :'nueva'))) x (i, r) \gset
select public._as(:mari, 'lista', format('select public.kitchen_orders(%L)', :'ws')) as r7c \gset
select public.chk('7.1 ⚠️ the owner alone joins them: one person, her id, posts and PIN kept, the account''s name, and all either signed is hers',
  :'r7' = 'ok' and :'r7b' = '42501 42501 22023 22023 ok ok' and public._body('l') = public._body('l2')
  and public._body('l') @> '{"name": "Guadalupe R", "level": "staff", "posts": ["cocina"], "has_account": true, "has_pin": true}'
  and public._p(:'ws', :tere) = public._id('p', 1) and not exists (select 1 from servicio.person where id = :'nueva')
  and (select person_id = public._id('p', 1) from servicio.person_turn where id = public._id('t', 70))
  and (select count(*) = 5 from jsonb_array_elements(public._body('lista') -> 'orders') e where e ->> 'taken_by' = 'Guadalupe R')
  and (select by_person = public._id('p', 1) and by_user = :tere from servicio.kitchen_order where id = public._id('o', 7)), :'r7b' || public._body('l')::text);
select public._deletes(format('insert into servicio.person (workspace_id, id, user_id) values (%L, gen_random_uuid(), %L)', :'ws', :tere)) as r7d \gset
select public.chk('7.2 a login is one person in a business', :'r7d' = '23505', :'r7d');


-- ---- 8. who leaves ---------------------------------------------------------------------------
select public._in(:cook, 'o8', :'ws', 8, null) as r8 \gset
select string_agg(r, ' ' order by i) as r8b from (values
  (1, public._as(:cook, 'x', format('select to_jsonb(public.remove_person(%L, %L)::text)', :'ws', public._id('p', 2)))),
  (2, public._as(:mari, 'x', format('select to_jsonb(public.remove_person(%L, %L)::text)', :'ws', public._id('p', 2)))),
  (3, public._as(:mari, 'x', format('select to_jsonb(public.remove_person(%L, %L)::text)', :'ws', public._p(:'ws', :cook)))),
  (4, public._setpin(:mari, 'x', :'ws', public._id('p', 2), '1234'))) x (i, r) \gset
select public._team(:mari, 'eq', :'ws') as r8c \gset
select public.chk('8.1 one with no account is removed by whoever may: her PIN gone, her turns closed, not in the team; an account leaves as always',
  :'r8b' = '42501 ok 22023 22023' and public._of_team('eq', public._id('p', 2)) is null and not exists (select 1 from servicio.person_pin where person_id = public._id('p', 2))
  and not exists (select 1 from servicio.person_turn where person_id = public._id('p', 2) and closed_at is null), :'r8b');
update public.workspace_member set is_active = false where workspace_id = :'ws' and user_id = :cook;
select public._team(:mari, 'eq', :'ws') as r8d \gset
select public._as(:mari, 'lista', format('select public.kitchen_orders(%L)', :'ws')) as r8e \gset
select public.chk('8.2 who leaves with her account loses her PIN, and her orders keep her name', public._of_team('eq', public._p(:'ws', :cook)) is null
  and not exists (select 1 from servicio.person_pin where person_id = public._p(:'ws', :cook))
  and (select e ->> 'taken_by' = 'Cocinera 0120' from jsonb_array_elements(public._body('lista') -> 'orders') e where e ->> 'id' = public._id('o', 8)::text));
delete from public.workspace_member where workspace_id = :'ws' and user_id = :cook;
select public._as(:mari, 'lista', format('select public.kitchen_orders(%L)', :'ws')) as r8f \gset
select public.chk('8.3 even with her membership deleted', :'r8f' = 'ok' and public._p(:'ws', :cook) is null
  and (select e ->> 'taken_by' = 'Cocinera 0120' from jsonb_array_elements(public._body('lista') -> 'orders') e where e ->> 'id' = public._id('o', 8)::text));
select public._as(:mari, 'del', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0120')) as r84 \gset
select public.chk('8.4 the kitchen deleted takes all of it, and nobody else''s', :'r84' = 'ok' and not exists (select 1 from servicio.person where workspace_id = :'ws')
  and not exists (select 1 from servicio.person_turn where workspace_id = :'ws') and not exists (select 1 from servicio.person_pin where workspace_id = :'ws')
  and exists (select 1 from servicio.person where workspace_id = :'casa'));


-- ---- the report ------------------------------------------------------------------------
select n, case when passed then 'PASS' else 'FAIL' end as result, label, detail
  from public._verify order by n;

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 35 then
    raise exception 'expected 35 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
