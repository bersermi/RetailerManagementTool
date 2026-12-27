-- ============================================================================
-- 0136 — the kitchen's screen.
--
-- Section 1 the wall, and off. 2 the stations. 3 made, line by line. 4 with the list of orders.
--
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK: `now()` stands still, so the moments are given.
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
\set mari    '\'0136aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0136aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0136aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0136aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0136aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0136@example.mx', jsonb_build_object('full_name', n || ' 0136')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);
select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0136', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Otra 0136', p_kind => 'cocina') as otra \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0136') as ws_t \gset
reset role;
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name) values (:'ws', 'Sucursal 0136') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0136'), (:'ws', :otro, 'staff', 'Otro 0136');
-- Cook works at the first place; Otro at the second alone.
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, case when m.user_id = :cook then :'loc'::uuid else :'loc2'::uuid end, m.workspace_id
  from public.workspace_member m where m.workspace_id = :'ws' and m.user_id in (:cook, :otro);
insert into servicio.menu_category (workspace_id, id, name) values (:'ws', public._id('c', 1), 'Comida'), (:'ws', public._id('c', 2), 'Bebidas'), (:'ws', public._id('c', 3), 'Postres');
insert into servicio.menu_item (workspace_id, id, category_id, name, price) values
  (:'ws', public._id('d', 1), public._id('c', 1), 'Mole', 90), (:'ws', public._id('d', 2), public._id('c', 2), 'Agua', 25), (:'ws', public._id('d', 3), public._id('c', 3), 'Flan', 35);

create function public._z(p timestamptz) returns text language sql stable as $$ select to_char(p at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') $$;
-- An order of the lines given, by their numbers; taken `p_ago` ago.
create function public._order(p_n integer, p_lines integer[], p_ago interval default '20 minutes')
returns jsonb language sql stable as $$
  select jsonb_build_object('id', public._id('o', p_n), 'location_id', (select id from public.location where name <> 'Sucursal 0136' and workspace_id = (select workspace_id from public.workspace_member where display_name = 'Cook 0136')),
           'channel', 'mostrador', 'eat', 'aqui', 'taken_at', public._z(now() - p_ago),
           'lines', (select jsonb_agg(jsonb_build_object('id', public._id('l', l), 'name', 'Platillo ' || l, 'price', '50') order by n) from unnest(p_lines) with ordinality u (l, n)))
$$;
create function public._mark(p_who uuid, p_n integer, p_lines integer[], p_made boolean, p_ago interval default '0')
returns text language sql as $$
  select public._as(p_who, 'm', format('select public.mark_lines(%L, %L, %L::jsonb, null)', (select workspace_id from public.workspace_member where display_name = 'Cook 0136'), public._id('o', p_n),
    jsonb_build_object('lines', (select jsonb_agg(public._id('l', l)) from unnest(p_lines) l), 'made', p_made, 'at', public._z(now() - p_ago))))
$$;
-- How order `p_n` reads now on the kitchen's screen: its state, and its lines made (x), to make (-) or cancelled (c).
create function public._now(p_n integer)
returns text language plpgsql as $$
declare v jsonb;
begin
  perform public._as((select user_id from public.workspace_member where display_name = 'Cook 0136'), 'now',
    format('select public.kitchen_tickets(%L)', (select workspace_id from public.workspace_member where display_name = 'Cook 0136')));
  select e into v from jsonb_array_elements(public._body('now') -> 'tickets') e where e ->> 'id' = public._id('o', p_n)::text;
  return (v ->> 'state') || ' ' || (select string_agg(case when l ->> 'cancelled_at' is not null then 'c' when l ->> 'made_at' is not null then 'x' else '-' end, '' order by n)
                                      from jsonb_array_elements(v -> 'lines') with ordinality u (l, n));
end;
$$;
create function public._take(p_order jsonb)
returns text language sql as $$
  select public._as((select user_id from public.workspace_member where display_name = 'Cook 0136'), 't',
    format('select public.take_order(%L, %L::jsonb)', (select workspace_id from public.workspace_member where display_name = 'Cook 0136'), p_order))
$$;
create function public._change(p_n integer, p_change jsonb)
returns text language sql as $$
  select public._as((select user_id from public.workspace_member where display_name = 'Cook 0136'), 'c',
    format('select public.change_order(%L, %L, %L::jsonb)', (select workspace_id from public.workspace_member where display_name = 'Cook 0136'), public._id('o', p_n), p_change))
$$;
create function public._state(p_n integer, p_state text)
returns text language sql as $$
  select public._as((select user_id from public.workspace_member where display_name = 'Cook 0136'), 's',
    format('select public.set_order_state(%L, %L, %L, null)', (select workspace_id from public.workspace_member where display_name = 'Cook 0136'), public._id('o', p_n), p_state))
$$;
create function public._line(p_n integer, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('l', p_n), 'name', 'Platillo ' || p_n, 'price', '50') || p_more
$$;
create function public._stations(p_who uuid, p_ws uuid, p_what jsonb)
returns text language sql as $$
  select public._as(p_who, 'e', format('select public.save_stations(%L, %L::jsonb, null)', p_ws, p_what))
$$;
create function public._station(p_n integer, p_name text, p_cats uuid[] default '{}')
returns jsonb language sql immutable as $$ select jsonb_build_object('id', public._id('e', p_n), 'name', p_name, 'categories', to_jsonb(p_cats)) $$;

-- 1. The wall, and off
select public.chk('1.1 the signed-in alone call the three, and nobody the rest',
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
     from unnest(array['public.kitchen_tickets(uuid)', 'public.mark_lines(uuid, uuid, jsonb, uuid)', 'public.save_stations(uuid, jsonb, uuid)']) f)
  and not (select bool_or(has_function_privilege(r, f, 'execute')) from unnest(array['anon', 'authenticated']) r,
     unnest(array['servicio.stations_said(uuid)', 'servicio.ticket_said(servicio.kitchen_order)', 'servicio.line_made_at(servicio.kitchen_order_line, servicio.kitchen_order)',
                  'servicio.order_follows_its_lines()', 'servicio.keep_what_was_made()']) f)
  and not exists (select 1 from information_schema.role_table_grants g where g.table_schema = 'servicio'
                     and g.table_name in ('kitchen_station', 'station_category') and g.grantee in ('anon', 'authenticated', 'PUBLIC')));
