-- ============================================================================
-- 0127 — a promotion that takes money off, and what a delivery's app keeps.
--
-- Section 1 the walls. 2 what each kind takes off. 3 which lines count. 4 an order's life with one.
-- 5 with the team. 6 the commission.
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
\set mari    '\'0127aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0127aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0127aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0127aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0127aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0127@example.mx', jsonb_build_object('full_name', n || ' 0127')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0127', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0127', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0127') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0127', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0127'), (:'ws', :otro, 'staff', 'Otro 0127');
-- Cook works at the first place; Otro at the second alone.
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, case when m.user_id = :cook then :'loc'::uuid else :'loc2'::uuid end, m.workspace_id
  from public.workspace_member m where m.workspace_id = :'ws' and m.user_id in (:cook, :otro);


create function public._change(p_who uuid, p_as text, p_ws uuid, p_n integer, p_change jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.change_order(%L, %L, %L::jsonb)', p_ws, public._id('o', p_n), p_change))
$$;
update servicio.feature_switch set is_on = name = 'pedidos' where name in ('pedidos', 'equipo');


create function public._pay(p_who uuid, p_as text, p_ws uuid, p_n integer, p_payments jsonb, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.pay_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', p_n), p_payments, p_at))
$$;
-- Payment `p_n`, in cash unless `p_more` says otherwise.
create function public._cash(p_n integer, p_amount text, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('y', p_n), 'method', 'efectivo', 'amount', p_amount) || p_more
$$;


update public.workspace_member set role = 'manager' where workspace_id = :'ws' and user_id = :otro;
insert into servicio.menu_item (workspace_id, id, name, price) values
  (:'ws', public._id('d', 1), 'Taco', 20), (:'ws', public._id('d', 2), 'Agua', 15), (:'casa', public._id('d', 9), 'Ajeno', 10);
create function public._promo(p_who uuid, p_as text, p_ws uuid, p_n integer, p_more jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_promo(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('m', p_n), 'name', 'Promo ' || p_n) || p_more))
$$;
create function public._pon(p_who uuid, p_as text, p_ws uuid, p_n integer, p_promo uuid, p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.promo_on_order(%L, %L, %L, %L)', p_ws, public._id('o', p_n), p_promo, p_turn))
$$;
-- total, paid and due of the answer kept under `p_as`.
create function public._tpd(p_as text)
returns text language sql as $$
  select concat_ws(' ', public._body(p_as) ->> 'total', public._body(p_as) ->> 'paid', public._body(p_as) ->> 'due')
$$;
-- A line numbered `p_n`.
create function public._line(p_n integer, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('l', p_n), 'name', 'Tamal', 'price', '20') || p_more
$$;
-- Lines of tacos (dish 1) at each price, from number `p_n` on.
create function public._tacos(p_n integer, variadic p_prices text[])
returns jsonb language sql immutable as $$
  select jsonb_agg(jsonb_build_object('id', public._id('l', p_n + i::integer - 1), 'name', 'Taco', 'price', x, 'dish_id', public._id('d', 1)) order by i)
    from unnest(p_prices) with ordinality u (x, i)
$$;
-- An order with a promotion: subtotal, what the promotion takes off and total.
create function public._vende(p_who uuid, p_ws uuid, p_n integer, p_promo integer, p_lines jsonb, p_more jsonb default '{}')
returns text language plpgsql as $$
declare v text := public._take(p_who, 'v', p_ws, public._order(p_n) || jsonb_build_object('promo_id', public._id('m', p_promo), 'lines', p_lines) || p_more);
begin
  return case when v <> 'ok' then v else concat_ws(' ', public._body('v') ->> 'subtotal', public._body('v') -> 'promo' ->> 'off', public._body('v') ->> 'total') end;
end;
$$;

-- ---- 1. the walls ----------------------------------------------------------------------
select concat_ws(' ', public._promo(:mari, 'p', :'ws', 1, '{"kind":"2x1"}'), public._promo(:mari, 'x', :'ws', 2, '{"kind":"3x2"}'),
  public._promo(:otro, 'x', :'ws', 90, '{"kind":"2x1"}'), public._promo(:cook, 'x', :'ws', 90, '{"kind":"2x1"}'), public._promo(:tere, 'x', :'ws', 90, '{"kind":"2x1"}'),
  public._promo(:tendera, 'x', :'ws_t', 90, '{"kind":"2x1"}')) as t11 \gset
select public.chk('1.1 the owner makes them; her manager, until she lets her, a helper, a stranger and a shop do not', :'t11' = 'ok ok 42501 42501 42501 TD013', :'t11');
select concat_ws(' ', public._as(:cook, 'suyas', format('select public.kitchen_promos(%L)', :'ws')), jsonb_array_length(public._body('suyas') -> 'promos'),
  public._as(:tere, 'x', format('select public.kitchen_promos(%L)', :'ws')),
  public._as(:cook, 'x', format('select public.end_promo(%L, %L)', :'ws', public._id('m', 1)))) as t12 \gset
select public.chk('1.2 a helper reads them, to charge with them, and ends none; another kitchen reads none', :'t12' = 'ok 2 42501 42501', :'t12');
select string_agg(public._promo(:mari, 'x', :'ws', 91, e), ' ' order by n) as t13 from unnest(array[
  '{"kind":"gratis"}', '{"kind":"2x1","value":"5"}', '{"kind":"porciento"}', '{"kind":"porciento","value":"101"}', '{"kind":"porciento","value":"10.5"}',
  '{"kind":"pesos"}', '{"kind":"2x1","days":[]}', '{"kind":"2x1","days":[8]}', '{"kind":"2x1","from_minute":60}', '{"kind":"2x1","from_minute":600,"to_minute":600}',
  '{"kind":"2x1","ends_on":"2020-01-01"}', '{"kind":"2x1","ends_on":"2027-02-31"}', '{"kind":"2x1","dish_ids":[]}',
  '{"kind":"2x1","dish_ids":["00000064-0000-4000-8000-000000000009"]}', '{"kind":"2x1","otra":1}']::jsonb[]) with ordinality u (e, n) \gset
select public.chk('1.3 what is not one is refused, another kitchen''s dish included', replace(:'t13', '22023', '') ~ '^ *$' and length(:'t13') = 15 * 6 - 1, :'t13');
select public.chk('1.4 sent again it is the same one; with that id another is refused',
  concat_ws(' ', public._promo(:mari, 'p', :'ws', 1, '{"kind":"2x1"}'), jsonb_array_length(public._body('p') -> 'promos'), public._promo(:mari, 'x', :'ws', 1, '{"kind":"3x2"}')) = 'ok 2 22023');
create function public._raw(p_sql text) returns text language plpgsql as $$ begin execute p_sql; return 'done'; exception when others then return sqlstate; end; $$;
select public.chk('1.5 nobody edits one, nor deletes it, the tables'' owner included',
  concat_ws(' ', public._raw('update servicio.order_promo set value = 1'), public._raw('delete from servicio.order_promo')) = '42501 42501');

-- ---- 2. what each kind takes off -------------------------------------------------------
select concat_ws(' ', public._promo(:mari, 'x', :'ws', 3, '{"kind":"porciento","value":"15"}'), public._promo(:mari, 'x', :'ws', 4, '{"kind":"pesos","value":"25.50"}'),
  public._promo(:mari, 'x', :'ws', 5, '{"kind":"porciento","value":"100"}')) as hechas \gset
select public.chk('2.1 2x1: the dearest is paid, whatever the line; one over is paid whole', public._vende(:cook, :'ws', 1, 1, public._tacos(1, '20', '35', '30')) = '85.00 30.00 55.00', public._body('v')::text);
select public.chk('2.2 2x1 with five of one', public._vende(:cook, :'ws', 2, 1, jsonb_build_array(public._line(10, '{"quantity":5}'))) = '100.00 40.00 60.00', public._body('v') ->> 'total');
select public.chk('2.3 3x2: one of each three', public._vende(:cook, :'ws', 3, 2, jsonb_build_array(public._line(11, '{"quantity":7}'), public._line(12, '{"price":"50","quantity":2}'))) = '240.00 60.00 180.00', public._body('v') ->> 'total');
select public.chk('2.4 what was chosen on the gift is paid', public._vende(:cook, :'ws', 4, 1, jsonb_build_array(public._line(13, '{"quantity":2,"choices":[{"group":"Extra","name":"Queso","extra_price":"8"}]}'))) = '56.00 20.00 36.00', public._body('v') ->> 'total');
select public.chk('2.5 a part, in whole pesos; and all of it', concat_ws(' | ', public._vende(:cook, :'ws', 5, 3, public._tacos(14, '45.50')), public._vende(:cook, :'ws', 6, 5, public._tacos(15, '45.50'))) = '45.50 7.00 38.50 | 45.50 45.50 0.00', public._body('v') ->> 'total');
select public.chk('2.6 pesos, once in the order and never more than it comes to', concat_ws(' | ', public._vende(:cook, :'ws', 7, 4, public._tacos(16, '20', '20')), public._vende(:cook, :'ws', 8, 4, public._tacos(18, '20'))) = '40.00 25.50 14.50 | 20.00 20.00 0.00', public._body('v') ->> 'total');

-- ---- 3. which lines count --------------------------------------------------------------
-- The 16th of December of 2026 was a Wednesday; its 13:00 in Tijuana is 21:00 UTC.
select concat_ws(' ', public._promo(:mari, 'x', :'ws', 6, jsonb_build_object('kind', '2x1', 'dish_ids', jsonb_build_array(public._id('d', 1)), 'days', '[3]'::jsonb, 'from_minute', 780, 'to_minute', 900)),
  public._promo(:mari, 'x', :'ws', 8, jsonb_build_object('kind', '2x1', 'dish_ids', jsonb_build_array(public._id('d', 1))))) as seis \gset
select public.chk('3.1 only its dishes: the water beside is paid, and what is not in the menu', public._vende(:cook, :'ws', 9, 8, public._tacos(20, '20', '20') || jsonb_build_array(public._line(22, '{"price":"60","quantity":2}'))) = '160.00 20.00 140.00', public._body('v')::text);
create function public._cuenta(p_ws uuid, p_promo integer, p_dish integer, p_at timestamptz)
returns boolean language sql as $$
  select servicio.promo_counts(p, public._id('d', p_dish), p_at) from servicio.order_promo p where p.workspace_id = p_ws and p.id = public._id('m', p_promo)
$$;
select public.chk('3.2 its dish, day and hours, in the kitchen''s zone: the last minute is out', 
  public._cuenta(:'ws', 6, 1, '2026-12-16T21:00Z') and public._cuenta(:'ws', 6, 1, '2026-12-16T22:59Z')
  and not public._cuenta(:'ws', 6, 1, '2026-12-16T23:00Z') and not public._cuenta(:'ws', 6, 1, '2026-12-16T20:59Z')
  and not public._cuenta(:'ws', 6, 1, '2026-12-17T22:00Z') and not public._cuenta(:'ws', 6, 2, '2026-12-16T22:00Z'));
select public.chk('3.3 its last day counts whole, the next does not', (select servicio.promo_counts(jsonb_populate_record(p, '{"ends_on":"2026-12-16"}'), null, '2026-12-17T07:59Z')
   and not servicio.promo_counts(jsonb_populate_record(p, '{"ends_on":"2026-12-16"}'), null, '2026-12-17T08:00Z') from servicio.order_promo p where p.workspace_id = :'ws' and p.id = public._id('m', 1)));

-- ---- 4. an order's life with one -------------------------------------------------------
select public._vende(:cook, :'ws', 10, 1, public._tacos(30, '20', '20')) as t4 \gset
select public._change(:cook, 'c1', :'ws', 10, jsonb_build_object('add', public._tacos(32, '30', '10'))) as c1 \gset
select public._change(:cook, 'c2', :'ws', 10, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 33), 'reason', 'Ya no'), jsonb_build_object('id', public._id('l', 31), 'reason', 'Ya no')))) as c2 \gset
select public._change(:cook, 'c3', :'ws', 10, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 30), 'reason', 'Ya no')))) as c3 \gset
select concat_ws(' | ', :'t4', public._tpd('c1'), public._tpd('c2'), public._tpd('c3')) as t41 \gset
select public.chk('4.1 what is added counts, and a line taken off takes its gift with it', :'t41' = '40.00 20.00 20.00 | 50.00 0.00 50.00 | 30.00 0.00 30.00 | 30.00 0.00 30.00', :'t41');
select concat_ws(' ', public._pay(:cook, 'pagado', :'ws', 1, jsonb_build_array(public._cash(1, '55'))), public._body('pagado') ->> 'due',
  public._as(:mari, 'fin', format('select public.end_promo(%L, %L)', :'ws', public._id('m', 1))), public._pon(:cook, 'igual', :'ws', 1, public._id('m', 1)), public._body('igual') ->> 'due') as t42 \gset
