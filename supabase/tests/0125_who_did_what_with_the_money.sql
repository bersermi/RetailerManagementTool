-- ============================================================================
-- 0125 — who cancelled, gave back, took out, discounted or counted short.
--
-- Section 1 the wall. 2 each thing. 3 by person, by day, by page. 4 nobody takes anything out.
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

\set mari    '\'0125aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0125aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0125aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0125aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0125aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0125@example.mx', jsonb_build_object('full_name', n || ' 0125')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0125', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0125', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0125') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0125', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0125'), (:'ws', :otro, 'staff', 'Otro 0125');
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
create function public._cobra(p_ws uuid, p_n integer, p_more jsonb default '{}', p_at timestamptz default null, p_till integer default null, p_who uuid default '0125aaaa-0000-4000-8000-000000000001')
returns text language sql as $$
  select public._take('0125aaaa-0000-4000-8000-000000000001', 'cobra', p_ws, public._order(p_n) || jsonb_strip_nulls(jsonb_build_object('taken_at', p_at,
            'location_id', (select location_id from public.member_location where workspace_id = p_ws order by created_at limit 1))))
      || public._as(p_who, 'cobra', format('select public.pay_order(%L, %L, %L::jsonb, %L, null, %L)', p_ws, public._id('o', p_n),
            jsonb_build_array(public._cash(p_n, '20') || p_more), p_at, case when p_till is not null then public._id('c', p_till) end))
$$;
create function public._devuelve(p_ws uuid, p_pay integer, p_n integer, p_amount text, p_till integer default null, p_at timestamptz default null)
returns text language sql as $$
  select public._as('0125aaaa-0000-4000-8000-000000000001', 'x', format('select public.refund_payment(%L, %L, %L::jsonb, null, %L)', p_ws, public._id('y', p_pay),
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

create function public._historia(p_who uuid, p_as text, p_ws uuid, p_from integer default 0, p_to integer default 0, p_person uuid default null, p_after jsonb default null, p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.kitchen_history(%L, %L, %L, %L, %L::jsonb, %L)', p_ws, (now() at time zone servicio.kitchen_zone(p_ws))::date - p_from,
    (now() at time zone servicio.kitchen_zone(p_ws))::date - p_to, p_person, p_after, p_turn))
$$;
-- The row of `p_what` about `p_id` in an answer.
create function public._fila(p_as text, p_what text, p_id uuid) returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'rows') e where e ->> 'what' = p_what and (e ->> 'id')::uuid = p_id
$$;


-- ---- 1. the wall, and nothing yet --------------------------------------------------------------
select concat_ws(' ', public._historia(:mari, 'nada', :'ws', 30), public._historia(:otro, 'x', :'ws'), public._historia(:cook, 'x', :'ws'), public._historia(:tendera, 'x', :'ws')) as t1 \gset
select public.chk('1.1 the owner and her manager read it, nobody else, with the team off too; with nothing done it is empty', :'t1' = 'ok ok 42501 42501'
  and public._body('nada') @> '{"rows": [], "more": false}', :'t1');
select public.chk('1.2 no client role runs what reads it all; who has not signed in runs nothing',
  not has_function_privilege('authenticated', 'servicio.history_of(uuid, timestamptz, timestamptz)', 'execute') and not has_function_privilege('authenticated', 'servicio.history_is_kept()', 'execute')
  and not has_function_privilege('anon', 'public.kitchen_history(uuid, date, date, uuid, jsonb, uuid, uuid)', 'execute'));
select concat_ws(' ', public._historia(:mari, 'x', :'ws', 0, 1), public._historia(:mari, 'x', :'ws', 367), public._historia(:mari, 'x', :'ws', 366)) as t12 \gset
select public.chk('1.3 from a day to another after it, a year at most', :'t12' = '22023 22023 ok', :'t12');


-- ---- 2. each thing -----------------------------------------------------------------------------
update servicio.feature_switch set is_on = true where name in ('caja', 'equipo');
insert into servicio.person (workspace_id, id, name, level, posts) select :'ws', public._id('p', n), nm, lv::public.workspace_role, ps::text[]
  from (values (1, 'Caja', 'staff', '{caja}'), (3, 'Cocinero', 'staff', '{cocina}'), (7, 'Jefa', 'manager', '{}')) x (n, nm, lv, ps);
