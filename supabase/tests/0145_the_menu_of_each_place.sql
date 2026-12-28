-- ============================================================================
-- 0145 — the menu of each place.
--
-- 1 with nothing said of a place, all as before. 2 its own price. 3 what ran out at one. 4 what a neighbour reads. 5 who.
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
create function public._id(p_kind text, p_n integer)
returns uuid language sql immutable as $$
  select (lpad(to_hex(ascii(p_kind)), 8, '0') || '-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid
$$;
\set mari '\'0145aaaa-0000-4000-8000-000000000001\''
\set cook '\'0145aaaa-0000-4000-8000-000000000002\''
\set otra '\'0145aaaa-0000-4000-8000-000000000003\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0145@example.mx', jsonb_build_object('full_name', n || ' 0145') from (values (:mari, 'mari'), (:cook, 'cook'), (:otra, 'otra')) x (u, n);
update servicio.feature_switch set is_on = true where name <> 'equipo';
select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0145', p_kind => 'cocina') as ws \gset
select public._es(:otra);
select onboard_workspace(p_display_name => 'Fonda 0145', p_kind => 'cocina') as ws2 \gset
reset role;
update public.location set created_at = now() - interval '1 day' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
select id as ajeno from public.location where workspace_id = :'ws2' \gset
select public._id('x', 2) as loc2 \gset
-- ⚠️ THE KITCHEN IS WHERE IT IS MIDDAY NOW, as `0061`'s suite does it: what it runs out of is said minutes ago, and just
-- after midnight in Mexico City that was yesterday (2026-12-28, 00:09).
select ((12 - extract(hour from now() at time zone 'UTC')::int + 36) % 24) - 12 as off \gset
select case when :off >= 0 then 'Etc/GMT-' || :off else 'Etc/GMT+' || (- :off) end as zona \gset
update public.location set timezone = :'zona' where workspace_id in (:'ws', :'ws2');
select (now() at time zone servicio.kitchen_zone(:'ws'))::date as hoy \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :cook, 'staff', 'Cook 0145');

select public._as(:mari, 'x', format('select public.set_kitchen_features(%L, %L::jsonb)', :'ws', '{"menu":"on","pedidos":"on"}'));
select public._as(:mari, 'x', format('select public.save_dishes(%L, %L::jsonb)', :'ws', jsonb_build_object('categories', '[]'::jsonb,
  'groups', jsonb_build_array(jsonb_build_object('id', public._id('g', 1), 'name', 'Salsa', 'min_choices', 1, 'max_choices', 1, 'position', 0, 'options',
    jsonb_build_array(jsonb_build_object('id', public._id('p', 1), 'name', 'Verde', 'extra_price', '0'), jsonb_build_object('id', public._id('p', 2), 'name', 'Roja', 'extra_price', '0')))),
  'dishes', jsonb_build_array(
    jsonb_build_object('id', public._id('d', 1), 'name', 'Mole', 'price', '85.00', 'active', true, 'position', 0, 'sizes', '[]'::jsonb, 'groups', '[]'::jsonb),
    jsonb_build_object('id', public._id('d', 2), 'name', 'Agua', 'price', null, 'active', true, 'position', 1, 'groups', '[]'::jsonb, 'sizes',
      jsonb_build_array(jsonb_build_object('id', public._id('s', 1), 'name', 'Medio', 'price', '20.00'), jsonb_build_object('id', public._id('s', 2), 'name', 'Litro', 'price', '35.00'))),
    jsonb_build_object('id', public._id('d', 3), 'name', 'Tacos', 'price', '60.00', 'active', true, 'position', 2, 'sizes', '[]'::jsonb, 'groups', jsonb_build_array(public._id('g', 1))))))) as guardado \gset

