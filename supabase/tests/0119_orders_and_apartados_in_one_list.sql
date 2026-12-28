-- ============================================================================
-- 0119 — orders and apartados in one list, each naming its source; and an apartado paid.
--
-- Section 1 ⚠️ a kitchen that has not turned Pedidos on hands over as it always did. 2 one
-- that has: its payment. 3 giving it back. 4 the one list. 5 who. 6 the kitchen deleted.
--
-- Every call is made AS THE PERSON, under `set role authenticated`.
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK, so `now()` is one moment throughout. The apartados
-- are written as they stand after `reserve_plate`, whose own suite is `0079`'s.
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

\set mari    '\'0119aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0119aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0119aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0119aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0119aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0119@example.mx', jsonb_build_object('full_name', n || ' 0119')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0119', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0119', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0119') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0119', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0119'), (:'ws', :otro, 'staff', 'Otro 0119');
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
create function public._back(p_who uuid, p_as text, p_ws uuid, p_pay integer, p_n integer, p_amount text, p_more jsonb default '{}')
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.refund_payment(%L, %L, %L::jsonb)', p_ws, public._id('y', p_pay),
    jsonb_build_object('id', public._id('y', p_n), 'amount', p_amount, 'reason', 'Me equivoqué') || p_more))
$$;
create function public._pago(p_as text, p_n integer)
returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'payments') e where e ->> 'id' = public._id('r', p_n)::text
$$;
create function public._hand(p_who uuid, p_as text, p_n integer, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select to_jsonb(public.hand_over_reservation(%L, %L))', public._id('r', p_n), p_at))
$$;
create function public._day(p_who uuid, p_as text, p_ws uuid, p_day date default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.kitchen_day(%L, %L)', p_ws, p_day)) $$;
create function public._row(p_as text, p_n integer)
returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'rows') e where e ->> 'id' = public._id('r', p_n)::text
$$;
-- What tells one apartado's handover from another: everything but its own ids.
create function public._as_left(p_n integer)
returns jsonb language sql as $$
  select to_jsonb(r) - array['id', 'code', 'workspace_id', 'location_id', 'listing_id'] from public.reservation r where r.id = public._id('r', p_n)
$$;

select id as loc_c from public.location where workspace_id = :'casa' \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'casa', :cook, 'staff', 'Cook en casa');
insert into public.member_location (member_id, location_id, workspace_id)
  select m.id, :'loc_c', m.workspace_id from public.workspace_member m where m.workspace_id = :'casa' and m.user_id = :cook;
select (now() at time zone 'America/Tijuana')::date as hoy \gset
insert into public.listing (id, workspace_id, location_id, pickup_start, pickup_end, created_by) values
  (public._id('q', 1), :'ws', :'loc', now() - interval '1 hour', now() + interval '3 hours', :mari),
  (public._id('q', 2), :'casa', :'loc_c', now() - interval '1 hour', now() + interval '3 hours', :tere),
  (public._id('q', 3), :'ws', :'loc2', now() - interval '1 hour', now() + interval '3 hours', :mari);
insert into public.listing_line (id, listing_id, workspace_id, location_id, line_no, name, unit_price, quantity)
  select public._id('z', n), public._id('q', n), l.workspace_id, l.location_id, 1, 'Comida corrida', 85.50, 50
    from generate_series(1, 3) n join public.listing l on l.id = public._id('q', n);
-- Apartado `p_n` of offer `p_q`: two plates with their desechable, 2 × (85.50 + 5) = 181.00.
create function public._aparta(p_n integer, p_q integer, p_pay text, p_day date, p_until interval default interval '3 hours')
returns void language sql as $$
  insert into public.reservation (id, workspace_id, location_id, listing_id, buyer_id, code, pickup_at, pickup_day, held_until, payment, eat, created_at)
    select public._id('r', p_n), l.workspace_id, l.location_id, l.id, '0119aaaa-0000-4000-8000-000000000005', 100 + p_n,
           now() + p_until - interval '2 hours', p_day, now() + p_until, p_pay, 'llevar', now() - interval '5 hours'
      from public.listing l where l.id = public._id('q', p_q);
  insert into public.reservation_line (reservation_id, line_no, workspace_id, location_id, listing_line_id, quantity, unit_price, container_price)
    select r.id, 1, r.workspace_id, r.location_id, public._id('z', p_q), 2, 85.50, 5 from public.reservation r where r.id = public._id('r', p_n);