select public._pin(:'ws', n) from unnest(array[1, 3, 7]) n \g /dev/null
select string_agg(public._entra(:cook, :'ws', n, n), ' ') as entran from unnest(array[1, 3, 7]) n \gset
select public._abre(:mari, 'x', :'ws', 1) as t20 \gset
select string_agg(public._cobra(:'ws', n), '' order by n) as t2 from generate_series(1, 6) n \gset
select public._take(:mari, 'x', :'ws', public._order(8) || jsonb_build_object('location_id', :'loc')) as t2a \gset
select public._as(:cook, 'x', format('select public.allow_once(%L, %L::jsonb)', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '1007', 'what', w, 'targets', to_jsonb(ids), 'amount', '20'))) as z
  from (values ('devolver', array[public._id('o', 1), public._id('y', 102), public._id('l', 3)]), ('descuento', array[public._id('d', 8)]), ('movimiento', array[public._id('m', 1), public._id('m', 2)])) x (w, ids) \g /dev/null
select concat_ws(' ',
  public._as(:cook, 'x', format('select public.cancel_order(%L, %L, %L, null, %L)', :'ws', public._id('o', 1), 'Se fue', public._id('t', 1))),
  public._as(:cook, 'x', format('select public.refund_payment(%L, %L, %L::jsonb, %L)', :'ws', public._id('y', 2), jsonb_build_object('id', public._id('y', 102), 'amount', '5', 'reason', 'Salió frío'), public._id('t', 1))),
  public._as(:cook, 'x', format('select public.change_order(%L, %L, %L::jsonb, %L)', :'ws', public._id('o', 3), jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 3), 'reason', 'Se cayó'))), public._id('t', 1))),
  public._as(:cook, 'x', format('select public.discount_order(%L, %L, %L::jsonb, %L)', :'ws', public._id('o', 8), jsonb_build_object('id', public._id('d', 8), 'amount', '4', 'reason', 'Vecina'), public._id('t', 1))),
  public._mueve(:cook, 'x', :'ws', 1, 1, 'retiro', '20', '{}', public._id('t', 1)), public._mueve(:mari, 'x', :'ws', 1, 2, 'entrada', '7'),
  public._cuenta(:cook, 'x', :'ws', 1, 1, '600', false, '{}', public._id('t', 1)), public._cuenta(:mari, 'x', :'ws', 1, 2, '602', false),
  public._as(:cook, 'x', format('select public.pay_order(%L, %L, %L::jsonb, %L, %L)', :'ws', public._id('o', 8), jsonb_build_array(public._cash(8, '16', '{"method": "tarjeta"}')), now(), public._id('t', 3)))) as t2b \gset
select public._historia(:mari, 'todo', :'ws') as t2c \gset
select public.chk('2.1 ⚠️ each one is there once, and a count that matched is not', :'t2b' = 'ok ok ok ok ok ok ok ok ok'
  and (select string_agg(e ->> 'what', ' ' order by e ->> 'what') from jsonb_array_elements(public._body('todo') -> 'rows') e) = 'cancelado corte descuento devuelto entrada fuera_de_puesto quitado retiro',
  :'t2b' || (select string_agg(concat_ws(':', e ->> 'what', e ->> 'amount'), ' ') from jsonb_array_elements(public._body('todo') -> 'rows') e));
select public.chk('2.2 who, how it was known, on whose account, why, how much, of which order, and who allowed it, if it was needed',
  public._fila('todo', 'cancelado', public._id('o', 1)) @> '{"by": "Caja", "how": "pin", "account": "Cook 0125", "reason": "Se fue", "amount": "20.00", "allowed_by": "Jefa", "folio": "1"}'
  and public._fila('todo', 'devuelto', public._id('y', 102)) @> '{"by": "Caja", "reason": "Salió frío", "amount": "5.00", "allowed_by": "Jefa", "detail": "efectivo"}'
  and public._fila('todo', 'quitado', public._id('l', 3)) @> '{"by": "Caja", "reason": "Se cayó", "amount": "20.00", "allowed_by": "Jefa", "detail": "Tamal"}'
  and public._fila('todo', 'descuento', public._id('d', 8)) @> '{"by": "Caja", "reason": "Vecina", "amount": "4.00", "allowed_by": "Jefa", "detail": null}'
  and public._fila('todo', 'retiro', public._id('m', 1)) @> '{"by": "Caja", "amount": "20.00", "allowed_by": "Jefa", "detail": "Caja"}'
  and public._fila('todo', 'entrada', public._id('m', 2)) @> '{"how": "cuenta", "amount": "7.00", "allowed_by": null}'
  and public._fila('todo', 'corte', public._id('k', 1)) @> '{"by": "Caja", "amount": "-2.00"}'
  and public._fila('todo', 'fuera_de_puesto', public._id('y', 8)) @> '{"by": "Cocinero", "detail": "pago", "amount": null}', public._body('todo')::text);
