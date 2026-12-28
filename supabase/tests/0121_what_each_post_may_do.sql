-- ============================================================================
-- 0121 — what each post may do, held by the database.
--
-- Section 1 off, and the wall. 2 each post: what it may and what it is denied. 3 her own
-- account. 4 a turn nobody proved. 5 one permission. 6 what the owner lets her manager do. 7 a sale already
-- made: kept and marked. 8 a device with an account of its own.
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

\set mari    '\'0121aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0121aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0121aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0121aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0121aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0121@example.mx', jsonb_build_object('full_name', n || ' 0121')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0121', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0121', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0121') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0121', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0121'), (:'ws', :otro, 'staff', 'Otro 0121');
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


-- An order numbered `p_n`, taken by the owner, delivered to a home if `p_home`, and paid if `p_paid`.
create function public._hay(p_n integer, p_paid boolean default false, p_home boolean default false)
returns void language plpgsql as $$
declare v_ws uuid := (select workspace_id from public.workspace_member where user_id = '0121aaaa-0000-4000-8000-000000000002' limit 1); r text;
begin
  r := public._take('0121aaaa-0000-4000-8000-000000000001', 'hay', v_ws, public._order(p_n, case when p_home then '{"eat": "domicilio"}'::jsonb else '{}' end)
       || jsonb_build_object('location_id', (select location_id from public.member_location where workspace_id = v_ws order by created_at limit 1)));
  if p_paid then r := r || public._pay('0121aaaa-0000-4000-8000-000000000001', 'hay', v_ws, p_n, jsonb_build_array(public._cash(p_n, '20'))); end if;
  if r not in ('ok', 'okok') then raise exception 'the fixture: %', r; end if;
end;
$$;
-- One call of each kind, in a turn, undone whatever it answers: 'ok' or its refusal.
create function public._intenta(p_who uuid, p_turn uuid, p_what text)
returns text language plpgsql as $$
declare
  v_ws uuid := (select workspace_id from public.workspace_member where user_id = '0121aaaa-0000-4000-8000-000000000002' limit 1);
  v_loc uuid := (select location_id from public.member_location where workspace_id = v_ws order by created_at limit 1);
  v text;
