-- ============================================================================
-- 0148 — what the apartados take of the kitchen's supplies.
--
-- 1 the wall, and who reads which dish. 2 publishing says it, and is never stopped by it. 3 what an apartado takes, and what comes back.
-- 4 what was chosen. 5 orders and apartados together, a recipe changed, and what they left.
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
\set mari    '\'0148aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0148aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0148aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0148aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0148aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0148@example.mx', jsonb_build_object('full_name', n || ' 0148')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0148', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0148', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0148') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0148', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0148'), (:'ws', :otro, 'staff', 'Otro 0148');
-- Cook works at the first place; Otro at the second alone.
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, case when m.user_id = :cook then :'loc'::uuid else :'loc2'::uuid end, m.workspace_id
  from public.workspace_member m where m.workspace_id = :'ws' and m.user_id in (:cook, :otro);

-- Supply `p_n`, whole.
create function public._sup(p_n integer, p_name text, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('s', p_n), 'name', p_name, 'unit', null, 'by_quantity', false, 'away', false) || p_more
$$;
create function public._save(p_who uuid, p_as text, p_ws uuid, p_supplies jsonb, p_minimums jsonb default '[]')
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_supplies(%L, %L::jsonb)', p_ws, jsonb_build_object('supplies', p_supplies, 'minimums', p_minimums)))
$$;
create function public._read(p_who uuid, p_as text, p_ws uuid)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.kitchen_supplies(%L)', p_ws)) $$;
-- Mark `p_n` of supply `p_s`: tapped `p_ago` before it was sent, on a phone whose clock is `p_wrong` off.
create function public._mark(p_who uuid, p_as text, p_ws uuid, p_loc uuid, p_n integer, p_s integer, p_says jsonb, p_ago interval default '0', p_wrong interval default '0')
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.mark_supply(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('m', p_n), 'supply_id', public._id('s', p_s),
    'location_id', p_loc, 'at', now() + p_wrong - p_ago, 'sent', now() + p_wrong) || p_says))
$$;
create function public._hay(p_state text) returns jsonb language sql immutable as $$ select jsonb_build_object('kind', 'estado', 'state', p_state) $$;
create function public._son(p_quantity text, p_unit text default 'kg', p_kind text default 'conteo') returns jsonb language sql immutable as $$
  select jsonb_build_object('kind', p_kind, 'quantity', p_quantity, 'unit', p_unit) $$;
-- The state, the quantity, what it came to, whether it wants a count and what there was, of supply `p_s` at `p_loc` in the answer kept under `p_as`.
create function public._now(p_as text, p_s integer, p_loc uuid)
returns text language sql as $$
  select concat_ws(' ', coalesce(l ->> 'state', '-'), coalesce(l ->> 'quantity', '-'), coalesce(l ->> 'real', '-'), coalesce(l ->> 'needs_count', '-'), coalesce(l ->> 'before', '-'))
    from (select public._body(p_as) as b) x
    cross join lateral (select e from jsonb_array_elements(case when b ? 'supplies' then b -> 'supplies' else jsonb_build_array(b) end) e where e ->> 'id' = public._id('s', p_s)::text) s
    cross join lateral jsonb_array_elements(s.e -> 'places') l where l ->> 'location_id' = p_loc::text
$$;


create function public._recetas(p_who uuid, p_as text, p_ws uuid, p_recipes jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_recipes(%L, %L::jsonb)', p_ws, jsonb_build_object('recipes', p_recipes))) $$;
create function public._lleva(p_kind text, p_of uuid, p_supplies jsonb)
returns jsonb language sql immutable as $$ select jsonb_build_object('kind', p_kind, 'of', p_of, 'supplies', p_supplies) $$;
create function public._de(p_s integer, p_quantity text default null, p_unit text default null)
returns jsonb language sql immutable as $$ select jsonb_build_object('supply_id', public._id('s', p_s), 'quantity', p_quantity, 'unit', p_unit) $$;
-- Order `p_n`, taken `p_ago`: a line for each of p_lines, [dish, quantity, size or null, option or null], numbered p_n * 10 and on.
create function public._lineas(p_n integer, p_lines jsonb)
returns jsonb language sql immutable as $$
  select jsonb_agg(jsonb_build_object('id', public._id('l', p_n * 10 + n::integer - 1), 'name', 'Taco', 'price', '20', 'quantity', (e ->> 1)::integer, 'dish_id', public._id('d', (e ->> 0)::integer))
    || case when e ->> 2 is null then '{}'::jsonb else jsonb_build_object('size_id', public._id('z', (e ->> 2)::integer), 'size', 'Grande') end
    || case when e ->> 3 is null then '{}'::jsonb else jsonb_build_object('choices', jsonb_build_array(jsonb_build_object('option_id', public._id('o', (e ->> 3)::integer), 'group', 'Elige', 'name', 'Queso', 'extra_price', '0'))) end)
    from jsonb_array_elements(p_lines) with ordinality u (e, n) $$;
create function public._pide(p_who uuid, p_ws uuid, p_loc uuid, p_n integer, p_ago interval, p_lines jsonb)
returns text language sql as $$
  select public._as(p_who, 'pide', format('select public.take_order(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('p', p_n), 'location_id', p_loc, 'channel', 'mostrador', 'eat', 'aqui',
    'taken_at', now() - p_ago, 'lines', public._lineas(p_n, p_lines)))) $$;
