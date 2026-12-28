-- ============================================================================
-- 0134 — the bill of a table: its orders, what it owes, and who paid what.
--
-- Section 1 off, and an order as before. 2 six people, two rounds, one bill divided. 3 by dish.
-- 4 separate bills, two tables joined. 5 what arrives late. 6 putting it at another table.
-- 7 it stays written.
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

\set mari    '\'0134aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0134aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0134aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0134aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0134aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0134@example.mx', jsonb_build_object('full_name', n || ' 0134')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0134', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0134', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0134') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0134', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0134'), (:'ws', :otro, 'staff', 'Otro 0134');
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
create function public._pin(p_ws uuid, p_n integer) returns void language sql as $$
  insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
  values (p_ws, public._id('p', p_n), extensions.crypt(servicio.person_pin_mixed('100' || p_n), extensions.gen_salt('bf', 4)), gen_random_uuid());
$$;
create function public._entra(p_who uuid, p_ws uuid, p_t integer, p_n integer, p_checked text default null)
returns text language sql as $$
  select public._as(p_who, 'entra', format('select public.open_turn(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('t', p_t), 'person_id', public._id('p', p_n))
    || case when p_checked is null then jsonb_build_object('pin', '100' || p_n) else jsonb_build_object('checked', p_checked) end)) || (public._body('entra') ->> 'entered')
$$;


create function public._plano(p_who uuid, p_as text, p_ws uuid, p_loc uuid, p_areas jsonb, p_version text default null, p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_tables(%L, %L::jsonb, %L)', p_ws,
    jsonb_strip_nulls(jsonb_build_object('location_id', p_loc, 'version', p_version)) || jsonb_build_object('areas', p_areas), p_turn))
$$;
-- Area `p_n` with the tables numbered.
create function public._area(p_n integer, p_name text, variadic p_tables integer[]) returns jsonb language sql as $$
  select jsonb_build_object('id', public._id('z', p_n), 'name', p_name, 'tables',
    (select coalesce(jsonb_agg(jsonb_build_object('id', public._id('q', i), 'name', 'Mesa ' || i, 'seats', 4) order by n), '[]') from unnest(p_tables) with ordinality u (i, n)))
$$;
create function public._ts(variadic p integer[]) returns jsonb language sql as $$ select jsonb_agg(public._id('q', i)) from unnest(p) i $$;
create function public._sienta(p_who uuid, p_as text, p_ws uuid, p_n integer, p_tables jsonb, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.open_sitting(%L, %L::jsonb, %L)', p_ws, jsonb_build_object('id', public._id('s', p_n), 'tables', p_tables,
    'location_id', (select location_id from public.member_location where workspace_id = p_ws order by created_at limit 1)) || p_more, p_turn))
$$;
create function public._cambia(p_who uuid, p_as text, p_ws uuid, p_s integer, p_n integer, p_kind text, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.change_sitting(%L, %L, %L::jsonb, %L)', p_ws, public._id('s', p_s),
    jsonb_build_object('id', public._id('e', p_n), 'kind', p_kind) || p_more, p_turn)) || coalesce(' ' || (public._body(p_as) ->> 'why'), '')
$$;
create function public._mesas(p_who uuid, p_as text, p_ws uuid) returns text language sql as $$ select public._as(p_who, p_as, format('select public.kitchen_tables(%L)', p_ws)) $$;
create function public._hace(p interval) returns jsonb language sql as $$ select jsonb_build_object('at', to_char((now() - p) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) $$;
-- A sitting as it is written.
create function public._s(p_n integer) returns servicio.sitting language sql as $$ select s from servicio.sitting s where s.id = public._id('s', p_n) $$;
create function public._en(p_n integer) returns text language sql as $$
  select string_agg(right(i::text, 2)::integer::text, ',' order by i) from servicio.sitting s, unnest(s.tables) i where s.id = public._id('s', p_n)
$$;



-- An order of `p_lines` ([[number, price, quantity], …]) taken for a sitting.
create function public._pide(p_who uuid, p_as text, p_ws uuid, p_n integer, p_seat jsonb, p_lines jsonb, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.take_order(%L, %L::jsonb, %L)', p_ws, jsonb_build_object('id', public._id('o', p_n), 'channel', 'mesa', 'eat', 'aqui', 'sitting', p_seat,
    'location_id', (select location_id from public.member_location where workspace_id = p_ws order by created_at limit 1),
    'lines', (select jsonb_agg(jsonb_build_object('id', public._id('l', (e ->> 0)::integer), 'name', 'Platillo ' || (e ->> 0), 'price', e ->> 1, 'quantity', (e ->> 2)::integer) order by n)
                from jsonb_array_elements(p_lines) with ordinality u (e, n))) || p_more, p_turn))
