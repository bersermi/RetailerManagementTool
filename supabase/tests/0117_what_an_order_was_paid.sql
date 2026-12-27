-- ============================================================================
-- 0117 — what an order was paid: it squares to the cent, and a payment is never edited.
--
-- Section 1 the wall. 2 charging: one way, several, the tip, the change. 3 what never is
-- refused: two phones, an order cancelled. 4 giving back. 5 a discount. 6 who, and what is
-- not a payment. 7 the kitchen deleted.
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

\set mari    '\'0117aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0117aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0117aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0117aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0117aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0117@example.mx', jsonb_build_object('full_name', n || ' 0117')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0117', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0117', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0117') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0117', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0117'), (:'ws', :otro, 'staff', 'Otro 0117');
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


-- ---- 1. the wall -----------------------------------------------------------------------------
select public._take(:cook, 'a', :'ws', public._order(1, '{}', '{"price": "95.50", "quantity": 2}')) as r1 \gset
select public.chk('1.1 not paid yet: all of it is owed, no payment and no discount', :'r1' = 'ok' and public._tpd('a') = '191.00 0.00 191.00'
  and public._body('a') -> 'payments' = '[]'::jsonb and public._body('a') -> 'discounts' = '[]'::jsonb, public._body('a')::text);
select public._pay(:cook, 'a1', :'ws', 1, jsonb_build_array(public._cash(1, '191', '{"tendered": "500"}'))) as r1b \gset
select public._off(:cook, 'x', :'ws', 1, jsonb_build_object('id', public._id('e', 1), 'amount', '1', 'reason', 'x')) as r1c \gset
select public.chk('1.2 ⚠️ a payment is neither edited nor deleted, not even by the owner of the tables, nor a discount deleted', :'r1b' = 'ok' and :'r1c' = 'ok'
  and public._deletes('update servicio.kitchen_payment set amount = 1') = '42501'
  and public._deletes('update servicio.kitchen_payment set reason = null') = '42501'
  and public._deletes('delete from servicio.kitchen_payment') = '42501'
  and public._deletes('delete from servicio.kitchen_order_discount') = '42501');
select public.chk('1.3 no function anywhere edits or deletes a payment, and no client role holds a right on either table',
  not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname in ('public', 'servicio') and p.proname not like '\_%'
                 and p.prosrc ~* '((delete\s+from|truncate)[^;]*kitchen_(payment|order_discount)|update\s+servicio\.kitchen_payment)')
  and not exists (select 1 from information_schema.role_table_grants g
                   where g.table_schema = 'servicio' and g.table_name in ('kitchen_payment', 'kitchen_order_discount')
                     and g.grantee in ('anon', 'authenticated', 'PUBLIC')));
select public.chk('1.4 the three functions execute for the signed-in alone, and no helper for a client',
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
     from unnest(array['public.pay_order(uuid, uuid, jsonb, timestamptz, uuid, uuid)', 'public.refund_payment(uuid, uuid, jsonb, uuid, uuid)',
                       'public.discount_order(uuid, uuid, jsonb, uuid)']::regprocedure[]) f)
  and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                   where n.nspname = 'servicio' and p.proname like 'order\_%'
                     and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))));
select public.chk('1.5 no column holds an account, a card or a proof',
  not exists (select 1 from information_schema.columns where table_schema = 'servicio' and table_name in ('kitchen_payment', 'kitchen_order_discount')
                and column_name ~ 'account|clabe|card|proof|image|path|phone|holder|bank'));


-- ---- 2. charging -------------------------------------------------------------------------------
select public.chk('2.1 in cash: paid to the cent, the change of 500, who and when', public._tpd('a1') = '191.00 191.00 0.00'
  and public._pago('a1', 1) ->> 'change' = '309.00' and public._pago('a1', 1) ->> 'by' = 'Cook 0117'
  and public._pago('a1', 1) ->> 'kind' = 'pago' and (public._pago('a1', 1) ->> 'at')::timestamptz = now(), public._body('a1')::text);
select public._take(:cook, 'b', :'ws', public._order(2, '{}', '{"price": "100.10", "quantity": 3}')) as r2 \gset
select public._pay(:cook, 'b1', :'ws', 2, jsonb_build_array(public._cash(10, '100.10', '{"tip": "20", "tendered": "120.10"}'),
  public._cash(11, '100.10', '{"method": "tarjeta", "tip": "15.50"}'), public._cash(12, '100.10', '{"method": "transferencia"}'))) as r2a \gset
