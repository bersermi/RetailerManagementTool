-- ============================================================================
-- 0152 — what it costs to deliver.
--
-- Section 1 off, and an order as before. 2 how a place charges. 3 what it counts. 4 what the order comes to.
-- 5 quoted later, and changed. 6 who may. 7 it stays written, and all of them owed add up the same.
-- 8 in her numbers, apart. 9 its table. 10 each place its own.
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
  select jsonb_build_object('id', public._id('o', p_n), 'channel', 'telefono', 'eat', 'domicilio', 'lines',
           jsonb_build_array(jsonb_build_object('id', public._id('l', p_n), 'name', 'Tamal', 'price', '20') || p_line)) || p_more
$$;
create function public._say(p_who uuid, p_as text, p_ws uuid, p_n integer, p_delivery jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.set_order_delivery(%L, %L, %L::jsonb)', p_ws, public._id('o', p_n), p_delivery))
$$;
create function public._save(p_who uuid, p_as text, p_ws uuid, p_how jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_delivery(%L, %L::jsonb)', p_ws,
    jsonb_build_object('location_id', (select l.id from public.location l where l.workspace_id = p_ws order by l.created_at, l.id limit 1)) || p_how))
$$;
create function public._fee(p_ws uuid, p_area uuid, p_dishes numeric)
returns text language sql as $$
  select coalesce(servicio.delivery_fee((select l.id from public.location l where l.workspace_id = p_ws order by l.created_at, l.id limit 1), p_area, p_dishes)::text, 'cotizar')
$$;

\set mari    '\'0152aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0152aaaa-0000-4000-8000-000000000002\''
\set tere    '\'0152aaaa-0000-4000-8000-000000000003\''
\set tendera '\'0152aaaa-0000-4000-8000-000000000004\''
insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0152@example.mx', jsonb_build_object('full_name', n || ' 0152')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);
select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Fonda 0152', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0152', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0152') as ws_t \gset
reset role;
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :cook, 'staff', 'cook 0152');
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, l.id, m.workspace_id from public.workspace_member m join public.location l on l.workspace_id = m.workspace_id where m.workspace_id = :'ws' and m.user_id = :cook;
update servicio.feature_switch set is_on = true where name = 'pedidos';

