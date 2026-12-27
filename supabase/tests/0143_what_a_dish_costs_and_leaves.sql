-- ============================================================================
-- 0143 — what a dish costs, and what it leaves.
--
-- 1 the wall and the switch. 2 the prices. 3 the days. 4 a purchase taken back, and a recipe of now.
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
\set mari    '\'0143aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0143aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0143aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0143aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0143aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0143@example.mx', jsonb_build_object('full_name', n || ' 0143')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0143', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0143', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0143') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0143', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0143'), (:'ws', :otro, 'staff', 'Otro 0143');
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

-- Waste `p_n`: of supply `p_s`, or what `p_more` says.
create function public._tira(p_who uuid, p_as text, p_ws uuid, p_loc uuid, p_n integer, p_s integer, p_more jsonb default '{}', p_ago interval default '0', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_waste(%L, %L::jsonb, %L)', p_ws,
    jsonb_build_object('id', public._id('w', p_n), 'location_id', p_loc, 'name', 'Algo', 'reason', 'sobro', 'at', now() - p_ago, 'sent', now())
      || case when p_s is null then '{}'::jsonb else jsonb_build_object('supply_id', public._id('s', p_s)) end || p_more, p_turn))
$$;
create function public._lee(p_who uuid, p_as text, p_ws uuid, p_turn uuid default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.kitchen_waste(%L, null, %L)', p_ws, p_turn)) $$;
create function public._quita(p_who uuid, p_as text, p_ws uuid, p_n integer, p_turn uuid default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.cancel_waste(%L, %L, %L)', p_ws, public._id('w', p_n), p_turn)) $$;
-- The numbers of those read under `p_as`, the lowest first.
create function public._cuales(p_as text)
returns text language sql as $$ select coalesce(string_agg(ltrim(right(e ->> 'id', 12), '0'), ' ' order by e ->> 'id'), '-') from jsonb_array_elements(public._body(p_as) -> 'waste') e $$;
-- How much there is of masa, cheese and bread.
create function public._queda(p_who uuid, p_ws uuid, p_loc uuid)
returns text language plpgsql as $$
begin
  perform public._read(p_who, 'queda', p_ws);
  return (select string_agg(split_part(public._now('queda', s, p_loc), ' ', 2), ' ' order by s) from unnest(array[1, 4, 5]) s);
end;
$$;
create function public._torta(p_n text, p_size integer default null)
returns jsonb language sql as $$
  select jsonb_build_object('dish_id', public._id('d', 1), 'name', 'Torta', 'quantity', p_n) || case when p_size is null then '{}'::jsonb else jsonb_build_object('size_id', public._id('z', p_size)) end
$$;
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
create function public._buy(p_who uuid, p_as text, p_ws uuid, p_loc uuid, p_n integer, p_lines jsonb, p_more jsonb default '{}', p_ago interval default '0', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_purchase(%L, %L::jsonb, %L)', p_ws,
    jsonb_build_object('id', public._id('b', p_n), 'location_id', p_loc, 'at', now() - p_ago, 'sent', now(), 'lines', p_lines) || p_more, p_turn))
$$;
create function public._undo(p_who uuid, p_as text, p_ws uuid, p_n integer, p_turn uuid default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.cancel_purchase(%L, %L, %L)', p_ws, public._id('b', p_n), p_turn)) $$;
create function public._linea(p_n integer, p_s integer, p_quantity text, p_unit text, p_paid text)
returns jsonb language sql immutable as $$ select jsonb_build_object('id', public._id('c', p_n), 'supply_id', public._id('s', p_s), 'name', 'Algo', 'quantity', p_quantity, 'unit', p_unit, 'paid', p_paid) $$;
create function public._deja(p_who uuid, p_as text, p_ws uuid, p_days integer default 7)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.kitchen_margin(%L, %L, %L)', p_ws, (now() at time zone 'America/Tijuana')::date - p_days, (now() at time zone 'America/Tijuana')::date)) $$;
create function public._precios(p_who uuid, p_as text, p_ws uuid)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.supply_prices(%L)', p_ws)) $$;
-- The dish read under `p_as` whose size is `p_size`: how many, for how much, its cost, what has no price and what is not in it.
create function public._uno(p_as text, p_size text)
returns text language sql as $$
  select string_agg(concat_ws(' ', e ->> 'quantity', e ->> 'sold', coalesce(e ->> 'cost', '-'), e ->> 'lacks', e ->> 'apart', e ->> 'unwritten'), ' / ')
    from jsonb_array_elements(public._body(p_as) -> 'dishes') e where e ->> 'size' is not distinct from p_size $$;
update servicio.feature_switch set is_on = true where name in ('insumos', 'compras', 'pedidos', 'platillos');
select public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(1, 'Masa', '{"unit": "kg", "by_quantity": true}'), public._sup(2, 'Servilletas'), public._sup(3, 'Refresco', '{"unit": "pza"}'),
    public._sup(4, 'Queso', '{"unit": "kg", "by_quantity": true}'), public._sup(5, 'Pan', '{"unit": "pza", "by_quantity": true}'))) as pon \gset