-- As `p_who`: what `p_what` says it is out, `p_ago` ago, at `p_loc` or of the menu.
create function public._no(p_who uuid, p_ws uuid, p_what text, p_id uuid, p_out boolean, p_loc uuid, p_ago interval default '0')
returns text language sql as $$
  select public._as(p_who, 'no', format('select public.set_dish_out(p_workspace_id => %L, p_what => %L, p_id => %L, p_out => %L, p_at => %L, p_location_id => %L)', p_ws, p_what, p_id, p_out, now() - p_ago, p_loc)) $$;
create function public._precio(p_who uuid, p_ws uuid, p_loc uuid, p_what text, p_id uuid, p_price text)
returns text language sql as $$
  select public._as(p_who, 'precio', format('select public.save_place_prices(%L, %L::jsonb)', p_ws, jsonb_build_array(jsonb_build_object('location_id', p_loc, 'what', p_what, 'id', p_id, 'price', p_price)))) $$;
create function public._vende(p_who uuid, p_ws uuid, p_loc uuid, p_n integer, p_dish uuid, p_size uuid default null, p_option uuid default null)
returns text language sql as $$
  select public._as(p_who, 'vende', format('select public.take_order(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('o', p_n), 'location_id', p_loc, 'channel', 'web', 'eat', 'aqui',
    'lines', jsonb_build_array(jsonb_build_object('id', public._id('l', p_n), 'dish_id', p_dish, 'size_id', p_size, 'name', 'x', 'price', '20', 'choices',
      case when p_option is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('option_id', p_option, 'group', 'Salsa', 'name', 'Verde')) end))))) $$;
create function public._dice(p_ws uuid, p_loc uuid, p_id uuid)
returns jsonb language sql as $$ select e - 'location_id' - 'id' - 'what' from jsonb_array_elements(servicio.dishes_answer(p_ws) -> 'places') e where (e ->> 'location_id')::uuid = p_loc and (e ->> 'id')::uuid = p_id $$;
create function public._vecino(p_who uuid, p_ws uuid, p_id uuid)
returns jsonb language plpgsql as $$ begin
  perform public._as(p_who, 'vecino', format('select public.dishes_of(%L)', p_ws));
  return (select e from jsonb_array_elements(public._body('vecino') -> 'dishes') e where (e ->> 'id')::uuid = p_id);
end; $$;

-- ---- 1 ----
select public.chk('1.1 with nothing said of a place, none is said', servicio.dishes_answer(:'ws') -> 'places' = '[]', :'guardado');
select public.chk('1.2 what runs out, said as before, is of the menu, and nothing is written of the place',
  public._no(:cook, :'ws', 'platillo', public._id('d', 1), true, null, '60 min') = 'ok' and (public._body('no') ->> 'out_on')::date = :'hoy'
  and not exists (select 1 from servicio.place_menu) and public._vecino(:otra, :'ws', public._id('d', 1)) ->> 'out' = 'true', public._body('no')::text);
select public._no(:cook, :'ws', 'platillo', public._id('d', 1), false, null, '50 min');

select public._as(:mari, 'x', format('select public.save_place(%L, %L::jsonb)', :'ws', jsonb_build_object('id', :'loc2', 'name', 'Norte'))) as abre \gset
insert into public.member_location (member_id, location_id, workspace_id) select m.id, :'loc', m.workspace_id from public.workspace_member m where m.workspace_id = :'ws' and m.user_id = :cook;

-- ---- 2 ----
select public.chk('2.1 a price of its own, of a dish and of a size; the menu''s stays',
  public._precio(:mari, :'ws', :'loc2', 'platillo', public._id('d', 1), '95.00') || public._precio(:mari, :'ws', :'loc2', 'tamano', public._id('s', 1), '25.00') = 'okok'
  and public._dice(:'ws', :'loc2', public._id('d', 1)) = '{"price": "95.00", "out_on": null}' and public._dice(:'ws', :'loc2', public._id('s', 1)) ->> 'price' = '25.00'
  and public._dice(:'ws', :'loc', public._id('d', 1)) is null
  and (select price from servicio.menu_item where workspace_id = :'ws' and id = public._id('d', 1)) = 85, :'abre' || coalesce(public._body('precio')::text, ''));