select public._take(:mari, 'x', :'ws', jsonb_set(public._order(30), '{lines}', jsonb_build_array(public._line(30, '{"name": "Cerveza", "price": "40", "quantity": 5}'), public._line(31), public._line(32)))
  || jsonb_build_object('location_id', :'loc')) as t23a \gset
select concat_ws(' ', public._change(:mari, 'x', :'ws', 30, jsonb_build_object('add', jsonb_build_array(public._line(33, '{"name": "Cerveza", "price": "40", "quantity": 4}'), public._line(34, '{"price": "25"}'), public._line(35, '{"name": "Atole"}')),
    'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 30), 'replaced_by', public._id('l', 33)), jsonb_build_object('id', public._id('l', 31), 'replaced_by', public._id('l', 34)),
                                jsonb_build_object('id', public._id('l', 32), 'replaced_by', public._id('l', 35))))),
  public._change(:mari, 'x', :'ws', 30, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 33), 'reason', 'Ya no'))))) as t23 \gset
select public._historia(:mari, 'menos', :'ws') as t23b \gset
select public.chk('2.3 ⚠️ one beer less of five is one, not five; the four taken off after are four; what costs the same or more took nothing off', :'t23a' || :'t23' || :'t23b' = 'okok okok'
  and public._fila('menos', 'quitado', public._id('l', 30)) @> '{"amount": "40.00", "detail": "Cerveza"}' and public._fila('menos', 'quitado', public._id('l', 33)) @> '{"amount": "160.00", "reason": "Ya no"}'
  and public._fila('menos', 'quitado', public._id('l', 31)) is null and public._fila('menos', 'quitado', public._id('l', 32)) is null, :'t23a' || :'t23' || coalesce(public._fila('menos', 'quitado', public._id('l', 30))::text, 'none'));


-- ---- 3. by person, by day, by page -------------------------------------------------------------
select public._historia(:mari, 'caja', :'ws', 0, 0, public._id('p', 1)) || public._historia(:mari, 'cocinero', :'ws', 0, 0, public._id('p', 3)) || public._historia(:mari, 'ayer', :'ws', 5, 1) as t3 \gset
select public.chk('3.1 of one person, only hers; of other days, only theirs', :'t3' = 'okokok' and jsonb_array_length(public._body('caja') -> 'rows') = 6
  and (select bool_and(e ->> 'by' = 'Caja') from jsonb_array_elements(public._body('caja') -> 'rows') e) and jsonb_array_length(public._body('cocinero') -> 'rows') = 1 and public._body('ayer') -> 'rows' = '[]', public._body('caja')::text);
update servicio.person set removed_at = now() where id = public._id('p', 1);
select public._historia(:mari, 'ida', :'ws', 0, 0, public._id('p', 1)) as t32 \gset
select public.chk('3.2 ⚠️ of one who no longer works there it is all still there, and she is offered to choose', jsonb_array_length(public._body('ida') -> 'rows') = 6
  and public._body('ida') -> 'people' @> '[{"name": "Caja", "works": false}, {"name": "Jefa", "works": true}]', public._body('ida') ->> 'people');
insert into servicio.till_movement (workspace_id, id, till_id, kind, amount, reason, moved_at, by_user)
select :'ws', public._id('m', 1000 + n), public._id('c', 1), 'entrada', 1, 'x', now() - interval '3 days' - n / 2 * interval '1 minute', :mari from generate_series(1, 230) n;
select public._historia(:mari, 'pag1', :'ws', 5, 2) as p1 \gset
select public._historia(:mari, 'pag2', :'ws', 5, 2, null, (select jsonb_build_object('at', e ->> 'at', 'id', e ->> 'id', 'what', e ->> 'what') from jsonb_array_elements(public._body('pag1') -> 'rows') with ordinality u (e, n) where n = 100)) as p2 \gset
select public._historia(:mari, 'pag3', :'ws', 5, 2, null, (select jsonb_build_object('at', e ->> 'at', 'id', e ->> 'id', 'what', e ->> 'what') from jsonb_array_elements(public._body('pag2') -> 'rows') with ordinality u (e, n) where n = 100)) as p3 \gset
select public.chk('3.3 a hundred at a time, the newest first, none twice and none lost', :'p1' || :'p2' || :'p3' = 'okokok'
  and (public._body('pag1') ->> 'more' || (public._body('pag2') ->> 'more') || (public._body('pag3') ->> 'more')) = 'truetruefalse' and jsonb_array_length(public._body('pag3') -> 'rows') = 30
  and (select count(distinct e ->> 'id') = 230 from unnest(array['pag1', 'pag2', 'pag3']) v, jsonb_array_elements(public._body(v) -> 'rows') e)
  and (public._body('pag1') -> 'rows' -> 0 ->> 'at')::timestamptz > (public._body('pag3') -> 'rows' -> 0 ->> 'at')::timestamptz);


