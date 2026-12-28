-- ============================================================================
-- 0137 — what each dish takes of the kitchen's supplies.
--
-- 1 writing them. 2 what a sale takes. 3 what comes back. 4 recipes change. 5 counting. 6 a discount beside another.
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
\set mari    '\'0137aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0137aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0137aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0137aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0137aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0137@example.mx', jsonb_build_object('full_name', n || ' 0137')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0137', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0137', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0137') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0137', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0137'), (:'ws', :otro, 'staff', 'Otro 0137');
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

-- ---- 1. writing them -------------------------------------------------------------------
select concat_ws(' ', public._recetas(:cook, 'x', :'ws', '[]'), public._recetas(:tere, 'x', :'ws', '[]'), public._as(:cook, 'x', format('select public.kitchen_recipes(%L)', :'ws')), public._as(:tere, 'x', format('select public.kitchen_recipes(%L)', :'ws'))) as t11 \gset
select public.chk('1.1 whoever runs the kitchen; not a helper, nor another kitchen', :'t11' = '42501 42501 42501 42501', :'t11');
select concat_ws(' ', public._recetas(:mari, 'x', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 9), '[]'))), public._recetas(:mari, 'x', :'ws', jsonb_build_array(public._lleva('tamano', public._id('d', 1), '[]'))),
  public._recetas(:mari, 'x', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 1), jsonb_build_array(public._de(1, '2', 'l'))))), public._recetas(:mari, 'x', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 1), jsonb_build_array(public._de(1, '2'))))),
  public._recetas(:mari, 'x', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 1), jsonb_build_array(public._de(1, '0', 'g'))))), public._recetas(:mari, 'x', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 1), jsonb_build_array(public._de(1), public._de(1))))),
  public._recetas(:mari, 'x', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 1), jsonb_build_array(public._de(8)))))) as t12 \gset
select public.chk('1.2 only of her menu and of her supplies, each once, measured as she keeps it', :'t12' = 'TD043 TD043 22023 22023 22023 22023 22023' and not exists (select 1 from servicio.recipe_line), :'t12');
select public._recetas(:mari, 'r', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 1), jsonb_build_array(public._de(1, '100', 'g'), public._de(3))), public._lleva('tamano', public._id('z', 1), jsonb_build_array(public._de(1, '0.05', 'kg'))),
  public._lleva('opcion', public._id('o', 1), jsonb_build_array(public._de(2, '30', 'g'))), public._lleva('platillo', public._id('d', 3), jsonb_build_array(public._de(1, '50', 'g'))))) as t13 \gset
select public.chk('1.3 read as she wrote it, in her order, and what has no quantity is only named', :'t13' = 'ok' and
  (select string_agg(concat_ws(' ', r ->> 'kind', right(s ->> 'supply_id', 1), coalesce(s ->> 'quantity', '-'), coalesce(s ->> 'unit', '-'), s ->> 'other_measure'), ' | ' order by r ->> 'kind', r ->> 'of', n)
     from jsonb_array_elements(public._body('r') -> 'recipes') r, jsonb_array_elements(r -> 'supplies') with ordinality u (s, n))
  = 'opcion 2 30 g false | platillo 1 100 g false | platillo 3 - - false | platillo 1 50 g false | tamano 1 0.05 kg false', :'t13' || (public._body('r') ->> 'recipes'));
select public._read(:cook, 'leida', :'ws') as z \g /dev/null
select public.chk('1.4 each supply says to anybody there what is made with it', (select s -> 'used_in' from jsonb_array_elements(public._body('leida') -> 'supplies') s where s ->> 'name' = 'Sal') = jsonb_build_array(jsonb_build_object('kind', 'platillo', 'of', public._id('d', 1))));
-- Written ten days ago, for what follows.
update servicio.recipe_line set from_at = now() - interval '10 days';