update servicio.supply set quantity_since = now() - interval '20 days' where workspace_id = :'ws';
select concat_ws(' ', public._mark(:mari, 'x', :'ws', :'loc', 1, 1, public._son('10'), '3 hours'), public._mark(:mari, 'x', :'ws', :'loc', 2, 4, public._son('2'), '3 hours'),
  public._mark(:mari, 'x', :'ws', :'loc', 3, 5, public._son('40', 'pza'), '3 hours'), public._mark(:mari, 'x', :'ws', :'loc', 4, 2, public._hay('poco'), '3 hours')) as cuenta \gset
-- A dish with two sizes: always 200 g of masa and 30 g of cheese; the big one 100 g more of masa and a piece of bread.
select public._as(:mari, 'x', format('select public.save_dishes(%L, %L::jsonb)', :'ws', jsonb_build_object('categories', '[]'::jsonb, 'groups', '[]'::jsonb, 'remove', '{"categories": [], "groups": [], "dishes": []}'::jsonb,
  'dishes', jsonb_build_array('{"category_id": null, "name": "Torta", "description": null, "photo_path": null, "price": null, "days": null, "from_minute": null, "to_minute": null, "active": true, "position": 0, "groups": []}'::jsonb
    || jsonb_build_object('id', public._id('d', 1), 'sizes', jsonb_build_array(jsonb_build_object('id', public._id('z', 1), 'name', 'Chica', 'price', '40.00'), jsonb_build_object('id', public._id('z', 2), 'name', 'Grande', 'price', '60.00'))))))) as menu \gset
create function public._lleva(p_s integer, p_quantity text, p_unit text)
returns jsonb language sql as $$ select jsonb_build_object('supply_id', public._id('s', p_s), 'quantity', p_quantity, 'unit', p_unit) $$;
select public._as(:mari, 'x', format('select public.save_recipes(%L, %L::jsonb)', :'ws', jsonb_build_object('recipes', jsonb_build_array(
  jsonb_build_object('kind', 'platillo', 'of', public._id('d', 1), 'supplies', jsonb_build_array(public._lleva(1, '200', 'g'), public._lleva(4, '30', 'g'), public._lleva(2, null, null))),
  jsonb_build_object('kind', 'tamano', 'of', public._id('z', 2), 'supplies', jsonb_build_array(public._lleva(1, '100', 'g'), public._lleva(5, '1', 'pza'))))))) as receta \gset