update servicio.feature_switch set is_on = name in ('pedidos', 'menu');
select public.chk('1.2 off: no stations are kept, a kitchen cannot choose it, and its screen says it is not offered',
  public._stations(:mari, :'ws', jsonb_build_array(public._station(1, 'Cocina'))) = 'TD024'
  and public._as(:mari, 'f', format('select public.set_kitchen_features(%L, ''{"pedidos":"on","comandas":"on"}'')', :'ws')) = 'TD024'
  and public._as(:cook, 'k', format('select public.kitchen_tickets(%L)', :'ws')) = 'ok' and public._body('k') ->> 'offered' = 'false');
select public._as(:mari, 'f', format('select public.set_kitchen_features(%L, ''{"pedidos":"on"}'')', :'ws'));
-- A kitchen with no screen, first: nothing of how it works changes.
select public._take(public._order(1, array[1, 2]));
select public._state(1, 'listo');
select public._change(1, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 1), 'replaced_by', public._id('l', 3))), 'add', jsonb_build_array(public._line(3))));
select public.chk('1.3 with no screen, one changed for another leaves a ready order ready, as before', public._body('c') ->> 'state' = 'listo' and public._now(1) like 'listo %', public._now(1));
update servicio.feature_switch set is_on = true where name = 'comandas';
select public.chk('1.4 it needs the orders',
  public._as(:tere, 'f', format('select public.set_kitchen_features(%L, ''{"comandas":"on"}'')', :'otra')) = '22023'
  and public._as(:mari, 'f', format('select public.set_kitchen_features(%L, ''{"comandas":"on"}'')', :'ws')) = 'ok');