select public._precio(:mari, :'ws', :'loc2', 'platillo', public._id('d', 1), '99.50') || public._precio(:mari, :'ws', :'loc2', 'tamano', public._id('s', 1), null) as r22 \gset
select public.chk('2.2 said again it changes, and null goes back to the menu''s and leaves nothing',
  :'r22' = 'okok'
  and public._dice(:'ws', :'loc2', public._id('d', 1)) ->> 'price' = '99.50' and (select count(*) from servicio.place_menu) = 1, (select count(*)::text from servicio.place_menu));
select public.chk('2.3 a save of the menu keeps it',
  public._as(:mari, 'x', format('select public.save_dishes(%L, %L::jsonb)', :'ws', jsonb_build_object('dishes', jsonb_build_array(
    jsonb_build_object('id', public._id('d', 1), 'seen', (select version from servicio.menu_item where workspace_id = :'ws' and id = public._id('d', 1)), 'name', 'Mole poblano', 'price', '88.00', 'active', true, 'position', 0, 'sizes', '[]'::jsonb, 'groups', '[]'::jsonb))))) = 'ok'
  and public._dice(:'ws', :'loc2', public._id('d', 1)) ->> 'price' = '99.50', '');
select concat_ws(' ', public._precio(:mari, :'ws', :'loc2', 'opcion', public._id('p', 1), '5'), public._precio(:mari, :'ws', :'loc2', 'platillo', public._id('d', 1), '0'),
  public._precio(:mari, :'ws', :'ajeno', 'platillo', public._id('d', 1), '5'), public._precio(:mari, :'ws', :'loc2', 'platillo', public._id('d', 99), '5')) as p24 \gset
select public.chk('2.4 an option, nothing, another''s place; and a dish no longer there is passed over', :'p24' = '22023 22023 42501 ok' and (select count(*) from servicio.place_menu) = 1, :'p24');

-- ---- 3 ----
select public.chk('3.1 out at one place, and only there',
  public._no(:cook, :'ws', 'platillo', public._id('d', 1), true, :'loc', '10 min') = 'ok' and (public._body('no') ->> 'out_on')::date = :'hoy'
  and servicio.out_at(:'ws', 'platillo', public._id('d', 1), :'loc2') is null
  and (select out_on from servicio.menu_item where workspace_id = :'ws' and id = public._id('d', 1)) is null, public._body('no')::text);
select concat_ws(' ', public._vende(:mari, :'ws', :'loc', 1, public._id('d', 1)), public._vende(:mari, :'ws', :'loc2', 2, public._id('d', 1))) as v32 \gset
select public.chk('3.2 an order at that place is told so, at the other it is taken', :'v32' = 'TD035 ok', :'v32');
select public.chk('3.3 a tap that arrives late does not undo a later one', public._no(:cook, :'ws', 'platillo', public._id('d', 1), false, :'loc', '20 min') = 'ok' and (public._body('no') ->> 'out_on')::date = :'hoy', public._body('no')::text);
select public._no(:cook, :'ws', 'platillo', public._id('d', 1), false, null, '5 min') as r34 \gset
select public.chk('3.4 ⚠️ a build older than this says there is again, of the whole menu and later: it is so everywhere',
  :'r34' = 'ok' and servicio.out_at(:'ws', 'platillo', public._id('d', 1), :'loc') is null, '');
select public._no(:cook, :'ws', 'platillo', public._id('d', 1), true, null, '4 min') || public._no(:mari, :'ws', 'platillo', public._id('d', 1), false, :'loc2', '3 min') as r35 \gset
select public.chk('3.5 and out of the whole menu, a place says later that there is',
  :'r35' = 'okok'
  and servicio.out_at(:'ws', 'platillo', public._id('d', 1), :'loc') = :'hoy' and servicio.out_at(:'ws', 'platillo', public._id('d', 1), :'loc2') is null
  and public._dice(:'ws', :'loc2', public._id('d', 1)) = '{"price": "99.50", "out_on": null}', '');