-- The recipes are of long ago: what follows was sold with them.
update servicio.recipe_line set from_at = now() - interval '20 days' where workspace_id = :'ws';
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :tendera, 'manager', 'Gerente 0143');
-- Three days ago: masa at 20 the kilo, cheese at 150. Yesterday: masa at 30, bought after what was sold that day. Bread, today alone.
select concat_ws(' ', public._buy(:mari, 'x', :'ws', :'loc', 1, jsonb_build_array(public._linea(1, 1, '10', 'kg', '200'), public._linea(2, 4, '2000', 'g', '300')), '{}', '3 days'),
  public._buy(:mari, 'x', :'ws', :'loc', 2, jsonb_build_array(public._linea(3, 1, '5', 'kg', '150')), '{}', '1 day'),
  public._buy(:mari, 'x', :'ws', :'loc', 3, jsonb_build_array(public._linea(4, 5, '20', 'pza', '60'), public._linea(5, 1, '1', 'kg', '0'), public._linea(6, 4, null, null, '80'))),
  -- Two small ones two days ago; yesterday a small one with 5 off, a big one, one made for nothing, and one cancelled before anybody began it.
  public._pide(:mari, :'ws', :'loc', 1, '2 days', '[[1, 2, 1]]'), public._pide(:mari, :'ws', :'loc', 2, '1 day 1 second', '[[1, 1, 1]]'), public._pide(:mari, :'ws', :'loc', 3, '1 day 1 second', '[[1, 1, 2]]'),
  public._pide(:mari, :'ws', :'loc', 4, '1 day 1 second', '[[1, 1, 1]]'), public._pide(:mari, :'ws', :'loc', 5, '1 day 1 second', '[[1, 1, 1]]'),
  public._as(:mari, 'x', format('select public.discount_order(%L, %L, %L::jsonb)', :'ws', public._id('p', 2), jsonb_build_object('id', public._id('e', 1), 'amount', '5.00', 'reason', 'x'))),
  public._pasa(:mari, :'ws', 4, 'preparando', '1 day'), public._as(:mari, 'x', format('select public.cancel_order(%L, %L, %L)', :'ws', public._id('p', 4), 'x')),
  public._as(:mari, 'x', format('select public.cancel_order(%L, %L, %L)', :'ws', public._id('p', 5), 'x')),
  public._tira(:mari, 'x', :'ws', :'loc', 1, 1, '{"quantity": "1", "unit": "kg"}', '1 day')) as paso \gset

-- ---- 1. the wall and the switch --------------------------------------------------------
select public.chk('1.0 what happened', :'paso' = repeat('ok ', 12) || 'ok', :'paso');
select concat_ws(' ', public._deja(:cook, 'x', :'ws'), public._deja(:tere, 'x', :'ws'), public._deja(:tendera, 'x', :'ws'), public._precios(:cook, 'x', :'ws'), public._precios(:tere, 'x', :'ws'), public._precios(:tendera, 'x', :'ws')) as t11 \gset
select public.chk('1.1 the cook, another kitchen''s owner and a manager who may not see the numbers: nothing', :'t11' = '42501 42501 42501 42501 42501 42501', :'t11');
update servicio.feature_switch set is_on = true where name = 'equipo';
select public._as(:mari, 'x', format('select public.set_manager_rules(%L, %L)', :'ws', '{"numeros": true}')) as regla \gset
select concat_ws(' ', public._deja(:tendera, 'x', :'ws'), public._precios(:tendera, 'x', :'ws'), public._deja(:mari, 'x', :'ws', 32), public._deja(:mari, 'x', :'ws', -1)) as t12 \gset
select public.chk('1.2 her manager, once she lets her; more than a month, or backwards, refused', :'t12' = 'ok ok 22023 22023', :'t12');
select public.chk('1.3 nobody runs what works them out, and who has not signed in runs neither',
  (select count(*) from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname in ('supply_price', 'supply_names') and not has_function_privilege('authenticated', p.oid, 'execute')) = 2
  and (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('supply_prices', 'kitchen_margin') and not has_function_privilege('anon', p.oid, 'execute')) = 2);
update servicio.feature_switch set is_on = false where name = 'compras';
select concat_ws(' ', public._deja(:mari, 'a', :'ws'), public._precios(:mari, 'b', :'ws')) as t14 \gset
select public.chk('1.4 off, it says so', :'t14' = 'ok ok' and public._body('a') ->> 'offered' = 'false' and public._body('b') ->> 'offered' = 'false', :'t14');
update servicio.feature_switch set is_on = true where name = 'compras';

update servicio.feature_switch set is_on = false where name = 'equipo';

