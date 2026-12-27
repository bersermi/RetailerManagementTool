-- ============================================================================
-- 0124 — the till: opened with its float, moved with a reason, counted, and more than one.
--
-- Section 1 off, and the wall. 2 opening. 3 what should be there. 4 counting. 5 more than one,
-- and a phone with no signal. 6 a blind count, and who does what.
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

\set mari    '\'0124aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0124aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0124aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0124aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0124aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0124@example.mx', jsonb_build_object('full_name', n || ' 0124')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0124', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0124', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0124') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0124', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0124'), (:'ws', :otro, 'staff', 'Otro 0124');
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


update public.workspace_member set role = 'manager' where workspace_id = :'ws' and user_id = :otro;
select location_id as loc from public.member_location where workspace_id = :'ws' order by created_at limit 1 \gset
create function public._abre(p_who uuid, p_as text, p_ws uuid, p_n integer, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.open_till(%L, %L::jsonb, %L)', p_ws, jsonb_build_object('id', public._id('c', p_n), 'float', '500',
    'location_id', (select location_id from public.member_location where workspace_id = p_ws order by created_at limit 1)) || p_more, p_turn))
$$;
create function public._mueve(p_who uuid, p_as text, p_ws uuid, p_c integer, p_n integer, p_kind text, p_amount text, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.move_till(%L, %L, %L::jsonb, %L)', p_ws, public._id('c', p_c),
    jsonb_build_object('id', public._id('m', p_n), 'kind', p_kind, 'amount', p_amount, 'reason', 'Hielo') || p_more, p_turn))
$$;
create function public._cuenta(p_who uuid, p_as text, p_ws uuid, p_c integer, p_n integer, p_counted text, p_closes boolean, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.count_till(%L, %L, %L::jsonb, %L)', p_ws, public._id('c', p_c),
    jsonb_build_object('id', public._id('k', p_n), 'counted', p_counted, 'closes', p_closes) || p_more, p_turn))
$$;
create function public._cajas(p_who uuid, p_as text, p_ws uuid, p_turn uuid default null, p_day date default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.my_tills(%L, %L, %L)', p_ws, p_day, p_turn)) $$;
-- Till `p_c` in an answer of `my_tills`.
create function public._una(p_as text, p_c integer) returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'tills') e where (e ->> 'id')::uuid = public._id('c', p_c)
$$;
-- An order `p_n` of 20 pesos, taken by the owner, and what is paid of it.
create function public._cobra(p_ws uuid, p_n integer, p_more jsonb default '{}', p_at timestamptz default null, p_till integer default null, p_who uuid default '0124aaaa-0000-4000-8000-000000000001')
returns text language sql as $$
  select public._take('0124aaaa-0000-4000-8000-000000000001', 'cobra', p_ws, public._order(p_n) || jsonb_strip_nulls(jsonb_build_object('taken_at', p_at,
            'location_id', (select location_id from public.member_location where workspace_id = p_ws order by created_at limit 1))))
      || public._as(p_who, 'cobra', format('select public.pay_order(%L, %L, %L::jsonb, %L, null, %L)', p_ws, public._id('o', p_n),
            jsonb_build_array(public._cash(p_n, '20') || p_more), p_at, case when p_till is not null then public._id('c', p_till) end))
$$;
create function public._devuelve(p_ws uuid, p_pay integer, p_n integer, p_amount text, p_till integer default null, p_at timestamptz default null)
returns text language sql as $$
  select public._as('0124aaaa-0000-4000-8000-000000000001', 'x', format('select public.refund_payment(%L, %L, %L::jsonb, null, %L)', p_ws, public._id('y', p_pay),
    jsonb_strip_nulls(jsonb_build_object('id', public._id('y', p_n), 'amount', p_amount, 'reason', 'x', 'at', p_at)), case when p_till is not null then public._id('c', p_till) end))
$$;


-- ---- 1. off, and the wall ----------------------------------------------------------------------
select concat_ws(' ', public._abre(:mari, 'x', :'ws', 1), public._cobra(:'ws', 1), public._cajas(:mari, 'apagada', :'ws')) as t1 \gset
select public.chk('1.1 off: none is opened, a sale in cash is as it was, and the app is told it is not offered', :'t1' = 'TD024 okok ok'
  and public._body('apagada') @> '{"offered": false, "tills": []}' and (select till_id is null from servicio.kitchen_payment where id = public._id('y', 1)), :'t1');
