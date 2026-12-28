-- ============================================================================
-- 0146 — the numbers of each place.
--
-- 1 one place's and every place's: together, all. 2 a place that is not hers. 3 a manager of one alone. 4 who may call them.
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
create function public._body(p_who text)
returns jsonb language sql as $$ select body from public._answer where who = p_who $$;
create function public._id(p_kind text, p_n integer)
returns uuid language sql immutable as $$
  select (lpad(to_hex(ascii(p_kind)), 8, '0') || '-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid
$$;
\set mari '\'0146aaaa-0000-4000-8000-000000000001\''
\set jefa '\'0146aaaa-0000-4000-8000-000000000002\''
\set otra '\'0146aaaa-0000-4000-8000-000000000003\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0146@example.mx', jsonb_build_object('full_name', n || ' 0146') from (values (:mari, 'mari'), (:jefa, 'jefa'), (:otra, 'otra')) x (u, n);
update servicio.feature_switch set is_on = true;
select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0146', p_kind => 'cocina') as ws \gset
select public._es(:otra);
select onboard_workspace(p_display_name => 'Fonda 0146', p_kind => 'cocina') as ws2 \gset
reset role;
update public.location set created_at = now() - interval '1 day' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
select id as ajeno from public.location where workspace_id = :'ws2' \gset
select public._id('x', 2) as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :jefa, 'manager', 'Jefa 0146');
select (now() at time zone servicio.kitchen_zone(:'ws'))::date as hoy \gset

select public._as(:mari, 'sitio', format('select public.save_place(%L, %L::jsonb)', :'ws', jsonb_build_object('id', :'loc2', 'name', 'Norte'))) as p1 \gset
select public._as(:mari, 'menu', format('select public.save_dishes(%L, %L::jsonb)', :'ws', jsonb_build_object('categories', '[]'::jsonb, 'groups', '[]'::jsonb,
  'dishes', jsonb_build_array(jsonb_build_object('id', public._id('d', 1), 'name', 'Mole', 'price', '100', 'sizes', '[]'::jsonb, 'groups', '[]'::jsonb)),
  'remove', '{"categories": [], "groups": [], "dishes": []}'::jsonb))) as p2 \gset
select public._as(:mari, 'ins', format('select public.save_supplies(%L, %L::jsonb)', :'ws', jsonb_build_object('supplies', jsonb_build_array(jsonb_build_object('id', public._id('i', 1), 'name', 'Pollo', 'unit', 'kg', 'by_quantity', false, 'away', false)), 'minimums', '[]'::jsonb))) as p3 \gset
select public._as(:mari, 'rec', format('select public.save_recipes(%L, %L::jsonb)', :'ws', jsonb_build_object('recipes', jsonb_build_array(jsonb_build_object('kind', 'platillo', 'of', public._id('d', 1),
  'supplies', jsonb_build_array(jsonb_build_object('supply_id', public._id('i', 1), 'quantity', '0.5', 'unit', 'kg'))))))) as p4 \gset
-- Bought at the first alone, at 40 the kilo: the second's plates cost it too.
select public._as(:mari, 'com', format('select public.save_purchase(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('b', 1), 'location_id', :'loc', 'at', now(), 'sent', now(),
  'lines', jsonb_build_array(jsonb_build_object('id', public._id('j', 1), 'supply_id', public._id('i', 1), 'name', 'Pollo', 'quantity', '10', 'unit', 'kg', 'paid', '400'))))) as p5 \gset
update servicio.recipe_line set from_at = now() - interval '1 hour' where workspace_id = :'ws';
select public.chk('0 two places, a dish, its recipe and what was paid', concat_ws(' ', :'p1', :'p2', :'p3', :'p4', :'p5') = 'ok ok ok ok ok', concat_ws(' ', :'p1', :'p2', :'p3', :'p4', :'p5'));

create function public._vende(p_ws uuid, p_loc uuid, p_n integer, p_q integer, p_channel text, p_method text, p_tip text)
returns text language sql as $$
  select concat_ws(' ', public._as('0146aaaa-0000-4000-8000-000000000001', 'x', format('select public.take_order(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('o', p_n), 'location_id', p_loc, 'channel', p_channel, 'eat', 'llevar', 'taken_at', now(),
      'lines', jsonb_build_array(jsonb_build_object('id', public._id('l', p_n), 'dish_id', public._id('d', 1), 'name', 'Mole', 'price', '100', 'quantity', p_q))))),
    public._as('0146aaaa-0000-4000-8000-000000000001', 'x', format('select public.pay_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', p_n), jsonb_build_array(jsonb_build_object('id', public._id('c', p_n), 'method', p_method, 'amount', (p_q * 100)::text, 'tip', p_tip)), now()))) $$;
