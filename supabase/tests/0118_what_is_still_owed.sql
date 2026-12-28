-- ============================================================================
-- 0118 — what is still owed, whatever its day; and an order's name, note and hour.
--
-- Section 1 what is owed. 2 describing one. 3 who.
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

\set mari    '\'0118aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0118aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0118aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0118aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0118aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0118@example.mx', jsonb_build_object('full_name', n || ' 0118')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0118', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0118', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0118') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0118', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0118'), (:'ws', :otro, 'staff', 'Otro 0118');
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


create function public._pay(p_who uuid, p_as text, p_ws uuid, p_n integer, p_payments jsonb, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.pay_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', p_n), p_payments, p_at))
$$;
-- Payment `p_n`, in cash unless `p_more` says otherwise.
create function public._cash(p_n integer, p_amount text, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('y', p_n), 'method', 'efectivo', 'amount', p_amount) || p_more
$$;
create function public._off(p_who uuid, p_as text, p_ws uuid, p_n integer, p_discount jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.discount_order(%L, %L, %L::jsonb)', p_ws, public._id('o', p_n), p_discount))
$$;
create function public._owed(p_who uuid, p_as text, p_ws uuid)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.kitchen_orders_owed(%L)', p_ws)) $$;
create function public._describe(p_who uuid, p_as text, p_ws uuid, p_n integer, p_details jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.describe_order(%L, %L, %L::jsonb)', p_ws, public._id('o', p_n), p_details))
$$;
create function public._hace(p interval)
returns text language sql as $$ select to_char((now() - p) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') $$;
update servicio.feature_switch set is_on = true where name = 'pedidos';


-- ---- 1. what is owed --------------------------------------------------------------------------
select public._owed(:cook, 'nada', :'ws') as r1 \gset
select public.chk('1.1 none taken: none owed', :'r1' = 'ok'
  and public._body('nada') = '{"count": 0, "owed": "0.00", "to_return": "0.00", "orders": []}'::jsonb, coalesce(public._body('nada')::text, :'r1'));
-- 1: last week, delivered, never paid. 2: paid whole. 3: half. 4: cancelled after paying.
-- 5: cancelled, never paid. 6: with extras and a discount. 7: a discount above all of it.
select string_agg(r, ' ') as r1a from (values
  (public._take(:cook, 'x', :'ws', public._order(1, jsonb_build_object('taken_at', public._hace('8 days')), '{"price": "95.50", "quantity": 2}'))),
  (public._state(:cook, 'x', :'ws', 1, 'entregado')),
  (public._take(:cook, 'x', :'ws', public._order(2))),
  (public._pay(:cook, 'x', :'ws', 2, jsonb_build_array(public._cash(2, '20', '{"tip": "5"}')))),
  (public._take(:cook, 'x', :'ws', public._order(3, '{}', '{"price": "100"}'))),
  (public._pay(:cook, 'x', :'ws', 3, jsonb_build_array(public._cash(3, '50')))),
  (public._take(:cook, 'x', :'ws', public._order(4))),
  (public._pay(:cook, 'x', :'ws', 4, jsonb_build_array(public._cash(4, '20')))),
  (public._cancel(:cook, 'x', :'ws', 4, 'No vino')),
  (public._take(:cook, 'x', :'ws', public._order(5))),
  (public._cancel(:cook, 'x', :'ws', 5, 'No vino')),
  (public._take(:cook, 'x', :'ws', public._order(6, '{}', '{"quantity": 3, "choices": [{"group": "S", "name": "Verde", "extra_price": "1.10"}, {"group": "S", "name": "Verde", "extra_price": "1.10"}]}'))),
  (public._off(:cook, 'x', :'ws', 6, jsonb_build_object('id', public._id('e', 6), 'amount', '6.60', 'reason', 'x'))),
  (public._take(:cook, 'x', :'ws', public._order(7))),
  (public._off(:cook, 'x', :'ws', 7, jsonb_build_object('id', public._id('e', 7), 'amount', '50', 'reason', 'x')))) v (r) \gset
select public._owed(:cook, 'debe', :'ws') as r1b \gset
select public.chk('1.2 ⚠️ last week''s delivered and unpaid is there, with the half paid, the one with extras and a discount, and the one to give back; the paid, the cancelled and the free are not',
  :'r1b' = 'ok' and (public._body('debe') ->> 'count')::int = 4 and public._body('debe') ->> 'owed' = '301.00' and public._body('debe') ->> 'to_return' = '20.00'
  and (select string_agg(right(e ->> 'id', 1), '' order by e ->> 'id') from jsonb_array_elements(public._body('debe') -> 'orders') e) = '1346'
  and public._body('debe') #>> '{orders,3,id}' = public._id('o', 1)::text, :'r1a' || ' ' || coalesce((public._body('debe') - 'orders')::text, :'r1b'));
select public.chk('1.3 ⚠️ its one-pass sums are those of each order',
  (select sum((e ->> 'due')::numeric) from jsonb_array_elements(public._body('debe') -> 'orders') e)
    = (public._body('debe') ->> 'owed')::numeric - (public._body('debe') ->> 'to_return')::numeric
  and (select count(*) from servicio.kitchen_order o where o.workspace_id = :'ws' and servicio.order_total(o) <> servicio.order_paid(o)) = 4);
-- 30, at the second place: a line cancelled, a discount taken back, 20 paid and 5 of it given back.
select string_agg(r, ' ') as r1d from (values
  (public._take(:otro, 'x', :'ws', public._order(30, jsonb_build_object('location_id', :'loc2')))),
  (public._as(:otro, 'x', format('select public.change_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 30), jsonb_build_object(
     'add', jsonb_build_array(jsonb_build_object('id', public._id('l', 31), 'name', 'Agua', 'price', '15')))))),
  (public._as(:otro, 'x', format('select public.change_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 30), jsonb_build_object(
     'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 31), 'reason', 'x')))))),
  (public._off(:otro, 'x', :'ws', 30, jsonb_build_object('id', public._id('e', 30), 'amount', '3', 'reason', 'x'))),
  (public._off(:otro, 'x', :'ws', 30, jsonb_build_object('id', public._id('e', 30), 'cancel', true))),
  (public._pay(:otro, 'x', :'ws', 30, jsonb_build_array(public._cash(30, '20')))),
  (public._as(:otro, 'x', format('select public.refund_payment(%L, %L, %L::jsonb)', :'ws', public._id('y', 30),
     jsonb_build_object('id', public._id('y', 31), 'amount', '5', 'reason', 'x'))))) v (r) \gset
select public._owed(:otro, 'parte', :'ws') as r1e \gset
select public.chk('1.5 a line cancelled and a discount taken back count for nothing, and what was given back is owed again',
  public._body('parte') ->> 'count' = '1' and public._body('parte') ->> 'owed' = '5.00'
  and public._body('parte') #>> '{orders,0,due}' = '5.00', :'r1d' || ' ' || coalesce((public._body('parte') - 'orders')::text, :'r1e'));
insert into servicio.kitchen_order (workspace_id, id, location_id, day, folio, channel, eat, taken_at, by_user)
  select :'ws', public._id('m', n), :'loc', date '2026-01-01', n::text, 'mostrador', 'aqui', timestamptz '2026-01-01 12:00Z' + n * interval '1 minute', :cook from generate_series(1, 250) n;
insert into servicio.kitchen_order_line (workspace_id, id, order_id, position, name, unit_price, quantity, added_at, by_user, round)
  select :'ws', public._id('n', n), public._id('m', n), 1, 'Taco', 10, 1, now(), :cook, 1 from generate_series(1, 250) n;
select public._owed(:cook, 'muchos', :'ws') as r1c \gset
select public.chk('1.4 with more than two hundred, the newest come and all are counted and added', :'r1c' = 'ok'
  and (public._body('muchos') ->> 'count')::int = 254 and public._body('muchos') ->> 'owed' = '2801.00'
  and jsonb_array_length(public._body('muchos') -> 'orders') = 200 and public._body('muchos') #>> '{orders,199,id}' = public._id('m', 55)::text, coalesce((public._body('muchos') - 'orders')::text, :'r1c'));


-- ---- 2. describing one ---------------------------------------------------------------------------
select public._take(:cook, 'd', :'ws', public._order(20, '{"label": "Mesa 4", "note": "Sin prisa", "due_at": "2026-12-27T20:00:00Z"}')) as r2 \gset
select public._describe(:mari, 'd1', :'ws', 20, '{"label": " Mesa  5 "}') as r2a \gset
select public.chk('2.1 one key changes it alone; the rest, its lines and its total as they were', :'r2a' = 'ok'
  and public._body('d1') = public._body('d') || '{"label": "Mesa 5"}', coalesce(public._body('d1')::text, :'r2a'));
select public._describe(:cook, 'd2', :'ws', 20, '{"note": null, "due_at": "2026-12-27T21:30:00-06:00"}') as r2b \gset
select public.chk('2.2 null empties it, and the hour is read with its zone', public._body('d2') -> 'note' = 'null'::jsonb
  and (public._body('d2') ->> 'due_at')::timestamptz = timestamptz '2026-12-28 03:30Z' and public._body('d2') ->> 'label' = 'Mesa 5', :'r2b');
update servicio.kitchen_order set taken_at = now() - interval '1 hour' where workspace_id = :'ws' and id = public._id('o', 20);
select public._describe(:cook, 'd3', :'ws', 20, jsonb_build_object('label', 'Mesa 9', 'at', public._hace('20 minutes'))) as r2c \gset
select public.chk('2.3 an older tap arriving late changes nothing, and is no error', :'r2c' = 'ok' and public._body('d3') ->> 'label' = 'Mesa 5');
select public.chk('2.4 nothing, a key it does not know, or an hour with no zone, is refused',
  public._describe(:cook, 'no', :'ws', 20, '{}') = '22023' and public._describe(:cook, 'no', :'ws', 20, '{"price": "1"}') = '22023'
  and public._describe(:cook, 'no', :'ws', 20, '{"due_at": "2026-12-27T20:00:00"}') = '22023');


-- ---- 3. who ------------------------------------------------------------------------------------------
select public.chk('3.1 another place''s is neither seen nor described, nor another kitchen''s',
  public._owed(:otro, 'otro', :'ws') = 'ok' and public._body('otro') ->> 'count' = '1' and public._body('otro') #>> '{orders,0,id}' = public._id('o', 30)::text
  and public._owed(:tere, 'no', :'ws') = '42501' and public._describe(:otro, 'no', :'ws', 20, '{"label": "x"}') = '42501'
  and public._describe(:tere, 'no', :'ws', 20, '{"label": "x"}') = '42501' and public._describe(:tere, 'no', :'casa', 20, '{"label": "x"}') = '42501');
select public.chk('3.2 both execute for the signed-in alone',
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
     from unnest(array['public.kitchen_orders_owed(uuid, uuid)', 'public.describe_order(uuid, uuid, jsonb, uuid)']::regprocedure[]) f));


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
  if (select count(*) from public._verify) <> 11 then
    raise exception 'expected 11 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