create function public._pasa(p_who uuid, p_ws uuid, p_n integer, p_state text, p_ago interval)
returns text language sql as $$ select public._as(p_who, 'pasa', format('select public.set_order_state(%L, %L, %L, %L)', p_ws, public._id('p', p_n), p_state, now() - p_ago)) $$;
create function public._cambia(p_who uuid, p_ws uuid, p_n integer, p_change jsonb)
returns text language sql as $$ select public._as(p_who, 'cambia', format('select public.change_order(%L, %L, %L::jsonb)', p_ws, public._id('p', p_n), p_change)) $$;
-- quantity, what it came to, what was sold and what was wasted since the last count
create function public._hoy(p_who uuid, p_ws uuid, p_loc uuid, p_s integer)
returns text language plpgsql as $$
begin
  perform public._read(p_who, 'hoy', p_ws);
  return (select concat_ws(' ', coalesce(l ->> 'quantity', '-'), coalesce(l ->> 'real', '-'), coalesce(l ->> 'sold', '-'), coalesce(l ->> 'wasted', '-'))
            from jsonb_array_elements(public._body('hoy') -> 'supplies') s, jsonb_array_elements(s -> 'places') l
           where s ->> 'id' = public._id('s', p_s)::text and l ->> 'location_id' = p_loc::text);
end; $$;

update servicio.feature_switch set is_on = true where name in ('insumos', 'pedidos', 'platillos');
insert into servicio.menu_item (workspace_id, id, name, price) values (:'ws', public._id('d', 1), 'Taco', 20), (:'ws', public._id('d', 2), 'Agua', 15), (:'ws', public._id('d', 3), 'Sopa', 30), (:'casa', public._id('d', 9), 'Ajeno', 10);
insert into servicio.menu_item_size (workspace_id, id, item_id, name, price) values (:'ws', public._id('z', 1), public._id('d', 1), 'Grande', 30);
insert into servicio.menu_group (workspace_id, id, name) values (:'ws', public._id('g', 1), 'Elige');
insert into servicio.menu_option (workspace_id, id, group_id, name) values (:'ws', public._id('o', 1), public._id('g', 1), 'Con queso');
select public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(1, 'Masa', '{"unit": "kg", "by_quantity": true}'), public._sup(2, 'Queso', '{"unit": "kg", "by_quantity": true}'), public._sup(3, 'Sal'), public._sup(4, 'Crema', '{"unit": "l", "by_quantity": true}'))) as t0 \gset
update servicio.supply set quantity_since = now() - interval '25 days' where workspace_id = :'ws' and by_quantity;

\set ana  '\'0148aaaa-0000-4000-8000-000000000011\''
\set beto '\'0148aaaa-0000-4000-8000-000000000012\''
\set dani '\'0148aaaa-0000-4000-8000-000000000014\''
\set eva  '\'0148aaaa-0000-4000-8000-000000000015\''
\set caro '\'0148aaaa-0000-4000-8000-000000000013\''
insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0148@example.mx', jsonb_build_object('full_name', n || ' 0148') from (values (:ana, 'ana'), (:beto, 'beto'), (:caro, 'caro'), (:dani, 'dani'), (:eva, 'eva')) x (u, n);
select concat_ws(' ', public._as(:ana, 'x', 'select to_jsonb(public.give_my_yes())'), public._as(:beto, 'x', 'select to_jsonb(public.give_my_yes())'), public._as(:caro, 'x', 'select to_jsonb(public.give_my_yes())'), public._as(:dani, 'x', 'select to_jsonb(public.give_my_yes())'), public._as(:eva, 'x', 'select to_jsonb(public.give_my_yes())')) as si \gset
update servicio.feature_switch set is_on = true where name = 'guisados';
select date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00') as q0 \gset