$$;
select public._aparta(1, 1, 'tarjeta', :'hoy'), public._aparta(2, 2, 'tarjeta', :'hoy'), public._aparta(3, 1, 'efectivo', :'hoy'),
       public._aparta(4, 1, 'transferencia', :'hoy'), public._aparta(5, 1, 'efectivo', :'hoy', interval '-1 minute'),
       public._aparta(6, 1, 'efectivo', :'hoy'::date + 1), public._aparta(7, 3, 'efectivo', :'hoy'), public._aparta(8, 1, 'efectivo', :'hoy'),
       public._aparta(9, 1, 'efectivo', :'hoy'), public._aparta(10, 1, 'efectivo', :'hoy') \g /dev/null


-- ---- 1. ⚠️ a kitchen without Pedidos ----------------------------------------------------------------
update servicio.feature_switch set is_on = false where name = 'pedidos';
select public._hand(:cook, 'h9', 9, now() - interval '30 minutes') as r1 \gset
update servicio.feature_switch set is_on = true where name = 'pedidos';
select public._hand(:cook, 'h2', 2, now() - interval '30 minutes') as r1b \gset
select public._as(:tere, 'x', format('select public.set_kitchen_features(%L, %L)', :'casa', '{"pedidos": "off"}')) as r1c \gset
select public._aparta(12, 2, 'efectivo', :'hoy') \g /dev/null
select public._hand(:cook, 'h12', 12) as r1d \gset
select public.chk('1.1 ⚠️ Wera''s switch off, hers never chosen, hers off: handed over, recogido, the moment of the tap, and no payment written',
  :'r1' = 'ok' and :'r1b' = 'ok' and :'r1d' = 'ok' and public._body('h9') = '"recogido"'::jsonb and public._body('h2') = '"recogido"'::jsonb
  and public._body('h12') = '"recogido"'::jsonb
  and (select count(*) from public.reservation where id in (public._id('r', 9), public._id('r', 2)) and handed_over_at = now() - interval '30 minutes' and handed_over_by = :cook) = 2
  and not exists (select 1 from servicio.kitchen_payment), concat_ws(' ', :'r1', :'r1b', :'r1c', :'r1d'));
select public._as(:mari, 'usa', format('select public.set_kitchen_features(%L, %L)', :'ws', '{"pedidos": "on"}')) as r1e \gset
select public._hand(:cook, 'h10', 10, now() - interval '30 minutes') as r1f \gset
select public.chk('1.2 ⚠️ and the reservation is left the same, column by column, with Pedidos and without', :'r1e' = 'ok' and :'r1f' = 'ok'
  and public._as_left(10) = public._as_left(9) and public._body('h10') = public._body('h9'), :'r1e' || ' ' || :'r1f');
select public._hand(:cook, 'h9b', 9) as r1g \gset
select public.chk('1.3 one handed over before she turned it on, sent again: no payment, and it owes nothing',
  :'r1g' = 'ok' and not exists (select 1 from servicio.kitchen_payment where reservation_id = public._id('r', 9)));