-- 2. The stations
select public.chk('2.1 whoever runs the kitchen puts them; not a helper, another kitchen nor a shop',
  public._stations(:mari, :'ws', jsonb_build_array(public._station(1, 'Cocina', array[public._id('c', 1)]), public._station(2, 'Barra', array[public._id('c', 2)]))) = 'ok'
  and jsonb_array_length(public._body('e') -> 'stations') = 2
  and public._stations(:cook, :'ws', '[]') = '42501' and public._stations(:tere, :'ws', '[]') = '42501' and public._stations(:tendera, :'ws_t', '[]') in ('42501', 'TD013'));
select public.chk('2.2 one name twice, one category at two, or a key unknown is refused, and nothing changes',
  public._stations(:mari, :'ws', jsonb_build_array(public._station(1, 'Cocina'), public._station(2, 'cocina'))) = '22023'
  and public._stations(:mari, :'ws', jsonb_build_array(public._station(1, 'A', array[public._id('c', 1)]), public._station(2, 'B', array[public._id('c', 1)]))) = '22023'
  and public._stations(:mari, :'ws', jsonb_build_array(public._station(1, 'A') || '{"color":"rojo"}')) = '22023');
select public.chk('2.2b what was refused left her stations as they were', (select count(*) from servicio.station_category where workspace_id = :'ws') = 2);
select public._take(jsonb_set(public._order(2, array[21, 22, 23, 24]), '{lines}', jsonb_build_array(
  public._line(21, jsonb_build_object('dish_id', public._id('d', 1), 'note', 'sin cebolla')), public._line(22, jsonb_build_object('dish_id', public._id('d', 2))),
  public._line(23, jsonb_build_object('dish_id', public._id('d', 3))), public._line(24))));
select public._as(:cook, 'k', format('select public.kitchen_tickets(%L)', :'ws'));
select public.chk('2.3 each line says its station, and none when its category has none or it is not on the menu',
  (select string_agg(coalesce(l ->> 'station_id', 'ninguna'), ',' order by n) from jsonb_array_elements(public._body('k') -> 'tickets') t, jsonb_array_elements(t -> 'lines') with ordinality u (l, n)
    where t ->> 'id' = public._id('o', 2)::text) = public._id('e', 1) || ',' || public._id('e', 2) || ',ninguna,ninguna');