-- Offer `p_n`: a taco of 3 for each of p_more, with what it says of itself over it.
create function public._oferta(p_who uuid, p_loc uuid, p_n integer, p_more jsonb, p_choices jsonb default null)
returns text language sql as $$
  select public._as(p_who, 'oferta', format(case when p_choices is null then 'select to_jsonb(public.publish_listing(%L, %L, %L::timestamptz, %L::timestamptz + interval ''4 hours'', %L::jsonb))'
      else 'select to_jsonb(public.publish_listing_choosing(%L, %L, %L::timestamptz, %L::timestamptz + interval ''4 hours'', %L::jsonb, null, %L::jsonb))' end,
    public._id('f', p_n), p_loc, date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00'), date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00'),
    (select jsonb_agg('{"name": "Taco del día", "unit_price": "30.00", "quantity": 9}'::jsonb || e order by n) from jsonb_array_elements(p_more) with ordinality u (e, n)), p_choices))
$$;
create function public._aparta(p_who uuid, p_n integer, p_offer integer, p_line integer, p_choice uuid default null)
returns text language sql as $$
  select public._as(p_who, 'aparta', format('select public.reserve_plate_choosing(%L, %L, %s, %L, ''efectivo'', null, %L)', public._id('r', p_n), public._id('f', p_offer), p_line,
    date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00'), p_choice))
$$;
create function public._dicho(p_dish integer, p_size integer default null) returns jsonb language sql immutable as $$
  select jsonb_build_object('dish_id', public._id('d', p_dish)) || case when p_size is null then '{}'::jsonb else jsonb_build_object('size_id', public._id('z', p_size)) end $$;
create function public._que(p_name text, p_offer integer) returns uuid language sql as $$
  select c.id from servicio.offer_choice c join public.listing_line l on l.id = c.listing_line_id where c.name = p_name and l.listing_id = public._id('f', p_offer) $$;

-- A taco takes 100 g of masa and 50 more if it is big; with cheese, 30 g of it; a soup, 50 g of masa. All counted an hour ago.
select concat_ws(' ', public._recetas(:mari, 'r', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 1), jsonb_build_array(public._de(1, '100', 'g'))), public._lleva('tamano', public._id('z', 1), jsonb_build_array(public._de(1, '50', 'g'))),
  public._lleva('opcion', public._id('o', 1), jsonb_build_array(public._de(2, '30', 'g'))), public._lleva('platillo', public._id('d', 3), jsonb_build_array(public._de(1, '50', 'g')))))) as recetas \gset
update servicio.recipe_line set from_at = now() - interval '10 days' where workspace_id = :'ws';
select concat_ws(' ', public._mark(:mari, 'x', :'ws', :'loc', 1, 1, public._son('10'), '1 hour'), public._mark(:mari, 'x', :'ws', :'loc', 2, 2, public._son('5'), '1 hour')) as cuenta \gset

-- ---- 1. the wall -------------------------------------------------------------------------------
select public.chk('1.1 no client role reads the table nor runs what is under it; who has not signed in does not ask',
  not has_table_privilege('authenticated', 'servicio.offer_dish', 'select') and not has_function_privilege('authenticated', 'servicio.offer_dishes_said(uuid, uuid, jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.offer_dishes(uuid)', 'execute') and has_function_privilege('authenticated', 'public.offer_dishes(uuid)', 'execute'));

-- ---- 2. publishing -----------------------------------------------------------------------------
select concat_ws(' ', public._oferta(:cook, :'loc', 1, jsonb_build_array(public._dicho(1), public._dicho(1, 1), '{}'::jsonb, public._dicho(3))), public._oferta(:cook, :'loc', 1, jsonb_build_array(public._dicho(3))),
  public._as(:cook, 'platos', format('select public.offer_dishes(%L)', :'ws')), public._as(:otro, 'lejos', format('select public.offer_dishes(%L)', :'ws')), public._as(:tere, 'x', format('select public.offer_dishes(%L)', :'ws')), public._as(:ana, 'x', format('select public.offer_dishes(%L)', :'ws'))) as t2 \gset
select public.chk('2.1 a helper publishes and says which each is; sent twice it is the first; read by who works at that place, and by nobody else', :'t2' = 'ok ok ok ok 42501 42501'
  and (select string_agg(concat(e ->> 'line_no', right(e ->> 'dish_id', 1), right(e ->> 'size_id', 1)), ' ') from jsonb_array_elements(public._body('platos')) e) = '11 211 43' and public._body('lejos') = '[]', :'t2' || public._body('platos')::text);