-- ---- 2. what a sale takes --------------------------------------------------------------
select concat_ws(' ', public._mark(:mari, 'x', :'ws', :'loc', 1, 1, public._son('5'), '5 days'), public._mark(:mari, 'x', :'ws', :'loc', 2, 2, public._son('1'), '5 days'), public._mark(:mari, 'x', :'ws', :'loc', 3, 3, public._hay('poco'), '5 days'), public._mark(:mari, 'x', :'ws', :'loc2', 4, 1, public._son('5'), '5 days')) as t20 \gset
select concat_ws(' ', public._pide(:cook, :'ws', :'loc', 1, '4 days', '[[1,2,null,null],[2,3,null,null]]'), public._pide(:cook, :'ws', :'loc', 2, '4 days', '[[1,3,1,1]]')) as t21 \gset
select public.chk('2.1 a dish, its size and what was chosen, each its own and times how many; what has no recipe takes nothing', :'t20' || ' ' || :'t21' = 'ok ok ok ok ok ok' and
  concat_ws(' | ', public._hoy(:mari, :'ws', :'loc', 1), public._hoy(:mari, :'ws', :'loc', 2)) = '4.35 4.35 0.65 0 | 0.91 0.91 0.09 0', concat_ws(' | ', :'t20', :'t21', public._hoy(:mari, :'ws', :'loc', 1), public._hoy(:mari, :'ws', :'loc', 2)));
select public.chk('2.2 ⚠️ what somebody said of one kept with no quantity is never changed by selling, nor the other place''s', (select l ->> 'state' from jsonb_array_elements(public._body('hoy') -> 'supplies') s, jsonb_array_elements(s -> 'places') l where s ->> 'name' = 'Sal' and l ->> 'location_id' = :'loc') = 'poco'
  and public._hoy(:mari, :'ws', :'loc2', 1) = '5 5 0 0', public._hoy(:mari, :'ws', :'loc2', 1));
select public.chk('2.3 sold before the count, or before its recipe, it takes nothing', concat_ws(' ', public._pide(:cook, :'ws', :'loc', 3, '6 days', '[[1,9,null,null]]'), public._hoy(:mari, :'ws', :'loc', 1)) = 'ok 4.35 4.35 0.65 0', public._hoy(:mari, :'ws', :'loc', 1));

-- ---- 3. what comes back, and what does not ---------------------------------------------
select concat_ws(' ', public._pide(:cook, :'ws', :'loc', 4, '3 days', '[[1,1,null,null]]'), public._pide(:cook, :'ws', :'loc', 5, '3 days', '[[1,1,null,null]]'), public._pide(:cook, :'ws', :'loc', 6, '3 days', '[[1,1,null,null]]')) as t31 \gset
select public._hoy(:mari, :'ws', :'loc', 1) as antes \gset
select concat_ws(' ', public._pasa(:cook, :'ws', 5, 'preparando', '70 hours'), public._pasa(:cook, :'ws', 6, 'entregado', '70 hours'),
  public._as(:mari, 'x', format('select public.cancel_order(%L, %L, %L, %L)', :'ws', public._id('p', 4), 'Se fue', now() - interval '60 hours')), public._as(:mari, 'x', format('select public.cancel_order(%L, %L, %L, %L)', :'ws', public._id('p', 5), 'Se fue', now() - interval '60 hours')),
  public._as(:mari, 'x', format('select public.cancel_order(%L, %L, %L, %L)', :'ws', public._id('p', 6), 'Se fue', now() - interval '60 hours'))) as t32 \gset
select public.chk('3.1 ⚠️ cancelled before anybody began, it comes back; begun, or delivered with no more said, it was made and is told apart',
  concat_ws(' | ', :'t31', :'t32', :'antes', public._hoy(:mari, :'ws', :'loc', 1)) = 'ok ok ok | ok ok ok ok ok | 4.05 4.05 0.95 0 | 4.15 4.15 0.65 0.2', concat_ws(' | ', :'t31', :'t32', :'antes', public._hoy(:mari, :'ws', :'loc', 1)));