begin
  begin
    v := public._as(p_who, 'i', case p_what
      when 'pedir'      then format('select public.take_order(%L, %L::jsonb, %L)', v_ws, public._order(900) || jsonb_build_object('location_id', v_loc), p_turn)
      when 'agregar'    then format('select public.change_order(%L, %L, %L::jsonb, %L)', v_ws, public._id('o', 1), jsonb_build_object('add', jsonb_build_array(public._line(901))), p_turn)
      when 'quitar'     then format('select public.change_order(%L, %L, %L::jsonb, %L)', v_ws, public._id('o', 1), jsonb_build_object('add', jsonb_build_array(public._line(901)), 'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 1), 'reason', 'x'))), p_turn)
      when 'quitar_pagado' then format('select public.change_order(%L, %L, %L::jsonb, %L)', v_ws, public._id('o', 2), jsonb_build_object('add', jsonb_build_array(public._line(901)), 'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 2), 'reason', 'x'))), p_turn)
      when 'corregir'   then format('select public.describe_order(%L, %L, %L::jsonb, %L)', v_ws, public._id('o', 1), '{"note": "x"}', p_turn)
      when 'cancelar'   then format('select public.cancel_order(%L, %L, %L, null, %L)', v_ws, public._id('o', 1), 'x', p_turn)
      when 'cancelar_pagado' then format('select public.cancel_order(%L, %L, %L, null, %L)', v_ws, public._id('o', 2), 'x', p_turn)
      when 'cobrar'     then format('select public.pay_order(%L, %L, %L::jsonb, null, %L)', v_ws, public._id('o', 1), jsonb_build_array(public._cash(900, '20')), p_turn)
      when 'cobrar_casa' then format('select public.pay_order(%L, %L, %L::jsonb, null, %L)', v_ws, public._id('o', 3), jsonb_build_array(public._cash(900, '20')), p_turn)
      when 'devolver'   then format('select public.refund_payment(%L, %L, %L::jsonb, %L)', v_ws, public._id('y', 2), jsonb_build_object('id', public._id('y', 900), 'amount', '5', 'reason', 'x'), p_turn)
      when 'descuento'  then format('select public.discount_order(%L, %L, %L::jsonb, %L)', v_ws, public._id('o', 1), jsonb_build_object('id', public._id('d', 900), 'amount', '5', 'reason', 'x'), p_turn)
      when 'listo'      then format('select public.set_order_state(%L, %L, %L, null, %L)', v_ws, public._id('o', 1), 'listo', p_turn)
      when 'entregado'  then format('select public.set_order_state(%L, %L, %L, null, %L)', v_ws, public._id('o', 1), 'entregado', p_turn)
      when 'agotar'     then format('select public.set_dish_out(%L, %L, %L, true, null, %L)', v_ws, 'platillo', public._id('m', 1), p_turn) end);
    raise exception using errcode = 'P0099', message = v;
  exception when sqlstate 'P0099' then return sqlerrm; end;
end;
$$;
create function public._todo(p_who uuid, p_turn uuid)
returns text language sql as $$
  select string_agg(public._intenta(p_who, p_turn, w), ' ' order by n) from unnest(array['pedir', 'agregar', 'quitar', 'corregir', 'cancelar', 'cobrar', 'cobrar_casa',
    'devolver', 'cancelar_pagado', 'quitar_pagado', 'descuento', 'listo', 'entregado', 'agotar']) with ordinality u (w, n)
$$;
update public.workspace_member set role = 'manager' where workspace_id = :'ws' and user_id = :otro;
insert into servicio.menu_item (workspace_id, id, name, price) values (:'ws', public._id('m', 1), 'Tamal', 20);
select public._hay(1), public._hay(2, true), public._hay(3, false, true) \g /dev/null
create function public._powers(p_who uuid, p_as text, p_ws uuid, p_turn uuid default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.my_powers(%L, %L)', p_ws, p_turn)) $$;
create function public._allow(p_who uuid, p_as text, p_ws uuid, p_more jsonb)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.allow_once(%L, %L::jsonb)', p_ws, p_more)) $$;


-- ---- 1. off, and the wall ----------------------------------------------------------------------
update servicio.person set posts = '{compras}' where workspace_id = :'ws' and user_id = :cook;
select public._todo(:cook, null) as t0 \gset
select public.chk('1.1 ⚠️ off, a post refuses nothing: all fourteen as before', :'t0' = 'ok ok ok ok ok ok ok ok ok ok ok ok ok ok', :'t0');
select public.chk('1.2 no client role reads the three tables nor runs what decides; who has not signed in runs none of the four',
  not exists (select 1 from (values ('anon'), ('authenticated')) r (r), (values ('permit'), ('manager_rule'), ('against_post')) t (t)
    where has_table_privilege(r, 'servicio.' || t, 'select, insert, update, delete'))
  and not exists (select 1 from pg_proc p where p.pronamespace = 'servicio'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute')
    and p.proname in ('post_powers', 'level_powers', 'manager_may', 'runs', 'power', 'must', 'paid_now', 'sale_to_mark', 'may_read', 'describe_order', 'set_dish_out'))
  and not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
    and p.proname in ('my_powers', 'set_manager_rules', 'allow_once', 'done_against_post', 'describe_order', 'set_dish_out')));
update servicio.person set posts = '{}' where workspace_id = :'ws';
update servicio.feature_switch set is_on = true where name = 'equipo';


-- ---- 2. each post --------------------------------------------------------------------------------
-- Six people with a PIN, one per post and one with none, on Cook's login; and Jefa, who is a manager.
insert into servicio.person (workspace_id, id, name, level, posts)
select :'ws', public._id('p', n), nm, lv::public.workspace_role, ps::text[] from (values
  (1, 'Caja', 'staff', '{caja}'), (2, 'Mesera', 'staff', '{mesas}'), (3, 'Cocinero', 'staff', '{cocina}'), (4, 'Repartidor', 'staff', '{reparto}'),
  (5, 'Compradora', 'staff', '{compras}'), (6, 'De todo', 'staff', '{}'), (7, 'Jefa', 'manager', '{}'), (8, 'Dos puestos', 'staff', '{cocina,mesas}')) x (n, nm, lv, ps);
create function public._pin(p_ws uuid, p_n integer) returns void language sql as $$
  insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
  values (p_ws, public._id('p', p_n), extensions.crypt(servicio.person_pin_mixed('100' || p_n), extensions.gen_salt('bf', 4)), gen_random_uuid());
$$;
create function public._entra(p_who uuid, p_ws uuid, p_t integer, p_n integer, p_checked text default null)
returns text language sql as $$
  select public._as(p_who, 'entra', format('select public.open_turn(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('t', p_t), 'person_id', public._id('p', p_n))
    || case when p_checked is null then jsonb_build_object('pin', '100' || p_n) else jsonb_build_object('checked', p_checked) end)) || (public._body('entra') ->> 'entered')
$$;
select public._pin(:'ws', n) from generate_series(1, 8) n \g /dev/null
select string_agg(public._entra(:cook, :'ws', n, n), ' ') as entran from generate_series(1, 8) n \gset
create function public._post(p_n integer) returns text language sql as $$ select public._todo('0121aaaa-0000-4000-8000-000000000002', public._id('t', p_n)) $$;
--                pedir agregar quitar corregir cancelar cobrar casa | devolver cancelar_pagado quitar_pagado descuento | listo entregado agotar
select public._post(1) as t1, public._post(2) as t2, public._post(3) as t3, public._post(4) as t4, public._post(5) as t5, public._post(6) as t6, public._post(7) as t7, public._post(8) as t8 \gset
select public.chk('2.1 Caja: takes and charges; giving back and a discount need a PIN; the kitchen''s tickets are not hers',
  :'entran' = 'oktrue oktrue oktrue oktrue oktrue oktrue oktrue oktrue' and :'t1' = 'ok ok ok ok ok ok ok TD038 TD038 TD038 TD038 TD040 ok ok', :'entran' || :'t1');
select public.chk('2.2 Mesas: the same', :'t2' = 'ok ok ok ok ok ok ok TD038 TD038 TD038 TD038 TD040 ok ok', :'t2');
select public.chk('2.3 Cocina: says it is ready and what ran out; takes no order and touches no money',
  :'t3' = 'TD040 TD040 TD040 TD040 TD040 TD040 TD040 TD040 TD040 TD040 TD040 ok ok ok', :'t3');
select public.chk('2.4 Reparto: charges what goes to a home, and hands it over; nothing else',
  :'t4' = 'TD040 TD040 TD040 TD040 TD040 TD040 ok TD040 TD040 TD040 TD040 TD040 ok TD040', :'t4');
select public.chk('2.5 Compras: none of an order', :'t5' = 'TD040 TD040 TD040 TD040 TD040 TD040 TD040 TD040 TD040 TD040 TD040 TD040 ok TD040', :'t5');
select public.chk('2.6 two posts do what either does; one with a PIN and none does any post''s work, never what needs a PIN',
  :'t8' = 'ok ok ok ok ok ok ok TD038 TD038 TD038 TD038 ok ok ok' and :'t6' = 'ok ok ok ok ok ok ok TD038 TD038 TD038 TD038 ok ok ok', :'t8' || ' | ' || :'t6');
select public.chk('2.7 a manager with her PIN does all of it, on an employee''s login', :'t7' = 'ok ok ok ok ok ok ok ok ok ok ok ok ok ok', :'t7');


-- ---- 3. her own account --------------------------------------------------------------------------
select public._todo(:cook, null) as a1, public._todo(:otro, null) as a2, public._todo(:mari, null) as a3 \gset
select public.chk('3.1 ⚠️ a helper with no posts is as she was, and so are the manager and the owner', :'a1' = 'ok ok ok ok ok ok ok ok ok ok ok ok ok ok'
  and :'a3' = :'a1' and :'a2' = :'a1', :'a1' || ' | ' || :'a2' || ' | ' || :'a3');
update servicio.person set posts = '{cocina}' where workspace_id = :'ws' and user_id in (:cook, :otro, :mari);
select public._todo(:cook, null) as a4, public._todo(:otro, null) as a5, public._todo(:mari, null) as a6 \gset
select public.chk('3.2 given a post she has that one; whoever runs the kitchen is not limited by hers', :'a4' = :'t3' and :'a5' = :'a1' and :'a6' = :'a1', :'a4');
select public._todo(:mari, public._id('t', 1)) as a7 \gset
select public.chk('3.3 another login''s turn gives and takes nothing: the owner is still the owner', :'a7' = :'a1', :'a7');
update servicio.person set posts = '{}' where workspace_id = :'ws' and user_id in (:cook, :otro, :mari);
select string_agg(public._entra(:mari, :'ws', 20 + n, n), ' ') as entran2 from generate_series(1, 3) n \gset
select public._todo(:mari, public._id('t', 23)) as a8 \gset
select public.chk('3.4 ⚠️ a tablet left open with the owner''s own account: in a cook''s turn it does a cook''s work', :'a8' = :'t3', :'a8');


-- ---- 4. a turn nobody proved ---------------------------------------------------------------------
select public._entra(:cook, :'ws', 40, 7, 'aparato') || public._entra(:cook, :'ws', 41, 7, 'sin_revisar') || public._entra(:cook, :'ws', 42, 1, 'aparato') as e4 \gset
select public.chk('4.1 ⚠️ a manager the database did not check is no manager: what needs a PIN needs it',
  :'e4' = 'oktrueoktrueoktrue' and public._post(40) = :'t6' and public._post(41) = :'t6' and public._post(42) = :'t1', public._post(40));
select public.chk('4.2 ⚠️ in a turn not arrived yet the ordinary is taken, and with no posts what is guarded is as her login''s',
  public._post(77) = :'a1', public._post(77));
update servicio.person set posts = '{caja}' where workspace_id = :'ws' and user_id = :cook;
select public.chk('4.3 where it would need a PIN, it asks for the turn first and is not lost', public._post(77) = 'ok ok ok ok ok ok ok TD039 TD039 TD039 TD039 TD040 ok ok', public._post(77));
update servicio.person set posts = '{}' where workspace_id = :'ws' and user_id = :cook;
update servicio.person_turn set created_at = now() - interval '17 hours' where id = public._id('t', 7);
select public._post(7) as v1 \gset
update servicio.person_turn set created_at = now(), closed_at = now() where id = public._id('t', 7);
select public._post(7) as v2 \gset
update servicio.person_turn set closed_at = null where id = public._id('t', 7);
update servicio.person set level = 'staff', posts = '{mesas}' where id = public._id('p', 7);
select public._post(7) as v3 \gset
update servicio.person set level = 'manager', posts = '{}' where id = public._id('p', 7);
select public.chk('4.4 ⚠️ after 16 hours, closed, or no longer a manager, her turn gives no more than a post', :'v1' = :'t6' and :'v2' = :'t6' and :'v3' = :'t2', :'v1' || ' | ' || :'v2' || ' | ' || :'v3');


-- ---- 5. one permission ---------------------------------------------------------------------------
\set devuelve 'format(''select public.refund_payment(%L, %L, %L::jsonb, %L)'', :''ws'', public._id(''y'', 2), jsonb_build_object(''id'', public._id(''y'', 50), ''amount'', ''5'', ''tip'', ''0'', ''reason'', ''x''), public._id(''t'', 1))'
select string_agg(r, ' ' order by i) as r5 from (values
  (1, public._allow(:cook, 'p1', :'ws', jsonb_build_object('person_id', public._id('p', 2), 'pin', '1002', 'what', 'devolver', 'targets', jsonb_build_array(public._id('y', 50)), 'amount', '5'))),
  (2, public._allow(:cook, 'p2', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '9999', 'what', 'devolver', 'targets', jsonb_build_array(public._id('y', 50)), 'amount', '5'))),
  (3, public._allow(:cook, 'p3', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '1007', 'what', 'devolver', 'targets', jsonb_build_array(public._id('y', 50)), 'amount', '4'))),
  (4, public._as(:cook, 'x', :devuelve))) x (i, r) \gset
select public.chk('5.1 ⚠️ a waitress allows nothing, a wrong PIN is counted, and one for less money is not enough', :'r5' = 'ok ok ok TD038'
  and public._body('p1') = '{"allowed": false, "why": "no_puede"}' and public._body('p2') @> '{"allowed": false, "why": "pin", "tries_left": 4}'
  and public._body('p3') = '{"allowed": true, "by": "Jefa"}', :'r5' || public._body('p2')::text);
select string_agg(r, ' ' order by i) as r5b from (values
  (1, public._allow(:cook, 'p4', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '1007', 'what', 'devolver', 'targets', jsonb_build_array(public._id('y', 50)), 'amount', '5'))),
  (2, public._as(:cook, 'd1', :devuelve)), (3, public._as(:cook, 'd2', :devuelve))) x (i, r) \gset
select public.chk('5.2 allowed, it is given back, once, signed by who asked; and who allowed it is kept', :'r5b' = 'ok ok ok' and public._body('d1') ->> 'paid' = '15.00' and public._body('d2') = public._body('d1')
  and (select by_person = public._id('p', 1) from servicio.kitchen_payment where id = public._id('y', 50))
  and (select person_id = public._id('p', 7) and by_user = :cook and amount = 5 from servicio.permit where target_id = public._id('y', 50)), :'r5b');
select id as duena from servicio.person where workspace_id = :'ws' and user_id = :mari \gset
select public._as(:mari, 'x', format('select public.set_person_pin(%L, %L, %L)', :'ws', :'duena', '2468')) || public._allow(:cook, 'p4b', :'ws',
  jsonb_build_object('person_id', :'duena', 'pin', '2468', 'what', 'devolver', 'targets', jsonb_build_array(public._id('y', 50)), 'amount', '9')) as r5p \gset
select public.chk('5.2b ⚠️ one already used keeps who gave it, whoever puts her PIN after', :'r5p' = 'okok' and public._body('p4b') ->> 'allowed' = 'true'
  and (select person_id = public._id('p', 7) and amount = 5 and used_at is not null from servicio.permit where target_id = public._id('y', 50)), :'r5p' || public._body('p4b')::text);
select public.chk('5.3 ⚠️ it was for that one: the next refund, a discount and a cancelling need their own', public._post(1) = :'t1', public._post(1));
select public._allow(:mari, 'p5', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '1007', 'what', 'devolver', 'targets', jsonb_build_array(public._id('y', 900), public._id('o', 2), public._id('l', 2)), 'amount', '5')) as r5c \gset
select public.chk('5.4 ⚠️ given on another login it does nothing here', public._post(1) = :'t1', public._post(1));
select public._allow(:cook, 'p6', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '1007', 'what', 'devolver', 'targets', jsonb_build_array(public._id('y', 900), public._id('o', 2), public._id('l', 2)), 'amount', '5')) as r5d \gset
select public._allow(:cook, 'p7', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '1007', 'what', 'descuento', 'targets', jsonb_build_array(public._id('d', 900)), 'amount', '5')) as r5e \gset
select public.chk('5.5 given here: the refund, the order cancelled, its line, and the discount', public._post(1) = 'ok ok ok ok ok ok ok ok ok ok ok TD040 ok ok' and public._post(3) = :'t3', public._post(1));
select string_agg(r, ' ' order by i) as r5f from (values
  (1, public._allow(:tendera, 'x', :'ws', '{}')), (2, public._allow(:cook, 'x', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '1007', 'what', 'pedir', 'targets', jsonb_build_array(public._id('y', 1))))),
  (3, public._allow(:cook, 'x', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '1007', 'what', 'devolver')))) x (i, r) \gset