select public.chk('2.2 three ways at once: they add up to the total, the tips are in none of it, and no change is 0.00',
  :'r2a' = 'ok' and public._tpd('b1') = '300.30 300.30 0.00' and public._pago('b1', 10) ->> 'tip' = '20.00'
  and public._pago('b1', 10) ->> 'change' = '0.00' and public._pago('b1', 11) -> 'change' = 'null'::jsonb, coalesce(public._body('b1')::text, :'r2a'));
select public._pay(:cook, 'b2', :'ws', 2, jsonb_build_array(public._cash(10, '100.10', '{"tip": "20", "tendered": "120.10"}'),
  public._cash(11, '100.10', '{"method": "tarjeta", "tip": "15.50"}'), public._cash(12, '100.10', '{"method": "transferencia"}'))) as r2b \gset
select public._pay(:cook, 'no', :'ws', 2, jsonb_build_array(public._cash(10, '100.11', '{"tip": "19.99", "tendered": "120.10"}'))) as r2c \gset
select public._pay(:cook, 'no', :'ws', 1, jsonb_build_array(public._cash(12, '100.10', '{"method": "transferencia"}'))) as r2d \gset
select public.chk('2.3 ⚠️ sent again it charges nothing more; the same id for another amount or another order is refused, never lost',
  :'r2b' = 'ok' and public._body('b2') = public._body('b1') and :'r2c' = '22023' and :'r2d' = '22023', concat_ws(' ', :'r2b', :'r2c', :'r2d'));