select public.chk('4.2 ended, the orders that had it owe the same', :'t42' = 'ok 0.00 ok ok 0.00', :'t42');
select public.chk('4.3 sold with no signal before it was ended: it counts', public._vende(:cook, :'ws', 11, 1, public._tacos(40, '20', '20'), '{"folio":"A1"}') = '40.00 20.00 20.00', public._body('v') ->> 'total');
delete from servicio.menu_item where workspace_id = :'ws' and id = public._id('d', 1);
select public.chk('4.4 its dish leaves the menu: nothing already sold changes', (select servicio.order_total(o) = 20 and servicio.promo_off(o) = 20 from servicio.kitchen_order o where o.workspace_id = :'ws' and o.id = public._id('o', 11)));
select public.chk('4.5 one of another kitchen, or that never was, is left empty and the sale stands',
  concat_ws(' ', public._vende(:cook, :'ws', 12, 99, jsonb_build_array(public._line(45))), jsonb_typeof(public._body('v') -> 'promo')) = '20.00 20.00 null', public._body('v')::text);
select concat_ws(' ', public._pon(:cook, 'q', :'ws', 11, null), public._tpd('q'), public._pon(:cook, 'q2', :'ws', 11, public._id('m', 3)), public._tpd('q2'),
  public._pon(:cook, 'x', :'ws', 11, public._id('m', 99)), public._pon(:tere, 'x', :'ws', 11, null)) as t46 \gset
