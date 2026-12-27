-- ============================================================================
-- 0126 — past tills, the sheet of one, and what each person charged.
--
-- Section 1 the wall. 2 one till, that squares. 3 more than one, other places. 4 by days.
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

\set mari    '\'0126aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0126aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0126aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0126aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0126aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0126@example.mx', jsonb_build_object('full_name', n || ' 0126')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0126', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0126', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0126') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0126', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0126'), (:'ws', :otro, 'staff', 'Otro 0126');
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
create function public._cobra(p_ws uuid, p_n integer, p_more jsonb default '{}', p_at timestamptz default null, p_till integer default null, p_who uuid default '0126aaaa-0000-4000-8000-000000000001')
returns text language sql as $$
  select public._take('0126aaaa-0000-4000-8000-000000000001', 'cobra', p_ws, public._order(p_n) || jsonb_strip_nulls(jsonb_build_object('taken_at', p_at,
            'location_id', (select location_id from public.member_location where workspace_id = p_ws order by created_at limit 1))))
      || public._as(p_who, 'cobra', format('select public.pay_order(%L, %L, %L::jsonb, %L, null, %L)', p_ws, public._id('o', p_n),
            jsonb_build_array(public._cash(p_n, '20') || p_more), p_at, case when p_till is not null then public._id('c', p_till) end))
$$;
create function public._devuelve(p_ws uuid, p_pay integer, p_n integer, p_amount text, p_till integer default null, p_at timestamptz default null)
returns text language sql as $$
  select public._as('0126aaaa-0000-4000-8000-000000000001', 'x', format('select public.refund_payment(%L, %L, %L::jsonb, null, %L)', p_ws, public._id('y', p_pay),
    jsonb_strip_nulls(jsonb_build_object('id', public._id('y', p_n), 'amount', p_amount, 'reason', 'x', 'at', p_at)), case when p_till is not null then public._id('c', p_till) end))
$$;


create function public._pin(p_ws uuid, p_n integer) returns void language sql as $$
  insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
  values (p_ws, public._id('p', p_n), extensions.crypt(servicio.person_pin_mixed('100' || p_n), extensions.gen_salt('bf', 4)), gen_random_uuid());
$$;
create function public._entra(p_who uuid, p_ws uuid, p_t integer, p_n integer, p_checked text default null)
returns text language sql as $$
  select public._as(p_who, 'entra', format('select public.open_turn(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('t', p_t), 'person_id', public._id('p', p_n))
    || case when p_checked is null then jsonb_build_object('pin', '100' || p_n) else jsonb_build_object('checked', p_checked) end)) || (public._body('entra') ->> 'entered')
$$;