select public._take(:cook, 'c', :'ws', public._order(3, '{}', '{"price": "100"}')) as r2e \gset
select public._pay(:cook, 'c1', :'ws', 3, jsonb_build_array(public._cash(20, '60'))) as r2f \gset
select public.chk('2.4 a part of it: the rest is owed', public._tpd('c1') = '100.00 60.00 40.00', public._tpd('c1'));
select public._take(:cook, 'ayer', :'ws', public._order(4, jsonb_build_object('taken_at', to_char((now() - interval '1 day') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))) as r2g \gset
select public._pay(:cook, 'ayer1', :'ws', 4, jsonb_build_array(public._cash(25, '20'))) as r2h \gset
select public.chk('2.5 yesterday''s, paid today: the payment is today''s in the place''s own zone, and never before the order was taken',
  (public._pago('ayer1', 25) ->> 'day')::date = (now() at time zone 'America/Tijuana')::date
  and (public._body('ayer1') ->> 'day')::date = (now() at time zone 'America/Tijuana')::date - 1
  and public._pay(:cook, 'x', :'ws', 3, jsonb_build_array(public._cash(26, '1')), now() - interval '9 days') = 'ok'
  and (public._pago('x', 26) ->> 'at')::timestamptz = (public._body('x') ->> 'taken_at')::timestamptz, :'r2g' || ' ' || :'r2h');


-- ---- 3. money that changed hands -------------------------------------------------------------------
select public._pay(:mari, 'a2', :'ws', 1, jsonb_build_array(public._cash(30, '191', '{"method": "tarjeta"}'))) as r3 \gset
select public.chk('3.1 ⚠️ charged on another phone too: both are kept, and due says how much to give back', :'r3' = 'ok'
  and public._tpd('a2') = '190.00 382.00 -192.00', public._tpd('a2'));
select public._cancel(:cook, 'c2', :'ws', 3, 'No vinieron') as r3b \gset
select public._pay(:cook, 'c3', :'ws', 3, jsonb_build_array(public._cash(31, '39'))) as r3c \gset
select public.chk('3.2 ⚠️ an order cancelled owes back what it was paid, and a payment that arrives late is kept',
  public._tpd('c2') = '0.00 61.00 -61.00' and :'r3c' = 'ok' and public._tpd('c3') = '0.00 100.00 -100.00', public._tpd('c2') || ' / ' || public._tpd('c3'));


-- ---- 4. giving it back -------------------------------------------------------------------------------
select public._back(:mari, 'a3', :'ws', 30, 40, '191') as r4 \gset
select public.chk('4.1 the whole of one: a second row that names it, with its reason, by the same way; the first as it was', :'r4' = 'ok'
  and public._tpd('a3') = '190.00 191.00 -1.00' and public._pago('a3', 40) ->> 'refund_of' = public._id('y', 30)::text
  and public._pago('a3', 40) ->> 'method' = 'tarjeta' and public._pago('a3', 40) ->> 'reason' = 'Me equivoqué'
  and public._pago('a3', 40) ->> 'kind' = 'devolucion' and public._pago('a3', 30) = public._pago('a2', 30), coalesce(public._body('a3')::text, :'r4'));
select public._back(:mari, 'a4', :'ws', 30, 40, '191') as r4a \gset
select public._back(:mari, 'no', :'ws', 30, 41, '0.01') as r4b \gset
select public.chk('4.2 sent again it gives back nothing more; and one cent beyond the payment is refused', :'r4a' = 'ok'
  and public._body('a4') = public._body('a3') and :'r4b' = 'TD037', :'r4a' || ' ' || :'r4b');
select public._back(:cook, 'b3', :'ws', 11, 42, '50.05', '{"tip": "15.50", "method": "efectivo"}') as r4c \gset
select public._back(:cook, 'no', :'ws', 11, 43, '50.06') as r4d \gset
select public._back(:cook, 'no', :'ws', 11, 43, '50.05', '{"tip": "0.01"}') as r4e \gset
select public._back(:cook, 'b4', :'ws', 11, 43, '50.05') as r4f \gset
select public.chk('4.3 in parts, the tip apart, a card given back in cash: never more than is left of either',
  :'r4c' = 'ok' and public._tpd('b3') = '300.30 250.25 50.05' and public._pago('b3', 42) ->> 'method' = 'efectivo' and :'r4d' = 'TD037' and :'r4e' = 'TD037' and :'r4f' = 'ok'
  and public._tpd('b4') = '300.30 200.20 100.10', concat_ws(' ', :'r4c', :'r4d', :'r4e', :'r4f'));
select public.chk('4.4 giving back what was given back, or without a reason, or with a card''s number in it, is refused',
  public._back(:cook, 'no', :'ws', 42, 44, '1') = '22023' and public._back(:cook, 'no', :'ws', 10, 44, '1', '{"reason": " "}') = '22023'
  and public._back(:cook, 'no', :'ws', 10, 44, '1', '{"reason": "a la 4152 3133-1234 5678"}') = '22023'
  and public._back(:cook, 'no', :'ws', 10, 42, '1') = '22023');


-- ---- 5. a discount -------------------------------------------------------------------------------------
select public._take(:cook, 'd', :'ws', public._order(5, '{}', '{"price": "80", "quantity": 2}')) as r5 \gset
select public._off(:cook, 'd1', :'ws', 5, jsonb_build_object('id', public._id('e', 5), 'amount', '16', 'reason', '10 % por cliente frecuente')) as r5a \gset
select public._off(:cook, 'd2', :'ws', 5, jsonb_build_object('id', public._id('e', 5), 'amount', '16', 'reason', '10 % por cliente frecuente')) as r5b \gset
select public.chk('5.1 an amount off with its reason: the subtotal stays, the total and what is owed go down; once, however many times sent',
  :'r5a' = 'ok' and public._tpd('d1') = '144.00 0.00 144.00' and public._body('d1') ->> 'subtotal' = '160.00'
  and public._body('d1') #>> '{discounts,0,reason}' = '10 % por cliente frecuente' and :'r5b' = 'ok' and public._body('d2') = public._body('d1'),
  coalesce(public._body('d1')::text, :'r5a'));
select public._off(:mari, 'd3', :'ws', 5, jsonb_build_object('id', public._id('e', 5), 'cancel', true)) as r5c \gset
select public._off(:cook, 'd4', :'ws', 5, jsonb_build_object('id', public._id('e', 5), 'amount', '16', 'reason', 'x')) as r5d \gset
select public.chk('5.2 taken back it is still read, with who; and its first send repeated does not revive it',
  :'r5c' = 'ok' and public._tpd('d3') = '160.00 0.00 160.00' and jsonb_array_length(public._body('d3') -> 'discounts') = 1
  and public._body('d3') #>> '{discounts,0,cancelled_by}' is not null and :'r5d' = 'ok' and public._body('d4') = public._body('d3'), :'r5c' || ' ' || :'r5d');
select public._off(:cook, 'd5', :'ws', 5, jsonb_build_object('id', public._id('e', 6), 'amount', '500', 'reason', 'Cortesía')) as r5e \gset
select public.chk('5.3 above what it comes to, the total is 0.00 and never under', :'r5e' = 'ok' and public._tpd('d5') = '0.00 0.00 0.00', public._tpd('d5'));
select public.chk('5.4 not on an order cancelled, nor another order''s, nor for nothing, nor without a reason',
  public._off(:cook, 'no', :'ws', 3, jsonb_build_object('id', public._id('e', 7), 'amount', '1', 'reason', 'x')) = 'TD036'
  and public._off(:cook, 'no', :'ws', 2, jsonb_build_object('id', public._id('e', 6), 'cancel', true)) = '22023'
  and public._off(:cook, 'no', :'ws', 2, jsonb_build_object('id', public._id('e', 7), 'amount', '0', 'reason', 'x')) = '22023'
  and public._off(:cook, 'no', :'ws', 2, jsonb_build_object('id', public._id('e', 7), 'amount', '1')) = '22023'
  and public._off(:cook, 'no', :'ws', 2, jsonb_build_object('id', public._id('e', 7), 'cancel', true)) = '22023');


-- ---- 6. who, and what is not a payment --------------------------------------------------------------------
select public.chk('6.1 not who works at another place, nor another kitchen, under either kitchen''s name',
  public._pay(:otro, 'no', :'ws', 2, jsonb_build_array(public._cash(50, '1'))) = '42501'
  and public._pay(:tere, 'no', :'ws', 2, jsonb_build_array(public._cash(50, '1'))) = '42501'
  and public._pay(:tere, 'no', :'casa', 2, jsonb_build_array(public._cash(50, '1'))) = '42501'
  and public._back(:otro, 'no', :'ws', 10, 50, '1') = '42501' and public._back(:tere, 'no', :'ws', 10, 50, '1') = '42501'
  and public._back(:tere, 'no', :'casa', 10, 50, '1') = '42501' and public._back(:cook, 'no', :'ws', 999, 50, '1') = '42501'
  and public._off(:otro, 'no', :'ws', 2, jsonb_build_object('id', public._id('e', 9), 'amount', '1', 'reason', 'x')) = '42501'
  and public._off(:tere, 'no', :'casa', 2, jsonb_build_object('id', public._id('e', 9), 'amount', '1', 'reason', 'x')) = '42501');
create table public._mal (label text, payments jsonb);
insert into public._mal values
  ('none',              '[]'),
  ('not a list',        '{}'),
  ('a number',          jsonb_build_array(public._cash(60, '1') || '{"amount": 1.5}')),
  ('nothing',           jsonb_build_array(public._cash(60, '0'))),
  ('negative',          jsonb_build_array(public._cash(60, '-5'))),
  ('a negative tip',    jsonb_build_array(public._cash(60, '5', '{"tip": "-1"}'))),
  ('three decimals',    jsonb_build_array(public._cash(60, '5.005'))),
  ('another way',       jsonb_build_array(public._cash(60, '5', '{"method": "vales"}'))),
  ('less handed over',  jsonb_build_array(public._cash(60, '5', '{"tip": "1", "tendered": "5"}'))),
  ('a card handed over', jsonb_build_array(public._cash(60, '5', '{"method": "tarjeta", "tendered": "10"}'))),
  ('its account',       jsonb_build_array(public._cash(60, '5', '{"clabe": "x"}'))),
  ('one good, one bad', jsonb_build_array(public._cash(60, '5'), public._cash(61, '0')));
select coalesce(string_agg(label || ' ' || got, ', ') filter (where got <> '22023'), '') as mal, count(*) as mal_n
  from (select label, public._pay(:cook, 'mal', :'ws', 2, payments) as got from public._mal) x \gset
select public.chk('6.2 twelve that are not a payment are refused, and none leaves a row, not even the good one beside a bad',
  :'mal' = '' and :mal_n = 12 and not exists (select 1 from servicio.kitchen_payment where id in (public._id('y', 60), public._id('y', 61))), :'mal');
select public.chk('6.3 a tip alone may be paid, and pays for no food', public._pay(:cook, 'tip', :'ws', 5, jsonb_build_array(public._cash(70, '0', '{"tip": "30"}'))) = 'ok'
  and public._body('tip') ->> 'paid' = '0.00' and public._pago('tip', 70) ->> 'tip' = '30.00');
update servicio.feature_switch set is_on = false where name = 'pedidos';
select public.chk('6.4 switched off afterwards, one already taken is still charged and given back',
  public._pay(:cook, 'x', :'ws', 5, jsonb_build_array(public._cash(71, '5'))) = 'ok' and public._back(:cook, 'x', :'ws', 71, 72, '5') = 'ok');


-- ---- 7. the kitchen deleted ------------------------------------------------------------------------------------
select public._take(:tere, 'x', :'casa', public._order(80)) as r7t \gset
update servicio.feature_switch set is_on = true where name = 'pedidos';
select public._take(:tere, 'x', :'casa', public._order(80)) as r7u \gset
select public._pay(:tere, 'x', :'casa', 80, jsonb_build_array(public._cash(80, '20'))) as r7v \gset
select public._as(:mari, 'del', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0117')) as r7 \gset
select public.chk('7.1 the wall lets a kitchen take its payments with it, and no other''s', :'r7' = 'ok'
  and not exists (select 1 from servicio.kitchen_payment where workspace_id = :'ws')
  and not exists (select 1 from servicio.kitchen_order_discount where workspace_id = :'ws')
  and exists (select 1 from servicio.kitchen_payment where workspace_id = :'casa'), concat_ws(' ', :'r7', :'r7t', :'r7u', :'r7v'));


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
  if (select count(*) from public._verify) <> 25 then
    raise exception 'expected 25 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