-- ---- 4. nobody takes anything out of it --------------------------------------------------------
create function public._toca(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end;
$$;
select string_agg(public._toca(q), ' ' order by n) as t4 from unnest(array['delete from servicio.permit', 'delete from servicio.against_post', 'update servicio.permit set person_id = person_id, amount = 1',
  'update servicio.against_post set what = ''pago''', 'delete from servicio.kitchen_payment', 'delete from servicio.kitchen_order_discount', 'delete from servicio.kitchen_order_line', 'delete from servicio.kitchen_order',
  'delete from servicio.till_movement', 'delete from servicio.till_count']) with ordinality u (q, n) \gset
select public.chk('4.1 ⚠️ none of the rows it is read from is deleted, nor who allowed it changed', :'t4' = '42501 42501 42501 42501 42501 42501 42501 42501 42501 42501', :'t4');
select concat_ws(' ', public._historia(:cook, 'x', :'ws', 0, 0, null, null, public._id('t', 7)), public._historia(:cook, 'x', :'ws', 0, 0, null, null, public._id('t', 3)), public._historia(:mari, 'x', :'ws', 0, 0, null, null, public._id('t', 88))) as t42 \gset
select public.chk('4.2 the manager in her turn on an employee''s device; the cook in hers, not', :'t42' = 'ok 42501 ok', :'t42');
insert into public.location (id, workspace_id, name, timezone) select public._id('b', 1), :'ws', 'Otra', timezone from public.location where id = :'loc';
insert into servicio.till (workspace_id, id, location_id, name, float, opened_at, by_user) values (:'ws', public._id('c', 20), public._id('b', 1), 'Lejos', 1, now(), :mari);
insert into servicio.till_movement (workspace_id, id, till_id, kind, amount, reason, moved_at, by_user) values (:'ws', public._id('m', 20), public._id('c', 20), 'entrada', 1, 'x', now(), :mari);
select public._historia(:cook, 'suya', :'ws', 0, 0, null, null, public._id('t', 7)) as t43 \gset
select public.chk('4.3 only of the places where that account works', :'t43' = 'ok' and public._fila('suya', 'entrada', public._id('m', 20)) is null and public._fila('suya', 'entrada', public._id('m', 2)) is not null, :'t43');
-- She worked with a PIN and later had an account her own, which had allowed something too.
insert into servicio.person (workspace_id, id, name, level, posts) values (:'ws', public._id('p', 9), 'La misma', 'manager', '{}');
select public._team(:mari, 'x', :'ws') as z \g /dev/null
insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
select :'ws', public._p(:'ws', :otro), extensions.crypt(servicio.person_pin_mixed('5566'), extensions.gen_salt('bf', 4)), :mari;
select public._as(:cook, 'permiso', format('select public.allow_once(%L, %L::jsonb)', :'ws', jsonb_build_object('person_id', public._p(:'ws', :otro), 'pin', '5566', 'what', 'devolver',
  'targets', jsonb_build_array(public._id('o', 4)), 'amount', '20'))) as t45a \gset
select public._as(:cook, 'x', format('select public.cancel_order(%L, %L, %L, null, %L)', :'ws', public._id('o', 4), 'Se fue', public._id('t', 1))) as t45b \gset
select public._link(:mari, 'x', :'ws', public._id('p', 9), public._p(:'ws', :otro)) as t45c \gset
select public._historia(:mari, 'juntas', :'ws') as t45d \gset
select public.chk('4.4 ⚠️ two that were one person are joined though she had allowed something, and it says it was her', :'t45a' || :'t45b' || :'t45c' || :'t45d' = 'okokokok'
  and (select m.person_id = public._id('p', 9) and m.used_at is not null from servicio.permit m where m.workspace_id = :'ws' and m.target_id = public._id('o', 4))
  and public._fila('juntas', 'cancelado', public._id('o', 4)) ->> 'allowed_by' is not null, concat_ws(' ', :'t45a', :'t45b', :'t45c', public._body('permiso')::text));
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0125')) as t44 \gset
select public.chk('4.5 with the business deleted, all of it goes', :'t44' = 'ok' and not exists (select 1 from servicio.permit where workspace_id = :'ws') and not exists (select 1 from servicio.against_post where workspace_id = :'ws'), :'t44');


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
  if (select count(*) from public._verify) <> 14 then
    raise exception 'expected 14 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