select public.chk('4.6 taken off, more is owed; another put, only that one counts; a stranger puts none', :'t46' = 'ok 40.00 0.00 40.00 ok 34.00 0.00 34.00 22023 42501', :'t46');
select public.chk('4.7 a discount by hand adds to it, and never under nothing', (select concat_ws(' ', public._as(:cook, 'd', format('select public.discount_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 11),
  jsonb_build_object('id', public._id('z', 1), 'amount', '50', 'reason', 'Cliente'))), public._body('d') ->> 'total')) = 'ok 0.00');

-- Three of the day before yesterday's weekday alone, sold then; one taken off today, and one more asked for today.
select public._promo(:mari, 'x', :'ws', 9, jsonb_build_object('kind', '3x2', 'days', jsonb_build_array(extract(isodow from (now() - interval '2 days') at time zone 'America/Tijuana')::integer))) as nueve \gset
select public._vende(:cook, :'ws', 14, 9, jsonb_build_array(public._line(70, '{"quantity":4}')), jsonb_build_object('taken_at', now() - interval '2 days')) as t48a \gset
select public._change(:cook, 'menos', :'ws', 14, jsonb_build_object('add', jsonb_build_array(public._line(71, '{"quantity":3}')), 'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 70), 'reason', 'Ya no', 'replaced_by', public._id('l', 71))))) as m1 \gset
select public._change(:cook, 'mas', :'ws', 14, jsonb_build_object('add', jsonb_build_array(public._line(72, '{"quantity":3}')))) as m2 \gset
select public.chk('4.8 ⚠️ what is left of a line counts by when it was asked for; what is asked for today does not', concat_ws(' | ', :'t48a', public._tpd('menos'), public._tpd('mas')) = '80.00 20.00 60.00 | 40.00 0.00 40.00 | 100.00 0.00 100.00',
  concat_ws(' | ', :'t48a', public._tpd('menos'), public._tpd('mas')));

select public._promo(:mari, 'x', :'ws', 10, jsonb_build_object('kind', '2x1', 'days', jsonb_build_array(extract(isodow from (now() - interval '2 days') at time zone 'America/Tijuana')::integer))) as diez \gset
select public._vende(:cook, :'ws', 15, 10, jsonb_build_array(public._line(80, '{"quantity":5}')), jsonb_build_object('taken_at', now() - interval '2 days')) as t49a \gset
create function public._deja(p_who uuid, p_as text, p_ws uuid, p_n integer, p_was integer, p_is integer, p_left integer)
returns text language sql as $$
  select public._change(p_who, p_as, p_ws, p_n, jsonb_build_object('add', jsonb_build_array(public._line(p_is, jsonb_build_object('quantity', p_left))),
    'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', p_was), 'reason', 'Ya no', 'replaced_by', public._id('l', p_is))))) $$;