$$;
create function public._en_mesa(p_s integer, p_t integer) returns jsonb language sql as $$ select jsonb_build_object('id', public._id('s', p_s), 'table_id', public._id('q', p_t)) $$;
-- One payment: its number, how much, what it covers ([[line, quantity], …]) and the rest.
create function public._paga(p_who uuid, p_as text, p_ws uuid, p_o integer, p_n integer, p_amount text, p_lines jsonb default null, p_more jsonb default '{}')
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.pay_order(%L, %L, %L::jsonb)', p_ws, public._id('o', p_o), jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id', public._id('y', p_n), 'method', 'efectivo', 'amount', p_amount,
    'lines', (select jsonb_agg(jsonb_build_object('id', public._id('l', (e ->> 0)::integer), 'quantity', (e ->> 1)::integer)) from jsonb_array_elements(p_lines) e))) || p_more)))
$$;
create function public._regresa(p_who uuid, p_ws uuid, p_pay integer, p_n integer, p_amount text) returns text language sql as $$
  select public._as(p_who, 'x', format('select public.refund_payment(%L, %L, %L::jsonb)', p_ws, public._id('y', p_pay), jsonb_build_object('id', public._id('y', p_n), 'amount', p_amount, 'reason', 'x')))
$$;
create function public._orden(p_who uuid, p_ws uuid, p_o integer) returns jsonb language sql as $$
  select servicio.order_answer(o) from servicio.kitchen_order o where o.workspace_id = p_ws and o.id = public._id('o', p_o)
$$;
-- How many of each line are covered, in order.
create function public._cubierto(p_ws uuid, p_o integer) returns text language sql as $$
  select string_agg(l ->> 'covered', ',' order by n) from jsonb_array_elements(public._orden(null, p_ws, p_o) -> 'lines') with ordinality u (l, n) where l ->> 'cancelled_at' is null
$$;
create function public._debe(p_ws uuid, p_s integer) returns text language sql as $$ select servicio.sitting_owes(p_ws, public._id('s', p_s), now())::text $$;
create function public._cuenta(p_who uuid, p_as text, p_ws uuid, p_s integer) returns text language sql as $$
  select public._as(p_who, p_as, format('select public.kitchen_sitting(%L, %L)', p_ws, public._id('s', p_s)))
$$;


-- ---- 1. off, and an order as before ------------------------------------------------------------
update servicio.feature_switch set is_on = true where name in ('pedidos', 'equipo');
insert into servicio.person (workspace_id, id, name, level, posts) select :'ws', public._id('p', n), nm, 'staff', ps::text[]
  from (values (1, 'Mesera', '{mesas}'), (3, 'Cocinero', '{cocina}')) x (n, nm, ps);
select public._pin(:'ws', n) from unnest(array[1, 3]) n \g /dev/null
select string_agg(public._entra(:cook, :'ws', n, n), ' ') as entran from unnest(array[1, 3]) n \gset
select concat_ws(' ', public._pide(:mari, 'sin', :'ws', 90, null, '[[900, "20", 1]]'), public._pide(:mari, 'off', :'ws', 91, public._en_mesa(90, 1), '[[901, "20", 1]]')) as t1 \gset
select public.chk('1.1 with no table it is as it was; ⚠️ switched off, one that names a table is taken all the same, and nobody is seated', :'t1' = 'ok ok' and public._body('sin') -> 'sitting_id' = 'null'
  and public._body('off') ->> 'sitting_id' = public._id('s', 90)::text and not exists (select 1 from servicio.sitting where workspace_id = :'ws'), :'t1');