select public.chk('1.2 no client role reads the three tables nor runs what adds them up; who has not signed in runs none of the four; each write is there once',
  not exists (select 1 from (values ('anon'), ('authenticated')) r (r), (values ('till'), ('till_movement'), ('till_count')) t (t) where has_table_privilege(r, 'servicio.' || t, 'select, insert, update, delete'))
  and not exists (select 1 from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname like 'till\_%' and has_function_privilege('authenticated', p.oid, 'execute'))
  and not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
    and p.proname in ('open_till', 'move_till', 'count_till', 'my_tills', 'pay_order', 'refund_payment', 'hand_over_reservation'))
  and (select count(*) = 3 from pg_proc where pronamespace = 'public'::regnamespace and proname in ('pay_order', 'refund_payment', 'hand_over_reservation')));
update servicio.feature_switch set is_on = true where name = 'caja';


-- ---- 2. opening ----------------------------------------------------------------------------------
select concat_ws(' ', public._abre(:mari, 'a1', :'ws', 1, jsonb_build_object('at', now() - interval '5 hours')), public._abre(:mari, 'a2', :'ws', 1, jsonb_build_object('at', now() - interval '5 hours')),
  public._abre(:cook, 'a3', :'ws', 2, '{"name": "caja"}'), public._abre(:mari, 'x', :'ws', 1, '{"float": "400"}'), public._abre(:mari, 'x', :'ws', 3, '{"float": null}'),
  public._abre(:tendera, 'x', :'ws', 3), public._abre(:mari, 'x', :'ws', 3, jsonb_build_object('location_id', gen_random_uuid()))) as t2 \gset
select public.chk('2.1 opened with its float, once though it is sent twice; asked again there it answers the one that is open',
  :'t2' = 'ok ok ok 22023 22023 42501 42501' and public._body('a1') -> 'till' @> '{"name": "Caja", "float": "500.00", "expected": "500.00", "closed_at": null}'
  and public._body('a2') = public._body('a1') and public._body('a3') @> '{"opened": false, "why": "abierta"}' and (public._body('a3') -> 'till' ->> 'id')::uuid = public._id('c', 1)
  and (select count(*) = 1 from servicio.till), :'t2');


-- ---- 3. what should be there ---------------------------------------------------------------------
select concat_ws(' ', public._cobra(:'ws', 2, '{"tip": "3", "tendered": "50"}', now() - interval '4 hours'), public._cobra(:'ws', 3, '{"method": "tarjeta"}', now() - interval '4 hours'),
  public._cobra(:'ws', 4, '{}', now() - interval '6 hours'), public._devuelve(:'ws', 2, 102, '5', null, now() - interval '3 hours'),
  public._mueve(:mari, 'm1', :'ws', 1, 1, 'entrada', '100', jsonb_build_object('at', now() - interval '3 hours')),
  public._mueve(:mari, 'm2', :'ws', 1, 2, 'retiro', '250.50', jsonb_build_object('at', now() - interval '3 hours')),
  public._mueve(:mari, 'm3', :'ws', 1, 2, 'retiro', '250.50', jsonb_build_object('at', now() - interval '3 hours'))) as t3 \gset
select public._cajas(:mari, 'c1', :'ws') as t3b \gset
select public.chk('3.1 ⚠️ its float, what was charged in cash with its tip, what was given back, in and out: 500 + 23 - 5 + 100 - 250.50',
  :'t3' = 'okok okok okok ok ok ok ok' and public._una('c1', 1) @> '{"expected": "367.50", "charged": "23.00", "refunded": "5.00", "after_closing": "0.00"}'
  and jsonb_array_length(public._una('c1', 1) -> 'movements') = 2, :'t3' || public._una('c1', 1)::text);
select public.chk('3.2 a card, and cash of before it was opened, are in no till; that cash is said', (select count(*) = 2 from servicio.kitchen_payment where id in (public._id('y', 3), public._id('y', 4)) and till_id is null)
  -- The one of six hours ago was yesterday's when it is not yet six there.
  and public._body('c1') ->> 'outside' = (select (20 + 20 * count(*))::numeric(12,2)::text from servicio.kitchen_payment
                                           where id = public._id('y', 4) and day = (now() at time zone servicio.kitchen_zone(:'ws'))::date), public._body('c1') ->> 'outside');