-- ---- 1. off ----
select public.chk('1.1 off, nobody says how she charges', public._save(:mari, 'x', :'ws', '{"how": "gratis"}') = 'TD024');
select public._as(:mari, 'lee', format('select public.kitchen_delivery(%L)', :'ws'));
select public.chk('1.2 and it says so', public._body('lee') ->> 'offered' = 'false' and public._body('lee') #>> '{places,0,how}' is null);
select public.chk('1.3 an order for delivery is taken as before',
  public._take(:mari, 'o1', :'ws', public._order(1)) = 'ok' and public._body('o1') ->> 'total' = '20.00' and public._body('o1') -> 'delivery' = 'null');
update servicio.feature_switch set is_on = true where name = 'domicilio';

-- ---- 2. how a place charges ----
select public._as(:mari, 'usa', format('select public.set_kitchen_features(%L, %L::jsonb)', :'ws', '{"domicilio": "on"}')) as sin \gset
select public.chk('2.1 it needs her orders', :'sin' = '22023' and
  public._as(:mari, 'usa', format('select public.set_kitchen_features(%L, %L::jsonb)', :'ws', '{"pedidos": "on", "domicilio": "on"}')) = 'ok');
select public.chk('2.2 one amount says which', public._save(:mari, 'x', :'ws', '{"how": "fijo"}') = '22023' and public._save(:mari, 'f', :'ws', '{"how": "fijo", "fee": "25"}') = 'ok');
select public.chk('2.3 by neighbourhood needs one', public._save(:mari, 'x', :'ws', '{"how": "colonia"}') = '22023');
select public.chk('2.4 an area is a name or a distance, and once', not exists (
  select 1 from (values ('[{"id": "0152dddd-0000-4000-8000-000000000001", "fee": "5"}]'), ('[{"id": "0152dddd-0000-4000-8000-000000000001", "name": "Centro", "up_to_km": "2"}]'),
                        ('[{"id": "0152dddd-0000-4000-8000-000000000001", "name": "Centro"}, {"id": "0152dddd-0000-4000-8000-000000000002", "name": "centro"}]'),
                        ('[{"id": "0152dddd-0000-4000-8000-000000000001", "up_to_km": "2"}, {"id": "0152dddd-0000-4000-8000-000000000002", "up_to_km": "2.0"}]'),
                        ('[{"id": "0152dddd-0000-4000-8000-000000000001", "up_to_km": "0"}]'), ('[{"id": "0152dddd-0000-4000-8000-000000000001", "up_to_km": 2}]')) x (a)
   where public._save(:mari, 'x', :'ws', jsonb_build_object('how', 'colonia', 'areas', x.a::jsonb)) <> '22023'));
select public.chk('2.5 what was refused changed nothing', public._fee(:'ws', null, 100) = '25.00');
\set centro '\'0152dddd-0000-4000-8000-000000000001\''
\set lejos  '\'0152dddd-0000-4000-8000-000000000002\''
\set dos    '\'0152dddd-0000-4000-8000-000000000003\''
\set areas  '[{"id": "0152dddd-0000-4000-8000-000000000001", "name": "Centro", "fee": "20"}, {"id": "0152dddd-0000-4000-8000-000000000002", "name": "Lomas"}, {"id": "0152dddd-0000-4000-8000-000000000003", "up_to_km": "2.5", "fee": "15"}]'
select public.chk('2.6 by neighbourhood, and the steps of distance wait beside',
  public._save(:mari, 'c', :'ws', jsonb_build_object('how', 'colonia', 'fee', '25', 'least_order', '80', 'free_from', '200', 'areas', :'areas'::jsonb)) = 'ok'
  and public._body('c') #>> '{delivery,areas,0,name}' = 'Centro' and public._body('c') #>> '{delivery,areas,2,up_to_km}' = '2.5' and public._body('c') #>> '{delivery,fee}' = '25.00');
select public.chk('2.7 over what somebody else changed, it answers what there is',
  public._save(:mari, 'v', :'ws', jsonb_build_object('how', 'gratis', 'version', public._body('f') #>> '{delivery,version}')) = 'ok'
  and public._body('v') ->> 'why' = 'cambio' and public._body('v') #>> '{delivery,how}' = 'colonia');
select public.chk('2.8 her helper reads it and does not change it, nor does another kitchen, nor a shop',
  public._as(:cook, 'lee', format('select public.kitchen_delivery(%L)', :'ws')) = 'ok' and public._body('lee') #>> '{places,0,how}' = 'colonia'
  and public._save(:cook, 'x', :'ws', '{"how": "gratis"}') = '42501' and public._save(:tere, 'x', :'ws', '{"how": "gratis"}') = '42501'
  and public._as(:tere, 'x', format('select public.kitchen_delivery(%L)', :'ws')) = '42501' and public._save(:tendera, 'x', :'ws_t', '{"how": "gratis"}') = 'TD013');

-- ---- 3. what it counts ----
select public.chk('3.1 by neighbourhood: its fee, free from so much, and to be quoted what has none or is not there',
  array[public._fee(:'ws', :centro, 199.99), public._fee(:'ws', :centro, 200), public._fee(:'ws', :lejos, 500), public._fee(:'ws', null, 50), public._fee(:'ws', :dos, 50)]
  = array['20.00', '0', 'cotizar', 'cotizar', 'cotizar'], public._fee(:'ws', :centro, 200));
select public._save(:mari, 'd', :'ws', jsonb_build_object('how', 'distancia', 'areas', :'areas'::jsonb));
select public.chk('3.2 by distance, its step', public._fee(:'ws', :dos, 50) = '15.00' and public._fee(:'ws', :centro, 50) = 'cotizar');
select public._save(:mari, 'd', :'ws', '{"how": "cotizar", "free_from": "10"}');
select public.chk('3.3 to be quoted is never free by itself', public._fee(:'ws', null, 50) = 'cotizar');
select public._save(:mari, 'd', :'ws', '{"how": "gratis"}');
select public.chk('3.4 free, and a kitchen that never said is to be quoted', public._fee(:'ws', null, 1) = '0' and public._fee(:'casa', null, 1) = 'cotizar');
select public._save(:mari, 'c', :'ws', jsonb_build_object('how', 'colonia', 'least_order', '80', 'free_from', '200', 'areas', :'areas'::jsonb));

-- ---- 4. what the order comes to ----
select public.chk('4.1 the fee she told is part of what is owed, and not of its dishes',
  public._take(:mari, 'o2', :'ws', public._order(2, '{"delivery": {"id": "0152eeee-0000-4000-8000-000000000002", "fee": "30", "area": "Centro"}}')) = 'ok'
  and public._body('o2') ->> 'subtotal' = '20.00' and public._body('o2') ->> 'total' = '50.00' and public._body('o2') ->> 'due' = '50.00'
  and public._body('o2') #>> '{delivery,fee}' = '30.00' and public._body('o2') #>> '{delivery,area}' = 'Centro' and public._body('o2') #>> '{delivery,by}' = 'mari 0152',
  public._body('o2')::text);
select public.chk('4.2 below her least order it is taken all the same', (public._body('o2') ->> 'subtotal')::numeric < 80);
select public.chk('4.3 sent again, nothing is said twice',
  public._take(:mari, 'x', :'ws', public._order(2, '{"delivery": {"id": "0152eeee-0000-4000-8000-000000000002", "fee": "30", "area": "Centro"}}')) = 'ok'
  and (select count(*) from servicio.order_delivery d where d.order_id = public._id('o', 2)) = 1);
select public.chk('4.4 with none told, it is counted here, by its area',
  public._take(:mari, 'o3', :'ws', public._order(3, jsonb_build_object('delivery', jsonb_build_object('id', public._id('d', 3), 'area_id', :centro)))) = 'ok'
  and public._body('o3') ->> 'total' = '40.00' and public._body('o3') #>> '{delivery,area}' is null);
select public.chk('4.5 the fee stands without its area', public._body('o3') #>> '{delivery,fee}' = '20.00');
select public.chk('4.6 a discount of all its dishes leaves the fee',
  public._as(:mari, 'o3', format('select public.discount_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 3), jsonb_build_object('id', public._id('r', 3), 'amount', '20', 'reason', 'Cortesía'))) = 'ok'
  and public._body('o3') ->> 'total' = '20.00', public._body('o3') ->> 'total');
select public.chk('4.7 charged whole and cancelled, all is to give back, the fee too',
  public._as(:mari, 'o2', format('select public.pay_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 2), jsonb_build_array(jsonb_build_object('id', public._id('p', 2), 'method', 'efectivo', 'amount', '50')))) = 'ok'
  and public._body('o2') ->> 'due' = '0.00'
  and public._as(:mari, 'o2', format('select public.cancel_order(%L, %L, %L)', :'ws', public._id('o', 2), 'Se fue')) = 'ok'
  and public._body('o2') ->> 'total' = '0.00' and public._body('o2') ->> 'due' = '-50.00', public._body('o2') ->> 'due');
select public.chk('4.8 one to take away or by an app has none', (select count(*) from (values ('{"eat": "llevar"}'::jsonb), ('{"channel": "rappi"}')) x (m)
  where public._take(:mari, 'x', :'ws', public._order(9, x.m || '{"delivery": {"id": "0152eeee-0000-4000-8000-000000000009", "fee": "30"}}')) = '22023') = 2);

-- ---- 5. quoted later, and changed ----
select public.chk('5.1 to be quoted is not free: it says nothing yet, and owes its dishes',
  public._take(:mari, 'o4', :'ws', public._order(4, jsonb_build_object('taken_at', now() - interval '2 hours', 'delivery', jsonb_build_object('id', public._id('d', 4), 'fee', null, 'area', 'Lomas')))) = 'ok'
  and public._body('o4') -> 'delivery' ? 'fee' and public._body('o4') #>> '{delivery,fee}' is null and public._body('o4') ->> 'due' = '20.00');
select public.chk('5.2 quoted, it is owed', public._say(:cook, 'o4', :'ws', 4, jsonb_build_object('id', public._id('d', 40), 'fee', '45', 'area', 'Lomas')) = 'ok'
  and public._body('o4') ->> 'due' = '65.00' and public._body('o4') #>> '{delivery,by}' = 'cook 0152');
select public.chk('5.3 said before and arrived after, the later one stands',
  public._say(:mari, 'o4', :'ws', 4, jsonb_build_object('id', public._id('d', 41), 'fee', '10', 'at', now() - interval '1 hour')) = 'ok' and public._body('o4') ->> 'due' = '65.00', public._body('o4') ->> 'due');
select public.chk('5.4 sent again as it was, and the id is of that one alone',
  public._say(:cook, 'o4', :'ws', 4, jsonb_build_object('id', public._id('d', 40), 'fee', '45')) = 'ok'
  and public._say(:cook, 'x', :'ws', 4, jsonb_build_object('id', public._id('d', 40), 'fee', '46')) = '22023'
  and public._say(:cook, 'x', :'ws', 3, jsonb_build_object('id', public._id('d', 40), 'fee', '45')) = '22023');
select public._save(:mari, 'c', :'ws', '{"how": "fijo", "fee": "99"}');
select public._as(:mari, 'o4', format('select public.change_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 4), jsonb_build_object('add', jsonb_build_array(jsonb_build_object('id', public._id('m', 4), 'name', 'Mole', 'price', '500'))))) as mas \gset
select public.chk('5.5 neither her new prices nor more dishes move it', :'mas' = 'ok' and public._body('o4') ->> 'due' = '565.00', :'mas' || ' ' || (public._body('o4') ->> 'due'));
select public.chk('5.6 cancelled, none is said', public._say(:mari, 'x', :'ws', 2, jsonb_build_object('id', public._id('d', 20), 'fee', '5')) = 'TD036');
update servicio.feature_switch set is_on = false where name = 'domicilio';
select public.chk('5.7 switched off, the fee of an order already told is not lost',
  public._take(:mari, 'o5', :'ws', public._order(5, jsonb_build_object('delivery', jsonb_build_object('id', public._id('d', 5), 'fee', '12.50')))) = 'ok' and public._body('o5') ->> 'total' = '32.50');
update servicio.feature_switch set is_on = true where name = 'domicilio';

-- ---- 6. who may ----
select public.chk('6.1 not another kitchen, nor nobody', public._say(:tere, 'x', :'ws', 4, jsonb_build_object('id', public._id('d', 60), 'fee', '1')) = '42501'
  and not has_function_privilege('anon', 'public.set_order_delivery(uuid, uuid, jsonb, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.save_delivery(uuid, jsonb, uuid)', 'execute') and not has_function_privilege('anon', 'public.kitchen_delivery(uuid)', 'execute'));

-- ---- 7. it stays written ----
create function public._try(p_sql text) returns text language plpgsql as $$ begin execute p_sql; return 'ok'; exception when others then return sqlstate; end; $$;
select public.chk('7.1 no fee is edited nor deleted', public._try('update servicio.order_delivery set fee = 0') = '42501' and public._try('delete from servicio.order_delivery') = '42501');
select public._as(:mari, 'debe', format('select public.kitchen_orders_owed(%L)', :'ws'));
select public.chk('7.2 what all of them owe is what each one owes',
  public._body('debe') ->> 'owed' = (select sum(greatest(servicio.order_total(o) - servicio.order_paid(o), 0))::numeric(14,2)::text from servicio.kitchen_order o where o.workspace_id = :'ws')
  and public._body('debe') ->> 'to_return' = '50.00' and public._body('debe') ->> 'owed' = '637.50', public._body('debe') ->> 'owed');
-- ---- 8. in her numbers, apart ----
-- Order 1 has none, 2 is cancelled, 3 said again, 4 at 45, 5 at 12.50: whatever each says now, and nothing of an app's.
select public._as(:mari, 'num', format('select public.kitchen_sales_detail(%L, %L, %L)', :'ws', current_date - 2, current_date + 2));
select public.chk('8.1 what was asked for delivering, one cancelled or for nothing apart',
  public._body('num') #>> '{delivery,fees}' = (select sum(d.fee)::numeric(12,2)::text from servicio.kitchen_order o cross join lateral servicio.order_delivery_now(o) d where o.workspace_id = :'ws' and o.cancelled_at is null)
  and (public._body('num') #>> '{delivery,orders}')::integer = (select count(*) from servicio.kitchen_order o cross join lateral servicio.order_delivery_now(o) d where o.workspace_id = :'ws' and o.cancelled_at is null and d.fee > 0)
  and (public._body('num') #>> '{delivery,fees}')::numeric >= 57.50, public._body('num') ->> 'delivery');
select public._as(:tere, 'nada', format('select public.kitchen_sales_detail(%L, %L, %L)', :'casa', current_date - 2, current_date + 2));
select public.chk('8.2 with none, it says none', public._body('nada') -> 'delivery' = '{"orders": 0, "fees": "0.00"}');
-- A table freed: what it owed still says whose it was.
insert into servicio.table_area (workspace_id, id, location_id, name, position)
  select :'ws', public._id('z', 1), l.id, 'Salón', 1 from public.location l where l.workspace_id = :'ws' limit 1;
insert into servicio.dining_table (workspace_id, id, area_id, name, position)
  values (:'ws', public._id('m', 4), public._id('z', 1), '4', 1), (:'ws', public._id('m', 5), public._id('z', 1), '5', 2);
insert into servicio.sitting (workspace_id, id, location_id, tables, opened_at, freed_at, freed_with, by_user)
  select :'ws', public._id('s', 1), a.location_id, array[public._id('m', 5), public._id('m', 4)], now(), now(), public._id('x', 1), :mari from servicio.table_area a where a.workspace_id = :'ws';
update servicio.kitchen_order set sitting_id = public._id('s', 1) where workspace_id = :'ws' and id = public._id('o', 3);
select public.chk('9.1 an order says the names of its table once it is freed, and with none, none',
  (select servicio.order_answer(o) -> 'sitting_tables' from servicio.kitchen_order o where o.workspace_id = :'ws' and o.id = public._id('o', 3)) = '["4", "5"]'
  and public._body('o2') -> 'sitting_tables' = 'null');
-- ---- 10. each place its own ----
\set jefa '\'0152aaaa-0000-4000-8000-000000000005\''
insert into auth.users (id, email, raw_user_meta_data) values (:jefa, 'jefa.0152@example.mx', '{"full_name": "jefa 0152"}');
insert into public.location (id, workspace_id, name, created_at) select public._id('x', 2), :'ws', 'Sur 0152', now() + interval '1 second';
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :jefa, 'staff', 'jefa 0152');
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, public._id('x', 2), m.workspace_id from public.workspace_member m where m.workspace_id = :'ws' and m.user_id = :jefa;
insert into servicio.place_lead (workspace_id, member_id) select m.workspace_id, m.id from public.workspace_member m where m.workspace_id = :'ws' and m.user_id = :jefa;
update servicio.feature_switch set is_on = true where name in ('equipo', 'sucursales');
select public.chk('10.1 who runs one place says how that one charges, and neither says nor reads the other''s',
  public._save(:jefa, 'sur', :'ws', jsonb_build_object('location_id', public._id('x', 2), 'how', 'fijo', 'fee', '7')) = 'ok'
  and public._save(:jefa, 'x', :'ws', '{"how": "gratis"}') = '42501'
  and public._as(:jefa, 'lee', format('select public.kitchen_delivery(%L)', :'ws')) = 'ok'
  and jsonb_array_length(public._body('lee') -> 'places') = 1 and public._body('lee') #>> '{places,0,fee}' = '7.00', public._body('lee')::text);
select public.chk('10.2 an order is charged as its own place charges, and the first keeps its own',
  public._take(:mari, 'o7', :'ws', public._order(7, jsonb_build_object('location_id', public._id('x', 2), 'delivery', jsonb_build_object('id', public._id('d', 7))))) = 'ok'
  and public._body('o7') #>> '{delivery,fee}' = '7.00' and public._fee(:'ws', null, 1) = '99.00', public._body('o7') ->> 'delivery');
select public._as(:mari, 'num', format('select public.kitchen_sales_detail(p_workspace_id => %L, p_from => %L, p_to => %L, p_location_id => %L)', :'ws', current_date - 2, current_date + 2, public._id('x', 2)));
select public.chk('10.3 and is counted in that one''s numbers', public._body('num') -> 'delivery' = '{"orders": 1, "fees": "7.00"}', public._body('num') ->> 'delivery');
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Fonda 0152')) as borrada \gset
select public.chk('7.3 and goes with its kitchen', :'borrada' = 'ok' and not exists (select 1 from servicio.order_delivery) and not exists (select 1 from servicio.delivery_setting));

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
  if (select count(*) from public._verify) <> 40 then
    raise exception 'expected 40 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
