-- ============================================================================
-- 0142 — what a kitchen throws away.
--
-- 1 the wall and the switch. 2 a supply. 3 a dish. 4 who reads it. 5 taken back. 6 kept.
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
\set mari    '\'0142aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0142aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0142aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0142aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0142aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0142@example.mx', jsonb_build_object('full_name', n || ' 0142')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0142', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0142', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0142') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0142', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0142'), (:'ws', :otro, 'staff', 'Otro 0142');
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
update servicio.feature_switch set is_on = true where name in ('insumos', 'pedidos', 'platillos');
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

-- ---- 1. the wall and the switch --------------------------------------------------------
select concat_ws(' ', :'pon', :'cuenta', :'menu', :'receta', public._queda(:mari, :'ws', :'loc')) as t10 \gset
select public.chk('1.0 her list, her counts, a dish and its recipe', :'t10' = 'ok ok ok ok ok ok ok 10 2 40', :'t10');
update servicio.feature_switch set is_on = false where name = 'insumos';
select concat_ws(' ', public._tira(:mari, 'x', :'ws', :'loc', 1, 1), public._lee(:mari, 'nada', :'ws')) as t11 \gset
select public.chk('1.1 off, nothing is kept, and it is read as not offered', :'t11' = 'TD024 ok' and public._body('nada') = '{"offered": false, "all": true, "waste": []}' and not exists (select 1 from servicio.waste), :'t11' || public._body('nada')::text);
update servicio.feature_switch set is_on = true where name = 'insumos';
select concat_ws(' ', public._tira(:tere, 'x', :'ws', :'loc', 1, 1), public._tira(:cook, 'x', :'ws', :'loc2', 1, 1), public._tira(:tere, 'x', :'casa', :'loc', 1, 1), public._tira(:tendera, 'x', :'ws_t', :'loc', 1, 1),
  public._lee(:tere, 'x', :'ws'), public._quita(:tere, 'x', :'ws', 1)) as t12 \gset
select public.chk('1.2 another kitchen nothing, nor a place where she does not work, nor a shop', :'t12' = '42501 42501 42501 TD013 42501 42501', :'t12');
select public.chk('1.3 no client role reads the table nor runs what decides; who has not signed in runs none of the three',
  not exists (select 1 from (values ('anon'), ('authenticated')) r (r) where has_table_privilege(r, 'servicio.waste', 'select, insert, update, delete'))
  and (select count(*) from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname in ('waste_is_kept', 'waste_is_hers', 'waste_answer') and not has_function_privilege('authenticated', p.oid, 'execute')) = 3
  and (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('kitchen_waste', 'save_waste', 'cancel_waste') and not has_function_privilege('anon', p.oid, 'execute')) = 3);

-- ---- 2. a supply -----------------------------------------------------------------------
select concat_ws(' ', public._tira(:cook, 'uno', :'ws', :'loc', 1, 1, '{"name": "Masa", "quantity": "1500", "unit": "g", "reason": "echado_a_perder"}', '1 hour'),
  public._tira(:cook, 'x', :'ws', :'loc', 1, 1, '{"name": "Masa", "quantity": "1500", "unit": "g", "reason": "echado_a_perder"}', '1 hour'), public._queda(:mari, :'ws', :'loc')) as t21 \gset
select public.chk('2.1 a kilo and a half of ten: it goes out once, though it is sent twice', :'t21' = 'ok ok 8.5 2 40' and public._body('uno') ->> 'quantity' = '1500' and public._body('uno') ->> 'unit' = 'g'
  and public._body('uno') ->> 'took' = 'true' and public._body('uno') ->> 'reason' = 'echado_a_perder' and public._body('uno') ->> 'by' = 'Cook 0142', :'t21' || public._body('uno')::text);
select concat_ws(' ', public._tira(:cook, 'dos', :'ws', :'loc', 2, 2), public._read(:mari, 'r', :'ws')) as t22 \gset
select public.chk('2.2 one she does not count, with no quantity: written, and how it stands is hers to say', :'t22' = 'ok ok' and split_part(public._now('r', 2, :'loc'), ' ', 1) = 'poco'
  and public._body('dos') ->> 'took' = 'false' and public._body('dos') -> 'quantity' = 'null', :'t22' || public._body('dos')::text);