-- Five; one off before it is begun, another after.
select concat_ws(' ', public._pide(:cook, :'ws', :'loc', 7, '50 hours', '[[1,5,null,1]]'),
  public._cambia(:cook, :'ws', 7, jsonb_build_object('at', now() - interval '49 hours', 'add', jsonb_build_array(public._lineas(8, '[[1,4,null,1]]') -> 0), 'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 70), 'reason', 'Ya no', 'replaced_by', public._id('l', 80)))))) as t33 \gset
select concat_ws(' | ', public._hoy(:mari, :'ws', :'loc', 1), public._hoy(:mari, :'ws', :'loc', 2)) as cuatro \gset
select concat_ws(' ', public._pasa(:cook, :'ws', 7, 'preparando', '48 hours'),
  public._cambia(:cook, :'ws', 7, jsonb_build_object('at', now() - interval '47 hours', 'add', jsonb_build_array(public._lineas(9, '[[1,3,null,1]]') -> 0), 'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 80), 'reason', 'Ya no', 'replaced_by', public._id('l', 90))))), public._pasa(:cook, :'ws', 7, 'tomado', '46 hours')) as t34 \gset
select public.chk('3.2 ⚠️ one of five off before it is begun comes back whole; one after was made, though the order goes back to taken',
  concat_ws(' | ', :'t33', :'t34', :'cuatro', public._hoy(:mari, :'ws', :'loc', 1), public._hoy(:mari, :'ws', :'loc', 2)) = 'ok ok | ok ok ok | 3.75 3.75 1.05 0.2 | 0.79 0.79 0.21 0 | 3.75 3.75 0.95 0.3 | 0.79 0.79 0.18 0.03',
  concat_ws(' | ', :'t33', :'t34', :'cuatro', public._hoy(:mari, :'ws', :'loc', 1), public._hoy(:mari, :'ws', :'loc', 2)));
select public.chk('3.3 what is left of a line is of when the line was, so a count in between does not take it twice', (select bool_and(sold_at = now() - interval '50 hours') from servicio.kitchen_order_line where workspace_id = :'ws' and order_id = public._id('p', 7)));
-- Freeing a table hands over what nobody marked, and its undo puts each back as it was (`0133`'s screen, card 197).
select public._hoy(:mari, :'ws', :'loc', 1) as sin \gset
select concat_ws(' ', public._pide(:cook, :'ws', :'loc', 14, '45 hours', '[[1,1,null,null]]'), public._pasa(:cook, :'ws', 14, 'entregado', '44 hours')) as t35 \gset
select public._hoy(:mari, :'ws', :'loc', 1) as libre \gset
select public._pasa(:cook, :'ws', 14, 'tomado', '43 hours') as t36 \gset
select public._hoy(:mari, :'ws', :'loc', 1) as deshecho \gset
select public._as(:mari, 'x', format('select public.cancel_order(%L, %L, %L, %L)', :'ws', public._id('p', 14), 'Se fue', now() - interval '42 hours')) as t37 \gset
select public.chk('3.4 ⚠️ handed over by freeing its table and put back by its undo it is sold once all along, and cancelled then it comes back whole',
  concat_ws(' ', :'t35', :'t36', :'t37') = 'ok ok ok ok' and :'libre' = :'deshecho' and :'libre' <> :'sin' and public._hoy(:mari, :'ws', :'loc', 1) = :'sin', concat_ws(' | ', :'sin', :'libre', :'deshecho', public._hoy(:mari, :'ws', :'loc', 1)));

-- ---- 4. recipes change -----------------------------------------------------------------
select public._hoy(:mari, :'ws', :'loc', 1) as antes \gset
select public._recetas(:mari, 'x', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 1), jsonb_build_array(public._de(3), public._de(1, '0.1', 'kg'))))) as t41 \gset
select count(*) as igual from servicio.recipe_line \gset
select public._recetas(:mari, 'x', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 1), jsonb_build_array(public._de(1, '200', 'g'))))) as t42 \gset
select public.chk('4.1 ⚠️ changed, it counts from now on: what was sold took what it took; the same again writes nothing', :'t41' || :'t42' = 'okok' and :igual = 5 and public._hoy(:mari, :'ws', :'loc', 1) = :'antes'
  and (select string_agg(concat_ws(' ', quantity, to_at is null), '|' order by from_at) from servicio.recipe_line where target_id = public._id('d', 1) and supply_id = public._id('s', 1)) = '100.000 f|200.000 t', concat_ws(' | ', :'igual', :'antes', public._hoy(:mari, :'ws', :'loc', 1)));
delete from servicio.menu_item where workspace_id = :'ws' and id = public._id('d', 1);
delete from servicio.menu_option where workspace_id = :'ws' and id = public._id('o', 1);
select public._as(:mari, 'sin', format('select public.kitchen_recipes(%L)', :'ws')) as z \g /dev/null
select public.chk('4.2 ⚠️ its dish leaves the menu: what was sold still took it, and its recipe is no longer read', public._hoy(:mari, :'ws', :'loc', 1) = :'antes' and jsonb_array_length(public._body('sin') -> 'recipes') = 1, public._hoy(:mari, :'ws', :'loc', 1) || (public._body('sin') ->> 'recipes'));
select concat_ws(' ', public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(1, 'Masa', '{"unit": "pza", "by_quantity": true}'))), public._as(:mari, 'otra', format('select public.kitchen_recipes(%L)', :'ws')),
  public._mark(:mari, 'x', :'ws', :'loc', 40, 1, public._son('10', 'pza'), '1 hour'), public._pide(:cook, :'ws', :'loc', 10, '30 minutes', '[[3,4,null,null]]')) as t43 \gset