select public.chk('3.3 ⚠️ what should be there is written nowhere', not exists (select 1 from information_schema.columns where table_schema = 'servicio' and table_name in ('till', 'till_movement', 'till_count')
  and column_name ~ 'expected|difference|total|balance'));
select concat_ws(' ', public._mueve(:mari, 'x', :'ws', 1, 2, 'retiro', '25'), public._mueve(:mari, 'x', :'ws', 1, 9, 'retiro', '0'), public._mueve(:mari, 'x', :'ws', 1, 9, 'prestamo', '5'),
  public._mueve(:mari, 'x', :'ws', 1, 9, 'retiro', '5', '{"reason": ""}'), public._mueve(:mari, 'x', :'ws', 1, 9, 'retiro', '5', '{"reason": "cuenta 012180001234567897"}'),
  public._mueve(:tendera, 'x', :'ws', 1, 9, 'retiro', '5'), public._mueve(:mari, 'x', :'ws', 7, 9, 'retiro', '5')) as t34 \gset
select public.chk('3.4 a movement has its amount and its reason, with no account number; another''s till is not hers', :'t34' = '22023 22023 22023 22023 22023 42501 42501', :'t34');


-- ---- 4. counting ---------------------------------------------------------------------------------
select concat_ws(' ', public._cuenta(:mari, 'k1', :'ws', 1, 1, '360', false, jsonb_build_object('at', now() - interval '2 hours')), public._cobra(:'ws', 5, '{}', now() - interval '1 hour'),
  public._cuenta(:mari, 'k2', :'ws', 1, 2, '387.50', true, jsonb_build_object('at', now() - interval '30 minutes')), public._cuenta(:mari, 'k2b', :'ws', 1, 2, '387.50', true),
  public._cuenta(:mari, 'k3', :'ws', 1, 3, '1', true), public._cuenta(:mari, 'k4', :'ws', 1, 4, '1', false), public._mueve(:mari, 'm5', :'ws', 1, 5, 'retiro', '5'),
  public._cuenta(:mari, 'x', :'ws', 1, 2, '388', true), public._cuenta(:mari, 'x', :'ws', 1, 9, '3', null)) as t4 \gset
select public._cajas(:mari, 'c2', :'ws', null, (now() at time zone servicio.kitchen_zone(:'ws'))::date) as t4b \gset
select servicio.till_answer(t, true, true) as una from servicio.till t where id = public._id('c', 1) \gset
select public.chk('4.1 each count against what there was at its moment: 7.50 short, then exact', :'t4' = 'ok okok ok ok ok ok ok 22023 22023'
  and (:'una'::jsonb -> 'counts' -> 0) @> '{"closes": false, "counted": "360.00", "expected": "367.50", "difference": "-7.50", "late": "0.00"}'
  and (:'una'::jsonb -> 'counts' -> 1) @> '{"closes": true, "counted": "387.50", "expected": "387.50", "difference": "0.00"}', :'t4' || (:'una'::jsonb -> 'counts')::text);
select public.chk('4.2 closed once: neither another count nor money out after', public._body('k2') = public._body('k2b') and public._body('k3') @> '{"counted": false, "why": "cerrada"}'
  and public._body('k4') @> '{"counted": false, "why": "cerrada"}' and public._body('m5') @> '{"moved": false, "why": "cerrada"}'
  and (select count(*) = 2 from servicio.till_count) and :'una'::jsonb ->> 'closed_at' is not null);