select concat_ws(' ', public._tira(:mari, 'x', :'ws', :'loc', 90, 1, '{"quantity": "1"}'), public._tira(:mari, 'x', :'ws', :'loc', 90, 1, '{"unit": "kg"}'), public._tira(:mari, 'x', :'ws', :'loc', 90, 1, '{"quantity": "0", "unit": "kg"}'),
  public._tira(:mari, 'x', :'ws', :'loc', 90, 1, '{"reason": "se cayó"}'), public._tira(:mari, 'x', :'ws', :'loc', 90, null), public._tira(:mari, 'x', :'ws', :'loc', 90, 1, public._torta('1')),
  public._tira(:mari, 'x', :'ws', :'loc', 90, 1, '{"note": "x"}'), public._tira(:mari, 'x', :'ws', :'loc', 90, 77), public._tira(:mari, 'x', :'ws', :'loc', 1, 1)) as t23 \gset
select public.chk('2.3 half a quantity, another reason, nothing, both, words of hers, no such supply, or another under that id: refused', :'t23' = '22023 22023 22023 22023 22023 22023 22023 42501 22023', :'t23');

-- ---- 3. a dish -------------------------------------------------------------------------
select concat_ws(' ', public._tira(:mari, 'tres', :'ws', :'loc', 3, null, public._torta('3', 2), '30 minutes'), public._queda(:mari, :'ws', :'loc')) as t31 \gset
select public.chk('3.1 three big ones: what the dish takes and what its size adds, three times each', :'t31' = 'ok 7.6 1.91 37' and public._body('tres') ->> 'quantity' = '3' and public._body('tres') -> 'unit' = 'null' and public._body('tres') ->> 'took' = 'true', :'t31' || public._body('tres')::text);
select concat_ws(' ', public._tira(:mari, 'cuatro', :'ws', :'loc', 4, null, public._torta('2') || jsonb_build_object('dish_id', public._id('d', 9))), public._queda(:mari, :'ws', :'loc'),
  public._tira(:mari, 'x', :'ws', :'loc', 90, null, public._torta('0')), public._tira(:mari, 'x', :'ws', :'loc', 90, null, public._torta('1.5')), public._tira(:mari, 'x', :'ws', :'loc', 90, null, public._torta(null))) as t32 \gset
select public.chk('3.2 one with no recipe is written and takes nothing; how many is a whole number', :'t32' = 'ok 7.6 1.91 37 22023 22023 22023' and public._body('cuatro') ->> 'took' = 'false', :'t32');

-- ---- 4. who reads it -------------------------------------------------------------------
select concat_ws(' ', public._lee(:mari, 'mari', :'ws'), public._cuales('mari')) as t41 \gset
select concat_ws(' ', public._lee(:cook, 'cook', :'ws'), public._lee(:otro, 'otro', :'ws')) as t42 \gset
select public.chk('4.1 who runs the kitchen reads it all; the cook, her own; at another place, nothing', :'t42' = 'ok ok' and public._cuales('mari') = '1 2 3 4' and public._cuales('cook') = '1 2' and public._cuales('otro') = '-' and public._body('cook') ->> 'all' = 'false',
  concat_ws(' | ', :'t41', :'t42', public._cuales('mari'), public._cuales('cook'), public._cuales('otro')));

-- ---- 5. taken back ---------------------------------------------------------------------
select concat_ws(' ', public._quita(:cook, 'x', :'ws', 3), public._quita(:cook, 'q', :'ws', 1), public._quita(:mari, 'x', :'ws', 1), public._queda(:mari, :'ws', :'loc')) as t51 \gset
select public.chk('5.1 the cook her own and not another''s; what went out is there again, once', :'t51' = '42501 ok ok 9.1 1.91 37' and public._body('q') ->> 'cancelled_by' = 'Cook 0142' and public._body('q') ->> 'may_cancel' = 'false', :'t51' || public._body('q')::text);
select concat_ws(' ', public._mark(:mari, 'x', :'ws', :'loc', 9, 1, public._son('5'), '10 minutes'), public._quita(:mari, 'x', :'ws', 3), public._queda(:mari, :'ws', :'loc')) as t52 \gset
select public.chk('5.2 a count made since stands; what nobody counted since comes back', :'t52' = 'ok ok 5 2 40', :'t52');

-- ---- 6. kept ---------------------------------------------------------------------------
create function public._deletes(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'done';
exception when others then return sqlstate; end;
$$;
select concat_ws(' ', public._deletes('delete from servicio.waste'), public._deletes('update servicio.waste set name = upper(name)'), public._deletes('update servicio.waste set cancelled_at = null, cancelled_by = null where cancelled_at is not null')) as t61 \gset
select public.chk('6.1 not edited, not deleted, not uncancelled, even here', :'t61' = '42501 42501 42501', :'t61');
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0142')) as t62 \gset
select public.chk('6.2 the owner deletes her kitchen, and it goes with it', :'t62' = 'ok' and not exists (select 1 from servicio.waste where workspace_id = :'ws'), :'t62');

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