select public.chk('5.6 not in another business, nor for what asks no PIN, nor for nothing', :'r5f' = '42501 22023 22023', :'r5f');

create function public._quita(p_ws uuid, p_d integer, p_amount text) returns text language sql as $$
  select public._as('0121aaaa-0000-4000-8000-000000000002', 'x', format('select public.discount_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', 1),
    jsonb_build_object('id', public._id('d', p_d), 'amount', p_amount, 'reason', 'x'), public._id('t', 1)))
$$;
select public._allow(:cook, 'x', :'ws', jsonb_build_object('person_id', public._id('p', 7), 'pin', '1007', 'what', 'descuento', 'targets', jsonb_build_array(public._id('d', 51), public._id('y', 52)), 'amount', '4')) as r5g \gset
select public._quita(:'ws', 51, '5') as r5h, public._as(:cook, 'x', format('select public.refund_payment(%L, %L, %L::jsonb, %L)', :'ws', public._id('y', 2),
  jsonb_build_object('id', public._id('y', 52), 'amount', '1', 'reason', 'x'), public._id('t', 1))) as r5i \gset
select public.chk('5.7 a discount is up to what she saw, and a permission for a discount gives no money back', :'r5g' = 'ok' and :'r5h' = 'TD038' and :'r5i' = 'TD038' and public._quita(:'ws', 51, '4') = 'ok', :'r5h' || :'r5i');
create function public._jefa(p_ws uuid) returns text language sql as $$
  select public._as('0121aaaa-0000-4000-8000-000000000002', 'x', format('select public.refund_payment(%L, %L, %L::jsonb, %L)', p_ws, public._id('y', 2),
    jsonb_build_object('id', public._id('y', 53), 'amount', '1', 'reason', 'x'), public._id('t', 7)))