select concat_ws(' ', public._deja(:cook, 'cuatro', :'ws', 15, 80, 81, 4), public._deja(:cook, 'tres', :'ws', 15, 81, 82, 3), public._pon(:cook, 'quita', :'ws', 15, null), public._pon(:cook, 'vuelve', :'ws', 15, public._id('m', 10))) as t49 \gset
select public.chk('4.9 ⚠️ taken off twice, and put again later, it still counts by when it was first asked for',
  concat_ws(' | ', :'t49a', public._tpd('cuatro'), public._tpd('tres'), public._tpd('quita'), public._tpd('vuelve')) = '100.00 40.00 60.00 | 40.00 0.00 40.00 | 40.00 0.00 40.00 | 60.00 0.00 60.00 | 40.00 0.00 40.00',
  concat_ws(' | ', :'t49', :'t49a', public._tpd('cuatro'), public._tpd('tres'), public._tpd('quita'), public._tpd('vuelve')));
select concat_ws(' ', public._pay(:cook, 'x', :'ws', 15, jsonb_build_array(public._cash(80, '40'))), public._as(:mari, 'deben', format('select public.kitchen_orders_owed(%L)', :'ws'))) as t410 \gset
select public.chk('4.10 ⚠️ squared with its promotion, it is not among those owed; and what they owe is what each one says',
  :'t410' = 'ok ok' and not exists (select 1 from jsonb_array_elements(public._body('deben') -> 'orders') e where e ->> 'id' = public._id('o', 15)::text or (e ->> 'due')::numeric = 0)
  and (public._body('deben') ->> 'owed')::numeric - (public._body('deben') ->> 'to_return')::numeric = (select sum(servicio.order_total(o) - servicio.order_paid(o)) from servicio.kitchen_order o where o.workspace_id = :'ws'), :'t410' || (public._body('deben') ->> 'owed'));