select public.chk('2.4 the kitchen is told no price and no total', public._body('k')::text !~ '"(price|total|subtotal|due|paid|unit_price|extra_price|amount)"' and public._body('k')::text like '%sin cebolla%');
select public.chk('2.5 a category taken off meanwhile is passed over, and her stations are saved',
  public._stations(:mari, :'ws', jsonb_build_array(public._station(1, 'Cocina', array[public._id('c', 1), public._id('c', 9)]))) = 'ok'
  and jsonb_array_length(public._body('e') -> 'stations') = 1 and jsonb_array_length(public._body('e') #> '{stations,0,categories}') = 1);

-- 3. Made, line by line
select public._take(public._order(3, array[31, 32]));
select public.chk('3.1 one made: the order is in the making', public._mark(:cook, 3, array[31], true, '9 minutes') = 'ok' and public._now(3) = 'preparando x-', public._now(3));
select public._mark(:cook, 3, array[32], true, '8 minutes');
select public.chk('3.2 the last one made: it is ready for whoever serves', public._now(3) = 'listo xx'
  and (select ready_at = now() - interval '8 minutes' from servicio.kitchen_order where id = public._id('o', 3)), public._now(3));
select public.chk('3.3 one put back: in the making again, that one alone', public._mark(:cook, 3, array[31], false, '7 minutes') = 'ok' and public._now(3) = 'preparando -x', public._now(3));
select public.chk('3.4 an older tap arriving late changes nothing', public._mark(:cook, 3, array[31], true, '9 minutes') = 'ok' and public._now(3) = 'preparando -x', public._now(3));
select public.chk('3.5 the whole order in one tap', public._mark(:cook, 3, null, true, '6 minutes') = 'ok' and public._now(3) = 'listo xx', public._now(3));
select public._take(public._order(4, array[41, 42]));
select public._mark(:cook, 4, array[42], true, '5 minutes');
select public.chk('3.6 two stations with no signal: the earlier tap arrives last, and the order is ready all the same',
  public._mark(:cook, 4, array[41], true, '7 minutes') = 'ok' and public._now(4) = 'listo xx', public._now(4));
select public.chk('3.7 the same mark sent again answers the same', public._mark(:cook, 4, array[41], true, '7 minutes') = 'ok' and public._now(4) = 'listo xx', public._now(4));
select public.chk('3.8 not of another place, nor of another kitchen; and not with nonsense',
  public._mark(:otro, 4, null, false) = '42501' and public._mark(:tere, 4, null, false) = '42501'
  and public._as(:cook, 'm', format('select public.mark_lines(%L, %L, ''{"made":"si"}'')', :'ws', public._id('o', 4))) = '22023'
  and public._as(:cook, 'm', format('select public.mark_lines(%L, %L, ''{"made":true,"at":"ayer"}'')', :'ws', public._id('o', 4))) = '22023');
select public._as(:otro, 'k', format('select public.kitchen_tickets(%L)', :'ws'));
select public.chk('3.9 whoever works at the other place sees none of these; another kitchen is refused',
  jsonb_array_length(public._body('k') -> 'tickets') = 0 and public._as(:tere, 'k', format('select public.kitchen_tickets(%L)', :'ws')) = '42501');

-- 4. With the list of orders
select public._take(public._order(5, array[51, 52]));
select public._state(5, 'listo');
select public.chk('4.1 said ready whole, every line is made', public._now(5) = 'listo xx', public._now(5));
select public.chk('4.2 one put back from there leaves the other made', public._mark(:cook, 5, array[51], false) = 'ok' and public._now(5) = 'preparando -x', public._now(5));
select public._take(public._order(6, array[61, 62]));
select public._state(6, 'listo');
-- Said ready a while ago.
update servicio.kitchen_order set ready_at = now() - interval '5 minutes', state_tap_at = now() - interval '5 minutes' where id = public._id('o', 6);
select public._change(6, jsonb_build_object('add', jsonb_build_array(public._line(63))));
select public.chk('4.3 what is added to a ready order is asked for, and it alone', public._now(6) = 'preparando xx-', public._now(6));
select public._change(6, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 63), 'reason', 'Ya no quiso'))));
select public.chk('4.4 cancelled, there is nothing to make and it is ready again', public._now(6) = 'listo xxc', public._now(6));
select public._state(6, 'entregado');
update servicio.kitchen_order set delivered_at = now() - interval '1 minute' where id = public._id('o', 6);
select public._change(6, jsonb_build_object('add', jsonb_build_array(public._line(64))));
select public.chk('4.5 so is what is added to one already handed over', public._now(6) = 'preparando xxc-', public._now(6));
select public._take(public._order(7, array[71, 72]));
select public._mark(:cook, 7, null, true, '5 minutes');
select public._change(7, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 71), 'replaced_by', public._id('l', 73))),
  'add', jsonb_build_array(public._line(73, '{"name":"Platillo 71","price":"45"}'))));
select public.chk('4.6 a price put right cooks nothing again', public._now(7) = 'listo cxx' or public._now(7) = 'listo xcx' or public._now(7) = 'listo xxc', public._now(7));
select public._change(7, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 72), 'replaced_by', public._id('l', 74))),
  'add', jsonb_build_array(public._line(74, '{"name":"Platillo 72","quantity":2}'))));
select public.chk('4.7 one more of it, or another dish, does', public._now(7) like 'preparando %-%', public._now(7));
select public._take(public._order(8, array[81]));
select public._as(:cook, 'x', format('select public.cancel_order(%L, %L, %L, null)', :'ws', public._id('o', 8), 'Ya no vino'));
select public._as(:cook, 'k', format('select public.kitchen_tickets(%L)', :'ws'));
select public.chk('4.8 a cancelled one is still told, with why, and marking it changes nothing',
  public._mark(:cook, 8, null, true) = 'ok' and public._now(8) like 'cancelado %'
  and exists (select 1 from jsonb_array_elements(public._body('k') -> 'tickets') t where t ->> 'cancel_reason' = 'Ya no vino'), public._now(8));