select public._oferta(:mari, :'loc', 2, jsonb_build_array(public._dicho(9), jsonb_build_object('dish_id', 'no'), jsonb_build_object('dish_id', 7, 'size_id', '{}'::jsonb), jsonb_build_object('dish_id', null), public._dicho(1) || '{"surprise": true}', public._dicho(3, 1))) as t22 \gset
select public.chk('2.2 ⚠️ it never stops a publication: another kitchen''s dish, no id, a surprise; a size that is not of that dish is left out, and said to be none it is kept so', :'t22' = 'ok'
  and (select string_agg(concat(l.line_no, right(d.dish_id::text, 1), right(d.size_id::text, 1)), ' ' order by l.line_no) from servicio.offer_dish d join public.listing_line l on l.id = d.listing_line_id where l.listing_id = public._id('f', 2)) = '4 63'
  and (select count(*) from public.listing_line where listing_id = public._id('f', 2)) = 6, :'t22');

-- ---- 3. what an apartado takes -----------------------------------------------------------------
select public.chk('3.1 publishing takes nothing', public._hoy(:mari, :'ws', :'loc', 1) = '10 10 0 0', public._hoy(:mari, :'ws', :'loc', 1));
select concat_ws(' ', public._aparta(:ana, 1, 1, 1), public._aparta(:beto, 2, 1, 2), public._aparta(:caro, 3, 1, 3)) as t32 \gset
select public.chk('3.2 set aside, each takes what its dish takes, and more if it is the big one; one that says nothing takes nothing: 100 + 150', :'t32' = 'ok ok ok'
  and public._hoy(:mari, :'ws', :'loc', 1) = '9.75 9.75 0.25 0', :'t32' || public._hoy(:mari, :'ws', :'loc', 1));
select public.chk('3.3 and nothing at the other place', public._hoy(:mari, :'ws', :'loc2', 1) = '- - - -', public._hoy(:mari, :'ws', :'loc2', 1));
select public._as(:ana, 'x', format('select to_jsonb(public.cancel_my_reservation(%L))', public._id('r', 1))) as t34 \gset
select public.chk('3.4 ⚠️ given back by the neighbour, it comes back', :'t34' = 'ok' and public._hoy(:mari, :'ws', :'loc', 1) = '9.85 9.85 0.15 0', :'t34' || public._hoy(:mari, :'ws', :'loc', 1));
update public.reservation set held_until = now() - interval '1 minute' where id = public._id('r', 2);
select public.chk('3.5 not collected in time, it can be sold to somebody else and is not taken', public._hoy(:mari, :'ws', :'loc', 1) = '10 10 0 0', public._hoy(:mari, :'ws', :'loc', 1));
select public._as(:cook, 'x', format('select to_jsonb(public.hand_over_reservation(%L))', public._id('r', 2))) as t36 \gset
select public.chk('3.6 ⚠️ and handed over late all the same, it is', :'t36' = 'ok' and public._hoy(:mari, :'ws', :'loc', 1) = '9.85 9.85 0.15 0', :'t36' || public._hoy(:mari, :'ws', :'loc', 1));

-- ---- 4. what was chosen ------------------------------------------------------------------------
select public._oferta(:mari, :'loc', 3, jsonb_build_array(public._dicho(1), '{}'::jsonb), jsonb_build_array(
  jsonb_build_object('line_no', 1, 'asks', 'Con qué', 'options', jsonb_build_array(jsonb_build_object('name', 'Queso', 'menu_option_id', public._id('o', 1)), jsonb_build_object('name', 'Nada'))),
  jsonb_build_object('line_no', 2, 'asks', 'Con qué', 'options', jsonb_build_array(jsonb_build_object('name', 'Con', 'menu_option_id', public._id('o', 1)))))) as t4 \gset
select concat_ws(' ', public._aparta(:ana, 4, 3, 1, public._que('Queso', 3)), public._aparta(:dani, 5, 3, 1, public._que('Nada', 3)), public._aparta(:beto, 6, 3, 2, public._que('Con', 3))) as t4b \gset
select public.chk('4.1 what was chosen takes its own, though the dish says nothing: 30 + 30 g, and two tacos more', :'t4' || :'t4b' = 'okok ok ok' and public._hoy(:mari, :'ws', :'loc', 2) = '4.94 4.94 0.06 0'
  and public._hoy(:mari, :'ws', :'loc', 1) = '9.65 9.65 0.35 0', concat_ws(' ', :'t4', :'t4b', public._hoy(:mari, :'ws', :'loc', 2), public._hoy(:mari, :'ws', :'loc', 1)));