-- ---- 2. a kitchen that uses it ------------------------------------------------------------------------
select public._hand(:cook, 'h1', 1, now() - interval '10 minutes') as r2 \gset
select public._hand(:mari, 'h1b', 1) as r2b \gset
select public._day(:cook, 'd1', :'ws') as r2c \gset
select public.chk('2.1 handed over it is paid: plates and desechables, by the way she chose, at the tap, once',
  :'r2' = 'ok' and :'r2b' = 'ok' and (select count(*) from servicio.kitchen_payment where reservation_id = public._id('r', 1)) = 1
  and exists (select 1 from servicio.kitchen_payment where reservation_id = public._id('r', 1) and order_id is null and kind = 'pago'
                and method = 'tarjeta' and amount = 181.00 and tip = 0 and taken_at = now() - interval '10 minutes' and by_user = :cook
                and day = ((now() - interval '10 minutes') at time zone 'America/Tijuana')::date), :'r2' || ' ' || :'r2b');


-- ---- 3. giving it back --------------------------------------------------------------------------------
create function public._devuelve(p_who uuid, p_as text, p_ws uuid, p_n integer, p_id integer, p_amount text)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.refund_payment(%L, %L, %L::jsonb)', p_ws, public._id('r', p_n),
    jsonb_build_object('id', public._id('y', p_id), 'amount', p_amount, 'reason', 'Salió frío')))
$$;
select public._devuelve(:cook, 'b1', :'ws', 1, 1, '81') as r3 \gset
select public._devuelve(:cook, 'b2', :'ws', 1, 1, '81') as r3b \gset
select public._devuelve(:cook, 'no', :'ws', 1, 2, '100.01') as r3c \gset
select public.chk('3.1 a part of it given back, once, and never more than is left; nothing is owed again for it',
  :'r3' = 'ok' and public._body('b1') ->> 'source' = 'apartado' and public._body('b1') ->> 'paid' = '100.00' and public._body('b1') ->> 'due' = '0.00'
  and public._body('b1') ->> 'total' = '181.00' and jsonb_array_length(public._body('b1') -> 'payments') = 2
  and :'r3b' = 'ok' and public._body('b2') = public._body('b1') and :'r3c' = 'TD037', concat_ws(' ', :'r3', :'r3b', :'r3c'));
select public._take(:cook, 'o', :'ws', public._order(1)) as r3d \gset
select public._pay(:cook, 'o1', :'ws', 1, jsonb_build_array(public._cash(50, '20'))) as r3e \gset
select public._back(:cook, 'o2', :'ws', 50, 51, '5') as r3f \gset
select public.chk('3.2 an order''s is given back as before', :'r3f' = 'ok' and public._body('o2') ->> 'paid' = '15.00' and public._body('o2') ->> 'due' = '5.00', concat_ws(' ', :'r3d', :'r3e', :'r3f'));


-- ---- 4. the one list --------------------------------------------------------------------------------------
update public.reservation set cancelled_at = now() - interval '4 hours' where id = public._id('r', 4);
update public.reservation set picked_up_at = now() where id = public._id('r', 8);
select public._day(:cook, 'd', :'ws') as r4 \gset
select public.chk('4.1 both in one list, each naming its source, no id twice', :'r4' = 'ok'
  and (select string_agg(distinct e ->> 'source', ' ' order by e ->> 'source') from jsonb_array_elements(public._body('d') -> 'rows') e) = 'apartado pedido'
  and jsonb_array_length(public._body('d') -> 'rows') = 9
  and (select count(distinct e ->> 'id') from jsonb_array_elements(public._body('d') -> 'rows') e) = 9, :'r4');