update servicio.supply set quantity_since = now() - interval '25 days' where workspace_id = :'ws' and by_quantity;
select public.chk('4.3 measured otherwise, it takes nothing and says so, and the sale stands', :'t43' = 'ok ok ok ok' and public._body('otra') #>> '{recipes,0,supplies,0,other_measure}' = 'true' and public._hoy(:mari, :'ws', :'loc', 1) = '10 10 0 0', :'t43' || ' ' || public._hoy(:mari, :'ws', :'loc', 1));

-- ---- 5. counting -----------------------------------------------------------------------
select concat_ws(' ', public._recetas(:mari, 'x', :'ws', jsonb_build_array(public._lleva('platillo', public._id('d', 3), jsonb_build_array(public._de(4, '1', 'l'))))), public._mark(:mari, 'x', :'ws', :'loc', 50, 4, public._son('2', 'l'), '3 hours')) as t51 \gset
update servicio.recipe_line set from_at = now() - interval '4 hours' where supply_id = public._id('s', 4);
select concat_ws(' ', public._pide(:cook, :'ws', :'loc', 11, '2 hours', '[[3,3,null,null]]'), public._hoy(:mari, :'ws', :'loc', 4)) as abajo \gset
select concat_ws(' ', public._mark(:mari, 'x', :'ws', :'loc', 51, 4, public._son('1.5', 'l'), '10 minutes'), public._as(:mari, 'marcas', format('select public.supply_marks(%L, %L, %L)', :'ws', public._id('s', 4), :'loc'))) as t52 \gset
select public.chk('5.1 ⚠️ below nothing it shows 0 and asks for a count, and the sale was never stopped; counted, it starts from there and says what the orders had taken',
  :'t51' = 'ok ok' and :'abajo' = 'ok 0 -5 7 0' and :'t52' = 'ok ok' and public._hoy(:mari, :'ws', :'loc', 4) = '1.5 1.5 0 0' and (select concat_ws(' ', e ->> 'expected', e ->> 'sold', e ->> 'wasted') from jsonb_array_elements(public._body('marcas')) e limit 1) = '-5 7 0',
  concat_ws(' | ', :'t51', :'abajo', :'t52', public._hoy(:mari, :'ws', :'loc', 4), public._body('marcas')::text));
select set_config('wera.announced', '', true) \gset x_
select public._mark(:mari, 'x', :'ws', :'loc', 52, 4, public._son('1.5', 'l'), '9 minutes') as t54 \gset
select public.chk('5.4 ⚠️ what is said of a supply is announced to her other devices, by its kind alone', :'t54' = 'ok' and current_setting('wera.announced', true) = ' ' || :'ws' || ':insumos', current_setting('wera.announced', true));
-- More sold than was counted, then ten bought (`0141`), and sold again.
select concat_ws(' ', public._pide(:cook, :'ws', :'loc', 13, '8 minutes', '[[3,3,null,null]]'), public._hoy(:mari, :'ws', :'loc', 4), public._mark(:mari, 'x', :'ws', :'loc', 53, 4, public._son('10', 'l', 'entrada'), '7 minutes'), public._hoy(:mari, :'ws', :'loc', 4),
  public._pide(:cook, :'ws', :'loc', 15, '6 minutes', '[[3,2,null,null]]'), public._hoy(:mari, :'ws', :'loc', 4)) as t55 \gset
select public.chk('5.5 ⚠️ sold more than was counted, what comes in then is all there', :'t55' = 'ok 0 -1.5 3 0 ok 10 10 3 0 ok 8 8 5 0', :'t55');
update servicio.feature_switch set is_on = false where name = 'insumos';
select public.chk('5.2 switched off, nothing is written and selling goes on', concat_ws(' ', public._recetas(:mari, 'x', :'ws', '[]'), public._pide(:cook, :'ws', :'loc', 12, '1 minute', '[[3,1,null,null]]')) = 'TD024 ok');
-- ---- 6. what she had seen taken off (two at once: `supabase/vitest/test/order-money-race.test.ts`) ----
create function public._baja(p_who uuid, p_ws uuid, p_n integer, p_d integer, p_more jsonb)
returns text language sql as $$ select public._as(p_who, 'baja', format('select public.discount_order(%L, %L, %L::jsonb)', p_ws, public._id('p', p_n), jsonb_build_object('id', public._id('r', p_d)) || p_more)) $$;
select concat_ws(' ', public._baja(:mari, :'ws', 12, 1, '{"amount": "1.00", "reason": "a", "seen": "0.00"}'), public._baja(:mari, :'ws', 12, 1, '{"amount": "1.00", "reason": "a", "seen": "0.00"}'),
  public._baja(:mari, :'ws', 12, 2, '{"amount": "1.00", "reason": "b", "seen": "0.00"}'), public._baja(:mari, :'ws', 12, 2, '{"amount": "1.00", "reason": "b", "seen": "1.00"}'),
  public._baja(:mari, :'ws', 12, 1, '{"cancel": true}'), public._baja(:mari, :'ws', 12, 3, '{"amount": "1.00", "reason": "c", "seen": "2.00"}'), public._baja(:mari, :'ws', 12, 4, '{"amount": "1.00", "reason": "d"}')) as t61 \gset
select public.chk('6.1 ⚠️ with more off than she saw, nothing is taken off; the same one again is no other; less than she saw, or not said, and it is', :'t61' = 'ok ok TD044 ok ok ok ok'
  and (select sum(amount) from servicio.kitchen_order_discount where order_id = public._id('p', 12) and cancelled_at is null) = 3, :'t61');
delete from vault.secrets where name = 'discord_avisos_webhook';
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0137')) as t53 \gset
select public.chk('5.3 a business deleted takes them with it', :'t53' = 'ok' and not exists (select 1 from servicio.recipe_line));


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
  if (select count(*) from public._verify) <> 20 then
    raise exception 'expected 20 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