select concat_ws(' ', public._no(:cook, :'ws', 'tamano', public._id('s', 1), true, :'loc'), public._vende(:mari, :'ws', :'loc', 3, public._id('d', 2), public._id('s', 1)), public._vende(:mari, :'ws', :'loc2', 4, public._id('d', 2), public._id('s', 1)),
  public._no(:cook, :'ws', 'opcion', public._id('p', 1), true, :'loc'), public._vende(:mari, :'ws', :'loc', 5, public._id('d', 3), null, public._id('p', 1)), public._vende(:mari, :'ws', :'loc2', 6, public._id('d', 3), null, public._id('p', 1))) as v36 \gset
select public.chk('3.6 and a size, and an option', :'v36' = 'ok TD035 ok ok TD035 ok', :'v36');
select public._no(:cook, :'ws', 'opcion', public._id('p', 2), true, :'loc') as r37 \gset
select public.chk('3.7 every option of what must be chosen gone there: the dish is out there, not at the other',
  :'r37' = 'ok' and servicio.dish_out_at(:'ws', public._id('d', 3), :'hoy', :'loc') and not servicio.dish_out_at(:'ws', public._id('d', 3), :'hoy', :'loc2'), '');

-- ---- 4 ----
select public.chk('4.1 a neighbour reads the menu''s own price, and what one place has is not out',
  public._vecino(:otra, :'ws', public._id('d', 1)) ->> 'price' = '88.00' and public._vecino(:otra, :'ws', public._id('d', 1)) ->> 'out' = 'false'
  and public._vecino(:otra, :'ws', public._id('d', 3)) ->> 'out' = 'false', public._vecino(:otra, :'ws', public._id('d', 1))::text);
select public._no(:mari, :'ws', 'platillo', public._id('d', 1), true, :'loc2', '2 min'), public._no(:mari, :'ws', 'tamano', public._id('s', 1), true, :'loc2');
select public.chk('4.2 out at every one it is out; and a size', public._vecino(:otra, :'ws', public._id('d', 1)) ->> 'out' = 'true'
  and (select e ->> 'out' from jsonb_array_elements(public._vecino(:otra, :'ws', public._id('d', 2)) -> 'sizes') e where e ->> 'name' = 'Medio') = 'true', '');
select public._no(:mari, :'ws', 'platillo', public._id('d', 1), false, :'loc2', '1 min');
insert into servicio.place_closed (workspace_id, location_id, by_user) values (:'ws', :'loc2', :mari);
select public.chk('4.3 a closed place does not count', public._vecino(:otra, :'ws', public._id('d', 1)) ->> 'out' = 'true', '');
select public.chk('4.4 and her places are not said to a neighbour', not (public._body('vecino') ? 'places') and public._body('vecino')::text !~ '99.50', '');
delete from servicio.place_closed where location_id = :'loc2';

-- An offer made at the place with a price of its own (99.50 there, 88 on the menu): what she is charged is what she saw.
select date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00') as q0 \gset
select concat_ws(' ', public._as(:otra, 'si', 'select to_jsonb(public.give_my_yes())'),
  public._as(:mari, 'oferta', format('select to_jsonb(public.publish_listing(%L, %L, %L, %L::timestamptz + interval ''4 hours'', %L::jsonb))', public._id('k', 1), :'loc2', :'q0', :'q0',
    '[{"name": "Mole poblano", "unit_price": "70.00", "quantity": 3}]')),
  public._as(:otra, 'aparta', format('select public.reserve_plate(%L, %L, 1, %L, ''efectivo'')', public._id('r', 1), public._id('k', 1), :'q0')),
  public._precio(:mari, :'ws', :'loc2', 'platillo', public._id('d', 1), '120.00')) as r45 \gset