select concat_ws(' ', public._as(:otro, 'x', format('select public.app_fees(%L, current_date, current_date)', :'ws')), public._as(:mari, 'x', format('select public.app_fees(%L, current_date, current_date)', :'ws'))) as t411 \gset
select public.chk('4.11 with the team off nobody let the manager see what an app keeps', :'t411' = '42501 ok', :'t411');

-- ---- 5. with the team ------------------------------------------------------------------
update servicio.feature_switch set is_on = true where name = 'equipo';
update servicio.person set posts = array['caja'] where workspace_id = :'ws' and user_id = :cook;
select concat_ws(' ', public._vende(:cook, :'ws', 13, 3, jsonb_build_array(public._line(50))), public._pon(:cook, 'x', :'ws', 13, null), public._pon(:cook, 'x', :'ws', 13, public._id('m', 5)),
  public._pon(:cook, 'sin', :'ws', 13, null), jsonb_typeof(public._body('sin') -> 'promo'), public._pon(:mari, 'x', :'ws', 13, public._id('m', 5))) as t51 \gset
select public.chk('5.1 who is at the till sells with one and takes it off; to put one on an order already taken she needs the PIN, and nothing is written', :'t51' = '20.00 3.00 17.00 ok TD038 ok null ok', :'t51');
select public.chk('5.2 the manager makes them only if the owner lets her', concat_ws(' ', public._promo(:otro, 'x', :'ws', 7, '{"kind":"2x1"}'),
  public._as(:mari, 'x', format('select public.set_manager_rules(%L, %L::jsonb)', :'ws', '{"promociones":true}')), public._promo(:otro, 'x', :'ws', 7, '{"kind":"2x1"}')) = '42501 ok ok');