$$;
select public._jefa(:'ws') as r5j \gset
update servicio.person_turn set closed_at = now() where id = public._id('t', 7);
select public._jefa(:'ws') as r5k \gset
update servicio.person_turn set closed_at = null where id = public._id('t', 7);
select public.chk('5.8 what was already given back answers again though her turn has closed', :'r5j' = 'ok' and :'r5k' = 'ok'
  and (select count(*) = 1 from servicio.kitchen_payment where id = public._id('y', 53)), :'r5k');


-- ---- 6. what the owner lets her manager do -------------------------------------------------------
create function public._gerente(p_who uuid, p_ws uuid)
returns text language sql as $$
  select concat_ws(' ', public._as(p_who, 'n', format('select public.kitchen_numbers(%L)', p_ws)),
    public._as(p_who, 'n', format('select to_jsonb(public.close_card(%L)::text)', p_ws)),
    public._as(p_who, 'n', format('select public.save_person(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('p', 60), 'name', 'Nueva'))))
$$;
select public._gerente(:otro, :'ws') as g1, public._gerente(:mari, :'ws') as g0 \gset
select public._powers(:otro, 'po', :'ws') as gp \gset
select public.chk('6.1 ⚠️ until the owner says so, numbers, card and team are hers alone', split_part(:'g1', ' ', 1) = '42501' and split_part(:'g1', ' ', 2) = '42501' and split_part(:'g1', ' ', 3) = '42501'
  and split_part(:'g0', ' ', 1) <> '42501' and split_part(:'g0', ' ', 2) <> '42501' and split_part(:'g0', ' ', 3) = 'ok'
  and public._body('po') -> 'powers' @> '{"numeros": "no", "promociones": "no", "equipo": "no", "menu": "si", "historial": "si", "ver_esperado": "si", "sucursales": "no", "devolver": "si"}', :'g1' || ' | ' || :'g0');
select public._as(:otro, 'x', format('select public.set_manager_rules(%L, %L)', :'ws', '{"numeros": true}')) as g2 \gset
select public._as(:mari, 'reglas', format('select public.set_manager_rules(%L, %L)', :'ws', '{"numeros": true, "equipo": true, "promociones": true}')) as g3 \gset
select public._gerente(:otro, :'ws') as g4, public._gerente(:cook, :'ws') as g5 \gset
select public.chk('6.2 she does not say it herself; the owner says it, and the manager alone gains it', :'g2' = '42501' and :'g3' = 'ok' and public._body('reglas') = '["equipo", "numeros", "promociones"]'
  and :'g4' = :'g0' and :'g5' = '42501 42501 42501', :'g4' || ' | ' || :'g5');
select public._as(:mari, 'reglas', format('select public.set_manager_rules(%L, %L)', :'ws', '{"numeros": false}')) as g6 \gset
select public._as(:mari, 'x', format('select public.set_manager_rules(%L, %L)', :'ws', '{"menu": true}')) as g7 \gset
select public._gerente(:otro, :'ws') as g8 \gset
select public.chk('6.3 taken back, one at a time; and no other rule', public._body('reglas') = '["equipo", "promociones"]' and :'g7' = '22023' and split_part(:'g8', ' ', 1) = '42501' and split_part(:'g8', ' ', 3) = 'ok', :'g8');
update servicio.feature_switch set is_on = false where name = 'equipo';
select public._gerente(:otro, :'ws') as g9 \gset
select public._powers(:otro, 'apagado', :'ws') as g10 \gset
update servicio.feature_switch set is_on = true where name = 'equipo';
select public._powers(:otro, 'encendido', :'ws') as g11 \gset
select public.chk('6.4 ⚠️ with the team switched off the owner''s alone are hers again, and the app reads it', :'g9' = '42501 42501 42501'
  and :'g10' || :'g11' = 'okok' and public._body('apagado') -> 'manager' = '[]' and public._body('encendido') -> 'manager' = '["equipo", "promociones"]', :'g9' || ' | ' || (public._body('apagado') ->> 'manager'));
select public._powers(:cook, 'pc', :'ws', public._id('t', 1)) as gq \gset
select public._powers(:tendera, 'x', :'ws') as gr \gset
select public.chk('6.5 the app reads the same table: Caja''s, in her turn; another business''s, nothing', :'gq' = 'ok' and :'gr' = '42501'
  and public._body('pc') -> 'powers' = '{"pedir": "si", "cobrar": "si", "devolver": "pin", "descuento": "pin", "comandas": "no", "agotar": "si", "caja": "si", "movimiento": "pin", "cajon": "pin", "compras": "no", "publicar": "no", "insumos": "no",
    "ver_esperado": "no", "menu": "no", "historial": "no", "sucursales": "no", "promociones": "no", "numeros": "no", "equipo": "no", "de_todas": "no"}', public._body('pc')::text);


-- ---- 7. a sale already made ----------------------------------------------------------------------
-- Cook's own account now has only the post of cocina: she sells nothing. What was sold before that, with no signal, arrives now.
create function public._vende(p_ws uuid, p_as text, p_what text, p_n integer, p_at timestamptz, p_turn uuid default null)
returns text language sql as $$
  select public._as('0121aaaa-0000-4000-8000-000000000002', p_as, case p_what
    when 'pedido'  then format('select public.take_order(%L, %L::jsonb, %L)', p_ws, public._order(p_n) || case when p_at is null then '{}'::jsonb else jsonb_build_object('taken_at', p_at) end
                          || jsonb_build_object('location_id', (select location_id from public.member_location where workspace_id = p_ws order by created_at limit 1)), p_turn)
    when 'renglon' then format('select public.change_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', 70), jsonb_strip_nulls(jsonb_build_object('add', jsonb_build_array(public._line(p_n)), 'at', p_at)), p_turn)
    when 'cambio'  then format('select public.change_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', 70), jsonb_strip_nulls(jsonb_build_object('add', jsonb_build_array(public._line(p_n)), 'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 71), 'reason', 'x')), 'at', p_at)), p_turn)
    when 'pago'    then format('select public.pay_order(%L, %L, %L::jsonb, %L, %L)', p_ws, public._id('o', 70), jsonb_build_array(public._cash(p_n, '20')), p_at, p_turn) end)
$$;
create function public._marcas(p_who uuid, p_ws uuid, p_turn uuid default null) returns text language sql as $$
  select public._as(p_who, 'marcas', format('select public.done_against_post(%L, %L, %L, %L)', p_ws, now() - interval '9 days', now() + interval '1 day', p_turn))
$$;
update servicio.person set posts = '{cocina}' where workspace_id = :'ws' and user_id = :cook;
select concat_ws(' ', public._vende(:'ws', 'x', 'pedido', 70, null), public._vende(:'ws', 'v1', 'pedido', 70, now() - interval '3 hours'),
  public._vende(:'ws', 'x', 'renglon', 71, null), public._vende(:'ws', 'x', 'renglon', 71, now() - interval '2 hours'),
  public._vende(:'ws', 'x', 'cambio', 72, now() - interval '110 minutes'),
  public._vende(:'ws', 'x', 'pago', 70, null), public._vende(:'ws', 'v2', 'pago', 70, now() - interval '100 minutes')) as s1 \gset
select public.chk('7.1 ⚠️ asked now, refused; already made, kept whole: the order, a line, one changed for another, and the payment',
  :'s1' = 'TD040 ok TD040 ok ok TD040 ok' and public._body('v2') ->> 'paid' = '20.00' and public._body('v2') ->> 'due' = '20.00', :'s1' || public._body('v2')::text);
select public._marcas(:mari, :'ws') as s2 \gset
select public.chk('7.2 ⚠️ each is marked for the owner: what, whose and when', :'s2' = 'ok' and
  (select string_agg(e ->> 'what', ' ') from jsonb_array_elements(public._body('marcas')) e) = 'pedido renglon renglon pago'
  and (select bool_and(e ->> 'by' = public._body('v1') ->> 'taken_by' and (e ->> 'order_id')::uuid = public._id('o', 70) and (e ->> 'arrived_at')::timestamptz > (e ->> 'at')::timestamptz) from jsonb_array_elements(public._body('marcas')) e),
  public._body('marcas')::text);
select concat_ws(' ', public._vende(:'ws', 'x', 'pedido', 70, null), public._vende(:'ws', 'x', 'renglon', 71, null), public._vende(:'ws', 'x', 'pago', 70, null)) as s3 \gset
select public.chk('7.3 sent again they answer, and are marked once', :'s3' = 'ok ok ok' and (select count(*) = 4 from servicio.against_post where workspace_id = :'ws'), :'s3');
update servicio.person set posts = '{}' where workspace_id = :'ws' and user_id = :cook;
select concat_ws(' ', public._vende(:'ws', 'x', 'pedido', 75, now() - interval '1 hour'), public._vende(:'ws', 'x', 'pago', 75, now() - interval '1 hour')) as s4a \gset
update servicio.person set posts = '{cocina}' where workspace_id = :'ws' and user_id = :cook;
select concat_ws(' ', public._vende(:'ws', 'x', 'pedido', 75, now() - interval '1 hour'), public._vende(:'ws', 'x', 'pago', 75, now() - interval '1 hour')) as s4 \gset
select public.chk('7.4 what was within her post is not marked, nor when it is sent again after losing it', :'s4a' = 'ok ok' and :'s4' = 'ok ok'
  and (select count(*) = 4 from servicio.against_post where workspace_id = :'ws'), :'s4a' || ' ' || :'s4');
select concat_ws(' ', public._vende(:'ws', 'x', 'pedido', 76, now() - interval '1 hour', public._id('t', 78)), public._vende(:'ws', 'x', 'pago', 76, now() - interval '1 hour', public._id('t', 78))) as s5 \gset
update servicio.person set removed_at = now() where id = public._id('p', 2);
select concat_ws(' ', public._vende(:'ws', 'x', 'pedido', 77, now() - interval '1 hour', public._id('t', 2)), public._vende(:'ws', 'x', 'pago', 77, now() - interval '1 hour', public._id('t', 2))) as s6 \gset
update servicio.person set removed_at = null where id = public._id('p', 2);
select public.chk('7.5 ⚠️ never refused for a turn that has not arrived, nor for a person removed meanwhile', :'s5' = 'ok ok' and :'s6' = 'ok ok', :'s5' || ' ' || :'s6');
select concat_ws(' ', public._as(:cook, 'x', format('select public.refund_payment(%L, %L, %L::jsonb, %L)', :'ws', public._id('y', 77), jsonb_build_object('id', public._id('y', 95), 'amount', '5', 'reason', 'x', 'at', now() - interval '1 hour'), public._id('t', 1))),
  public._as(:cook, 'x', format('select public.discount_order(%L, %L, %L::jsonb, %L)', :'ws', public._id('o', 77), jsonb_build_object('id', public._id('d', 95), 'amount', '5', 'reason', 'x', 'at', now() - interval '1 hour'), public._id('t', 1)))) as s7 \gset
select public.chk('7.6 ⚠️ saying it already happened gives back no money and makes no discount', :'s7' = 'TD038 TD038', :'s7');
select public._as(:cook, 'x', format('select public.change_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 1), jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 1), 'reason', 'x')), 'at', now() - interval '1 hour'))) as s7b \gset
select public.chk('7.7 taking a line off, with none in its place, is no sale: her post refuses it', :'s7b' = 'TD040' and exists (select 1 from servicio.kitchen_order_line where id = public._id('l', 1) and cancelled_at is null), :'s7b');
select concat_ws(' ', public._marcas(:otro, :'ws'), public._marcas(:cook, :'ws'), public._marcas(:cook, :'ws', public._id('t', 7)), public._marcas(:mari, :'ws', public._id('t', 23)), public._marcas(:tendera, :'ws')) as s8 \gset
update servicio.feature_switch set is_on = false where name = 'equipo';
select concat_ws(' ', public._marcas(:mari, :'ws'), public._marcas(:cook, :'ws')) as s9 \gset
update servicio.feature_switch set is_on = true where name = 'equipo';
select public.chk('7.8 read by whoever runs the kitchen, and by nobody else', :'s8' = 'ok 42501 ok 42501 42501' and :'s9' = 'ok 42501', :'s8' || ' | ' || :'s9');


-- ---- 8. a device with an account of its own ------------------------------------------------------
-- As `wera-mx/pendientes#50` will make them: here, Tendera's account.
create or replace function servicio.is_device(p_user uuid) returns boolean language sql stable security definer set search_path = '' as $$ select p_user = '0121aaaa-0000-4000-8000-000000000005'::uuid $$;
select public._as(:mari, 'gente', format('select public.my_team(%L)', :'ws')) as z \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :tendera, 'staff', 'Luis (computadora)');
insert into public.member_location (workspace_id, member_id, location_id) select workspace_id, id, :'loc' from public.workspace_member where workspace_id = :'ws' and user_id = :tendera;
select public._as(:mari, 'gente2', format('select public.my_team(%L)', :'ws')) as z2 \gset
select public.chk('8.1 it is not one of the people', :'z' || :'z2' = 'okok' and public._body('gente') = public._body('gente2') and not exists (select 1 from servicio.person where workspace_id = :'ws' and user_id = :tendera));
select public._todo(:tendera, null) as d1, public._todo(:tendera, public._id('t', 88)) as d2 \gset
select public.chk('8.2 ⚠️ with nobody entered it sells, and does nothing that needs a PIN', :'d1' = :'t6' and :'d2' = 'ok ok ok ok ok ok ok TD039 TD039 TD039 TD039 ok ok ok', :'d1' || ' | ' || :'d2');
select public._entra(:tendera, :'ws', 61, 1) || public._entra(:tendera, :'ws', 67, 7) as d3 \gset
select public._todo(:tendera, public._id('t', 61)) as d4, public._todo(:tendera, public._id('t', 67)) as d5 \gset
select public.chk('8.3 with somebody entered it does what she may', :'d3' = 'oktrueoktrue' and :'d4' = :'t1' and :'d5' = :'t7', :'d4' || ' | ' || :'d5');
select public._take(:tendera, 'nadie', :'ws', public._order(90) || jsonb_build_object('location_id', :'loc')) as d6 \gset
select public.chk('8.4 what it sells with nobody entered says which device it was', :'d6' = 'ok' and public._body('nadie') @> '{"taken_by": "Luis (computadora)", "taken_how": "cuenta"}', public._body('nadie') ->> 'taken_by');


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
  if (select count(*) from public._verify) <> 43 then
    raise exception 'expected 43 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