select public.chk('4.5 ⚠️⚠️ a reservation at that place is charged what the offer said, whatever its own price is or becomes',
  :'r45' = 'ok ok ok ok' and servicio.apartado_total(public._id('r', 1)) = 70, concat_ws(' ', :'r45', servicio.apartado_total(public._id('r', 1))));

insert into servicio.place_left (workspace_id, user_id, location_id, left_at) values (:'ws', :cook, :'loc2', now() - interval '8 days');
select public._as(:cook, 'x', format('select to_jsonb(public.hand_over_reservation(%L))', public._id('r', 1))) as h1 \gset
update servicio.place_left set left_at = now() - interval '1 day' where user_id = :cook;
select public._as(:cook, 'x', format('select to_jsonb(public.hand_over_reservation(%L))', public._id('r', 1))) as h2 \gset
select public.chk('4.6 handed over with no signal by who was moved to another place since, it is written, for a week', :'h1' = '42501' and :'h2' = 'ok'
  and (select handed_over_by from public.reservation where id = public._id('r', 1)) = :cook, :'h1' || :'h2');
delete from servicio.place_left;

-- ---- 5 ----
select concat_ws(' ', public._precio(:cook, :'ws', :'loc', 'platillo', public._id('d', 1), '1'), public._precio(:otra, :'ws', :'loc', 'platillo', public._id('d', 1), '1'), public._no(:otra, :'ws', 'platillo', public._id('d', 1), true, :'loc')) as q51 \gset
select public.chk('5.1 whoever helps does not put a price; nobody of another kitchen anything', :'q51' = '42501 42501 42501', :'q51');
select public.chk('5.2 nor does she say what ran out where she does not work: answered, and nothing written',
  public._no(:cook, :'ws', 'platillo', public._id('d', 2), true, :'loc2') = 'ok' and public._body('no') ->> 'found' = 'false' and servicio.out_at(:'ws', 'platillo', public._id('d', 2), :'loc2') is null, public._body('no')::text);
select public._as(:cook, 'carta', format('select public.kitchen_dishes(%L)', :'ws')) as q521 \gset
select public.chk('5.2b ⚠️ who helps at one is told nothing of what another says', :'q521' = 'ok' and jsonb_array_length(public._body('carta') -> 'places') > 0 and public._body('carta')::text !~ '120.00'
  and not exists (select 1 from jsonb_array_elements(public._body('carta') -> 'places') e where e ->> 'location_id' <> :'loc'), public._body('carta') ->> 'places');
select set_config('wera.announced', '', true) \gset _
select public._no(:cook, :'ws', 'platillo', public._id('d', 2), true, :'loc') as q522 \gset
select public.chk('5.2c said at a place, every other device of the kitchen reads the menu again', :'q522' = 'ok' and current_setting('wera.announced', true) like '%menu%', current_setting('wera.announced', true));
update servicio.feature_switch set is_on = false where name = 'sucursales';
select public._no(:cook, :'ws', 'platillo', public._id('d', 1), false, :'loc') as r53 \gset
select public.chk('5.3 switched off no price is put, and what there is is still said', public._precio(:mari, :'ws', :'loc2', 'platillo', public._id('d', 1), '1') = 'TD024'
  and :'r53' = 'ok', '');
select public._as(:mari, 'x', format('select public.save_dishes(%L, %L::jsonb)', :'ws', jsonb_build_object('remove', jsonb_build_object('dishes', jsonb_build_array(public._id('d', 1)))))) as r54 \gset
select public.chk('5.4 a dish taken off takes what its places said', :'r54' = 'ok'
  and not exists (select 1 from servicio.place_menu where item_id = public._id('d', 1)), '');

select n, case when passed then 'ok' else 'FAIL' end as r, label, case when passed is not true then detail end as detail from public._verify order by n;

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