select public.chk('4.2 ⚠️ a row of either has every key of an order, so one screen reads both',
  not exists (select 1 from jsonb_object_keys(public._body('o2')) k where not public._row('d', 1) ? k)
  and not exists (select 1 from jsonb_object_keys(public._body('o2') #> '{lines,0}') k where not (public._row('d', 1) #> '{lines,0}') ? k)
  and not exists (select 1 from jsonb_object_keys(public._body('o2') #> '{payments,0}') k where not (public._row('d', 1) #> '{payments,0}') ? k));
select public.chk('4.3 pending it is owed, handed over or released it is not, collected in her word alone it still is',
  (select string_agg(concat_ws(':', n, public._row('d', n) ->> 'apartado', public._row('d', n) ->> 'state', public._row('d', n) ->> 'total', public._row('d', n) ->> 'due'), ' ' order by n)
     from unnest(array[3, 4, 5, 8, 9]) n)
   = '3:apartado:tomado:181.00:181.00 4:cancelado:cancelado:0.00:0.00 5:liberado:cancelado:0.00:0.00 8:recogido:entregado:181.00:181.00 9:recogido:entregado:181.00:0.00',
  (select string_agg(concat_ws(':', n, public._row('d', n) ->> 'apartado', public._row('d', n) ->> 'state', public._row('d', n) ->> 'total', public._row('d', n) ->> 'due'), ' ' order by n)
     from unnest(array[3, 4, 5, 8, 9]) n));
select public.chk('4.4 its code is its folio, its hour when it is wanted, two plates with their desechable; and nobody''s name or id',
  public._row('d', 3) ->> 'folio' = '103' and public._row('d', 3) ->> 'channel' = 'wera' and public._row('d', 3) #>> '{lines,0,quantity}' = '2'
  and public._row('d', 3) #>> '{lines,0,total}' = '181.00' and public._row('d', 3) #>> '{lines,0,container_price}' = '5.00'
  and public._body('d')::text not like '%0119aaaa%' and public._body('d')::text not like '%tendera%');
select public._day(:cook, 'manana', :'ws', :'hoy'::date + 1) as r4b \gset
select public._day(:cook, 'ayer', :'ws', :'hoy'::date - 1) as r4c \gset
select public.chk('4.5 tomorrow''s is in today''s while it is to come, and alone under its day', public._row('d', 6) is not null
  and jsonb_array_length(public._body('manana') -> 'rows') = 1 and public._body('ayer') -> 'rows' = '[]'::jsonb, :'r4b' || ' ' || :'r4c');


-- ---- 5. who ------------------------------------------------------------------------------------------------
select public._day(:otro, 'otro', :'ws') as r5 \gset
select public._day(:mari, 'mari', :'ws') as r5b \gset
select public.chk('5.1 who works at the second place sees its apartado alone; the owner sees all; another kitchen, none',
  :'r5' = 'ok' and jsonb_array_length(public._body('otro') -> 'rows') = 1 and public._row('otro', 7) is not null
  and jsonb_array_length(public._body('mari') -> 'rows') = 10 and public._day(:tere, 'no', :'ws') = '42501');
select public.chk('5.2 nor gives back, nor hands over, another''s',
  public._devuelve(:otro, 'no', :'ws', 1, 9, '1') = '42501' and public._devuelve(:tere, 'no', :'ws', 1, 9, '1') = '42501'
  and public._devuelve(:tere, 'no', :'casa', 1, 9, '1') = '42501' and public._hand(:tere, 'no', 3) = '42501' and public._hand(:otro, 'no', 3) = '42501');
select public.chk('5.3 executes for the signed-in alone, and no helper for a client',
  has_function_privilege('authenticated', 'public.kitchen_day(uuid, date, uuid)', 'execute') and not has_function_privilege('anon', 'public.kitchen_day(uuid, date, uuid)', 'execute')
  and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                   where n.nspname = 'servicio' and (p.proname like 'apartado\_%' or p.proname = 'kitchen_uses')
                     and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))));


-- ---- 6. the kitchen deleted ------------------------------------------------------------------------------------
update public.reservation set cancelled_at = now() where workspace_id = :'ws' and handed_over_at is null and picked_up_at is null and cancelled_at is null;
select public._as(:mari, 'del', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0119')) as r6 \gset
select public.chk('6.1 deleted, an apartado''s payment goes with it', :'r6' = 'ok'
  and not exists (select 1 from servicio.kitchen_payment where workspace_id = :'ws')
  and not exists (select 1 from public.reservation where workspace_id = :'ws'), :'r6');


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
  if (select count(*) from public._verify) <> 15 then
    raise exception 'expected 15 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