update servicio.kitchen_order set ready_at = now() - interval '3 hours', delivered_at = now() where id = public._id('o', 3);
select public.chk('4.9 one made three hours ago and handed over is told no more', public._now(3) is null);
select public.chk('4.10 her stations go, and the orders stay', public._stations(:mari, :'ws', '[]') = 'ok' and jsonb_array_length(public._body('e') -> 'stations') = 0
  and (select count(*) from servicio.kitchen_order where workspace_id = :'ws') = 8);

-- A device whose clock runs behind, and one that was away while the whole order was tapped.
select public._take(public._order(9, array[91]));
select public._change(9, jsonb_build_object('add', jsonb_build_array(public._line(92))));
select public.chk('5.1 ⚠️ one tapped by name is made, though that clock says it was not there yet', public._mark(:cook, 9, array[92], true, '3 minutes') = 'ok' and public._now(9) = 'preparando -x', public._now(9));
select public._take(public._order(10, array[101]));
select public._change(10, jsonb_build_object('add', jsonb_build_array(public._line(102))));
select public.chk('5.2 all of them at once is those there by then', public._mark(:cook, 10, null, true, '3 minutes') = 'ok' and public._now(10) = 'preparando x-', public._now(10));
select public._take(public._order(11, array[111, 112]));
select public._state(11, 'preparando');
select public.chk('5.3 ⚠️ all its dishes made before the order was tapped whole, and told after: it is ready', public._mark(:cook, 11, array[111, 112], true, '5 minutes') = 'ok' and public._now(11) = 'listo xx', public._now(11));

-- ---- turning one tool on never changes another ------------------------------------------
-- Every one Wera has, with the rest off (but `pedidos`, which `mesas` and `comandas` need), and then with the rest on.
create function public._solo_uno(p_ws uuid) returns text language plpgsql security definer as $$
declare
  v_all  text[] := array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas'];
  v_f    text;
  v_rest text;
  v_was  jsonb;
  v_is   jsonb;
  v_bad  text := '';
begin
  update servicio.feature_switch set is_on = true where name = any(v_all);
  foreach v_rest in array array['off', 'on'] loop
    foreach v_f in array v_all loop
      perform public.set_kitchen_features(p_ws, (select jsonb_object_agg(x, case when x = v_f then 'off' when x = 'pedidos' then 'on' else v_rest end)
                                                   from unnest(v_all) x where not (v_f = 'pedidos' and x in ('mesas', 'comandas'))) || case when v_f = 'pedidos' then '{"mesas": "off", "comandas": "off"}'::jsonb else '{}'::jsonb end);
      select jsonb_object_agg(f.feature, f.state) into v_was from servicio.kitchen_feature f where f.workspace_id = p_ws;
      perform public.set_kitchen_features(p_ws, jsonb_build_object(v_f, 'on'));
      select jsonb_object_agg(f.feature, f.state) into v_is from servicio.kitchen_feature f where f.workspace_id = p_ws;
      if v_was ->> v_f <> 'off' or v_is is distinct from v_was || jsonb_build_object(v_f, 'on') or (select count(*) from jsonb_object_keys(v_is)) <> 9 then
        v_bad := v_bad || v_f || ' with the rest ' || v_rest || '; ';
      end if;
    end loop;
  end loop;
  return v_bad;
end;
$$;
select public._as(:mari, 'solo', format('select to_jsonb(public._solo_uno(%L))', :'ws')) as solo \gset
select public.chk('8.1 ⚠️ each tool turned on changes only itself, with the rest off and with the rest on', :'solo' = 'ok' and public._body('solo') = '""', :'solo' || coalesce(public._body('solo')::text, ''));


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
  if (select count(*) from public._verify) <> 33 then
    raise exception 'expected 33 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