update servicio.feature_switch set is_on = false where name = 'equipo';

-- ---- 6. the commission -----------------------------------------------------------------
create function public._cuanto(p_who uuid, p_ws uuid) returns text language sql as $$
  select public._as(p_who, 'fees', format('select public.app_fees(%L, current_date - 2, current_date + 1)', p_ws))
$$;
create function public._pct(p_who uuid, p_ws uuid, p_app text, p_pct numeric) returns text language plpgsql as $$
begin
  perform public._es(p_who); set local role authenticated;
  perform public.set_app_commission(p_ws, p_app, p_pct); reset role; return 'ok';
exception when others then reset role; return sqlstate; end; $$;
create function public._fee(p_who uuid, p_ws uuid, p_n integer, p_fee numeric) returns text language plpgsql as $$
begin
  perform public._es(p_who); set local role authenticated;
  perform public.correct_app_fee(p_ws, public._id('o', p_n), p_fee); reset role; return 'ok';
exception when others then reset role; return sqlstate; end; $$;
select concat_ws(' ', public._take(:cook, 'a', :'ws', public._order(60, '{"channel":"rappi","eat":"domicilio"}')), public._pct(:mari, :'ws', 'rappi', 25.5), 
  public._take(:cook, 'a', :'ws', public._order(61, '{"channel":"rappi","eat":"domicilio"}')), public._pct(:mari, :'ws', 'rappi', 30),
  public._take(:cook, 'a', :'ws', public._order(62)), public._fee(:mari, :'ws', 61, 4.75), public._cuanto(:mari, :'ws')) as t61 \gset
select public.chk('6.1 not said, left empty; said, copied when it is taken; corrected, hers; a sale at the counter has none',
  :'t61' = 'ok ok ok ok ok ok ok' and (select string_agg(concat_ws(':', right(e ->> 'id', 2), coalesce(e ->> 'fee', '-'), e ->> 'corrected'), ' ' order by e ->> 'id') from jsonb_array_elements(public._body('fees') -> 'orders') e) = '60:-:false 61:4.75:true'
  and public._body('fees') -> 'percents' = '{"rappi":"30.0"}', concat(:'t61', public._body('fees')));
select concat_ws(' ', public._fee(:mari, :'ws', 61, null), public._cuanto(:mari, :'ws'), (select e ->> 'fee' from jsonb_array_elements(public._body('fees') -> 'orders') e where right(e ->> 'id', 2) = '61')) as t62 \gset
select public.chk('6.2 the correction taken back, the estimate again, at what was said that day', :'t62' = 'ok ok 5.10', :'t62');
select concat_ws(' ', public._cuanto(:cook, :'ws'), public._cuanto(:tere, :'ws'), public._pct(:cook, :'ws', 'didi', 1), public._pct(:mari, :'ws', 'otra', 1), public._pct(:mari, :'ws', 'didi', 101), public._fee(:cook, :'ws', 61, 1), public._fee(:mari, :'ws', 62, 1)) as t63 \gset
select public.chk('6.3 a helper and a stranger neither read nor say it; only an app''s order has it', :'t63' = '42501 42501 42501 22023 22023 42501 42501', :'t63');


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
  if (select count(*) from public._verify) <> 30 then
    raise exception 'expected 30 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