create function public._toca(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end;
$$;
select string_agg(public._toca(q), ' ') as t43 from unnest(array['update servicio.till_count set counted = 1', 'delete from servicio.till_count', 'update servicio.till_movement set amount = 1',
  'delete from servicio.till_movement', 'update servicio.till set float = 1', 'delete from servicio.till', 'update servicio.till_count set note = note']) q \gset
select public.chk('4.3 ⚠️ nothing of a till is edited nor deleted, whoever asks', :'t43' = '42501 42501 42501 42501 42501 42501 42501', :'t43');
-- A moment later than the count's, which one transaction does not have by itself.
alter table servicio.kitchen_payment disable trigger kitchen_payment_not_edited;
select concat_ws(' ', public._cobra(:'ws', 6, '{}', now() - interval '45 minutes', 1), public._cobra(:'ws', 7, '{}', now() - interval '10 minutes', 1), public._cobra(:'ws', 8, '{}', now() - interval '5 minutes')) as t44 \gset
update servicio.kitchen_payment set created_at = now() + interval '1 minute' where id in (public._id('y', 6), public._id('y', 7));
alter table servicio.kitchen_payment enable trigger kitchen_payment_not_edited;
select servicio.till_answer(t, true, true) as una from servicio.till t where id = public._id('c', 1) \gset
select public.chk('4.4 ⚠️ a payment that arrives late moves what should have been there and says so; the count stays as it was counted; one of after closing is apart',
  :'t44' = 'okok okok okok' and (:'una'::jsonb -> 'counts' -> 1) @> '{"counted": "387.50", "expected": "407.50", "difference": "-20.00", "late": "20.00"}'
  and :'una'::jsonb ->> 'after_closing' = '20.00' and (select till_id is null from servicio.kitchen_payment where id = public._id('y', 8)), (:'una'::jsonb)::text);


-- ---- 5. more than one, and a phone with no signal ------------------------------------------------
select concat_ws(' ', public._abre(:mari, 'x', :'ws', 10, '{"name": "Barra"}'), public._cobra(:'ws', 10), public._abre(:mari, 'x', :'ws', 11, '{"name": "Terraza"}'), public._cobra(:'ws', 11),
  public._cobra(:'ws', 12, '{}', null, 11), public._devuelve(:'ws', 12, 112, '4', 10), public._cobra(:'ws', 13, '{}', now(), 12)) as t5 \gset
select public.chk('5.1 the only one open; with two, the one said; with two and none said, none', :'t5' = 'ok okok ok okok okok ok okok'
  and (select string_agg(coalesce(right(till_id::text, 2), '--'), ' ' order by id) from servicio.kitchen_payment where id in (public._id('y', 10), public._id('y', 11), public._id('y', 12), public._id('y', 112))) = '10 -- 11 10');
select public._abre(:mari, 'a12', :'ws', 12, jsonb_build_object('name', 'Barra', 'at', now() - interval '1 hour')) as t5b \gset
select public.chk('5.2 ⚠️ one opened with no signal arrives after what it charged, and has it; and it is kept though one of its name was open',
  :'t5b' = 'ok' and public._body('a12') @> '{"opened": true}' and public._body('a12') -> 'till' ->> 'charged' = '20.00', public._body('a12')::text);
select public._as(:tendera, 'x', format('select public.open_till(%L, %L::jsonb)', :'ws', '{}')) as t5c \gset
insert into public.location (id, workspace_id, name, timezone) select public._id('b', 1), :'ws', 'Otra', timezone from public.location where id = :'loc';
insert into servicio.till (workspace_id, id, location_id, name, float, opened_at, by_user) values (:'ws', public._id('c', 20), public._id('b', 1), 'Lejos', 1, now(), :mari);
select public._cobra(:'ws', 14, '{}', now(), 20) as t5d \gset
select public.chk('5.3 said one of another place, the sale is kept and is not in it', :'t5d' = 'okok' and (select till_id is null from servicio.kitchen_payment where id = public._id('y', 14)), :'t5d');

select public._cobra(:'ws', 15, '{"tip": "2"}', now(), 10) || public._as(:mari, 'x', format('select public.refund_payment(%L, %L, %L::jsonb, null, %L)', :'ws', public._id('y', 15),
  jsonb_build_object('id', public._id('y', 115), 'amount', '5', 'tip', '2', 'reason', 'x'), public._id('c', 10))) as t5e \gset
select servicio.till_answer(t, true, true) as una from servicio.till t where id = public._id('c', 10) \gset
select public.chk('5.4 a tip given back leaves the same drawer', :'t5e' = 'okokok' and :'una'::jsonb @> '{"charged": "42.00", "refunded": "11.00", "expected": "531.00"}', :'una');
select public._abre(:mari, 'x', :'ws', 13, '{"name": "Lejana"}'::jsonb || jsonb_build_object('location_id', public._id('b', 1))) as t5f \gset
select public._abre(:cook, 'x', :'ws', 14, '{"name": "Lejana"}'::jsonb || jsonb_build_object('location_id', public._id('b', 1))) as t5g \gset
select public.chk('5.5 ⚠️ nobody opens one where she does not work', :'t5g' = '42501' and not exists (select 1 from servicio.till where id = public._id('c', 14)), :'t5f' || :'t5g');
select concat_ws(' ', public._abre(:mari, 'x', :'ws', 16, jsonb_build_object('name', 'Vieja', 'at', now() - interval '3 days')), public._cajas(:mari, 'hoy', :'ws'), public._cajas(:mari, 'ayer', :'ws', null, ((now() - interval '1 day') at time zone 'America/Mexico_City')::date),
  public._cuenta(:mari, 'x', :'ws', 16, 16, '500', true, jsonb_build_object('at', now() - interval '1 hour')), public._mueve(:mari, 'tarde', :'ws', 16, 16, 'retiro', '10', jsonb_build_object('at', now() - interval '2 hours'))) as t5h \gset
select public.chk('5.6 one left open since another day is still said today; what moved before it was closed is kept though it arrive after',
  :'t5h' = 'ok ok ok ok ok' and public._una('hoy', 16) is not null and public._una('ayer', 16) is null and public._body('tarde') @> '{"moved": true}'
  and public._una('tarde', 16) is null and public._body('tarde') -> 'till' -> 'counts' -> 0 ->> 'difference' = '10.00', :'t5h' || public._body('tarde')::text);
select concat_ws(' ', public._cajas(:mari, 'cierre', :'ws', null, ((now() - interval '1 hour') at time zone servicio.kitchen_zone(:'ws'))::date),
  public._cajas(:mari, 'enmedio', :'ws', null, ((now() - interval '1 hour') at time zone servicio.kitchen_zone(:'ws'))::date - 1)) as t57 \gset
select public.chk('5.7 ⚠️ one opened another day and closed today is among today''s, with its count; not among those of a day it only went through',
  :'t57' = 'ok ok' and jsonb_array_length(public._una('cierre', 16) -> 'counts') = 1 and public._una('enmedio', 16) is null, :'t57');
select public._cajas(:mari, 'antes', :'ws') || public._cobra(:'ws', 17, '{}', now(), 17) || public._cajas(:mari, 'fuera', :'ws') as t58 \gset
select public._abre(:mari, 'x', :'ws', 17, jsonb_build_object('name', 'Tarde', 'at', now())) || public._cajas(:mari, 'llega', :'ws') as t58b \gset
select public.chk('5.8 ⚠️ cash said in a till that never arrives is said as in none; if it does arrive, it is in it',
  :'t58' || :'t58b' = 'okokokokokok' and (public._body('fuera') ->> 'outside')::numeric - (public._body('antes') ->> 'outside')::numeric = 20
  and public._body('llega') ->> 'outside' = public._body('antes') ->> 'outside' and public._una('llega', 17) ->> 'charged' = '20.00',
  concat_ws(' ', :'t58' || :'t58b', public._body('antes') ->> 'outside', public._body('fuera') ->> 'outside', public._body('llega') ->> 'outside'));
select concat_ws(' ', public._abre(:mari, 'f1', :'ws', 18, jsonb_build_object('name', 'Patio', 'at', now() - interval '20 minutes', 'fresh', true)),
  public._abre(:mari, 'f2', :'ws', 19, jsonb_build_object('name', 'patio', 'at', now(), 'fresh', true)), public._abre(:mari, 'f1b', :'ws', 18, jsonb_build_object('name', 'Patio', 'at', now() - interval '20 minutes')),
  public._abre(:mari, 'f3', :'ws', 21, jsonb_build_object('name', 'Patio', 'at', now() - interval '5 minutes')),
  public._abre(:mari, 'x', :'ws', 22, '{"name": "Otra", "fresh": false}'), public._abre(:mari, 'x', :'ws', 22, '{"name": "Otra", "fresh": "true"}'), public._abre(:mari, 'x', :'ws', 22, '{"name": "Otra", "fresh": null}')) as t59 \gset
select public.chk('5.9 ⚠️ two phones with signal: the second gets the one that is open, at the moment of its own tap; sent later with no signal, both are kept',
  :'t59' = 'ok ok ok ok 22023 22023 22023' and public._body('f1') @> '{"opened": true}' and public._body('f1b') @> '{"opened": true}'
  and (public._body('f1') -> 'till' ->> 'opened_at')::timestamptz = now() - interval '20 minutes'
  and public._body('f2') @> '{"opened": false, "why": "abierta"}' and (public._body('f2') -> 'till' ->> 'id')::uuid = public._id('c', 18)
  and public._body('f3') @> '{"opened": true}' and (select count(*) from servicio.till where lower(name) = 'patio') = 2, :'t59' || coalesce(public._body('f2')::text, ''));


-- ---- 6. a blind count ----------------------------------------------------------------------------
select concat_ws(' ', public._cuenta(:cook, 'k5', :'ws', 11, 5, '1', false), public._cuenta(:cook, 'k6', :'ws', 11, 6, '99999', false), public._cajas(:cook, 'ciega', :'ws'), public._cajas(:otro, 'abierta', :'ws')) as t6 \gset
select public.chk('6.1 ⚠️ a helper counts blind, with the team off too: neither the answer to her count nor the list says what should be there, the difference or what was charged',
  :'t6' = 'ok ok ok ok' and public._body('ciega') ->> 'blind' = 'true' and jsonb_array_length(public._body('ciega') -> 'tills') > 0
  and not exists (select 1 from (values ('k5'), ('k6'), ('ciega')) v (v) where public._body(v)::text ~ 'expected|difference|late|charged|refunded|after_closing|outside')
  and public._una('ciega', 11) -> 'counts' -> 0 ? 'counted' and public._body('abierta') ->> 'blind' = 'false' and public._una('abierta', 11) -> 'counts' -> 0 ? 'difference', public._body('k5')::text);
insert into servicio.person (workspace_id, id, name, level, posts) select :'ws', public._id('p', n), nm, lv::public.workspace_role, ps::text[]
  from (values (1, 'Caja', 'staff', '{caja}'), (2, 'Mesera', 'staff', '{mesas}'), (3, 'Cocinero', 'staff', '{cocina}'), (7, 'Jefa', 'manager', '{}')) x (n, nm, lv, ps);
create function public._pin(p_ws uuid, p_n integer) returns void language sql as $$
  insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
  values (p_ws, public._id('p', p_n), extensions.crypt(servicio.person_pin_mixed('100' || p_n), extensions.gen_salt('bf', 4)), gen_random_uuid());
$$;
create function public._entra(p_who uuid, p_ws uuid, p_t integer, p_n integer, p_checked text default null)
returns text language sql as $$
  select public._as(p_who, 'entra', format('select public.open_turn(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('t', p_t), 'person_id', public._id('p', p_n))
    || case when p_checked is null then jsonb_build_object('pin', '100' || p_n) else jsonb_build_object('checked', p_checked) end)) || (public._body('entra') ->> 'entered')
$$;
update servicio.feature_switch set is_on = true where name = 'equipo';
select public._pin(:'ws', n) from unnest(array[1, 2, 3, 7]) n \g /dev/null
select string_agg(public._entra(:cook, :'ws', n, n), ' ') as entran from unnest(array[1, 2, 3, 7]) n \gset
select concat_ws(' ', public._cajas(:cook, 'j1', :'ws', public._id('t', 1)), public._cajas(:cook, 'j2', :'ws', public._id('t', 2)), public._cajas(:cook, 'j7', :'ws', public._id('t', 7)), public._cajas(:cook, 'j8', :'ws', public._id('t', 88))) as t62 \gset
select public.chk('6.2 ⚠️ by her post: Caja works it blind, Mesas only sees which there are, the manager with her PIN sees it all, and a turn not known is blind',
  :'t62' = 'ok ok ok ok' and :'entran' = 'oktrue oktrue oktrue oktrue' and public._una('j1', 11) ? 'movements' and not public._una('j1', 11) ? 'expected'
  and (select array_agg(k order by k) = array['closed_at', 'id', 'location_id', 'name', 'opened_at'] from jsonb_object_keys(public._una('j2', 11)) k)
  and public._una('j7', 11) ? 'expected' and public._body('j8') ->> 'blind' = 'true' and not public._una('j8', 11) ? 'expected', public._una('j2', 11)::text);
select concat_ws(' ', public._abre(:cook, 'x', :'ws', 30, '{"name": "A"}', public._id('t', 1)), public._abre(:cook, 'x', :'ws', 31, '{"name": "B"}', public._id('t', 2)), public._cuenta(:cook, 'k30', :'ws', 30, 30, '500', false, '{}', public._id('t', 1)),
  public._cuenta(:cook, 'x', :'ws', 30, 31, '500', false, '{}', public._id('t', 3)), public._mueve(:cook, 'x', :'ws', 30, 30, 'retiro', '50', '{}', public._id('t', 1)), public._mueve(:cook, 'x', :'ws', 30, 30, 'retiro', '50', '{}', public._id('t', 2)),
  public._as(:cook, 'permiso', format('select public.allow_once(%L, %L::jsonb)', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '1007', 'what', 'movimiento', 'targets', jsonb_build_array(public._id('m', 30), public._id('m', 33)), 'amount', '50'))),
  public._mueve(:cook, 'm30', :'ws', 30, 30, 'retiro', '50', '{}', public._id('t', 1)), public._mueve(:cook, 'x', :'ws', 30, 32, 'retiro', '50', '{}', public._id('t', 1)), public._mueve(:cook, 'x', :'ws', 30, 33, 'retiro', '51', '{}', public._id('t', 1))) as t63 \gset