select public.chk('1.2 no client role reaches what a payment covers nor what reads it; who has not signed in runs nothing',
  not has_table_privilege('authenticated', 'servicio.kitchen_payment_line', 'select, insert, update, delete') and not has_function_privilege('authenticated', 'servicio.seat_at(servicio.kitchen_order, jsonb, timestamptz)', 'execute')
  and not has_function_privilege('authenticated', 'servicio.line_covered(uuid, uuid, integer)', 'execute') and not has_function_privilege('authenticated', 'servicio.sitting_owes(uuid, uuid, timestamptz)', 'execute')
  and not has_function_privilege('anon', 'public.seat_order(uuid, uuid, jsonb, timestamptz, uuid)', 'execute') and not has_function_privilege('anon', 'public.kitchen_sitting(uuid, uuid, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.take_order(uuid, jsonb, uuid)', 'execute') and not has_function_privilege('anon', 'public.pay_order(uuid, uuid, jsonb, timestamptz, uuid, uuid)', 'execute'));
update servicio.feature_switch set is_on = true where name = 'mesas';
select public._plano(:mari, 'x', :'ws', :'loc', jsonb_build_array(public._area(1, 'Salón', 1, 2, 3, 4, 5, 6, 7, 8))) as z \g /dev/null


-- ---- 2. ⚠️ six people, two rounds, one bill divided ---------------------------------------------
select concat_ws(' ', public._pide(:cook, 'cena', :'ws', 1, public._en_mesa(1, 1), '[[1, "85.50", 2], [2, "120", 3], [3, "33.33", 1]]', '{}', public._id('t', 1)),
  public._cambia(:mari, 'x', :'ws', 1, 1, 'personas', '{"people": 6}'),
  public._as(:cook, 'x', format('select public.change_order(%L, %L, %L::jsonb, %L)', :'ws', public._id('o', 1), jsonb_build_object('add', jsonb_build_array(jsonb_build_object('id', public._id('l', 4), 'name', 'Café', 'price', '25', 'quantity', 6))), public._id('t', 1)))) as t2 \gset
select public._cuenta(:cook, 'mesa', :'ws', 1) as z \g /dev/null
select public.chk('2.1 the first order seats them; the second round hangs from the same', :'t2' = 'ok ok ok' and public._body('mesa') -> 'sitting' @> '{"people": 6, "orders": 1, "total": "714.33", "due": "714.33", "paid": "0.00", "waiting": 1, "by": "Mesera"}'
  and jsonb_array_length(public._body('mesa') -> 'orders') = 1 and jsonb_array_length(public._body('mesa') -> 'orders' -> 0 -> 'lines') = 4 and public._en(1) = '1', :'t2' || (public._body('mesa') ->> 'sitting'));