delete from servicio.menu_option where workspace_id = :'ws' and id = public._id('o', 1);
delete from servicio.menu_item where workspace_id = :'ws' and id = public._id('d', 1);
select public.chk('4.2 ⚠️ off the menu since, what was set aside took what it took', public._hoy(:mari, :'ws', :'loc', 2) = '4.94 4.94 0.06 0' and public._hoy(:mari, :'ws', :'loc', 1) = '9.65 9.65 0.35 0', public._hoy(:mari, :'ws', :'loc', 2));

-- ---- 5. together -------------------------------------------------------------------------------
select concat_ws(' ', public._pide(:mari, :'ws', :'loc', 1, '30 minutes', '[[3, 4]]'), public._aparta(:eva, 7, 1, 4)) as t5 \gset
select public.chk('5.1 with an order it is one sum: 350 + 4 soups + 1 more', :'t5' = 'ok ok' and public._hoy(:mari, :'ws', :'loc', 1) = '9.4 9.4 0.6 0', :'t5' || public._hoy(:mari, :'ws', :'loc', 1));
update public.reservation set created_at = now() - interval '2 hours' where id = public._id('r', 7);
select public.chk('5.2 set aside before it was counted, the count had it already', public._hoy(:mari, :'ws', :'loc', 1) = '9.45 9.45 0.55 0', public._hoy(:mari, :'ws', :'loc', 1));
update public.reservation set created_at = now() - interval '20 minutes' where id = public._id('r', 7);
with fin as (update servicio.recipe_line set to_at = now() - interval '25 minutes' where workspace_id = :'ws' and target_id = public._id('d', 3) returning *)
insert into servicio.recipe_line (workspace_id, kind, target_id, supply_id, quantity, base_code, unit_code, from_at) select workspace_id, kind, target_id, supply_id, quantity * 2, base_code, unit_code, to_at from fin;
select public.chk('5.3 ⚠️ by the recipe there was when it was set aside: the four soups at 50 g, this one at 100', public._hoy(:mari, :'ws', :'loc', 1) = '9.35 9.35 0.65 0', public._hoy(:mari, :'ws', :'loc', 1));
update servicio.feature_switch set is_on = true where name = 'compras';
select concat_ws(' ', public._as(:cook, 'x', format('select to_jsonb(public.hand_over_reservation(%L))', public._id('r', 4))),
  public._as(:mari, 'x', format('select public.save_purchase(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('b', 1), 'location_id', :'loc', 'at', now() - interval '3 days', 'sent', now(), 'lines', jsonb_build_array(
    jsonb_build_object('id', public._id('c', 1), 'supply_id', public._id('s', 1), 'name', 'Masa', 'quantity', '10', 'unit', 'kg', 'paid', '200'),
    jsonb_build_object('id', public._id('c', 2), 'supply_id', public._id('s', 2), 'name', 'Queso', 'quantity', '5', 'unit', 'kg', 'paid', '500'))))),
  public._as(:mari, 'deja', format('select public.kitchen_margin(%L, %L, %L)', :'ws', (now() at time zone 'America/Tijuana')::date - 2, (now() at time zone 'America/Tijuana')::date)),
  public._as(:mari, 'otra', format('select public.kitchen_margin(%L, %L, %L, null, %L)', :'ws', (now() at time zone 'America/Tijuana')::date - 2, (now() at time zone 'America/Tijuana')::date, :'loc2'))) as t54m \gset
select string_agg(concat_ws(' ', e ->> 'quantity', e ->> 'sold', coalesce(e ->> 'cost', '-')), ' / ' order by e ->> 'sold', e ->> 'cost') as deja from jsonb_array_elements(public._body('deja') -> 'dishes') e \gset
select public.chk('5.4 ⚠️ what it left counts what was handed over, with its size and what was chosen, and not what is still set aside', :'t54m' = 'ok ok ok ok'
  and :'deja' = '1 30.00 3.00 / 1 30.00 5.00 / 4 80.00 4.00' and public._body('deja') ->> 'sold' = '140.00' and public._body('deja') -> 'known' = '{"cost": "12.00", "sold": "140.00"}', concat_ws(' | ', :'t54m', :'deja', public._body('deja') -> 'known'));
select public.chk('5.5 and nothing of it at the other place', public._body('otra') ->> 'sold' = '0.00', public._body('otra')::text);
update public.reservation set held_until = now() - interval '1 minute' where workspace_id = :'ws';
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0148')) as t54 \gset
select public.chk('5.6 with the business deleted, it goes', :'t54' = 'ok' and not exists (select 1 from servicio.offer_dish where workspace_id = :'ws'), :'t54');

select n, case when passed then 'ok' else 'FAIL' end as r, label, case when passed is not true then detail end as detail from public._verify order by n;

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 17 then
    raise exception 'expected 17 checks, % recorded — one was lost, not passed', (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