-- ---- 2. the prices ---------------------------------------------------------------------
select public._precios(:mari, 'p', :'ws') as t21 \gset
select public.chk('2.1 the last purchase of each that says how much and for how much: not a gift, nor one with no quantity',
  (select string_agg(concat_ws(' ', ltrim(right(e ->> 'supply_id', 12), '0'), e ->> 'paid', e ->> 'quantity', e ->> 'unit'), ' / ' order by e ->> 'supply_id') from jsonb_array_elements(public._body('p') -> 'prices') e)
    = '1 150.00 5 kg / 4 300.00 2000 g / 5 60.00 20 pza', public._body('p')::text);

-- ---- 3. the days -----------------------------------------------------------------------
select public._deja(:mari, 'm', :'ws') as t31 \gset
-- Two at 20 the kilo (8.50 each), and one at 30 (10.50), though that masa was bought after it was sold.
select public.chk('3.1 each at what its day cost, sold for what was charged; what the recipe only names is said', public._uno('m', 'Chica') = '3 55.00 27.50 [] ["Servilletas"] false', public._uno('m', 'Chica'));
select public.chk('3.2 ⚠️ with no price of its bread that day, the big one has no cost, and it says why', public._uno('m', 'Grande') = '1 20.00 - ["Pan"] ["Servilletas"] false', public._uno('m', 'Grande'));
select public.chk('3.3 what is known is only of what has its whole cost', public._body('m') ->> 'sold' = '75.00' and public._body('m') -> 'known' = '{"cost": "27.50", "sold": "55.00"}', public._body('m')::text);
select public.chk('3.4 what was made for nothing, and not what nobody began; and what was thrown away', public._body('m') -> 'cancelled' = '{"cost": "10.50", "whole": true}' and public._body('m') -> 'thrown' = '{"cost": "30.00", "whole": true}', public._body('m')::text);
select concat_ws(' ', public._tira(:mari, 'x', :'ws', :'loc', 2, 1), public._deja(:mari, 'm', :'ws')) as t35 \gset
select public.chk('3.5 ⚠️ thrown away with no quantity: it cost that at least', :'t35' = 'ok ok' and public._body('m') -> 'thrown' = '{"cost": "30.00", "whole": false}', public._body('m') ->> 'thrown');
select concat_ws(' ', public._pide(:mari, :'ws', :'loc', 6, '0', '[[1, 1, 1]]')) as t36 \gset
update servicio.kitchen_order_line set sold_dish = public._id('d', 9), sold_size = null, dish_id = null, size_id = null, size_name = null, name = 'Agua' where id = public._id('l', 60);
select public._deja(:mari, 'm', :'ws') as t36b \gset
select public.chk('3.6 one with no recipe has no cost', public._uno('m', null) = '1 20.00 - [] [] true' and public._body('m') -> 'known' ->> 'sold' = '55.00', public._uno('m', null));

-- ---- 4. a purchase taken back, and a recipe of now ---------------------------------------
select concat_ws(' ', public._undo(:mari, 'x', :'ws', 2), public._deja(:mari, 'm', :'ws')) as t41 \gset
select public.chk('4.1 that day goes back to the price before it', public._uno('m', 'Chica') = '3 55.00 25.50 [] ["Servilletas"] false', :'t41' || public._uno('m', 'Chica'));
select concat_ws(' ', public._as(:mari, 'x', format('select public.save_recipes(%L, %L::jsonb)', :'ws', jsonb_build_object('recipes', jsonb_build_array(
  jsonb_build_object('kind', 'platillo', 'of', public._id('d', 1), 'supplies', jsonb_build_array(public._lleva(1, '900', 'g'))))))), public._deja(:mari, 'm', :'ws')) as t42 \gset
select public.chk('4.2 a recipe changed now changes nothing of what was sold', :'t42' = 'ok ok' and public._uno('m', 'Chica') = '3 55.00 25.50 [] ["Servilletas"] false', :'t42' || public._uno('m', 'Chica'));

select n, case when passed then 'ok' else 'FAIL' end as r, label, case when passed is not true then detail end as detail from public._verify order by n;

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