select public.chk('6.3 Caja opens and counts; money out needs a PIN, for that one and up to that much; the others do none of it', :'t63' = 'ok TD040 ok TD040 TD038 TD040 ok ok TD038 TD038', :'t63');
select servicio.till_answer(t, true, true) as una from servicio.till t where id = public._id('c', 30) \gset
select public.chk('6.4 each says who, how it was known, and who allowed it', :'una'::jsonb @> '{"opened_by": "Caja", "opened_how": "pin", "movements": [{"by": "Caja", "how": "pin", "allowed_by": "Jefa"}], "counts": [{"by": "Caja"}]}', :'una');
select public._abre(:cook, 'x', :'ws', 40, '{"name": "Z"}', public._id('t', 90)) || public._cuenta(:cook, 'x', :'ws', 40, 40, '500', true, '{}', public._id('t', 90)) as t65 \gset
select public._entra(:cook, :'ws', 90, 1, 'aparato') as t65b \gset
select servicio.till_answer(t, true, true) as una from servicio.till t where id = public._id('c', 40) \gset
select public.chk('6.5 done in a turn that arrives later, it is that person''s', :'t65' = 'okok' and :'t65b' = 'oktrue' and :'una'::jsonb @> '{"opened_by": "Caja", "opened_how": "aparato", "counts": [{"by": "Caja", "how": "aparato"}]}', :'una');
-- ⚠️ The stand-in webhook never leaves this transaction (`0081`'s suite).
delete from vault.secrets where name = 'discord_avisos_webhook';
select vault.create_secret('http://127.0.0.1:9/discord-0081', 'discord_avisos_webhook', 'stand-in, 0124 suite') is not null as made \gset
update servicio.feature_switch set is_on = false where name = 'caja';
select public._as(:mari, 'x', format('select public.set_kitchen_features(%L, %L)', :'ws', '{"caja": "on"}')) as c1 \gset
select public._as(:mari, 'quiere', format('select public.set_kitchen_features(%L, %L)', :'ws', '{"caja": "interesada"}')) as c2 \gset
update servicio.feature_switch set is_on = true where name = 'caja';
select public._as(:mari, 'elige', format('select public.set_kitchen_features(%L, %L)', :'ws', '{"caja": "on"}')) as c3 \gset
select public._as(:mari, 'apaga', format('select public.set_kitchen_features(%L, %L)', :'ws', '{"caja": "off"}')) as c4 \gset
select public.chk('6.6 a kitchen chooses the till, once Wera offers it, and it is the last of the list; wanting it tells us which',
  :'c1' = 'TD024' and :'c2' = 'ok' and not public._body('quiere') -> 'available' @> '["caja"]'
  and exists (select 1 from net.http_request_queue where convert_from(body, 'UTF8') like '%Una cocina quiere: Caja.%')
  and :'c3' = 'ok' and public._body('elige') -> 'available' ->> -1 = 'caja' and public._body('elige') -> 'features' -> -1 @> '{"feature": "caja", "state": "on"}'
  and :'c4' = 'ok' and public._body('apaga') -> 'features' -> -1 @> '{"feature": "caja", "state": "off"}'
  and pg_get_functiondef('public.on_offer_now()'::regprocedure) not like '%caja%', concat_ws(' ', :'c1', :'c2', :'c3', :'c4'));
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0124')) as t66 \gset
select public.chk('6.7 with the business deleted, its tills go', :'t66' = 'ok' and not exists (select 1 from servicio.till where workspace_id = :'ws'), :'t66');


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
  if (select count(*) from public._verify) <> 27 then
    raise exception 'expected 27 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