create function public._hoy(p_back integer) returns date language sql as $$ select (now() at time zone 'America/Mexico_City')::date - p_back $$;
create function public._cortes(p_who uuid, p_as text, p_ws uuid, p_from integer default 0, p_to integer default 0, p_after jsonb default null, p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.till_history(%L, %L, %L, %L::jsonb, %L)', p_ws, public._hoy(p_from), public._hoy(p_to), p_after, p_turn))
$$;
create function public._hoja(p_who uuid, p_as text, p_ws uuid, p_c integer, p_turn uuid default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.till_sheet(%L, %L, %L)', p_ws, public._id('c', p_c), p_turn)) $$;
create function public._ventas(p_who uuid, p_as text, p_ws uuid, p_from integer default 0, p_to integer default 0, p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.sales_by_person(%L, %L, %L, %L)', p_ws, public._hoy(p_from), public._hoy(p_to), p_turn))
$$;
-- What an answer says of who is called `p_name`.
create function public._de(p_as text, p_name text) returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'people') e where e ->> 'name' = p_name
$$;
create function public._suma(p_as text, p_key text) returns numeric language sql as $$
  select coalesce(sum((e ->> p_key)::numeric), 0) from jsonb_array_elements(public._body(p_as) -> 'people') e
$$;


-- ---- 1. the wall, and nothing yet --------------------------------------------------------------
select concat_ws(' ', public._cortes(:mari, 'nada', :'ws', 30), public._cortes(:otro, 'x', :'ws'), public._cortes(:cook, 'x', :'ws'), public._cortes(:tendera, 'x', :'ws')) as t1 \gset
select public.chk('1.1 the owner and her manager read the past ones, nobody else; with none it is empty', :'t1' = 'ok ok 42501 42501' and public._body('nada') = '{"tills": [], "more": false}', :'t1');
select concat_ws(' ', public._ventas(:mari, 'nada', :'ws'), public._ventas(:otro, 'x', :'ws'), public._ventas(:cook, 'x', :'ws'), public._ventas(:tendera, 'x', :'ws')) as t12 \gset
select public.chk('1.2 what each one charged, the same while the team is off', :'t12' = 'ok ok 42501 42501' and public._body('nada') = '{"people": []}', :'t12');
select public.chk('1.3 no client role runs what they are read with; who has not signed in runs nothing',
  not has_function_privilege('authenticated', 'servicio.payments_of(uuid, uuid, date, date)', 'execute') and not has_function_privilege('authenticated', 'servicio.charged_by(uuid, uuid, date, date)', 'execute')
  and not has_function_privilege('anon', 'public.till_history(uuid, date, date, jsonb, uuid)', 'execute') and not has_function_privilege('anon', 'public.till_sheet(uuid, uuid, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.sales_by_person(uuid, date, date, uuid)', 'execute'));
select concat_ws(' ', public._cortes(:mari, 'x', :'ws', 0, 1), public._cortes(:mari, 'x', :'ws', 367), public._cortes(:mari, 'x', :'ws', 366), public._ventas(:mari, 'x', :'ws', 0, 1), public._ventas(:mari, 'x', :'ws', 367),
  public._cortes(:mari, 'x', :'ws', 0, 0, jsonb_build_object('id', public._id('c', 1)))) as t14 \gset
select public.chk('1.4 from a day to another after it, a year at most, and left at a moment', :'t14' = '22023 22023 ok 22023 22023 22023', :'t14');


-- ---- 2. one till, that squares -----------------------------------------------------------------
update servicio.feature_switch set is_on = true where name in ('caja', 'equipo');
insert into servicio.person (workspace_id, id, name, level, posts) select :'ws', public._id('p', n), nm, lv::public.workspace_role, ps::text[]
  from (values (1, 'Caja', 'staff', '{caja}'), (7, 'Jefa', 'manager', '{}')) x (n, nm, lv, ps);
select public._pin(:'ws', n) from unnest(array[1, 7]) n \g /dev/null
select string_agg(public._entra(:cook, :'ws', n, n), ' ') as entran from unnest(array[1, 7]) n \gset
create function public._hace(p interval) returns text language sql as $$ select to_char((now() - p) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') $$;
-- Before it opened, by card: not of it.
select public._cobra(:'ws', 20, '{"method": "tarjeta"}', now() - interval '3 hours') as z \g /dev/null
select public._abre(:mari, 'x', :'ws', 1, jsonb_build_object('at', public._hace('2 hours'))) as t20 \gset
-- Two in cash, one with its tip; one by card, one by transfer; one refund of each kind.
select concat_ws(' ', public._cobra(:'ws', 1, '{}', now() - interval '110 minutes'), public._cobra(:'ws', 2, '{"tip": "3"}', now() - interval '100 minutes'),
  public._cobra(:'ws', 3, '{"method": "tarjeta", "tip": "2"}', now() - interval '90 minutes'), public._cobra(:'ws', 4, '{"method": "transferencia"}', now() - interval '80 minutes')) as t2 \gset
select public._cobra(:'ws', 5, '{}', now() - interval '70 minutes') as z \g /dev/null
select concat_ws(' ', public._devuelve(:'ws', 1, 101, '5', null, now() - interval '60 minutes'), public._devuelve(:'ws', 3, 103, '4', null, now() - interval '60 minutes'),
  public._mueve(:mari, 'x', :'ws', 1, 1, 'retiro', '50', jsonb_build_object('at', public._hace('50 minutes'))), public._mueve(:mari, 'x', :'ws', 1, 2, 'entrada', '7', jsonb_build_object('at', public._hace('50 minutes'))),
  public._cuenta(:mari, 'x', :'ws', 1, 1, '510', false, jsonb_build_object('at', public._hace('45 minutes')))) as t2b \gset
-- Charged by the one of the till, in her turn.
select public._take(:mari, 'x', :'ws', public._order(6) || jsonb_build_object('location_id', :'loc', 'taken_at', now() - interval '40 minutes')) as z \g /dev/null
select public._as(:cook, 'x', format('select public.pay_order(%L, %L, %L::jsonb, %L, %L)', :'ws', public._id('o', 6), jsonb_build_array(public._cash(6, '20')), now() - interval '40 minutes', public._id('t', 1))) as t2c \gset
select public._cuenta(:mari, 'x', :'ws', 1, 2, '529', true, jsonb_build_object('at', public._hace('30 minutes'), 'note', 'Faltó cambio')) as t2d \gset
-- Once closed: neither is of it.
select public._cobra(:'ws', 7, '{"method": "tarjeta"}', now() - interval '20 minutes') as z \g /dev/null
select public._cobra(:'ws', 8, '{}', now() - interval '20 minutes', 1) as z \g /dev/null
select public._hoja(:mari, 'hoja', :'ws', 1) as t2e \gset
select public.chk('2.1 ⚠️ what makes up what should be there, until it was closed', :'t20' || :'t2b' || :'t2c' || :'t2d' || :'t2e' = 'okok ok ok ok okokokok'
  and public._body('hoja') -> 'cash' = '{"float": "500.00", "in": "7.00", "out": "50.00", "charged": "80.00", "tips": "3.00", "refunded": "5.00", "expected": "535.00"}', public._body('hoja') ->> 'cash');
select public.chk('2.2 ⚠️ and it adds up, to the same that its closing count was told',
  (select (c ->> 'float')::numeric + (c ->> 'in')::numeric - (c ->> 'out')::numeric + (c ->> 'charged')::numeric + (c ->> 'tips')::numeric - (c ->> 'refunded')::numeric = (c ->> 'expected')::numeric from (select public._body('hoja') -> 'cash' as c) x)
  and (select e @> '{"expected": "535.00", "difference": "-6.00"}' from jsonb_array_elements(public._body('hoja') -> 'till' -> 'counts') e where (e ->> 'closes')::boolean), public._body('hoja') ->> 'till');
select public.chk('2.3 ⚠️ what its people charged in cash is the cash of the till', public._suma('hoja', 'cash') = 80 and public._suma('hoja', 'cash_tips') = 3 and public._suma('hoja', 'cash_refunded') = 5
  and public._de('hoja', 'Caja') @> '{"sales": 1, "charged": "20.00", "cash": "20.00"}', public._body('hoja') ->> 'people');
select public.chk('2.4 what was charged some other way while it was open, apart, and in its people', public._body('hoja') -> 'others' =
  '[{"method": "tarjeta", "charged": "20.00", "tips": "2.00", "refunded": "4.00"}, {"method": "transferencia", "charged": "20.00", "tips": "0.00", "refunded": "0.00"}]'
  and public._suma('hoja', 'charged') = 120 and public._suma('hoja', 'tips') = 5 and public._suma('hoja', 'refunded') = 9 and public._suma('hoja', 'sales') = 6
  and public._body('hoja') @> '{"shared": false, "outside": "0.00"}', public._body('hoja')::text);
-- One that arrives late, from a phone with no signal.
select public._cobra(:'ws', 9, '{}', now() - interval '35 minutes', 1) as z \g /dev/null
select public._hoja(:mari, 'tarde', :'ws', 1) || public._cortes(:mari, 'cortes', :'ws', 1) as t25 \gset
select public.chk('2.5 one that arrives late moves the sheet, its people and the list alike', :'t25' = 'okok' and public._body('tarde') -> 'cash' @> '{"charged": "100.00", "expected": "555.00"}' and public._suma('tarde', 'cash') = 100
  and public._body('cortes') -> 'tills' -> 0 @> '{"expected": "555.00", "counted": "529.00", "difference": "-26.00", "note": "Faltó cambio", "name": "Caja"}', public._body('cortes')::text);
select public.chk('2.6 who opened and who closed each', public._body('cortes') -> 'tills' -> 0 ->> 'opened_by' = servicio.signed(:'ws', :mari, null) and public._body('cortes') -> 'tills' -> 0 ->> 'closed_by' = servicio.signed(:'ws', :mari, null)
  and jsonb_array_length(public._body('cortes') -> 'tills') = 1, public._body('cortes')::text);


-- ---- 3. more than one, and other places --------------------------------------------------------
select concat_ws(' ', public._abre(:mari, 'x', :'ws', 2, jsonb_build_object('name', 'Barra', 'at', public._hace('15 minutes'))), public._abre(:mari, 'x', :'ws', 3, jsonb_build_object('name', 'Patio', 'at', public._hace('10 minutes')))) as t3 \gset
select public._cobra(:'ws', 10, '{}', now() - interval '5 minutes') as z \g /dev/null
select public._cobra(:'ws', 11, '{}', now() - interval '5 minutes', 2) as z \g /dev/null
select public._hoja(:mari, 'barra', :'ws', 2) || public._cortes(:mari, 'cortes', :'ws', 1) as t31 \gset
select public.chk('3.1 one still open has its sheet, with what went to no till apart, and says another was open; it is not among the past ones', :'t31' = 'okok'
  and public._body('barra') -> 'cash' @> '{"charged": "20.00", "expected": "520.00"}' and public._body('barra') @> '{"outside": "20.00", "shared": true}' and public._suma('barra', 'cash') = 20
  and jsonb_array_length(public._body('cortes') -> 'tills') = 1, public._body('barra')::text);
insert into public.location (id, workspace_id, name, timezone) select public._id('b', 1), :'ws', 'Otra', timezone from public.location where id = :'loc';
insert into servicio.till (workspace_id, id, location_id, name, float, opened_at, by_user) values (:'ws', public._id('c', 20), public._id('b', 1), 'Lejos', 1, now() - interval '1 minute', :mari);
insert into servicio.till_count (workspace_id, id, till_id, closes, counted, counted_at, by_user) values (:'ws', public._id('k', 20), public._id('c', 20), true, 1, now(), :mari);
select concat_ws(' ', public._hoja(:cook, 'jefa', :'ws', 1, public._id('t', 7)), public._hoja(:cook, 'x', :'ws', 20, public._id('t', 7)), public._cortes(:cook, 'suyas', :'ws', 1, 0, null, public._id('t', 7)),
  public._hoja(:cook, 'x', :'ws', 1, public._id('t', 1)), public._cortes(:cook, 'x', :'ws', 1, 0, null, public._id('t', 1)), public._hoja(:tendera, 'x', :'ws', 1)) as t32 \gset
select public.chk('3.2 the manager in her turn, only of the places where that account works; the one of the till, whose counts are blind, not', :'t32' = 'ok 42501 ok 42501 42501 42501'
  and jsonb_array_length(public._body('suyas') -> 'tills') = 1, :'t32');


-- ---- 4. by days --------------------------------------------------------------------------------
select public._ventas(:mari, 'dias', :'ws', 1) as t4 \gset
select public.chk('4.1 what each one charged, with a till or without: as much as was charged', :'t4' = 'ok'
  and public._suma('dias', 'charged') = (select sum(amount) from servicio.kitchen_payment where workspace_id = :'ws' and kind = 'pago') and public._suma('dias', 'refunded') = 9
  and public._suma('dias', 'charged') = 240 and public._de('dias', 'Caja') @> '{"sales": 1, "charged": "20.00"}', public._body('dias')::text);
select concat_ws(' ', public._ventas(:cook, 'x', :'ws', 1, 0, public._id('t', 7)), public._as(:mari, 'x', format('select public.set_manager_rules(%L, %L::jsonb)', :'ws', '{"numeros": true}')),
  public._ventas(:cook, 'jefa', :'ws', 1, 0, public._id('t', 7)), public._ventas(:cook, 'x', :'ws', 1, 0, public._id('t', 1))) as t42 \gset
select public.chk('4.2 ⚠️ the manager only once the owner lets her see the numbers; the one of the till never', :'t42' = '42501 ok ok 42501', :'t42');
select public._ventas(:mari, 'antes', :'ws', 9, 3) as t43 \gset
select public.chk('4.3 of other days, only theirs', :'t43' = 'ok' and public._body('antes') -> 'people' = '[]');
insert into servicio.till (workspace_id, id, location_id, name, float, opened_at, by_user) select :'ws', public._id('c', 1000 + n), :'loc', 'V' || n, 1, now() - interval '5 days', :mari from generate_series(1, 120) n;
insert into servicio.till_count (workspace_id, id, till_id, closes, counted, counted_at, by_user) select :'ws', public._id('k', 1000 + n), public._id('c', 1000 + n), true, 1, now() - interval '4 days' - n / 2 * interval '1 minute', :mari from generate_series(1, 120) n;
create function public._ultima(p_as text) returns jsonb language sql as $$
  select jsonb_build_object('at', e ->> 'closed_at', 'id', e ->> 'id') from jsonb_array_elements(public._body(p_as) -> 'tills') with ordinality u (e, n) order by n desc limit 1
$$;
select public._cortes(:mari, 'pag1', :'ws', 6, 2) as p1 \gset
select public._cortes(:mari, 'pag2', :'ws', 6, 2, public._ultima('pag1')) as p2 \gset
select public._cortes(:mari, 'pag3', :'ws', 6, 2, public._ultima('pag2')) as p3 \gset
select public.chk('4.4 fifty at a time, the last first, none twice and none lost', :'p1' || :'p2' || :'p3' = 'okokok'
  and (public._body('pag1') ->> 'more' || (public._body('pag2') ->> 'more') || (public._body('pag3') ->> 'more')) = 'truetruefalse'
  and (select count(distinct e ->> 'id') = 120 and count(*) = 120 from unnest(array['pag1', 'pag2', 'pag3']) v, jsonb_array_elements(public._body(v) -> 'tills') e)
  and (public._body('pag1') -> 'tills' -> 0 ->> 'closed_at')::timestamptz > (public._body('pag3') -> 'tills' -> 0 ->> 'closed_at')::timestamptz);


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
  if (select count(*) from public._verify) <> 16 then
    raise exception 'expected 16 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