-- A discount of the whole, in centavos that do not divide by six.
select public._as(:mari, 'x', format('select public.discount_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 1), jsonb_build_object('id', public._id('d', 1), 'amount', '14.30', 'reason', 'Vecina'))) as z \g /dev/null
select string_agg(public._paga(:mari, 'x', :'ws', 1, n, '116.67', null, '{"tip": "10", "method": "tarjeta"}'), ' ') as t22 from generate_series(1, 5) n \gset
select public._orden(null, :'ws', 1) ->> 'due' as ultima \gset
select public._paga(:mari, 'ultimo', :'ws', 1, 6, :'ultima', null, '{"tip": "3.35"}') as t22b \gset
select public.chk('2.2 ⚠️ in six parts, five alike and the last what is left: to the centavo, the tips apart', :'t22' || :'t22b' = 'ok ok ok ok okok' and :'ultima' = '116.68'
  and public._body('ultimo') @> '{"total": "700.03", "paid": "700.03", "due": "0.00"}' and public._debe(:'ws', 1) = '0.00', :'ultima' || (public._body('ultimo') ->> 'due'));


-- ---- 3. by dish --------------------------------------------------------------------------------
select concat_ws(' ', public._pide(:mari, 'x', :'ws', 2, public._en_mesa(2, 2), '[[11, "50", 3], [12, "80", 1], [13, "10", 2]]'), public._paga(:mari, 'uno', :'ws', 2, 11, '130', '[[11, 1], [12, 1]]')) as t3 \gset
select public.chk('3.1 a payment says what it covers, and each dish how many are', :'t3' = 'ok ok' and public._cubierto(:'ws', 2) = '1,1,0'
  and public._body('uno') -> 'payments' -> 0 -> 'lines' @> jsonb_build_array(jsonb_build_object('id', public._id('l', 11), 'quantity', 1)) and public._body('uno') ->> 'due' = '120.00', public._body('uno')::text);
select concat_ws(' ', public._paga(:mari, 'x', :'ws', 2, 12, '100', '[[11, 2]]'), public._paga(:mari, 'x', :'ws', 2, 12, '100', '[[11, 2]]'), public._paga(:mari, 'x', :'ws', 2, 13, '1', '[[11, 1], [1, 1], [999, 1]]')) as t32 \gset
select public.chk('3.2 ⚠️ a note, never a check: sent twice, once; two phones over one dish, both kept; one of another order does not lose the payment', :'t32' = 'ok ok ok' and public._cubierto(:'ws', 2) = '3,1,0'
  and (select count(*) = 1 from servicio.kitchen_payment_line where payment_id = public._id('y', 13)) and public._orden(null, :'ws', 2) ->> 'due' = '19.00', public._cubierto(:'ws', 2));
select concat_ws(' ', public._paga(:mari, 'x', :'ws', 2, 14, '5', '[[11, 0]]'), public._as(:mari, 'x', format('select public.pay_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 2), '[{"id": "00000079-0000-4000-8000-000000000014", "method": "efectivo", "amount": "5", "lines": {"id": 1}}]'))) as t33 \gset
select public.chk('3.3 what is not a list of lines is said, and nothing is charged', :'t33' = '22023 22023' and not exists (select 1 from servicio.kitchen_payment where id = public._id('y', 14)), :'t33');
-- One of the three is taken off once paid: the line of three gives its place to one of two.
select public._as(:mari, 'x', format('select public.change_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 2), jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 11), 'reason', 'Uno no llegó', 'replaced_by', public._id('l', 21))),
  'add', jsonb_build_array(jsonb_build_object('id', public._id('l', 21), 'name', 'Platillo 11', 'price', '50', 'quantity', 2))))) as t34 \gset
select public.chk('3.4 ⚠️ taken off once paid, what is covered follows to the line in its place, no more than there are, and the order says what to give back', :'t34' = 'ok'
  and (select l ->> 'covered' from jsonb_array_elements(public._orden(null, :'ws', 2) -> 'lines') l where l ->> 'id' = public._id('l', 21)::text) = '2' and public._orden(null, :'ws', 2) ->> 'due' = '-31.00', :'t34' || (public._orden(null, :'ws', 2))::text);
select concat_ws(' ', public._regresa(:mari, :'ws', 12, 112, '31')) as t35 \gset
select public.chk('3.5 given back in part it covers what it did, and all is square', :'t35' = 'ok' and public._orden(null, :'ws', 2) ->> 'due' = '0.00' and (select l ->> 'covered' from jsonb_array_elements(public._orden(null, :'ws', 2) -> 'lines') l where l ->> 'id' = public._id('l', 21)::text) = '2', :'t35');
select concat_ws(' ', public._regresa(:mari, :'ws', 11, 111, '130')) as t36 \gset
select public.chk('3.6 given back whole, it covers nothing; the one given back in part still does', :'t36' = 'ok' and (select l ->> 'covered' from jsonb_array_elements(public._orden(null, :'ws', 2) -> 'lines') l where l ->> 'id' = public._id('l', 21)::text) = '2' and (select l ->> 'covered' from jsonb_array_elements(public._orden(null, :'ws', 2) -> 'lines') l where l ->> 'id' = public._id('l', 12)::text) = '0', :'t36');


-- ---- 4. separate bills, two tables joined ------------------------------------------------------
select concat_ws(' ', public._pide(:mari, 'x', :'ws', 3, public._en_mesa(3, 3), '[[31, "100", 1]]'), public._pide(:mari, 'x', :'ws', 4, public._en_mesa(3, 3), '[[41, "60", 1]]'), public._pide(:mari, 'x', :'ws', 5, public._en_mesa(4, 4), '[[51, "40", 1]]'),
  public._cambia(:mari, 'x', :'ws', 4, 10, 'juntar', jsonb_build_object('with', public._id('s', 3)))) as t4 \gset
select public._cuenta(:mari, 'junta', :'ws', 3) as z \g /dev/null
select public.chk('4.1 two bills at a table, and the one of another joined to it: all of it is read together, each with its own', :'t4' = 'ok ok ok ok' and public._debe(:'ws', 3) = '200.00' and public._debe(:'ws', 4) = '40.00'
  and jsonb_array_length(public._body('junta') -> 'orders') = 3 and public._body('junta') -> 'sitting' @> '{"orders": 2, "due": "160.00"}' and public._body('junta') -> 'joined' -> 0 @> '{"orders": 1, "due": "40.00"}'
  and public._body('junta') -> 'done' -> 0 @> '{"kind": "juntar"}', :'t4' || public._body('junta')::text);
-- One person pays the three, an order at a time; then they turn out to be two groups.
select concat_ws(' ', public._paga(:mari, 'x', :'ws', 3, 31, '100'), public._paga(:mari, 'x', :'ws', 4, 41, '60'), public._paga(:mari, 'x', :'ws', 5, 51, '45'), public._cambia(:mari, 'x', :'ws', 4, 11, 'separar')) as t42 \gset
select public._mesas(:mari, 'todas', :'ws') as z \g /dev/null
select public.chk('4.2 ⚠️ separated, no payment moved: each order keeps its own; and what one is to be given back does not pay another''s', :'t42' = 'ok ok ok ok'
  and (select string_agg(concat_ws(':', e ->> 'orders', e ->> 'due', e ->> 'to_return', e ->> 'paid'), ' ' order by e ->> 'id') from jsonb_array_elements(public._body('todas') -> 'sittings') e where e ->> 'id' in (public._id('s', 3)::text, public._id('s', 4)::text)) = '2:0.00:0.00:160.00 1:0.00:5.00:45.00',
  public._body('todas')::text);
select concat_ws(' ', public._cambia(:mari, 'x', :'ws', 4, 12, 'juntar', jsonb_build_object('with', public._id('s', 3))), public._as(:mari, 'x', format('select public.change_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 3),
  jsonb_build_object('add', jsonb_build_array(jsonb_build_object('id', public._id('l', 32), 'name', 'Flan', 'price', '30', 'quantity', 1)))))) as t43 \gset
select public._cambia(:cook, 'libera', :'ws', 3, 13, 'liberar', '{}', public._id('t', 1)) as t43b \gset
select public.chk('4.3 ⚠️ freed owing, she is told how much and it is written; the order is still among what is owed', :'t43' = 'ok ok' and :'t43b' = 'ok' and public._body('libera') ->> 'owed' = '30.00' and (select owed = 30 from servicio.sitting_event where id = public._id('e', 13))
  and public._as(:mari, 'deben', format('select public.kitchen_orders_owed(%L)', :'ws')) = 'ok' and public._body('deben')::text like '%' || public._id('o', 3) || '%', public._body('libera')::text);


-- ---- 5. what arrives late ----------------------------------------------------------------------
select concat_ws(' ', public._pide(:cook, 'tarde', :'ws', 6, public._en_mesa(3, 3), '[[61, "15", 1]]', jsonb_build_object('taken_at', now() - interval '5 minutes'), public._id('t', 1))) as t5 \gset
select public._cuenta(:mari, 'junta', :'ws', 3) as z \g /dev/null
select public.chk('5.1 ⚠️ an order of a sitting already freed is kept on it, reopens nothing, and is owed', :'t5' = 'ok' and public._body('tarde') ->> 'sitting_id' = public._id('s', 3)::text and (public._s(3)).freed_at is not null
  and public._debe(:'ws', 3) = '45.00' and jsonb_array_length(public._body('junta') -> 'orders') = 4 and jsonb_array_length(public._body('junta') -> 'joined') = 1, :'t5' || public._body('junta')::text);
select concat_ws(' ', public._pide(:mari, 'x', :'ws', 7, jsonb_build_object('id', public._id('s', 5)), '[[71, "15", 1]]'), public._pide(:mari, 'x', :'ws', 8, public._en_mesa(6, 77), '[[81, "15", 1]]')) as t52 \gset
select (select count(*) from servicio.sitting where id in (public._id('s', 5), public._id('s', 6)))::text as sin \gset
select public._sienta(:mari, 'llega', :'ws', 5, public._ts(5), public._hace('10 minutes')) as t52b \gset
select public.chk('5.2 ⚠️ one that arrives before its sitting waits for it; one of a table that is not there is kept', :'t52' = 'ok ok' and :'sin' = '0' and public._body('llega') -> 'sitting' @> '{"orders": 1, "due": "15.00"}', :'t52' || :'sin');
select concat_ws(' ', public._pide(:mari, 'x', :'ws', 9, public._en_mesa(7, 5) || jsonb_build_object('opened_at', now() - interval '2 minutes'), '[[91, "15", 1]]'), public._pide(:mari, 'x', :'ws', 9, public._en_mesa(8, 6), '[[91, "15", 1]]')) as t53 \gset
select public.chk('5.3 two phones with no signal at one table: joined, and what they owe together; sent twice, it is where it was', :'t53' = 'ok ok' and (public._s(7)).joined_into = public._id('s', 5) and (public._s(7)).joined_alone and (public._s(7)).opened_at = now() - interval '2 minutes'
  and public._debe(:'ws', 5) = '30.00' and (public._s(8)).id is null, :'t53');
select concat_ws(' ', public._pide(:mari, 'x', :'ws', 10, '{"table_id": 3}', '[[101, "15", 1]]'), public._pide(:mari, 'x', :'ws', 10, '"mesa 3"', '[[101, "15", 1]]')) as t54 \gset
select public.chk('5.4 what is not a sitting is said before anything is written', :'t54' = '22023 22023' and not exists (select 1 from servicio.kitchen_order where id = public._id('o', 10)), :'t54');

select concat_ws(' ', public._pide(:mari, 'x', :'ws', 120, public._en_mesa(20, 4), '[[1201, "15", 1]]')) as t55a \gset
select concat_ws(' ', public._as(:mari, 'gente', format('select public.open_sitting(%L, %L::jsonb)', :'ws', (select jsonb_build_object('id', id, 'location_id', location_id, 'tables', tables, 'people', 3, 'at', now()) from servicio.sitting where id = public._id('s', 20)))),
  public._cambia(:mari, 'x', :'ws', 20, 120, 'mover', jsonb_build_object('tables', public._ts(6))),
  public._pide(:mari, 'sigue', :'ws', 121, public._en_mesa(20, 4), '[[1211, "15", 1]]')) as t55 \gset
select public.chk('5.5 ⚠️ an order that got there before its table was opened: how many they are is kept; moved since, the next order goes where they are',
  :'t55a' = 'ok' and :'t55' = 'ok ok ok' and public._body('gente') @> '{"opened": true, "sitting": {"people": 3, "orders": 1}}' and public._en(20) = '6' and public._debe(:'ws', 20) = '30.00' and (public._s(20)).joined_into is null, :'t55' || public._body('gente')::text);

-- Freed on a phone whose charge had not been sent; others sat down there, and asked, before it arrived.
select concat_ws(' ', public._pide(:mari, 'x', :'ws', 130, public._en_mesa(30, 8) || jsonb_build_object('opened_at', now() - interval '90 minutes'), '[[1301, "20", 1]]', jsonb_build_object('taken_at', now() - interval '80 minutes')),
  public._pide(:mari, 'x', :'ws', 131, public._en_mesa(31, 8) || jsonb_build_object('opened_at', now() - interval '5 minutes'), '[[1311, "300", 1]]', jsonb_build_object('taken_at', now() - interval '4 minutes')),
  public._cambia(:mari, 'fue', :'ws', 30, 130, 'liberar', jsonb_build_object('at', now() - interval '10 minutes'))) as t56 \gset
select public.chk('5.6 ⚠️ what is written as owed by who left is theirs alone, not of who sat down after', :'t56' = 'ok ok ok' and public._body('fue') ->> 'owed' = '20.00'
  and (select owed from servicio.sitting_event where id = public._id('e', 130)) = 20 and (public._s(31)).freed_at is null and (public._s(31)).joined_into is null, :'t56' || public._body('fue')::text);
create function public._va(p_who uuid, p_ws uuid, p_o integer, p_state text, p_turn uuid default null) returns text language sql as $$
  select public._as(p_who, 'va', format('select public.set_order_state(%L, %L, %L, null, %L)', p_ws, public._id('o', p_o), p_state, p_turn))
$$;
select concat_ws(' ', public._va(:mari, :'ws', 131, 'preparando'), public._va(:cook, :'ws', 131, 'entregado', public._id('t', 1)), public._va(:cook, :'ws', 131, 'listo', public._id('t', 1)), public._va(:cook, :'ws', 131, 'preparando', public._id('t', 1)),
  public._va(:cook, :'ws', 131, 'listo', public._id('t', 1)), public._body('va') ->> 'state') as t57 \gset
select public.chk('5.7 ⚠️ who serves takes back a handover, to the state it had and no other; ready is still the kitchen''s to say', :'t57' = 'ok ok TD040 ok TD040 preparando'
  and (select delivered_at is null and ready_at is null and preparing_at is not null from servicio.kitchen_order where id = public._id('o', 131)), :'t57');


-- ---- 6. putting it at another table ------------------------------------------------------------
update servicio.kitchen_order set taken_at = now() - interval '1 hour' where id = public._id('o', 90);
create function public._pasa(p_who uuid, p_as text, p_ws uuid, p_o integer, p_seat jsonb, p_at timestamptz default null, p_turn uuid default null) returns text language sql as $$
  select public._as(p_who, p_as, format('select public.seat_order(%L, %L, %L::jsonb, %L, %L)', p_ws, public._id('o', p_o), p_seat, p_at, p_turn))
$$;
select concat_ws(' ', public._pasa(:cook, 'pasa', :'ws', 90, public._en_mesa(9, 7), null, public._id('t', 1)), public._pasa(:mari, 'antes', :'ws', 90, public._en_mesa(5, 5), now() - interval '1 minute'), public._pasa(:cook, 'x', :'ws', 90, null, null, public._id('t', 3)), public._pasa(:tendera, 'x', :'ws', 90, null)) as t6 \gset
select public.chk('6.1 one asked for at the counter sits down; the later tap stays; the cook does not move it, nor whoever is not of the kitchen', :'t6' = 'ok ok TD040 42501' and public._body('antes') ->> 'sitting_id' = public._id('s', 9)::text and public._en(9) = '7', :'t6');
select public._pasa(:mari, 'fuera', :'ws', 90, null) as t62 \gset
select public.chk('6.2 and off any table', :'t62' = 'ok' and public._body('fuera') -> 'sitting_id' = 'null' and (public._s(9)).freed_at is null);
delete from public.member_location ml using public.workspace_member m where m.id = ml.member_id and m.user_id = :cook;
-- (What she did there before she left is written for a week: `0144`.)
delete from servicio.place_left;
select concat_ws(' ', public._cuenta(:cook, 'x', :'ws', 1), public._cuenta(:tendera, 'x', :'ws', 1), public._pasa(:cook, 'x', :'ws', 90, null)) as t63 \gset
select public.chk('6.3 one whole is read only where she works', :'t63' = '42501 42501 42501', :'t63');


-- ---- 7. it stays written -----------------------------------------------------------------------
create function public._toca(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end;
$$;
select concat_ws(' ', public._toca('delete from servicio.kitchen_payment_line'), public._toca('update servicio.kitchen_payment_line set quantity = 9')) as t7 \gset
select public.chk('7.1 what a payment covered is not edited nor deleted', :'t7' = '42501 42501', :'t7');
update servicio.feature_switch set is_on = false where name = 'mesas';
select concat_ws(' ', public._pide(:mari, 'x', :'ws', 92, public._en_mesa(92, 8), '[[921, "20", 1]]', jsonb_build_object('location_id', :'loc')), public._paga(:mari, 'x', :'ws', 6, 61, '15')) as t73 \gset
select public.chk('7.2 ⚠️ switched off with people sitting, their orders are taken and charged, and nobody else sits', :'t73' = 'ok ok' and (public._s(92)).id is null and public._debe(:'ws', 3) = '30.00', :'t73');
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0134')) as t72 \gset
select public.chk('7.3 with the business deleted, all of it goes', :'t72' = 'ok' and not exists (select 1 from servicio.kitchen_payment_line where workspace_id = :'ws') and not exists (select 1 from servicio.kitchen_order where workspace_id = :'ws'), :'t72');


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
  if (select count(*) from public._verify) <> 26 then
    raise exception 'expected 26 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