create function public._caja(p_ws uuid, p_loc uuid, p_n integer)
returns text language sql as $$
  select concat_ws(' ', public._as('0146aaaa-0000-4000-8000-000000000001', 'x', format('select public.open_till(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('t', p_n), 'location_id', p_loc, 'name', 'Caja ' || p_n, 'float', '100', 'at', now()))),
    public._as('0146aaaa-0000-4000-8000-000000000001', 'x', format('select public.count_till(%L, %L, %L::jsonb)', p_ws, public._id('t', p_n), jsonb_build_object('id', public._id('n', p_n), 'counted', '90', 'closes', true, 'at', now())))) $$;
select concat_ws(' ', public._caja(:'ws', :'loc', 1), public._caja(:'ws', :'loc2', 2), public._vende(:'ws', :'loc', 1, 1, 'mostrador', 'efectivo', '10'), public._vende(:'ws', :'loc2', 2, 3, 'mostrador', 'efectivo', '0'), public._vende(:'ws', :'loc2', 3, 2, 'rappi', 'plataforma', '0')) as v \gset
select public.chk('0.1 a till closed at each, one sale at the first and two at the second', :'v' = 'ok ok ok ok ok ok ok ok ok ok', :'v');

-- Each read, of a place or of all: under `p_as` and its name.
create function public._lee(p_who uuid, p_as text, p_ws uuid, p_hoy date, p_loc uuid)
returns text language sql as $$
  select string_agg(public._as(p_who, p_as || '.' || f, format('select public.%s(p_workspace_id => %L, p_from => %L, p_to => %L%s)', f, p_ws, d, h, case when p_loc is null then '' else format(', p_location_id => %L', p_loc) end)), ' ' order by f)
    from (select f, p_hoy::text as d, p_hoy::text as h from unnest(array['kitchen_sales', 'kitchen_sales_detail', 'kitchen_margin', 'app_fees', 'kitchen_history']) f
          union all select 'done_against_post', (now() - interval '1 day')::text, (now() + interval '1 day')::text) x $$;

-- ---- 1. one place's and every place's ----------------------------------------------------
select concat_ws(' ', public._lee(:mari, 'todas', :'ws', :'hoy', null), public._lee(:mari, 'uno', :'ws', :'hoy', :'loc'), public._lee(:mari, 'dos', :'ws', :'hoy', :'loc2')) as r \gset
select public.chk('1.0 the owner reads the six, of all and of each', :'r' = 'ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok ok', :'r');
create function public._cobro(p_as text)
returns numeric language sql as $$ select coalesce(sum((s ->> 'charged')::numeric), 0) from jsonb_array_elements(public._body(p_as || '.kitchen_sales') -> 'sales') s $$;
select public.chk('1.1 what was charged: each its own, and together all', public._cobro('uno') = 100 and public._cobro('dos') = 500 and public._cobro('todas') = 600, concat_ws(' ', public._cobro('uno'), public._cobro('dos'), public._cobro('todas')));
select public.chk('1.2 and each beside the other, the most first', public._body('todas.kitchen_sales') -> 'places' = jsonb_build_array(
  jsonb_build_object('location_id', :'loc2', 'payments', 2, 'charged', '500.00', 'tips', '0.00'), jsonb_build_object('location_id', :'loc', 'payments', 1, 'charged', '100.00', 'tips', '10.00'))
  and jsonb_array_length(public._body('uno.kitchen_sales') -> 'places') = 1, public._body('todas.kitchen_sales') ->> 'places');
select public.chk('1.3 the tills closed are of the place asked', (select array_agg(jsonb_array_length(public._body(q || '.kitchen_sales') -> 'tills') order by q) from unnest(array['uno', 'dos', 'todas']) q) = array[1, 2, 1]
  and public._body('dos.kitchen_sales') #>> '{tills,0,location_id}' = :'loc2', public._body('dos.kitchen_sales') ->> 'tills');
select public.chk('1.4 how many and what', (select array_agg((public._body(q || '.kitchen_sales_detail') ->> 'sales') || '/' || (public._body(q || '.kitchen_sales_detail') #>> '{dishes,0,quantity}') order by q) from unnest(array['uno', 'dos', 'todas']) q) = array['2/5', '3/6', '1/1'],
  public._body('dos.kitchen_sales_detail')::text);
select public.chk('1.5 what it left: each plate at what the kitchen paid, wherever it was bought', public._body('uno.kitchen_margin') -> 'known' = '{"sold": "100.00", "cost": "20.00"}' and public._body('dos.kitchen_margin') -> 'known' = '{"sold": "500.00", "cost": "100.00"}'
  and public._body('todas.kitchen_margin') -> 'known' = '{"sold": "600.00", "cost": "120.00"}', concat_ws(' ', public._body('uno.kitchen_margin') -> 'known', public._body('dos.kitchen_margin') -> 'known', public._body('todas.kitchen_margin') -> 'known'));
select public.chk('1.6 what the apps kept', (select array_agg(jsonb_array_length(public._body(q || '.app_fees') -> 'orders') order by q) from unnest(array['uno', 'dos', 'todas']) q) = array[1, 1, 0], public._body('todas.app_fees')::text);
select public.chk('1.7 who did what: the difference of each till, there; the menu, of no place, only with them all', (select array_agg((select string_agg(distinct e ->> 'location_id', ',') from jsonb_array_elements(public._body(q || '.kitchen_history') -> 'rows') e) order by q) from unnest(array['uno', 'dos']) q) = array[:'loc2', :'loc']
  and jsonb_array_length(public._body('todas.kitchen_history') -> 'rows') = jsonb_array_length(public._body('uno.kitchen_history') -> 'rows') + jsonb_array_length(public._body('dos.kitchen_history') -> 'rows')
    + (select count(*) from jsonb_array_elements(public._body('todas.kitchen_history') -> 'rows') e where e ->> 'what' = 'menu' and e ->> 'location_id' is null), public._body('todas.kitchen_history') ->> 'rows');

-- ---- 2. a place that is not hers -----------------------------------------------------------
select public._lee(:mari, 'ajena', :'ws', :'hoy', :'ajeno') as r2 \gset
select public.chk('2.0 of another kitchen''s place, nothing: a day with no sales', :'r2' = 'ok ok ok ok ok ok' and public._body('ajena.kitchen_sales') ->> 'sales' = '[]' and public._body('ajena.kitchen_sales') ->> 'tills' = '[]'
  and public._body('ajena.kitchen_margin') ->> 'sold' = '0.00' and public._body('ajena.kitchen_history') ->> 'rows' = '[]' and public._body('ajena.app_fees') ->> 'orders' = '[]', :'r2');
select public._lee(:otra, 'de_otra', :'ws', :'hoy', :'loc') as r3 \gset
select public.chk('2.1 and another kitchen reads none of this one''s', :'r3' = '42501 42501 42501 42501 42501 42501', :'r3');

-- ---- 3. a manager of one alone --------------------------------------------------------------
select public._as(:mari, 'pon', format('select public.save_person(%L, %L::jsonb)', :'ws', jsonb_build_object('id', (select id from servicio.person where workspace_id = :'ws' and user_id = :jefa), 'places', jsonb_build_array(:'loc')))) as j \gset
insert into servicio.manager_rule (workspace_id, what, set_by) values (:'ws', 'numeros', :mari);
select concat_ws(' ', :'j', public._lee(:jefa, 'jefa', :'ws', :'hoy', null), public._lee(:jefa, 'jefa2', :'ws', :'hoy', :'loc2')) as r4 \gset
select public.chk('3.0 she reads the six, and asked for all they are her place''s', :'r4' = 'ok ok ok ok ok ok ok ok ok ok ok ok ok' and public._cobro('jefa') = 100 and public._body('jefa.kitchen_margin') -> 'known' = public._body('uno.kitchen_margin') -> 'known'
  and jsonb_array_length(public._body('jefa.kitchen_sales') -> 'places') = 1 and jsonb_array_length(public._body('jefa.app_fees') -> 'orders') = 0, :'r4' || (public._body('jefa.kitchen_margin') ->> 'known'));
select public.chk('3.1 of the other, asked by its id, nothing', public._cobro('jefa2') = 0 and public._body('jefa2.kitchen_margin') ->> 'sold' = '0.00' and public._body('jefa2.kitchen_history') ->> 'rows' = '[]' and public._body('jefa2.kitchen_sales') ->> 'tills' = '[]', public._body('jefa2.kitchen_margin')::text);
select public.chk('3.2 what an app keeps is every place''s: she reads it and does not change it', public._body('jefa.app_fees') ->> 'changes' = 'false' and public._body('todas.app_fees') ->> 'changes' = 'true', public._body('jefa.app_fees')::text);
select public._as(:jefa, 'x', format('select to_jsonb(public.supply_prices(%L))', :'ws')) as r5 \gset
select public.chk('3.3 nor does she read what each supply costs', :'r5' = '42501', :'r5');
delete from servicio.manager_rule where workspace_id = :'ws' and what = 'numeros';
select public._lee(:jefa, 'sin', :'ws', :'hoy', :'loc') as r6 \gset
select public.chk('3.4 with the numbers kept from her by the owner, the tills alone', :'r6' = '42501 ok ok 42501 ok 42501' and public._body('sin.kitchen_sales') -> 'sales' = 'null' and public._body('sin.kitchen_sales') -> 'places' = 'null', :'r6');

select public._as(:mari, 'tira', format('select public.save_waste(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('w', 1), 'location_id', :'loc2', 'supply_id', public._id('i', 1), 'name', 'Pollo', 'quantity', '1', 'unit', 'kg', 'reason', 'sobro', 'at', now(), 'sent', now()))) as w1 \gset
create function public._cuantas(p_ws uuid, p_f text, p_que text, p_loc uuid)
returns text language sql as $$
  select public._as('0146aaaa-0000-4000-8000-000000000001', 'son', format('select public.%I(p_workspace_id => %L, p_location_id => %L)', p_f, p_ws, p_loc)) || jsonb_array_length(public._body('son') -> p_que) $$;
select concat_ws(' ', public._cuantas(:'ws', 'kitchen_purchases', 'purchases', null), public._cuantas(:'ws', 'kitchen_purchases', 'purchases', :'loc'), public._cuantas(:'ws', 'kitchen_purchases', 'purchases', :'loc2'),
  public._cuantas(:'ws', 'kitchen_waste', 'waste', null), public._cuantas(:'ws', 'kitchen_waste', 'waste', :'loc'), public._cuantas(:'ws', 'kitchen_waste', 'waste', :'loc2')) as w2 \gset
select public.chk('3.5 what was bought and what was thrown away: of all, and of each', :'w1' = 'ok' and :'w2' = 'ok1 ok1 ok0 ok1 ok0 ok1', :'w1' || ' ' || :'w2');

-- ---- 3b. the cash in no till, by place ------------------------------------------------------
-- Charged a minute before any till was open: a hundred at the first, three hundred at the second.
create function public._sin_caja(p_ws uuid, p_loc uuid, p_n integer, p_q integer)
returns text language sql as $$
  select concat_ws(' ', public._as('0146aaaa-0000-4000-8000-000000000001', 'x', format('select public.take_order(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('o', p_n), 'location_id', p_loc, 'channel', 'mostrador', 'eat', 'llevar', 'taken_at', now() - interval '1 minute',
      'lines', jsonb_build_array(jsonb_build_object('id', public._id('l', p_n), 'dish_id', public._id('d', 1), 'name', 'Mole', 'price', '100', 'quantity', p_q))))),
    public._as('0146aaaa-0000-4000-8000-000000000001', 'x', format('select public.pay_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', p_n), jsonb_build_array(jsonb_build_object('id', public._id('c', p_n), 'method', 'efectivo', 'amount', (p_q * 100)::text, 'tip', '0')), now() - interval '1 minute'))) $$;
select public._id('x', 3) as loc3 \gset
select concat_ws(' ', public._as(:mari, 'x', format('select public.save_place(%L, %L::jsonb)', :'ws', jsonb_build_object('id', :'loc3', 'name', 'Mercado'))), public._sin_caja(:'ws', :'loc', 11, 1), public._sin_caja(:'ws', :'loc2', 12, 3),
  public._as(:mari, 'c1', format('select public.my_tills(%L, %L)', :'ws', ((now() - interval '1 minute') at time zone servicio.kitchen_zone(:'ws'))::date)), public._as(:jefa, 'c2', format('select public.my_tills(%L, %L)', :'ws', ((now() - interval '1 minute') at time zone servicio.kitchen_zone(:'ws'))::date))) as r7 \gset
select public.chk('3.6 ⚠️ each place its own, one just opened none, and together what is said of all', :'r7' = 'ok ok ok ok ok ok ok' and public._body('c1') -> 'outside_by_place' = jsonb_build_object(:'loc', '100.00', :'loc2', '300.00')
  and public._body('c1') ->> 'outside' = '400.00', :'r7' || (public._body('c1') - 'tills')::text);
select public.chk('3.7 a manager of one alone, that one''s', public._body('c2') -> 'outside_by_place' = jsonb_build_object(:'loc', '100.00') and public._body('c2') ->> 'outside' = '100.00', (public._body('c2') - 'tills')::text);

-- ---- 4. who may call them --------------------------------------------------------------------
select public.chk('4 one of each, a client''s and nobody''s with no account; what cuts them, nobody''s', (select count(*) = 8 and bool_and(p.prosecdef and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    and pg_get_function_arguments(p.oid) like '%p_location_id uuid DEFAULT NULL::uuid' and obj_description(p.oid, 'pg_proc') like '%0146%')
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('kitchen_sales', 'kitchen_sales_detail', 'kitchen_margin', 'app_fees', 'kitchen_history', 'done_against_post', 'kitchen_purchases', 'kitchen_waste'))
  and not has_function_privilege('authenticated', 'servicio.places_read(uuid)', 'execute'));


select n, case when passed then 'ok' else 'FAIL' end as r, label, case when passed is not true then detail end as detail from public._verify order by n;

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 21 then
    raise exception 'expected 21 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
