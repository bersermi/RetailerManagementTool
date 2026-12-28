-- ============================================================================
-- 0113 — a kitchen's dishes: saved by its owner or a manager, marked out by anybody who
-- works there, read by a neighbour one kitchen at a time.
--
-- Three kitchens, the ones every card of the menu is tried with: *Desde casa*, three
-- dishes with a name and a price; *Restaurante*, forty dishes in five categories with
-- sizes, four groups and extras; and one that never uses it.
--
-- Section 1 the shape and who may call what. 2 a dish with a name and a price, and what
-- is refused. 3 a repeated send, and two phones on one dish. 4 the restaurant's menu.
-- 5 when a dish can be sold, and *Hoy ya no hay* at midnight. 6 who may do what.
-- 7 the neighbour. 8 the photo. 9 what stayed as it was, two hundred dishes, and the
-- kitchen deleted.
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

create or replace function public._try(p_sql text)
returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate;
end;
$$;
grant execute on function public._try(text) to authenticated, anon;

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
create function public._save(p_who uuid, p_as text, p_ws uuid, p_changes jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_dishes(%L, %L::jsonb)', p_ws, p_changes))
$$;
create function public._out(p_who uuid, p_ws uuid, p_what text, p_id uuid, p_out boolean, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, 'out', format('select public.set_dish_out(%L, %L, %L, %L, %L)', p_ws, p_what, p_id, p_out, p_at))
$$;
-- An id a phone would make, readable here: a letter for the kind, then its number.
create function public._id(p_kind text, p_n integer)
returns uuid language sql immutable as $$
  select (lpad(to_hex(ascii(p_kind)), 8, '0') || '-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid
$$;
create function public._one(p_as text, p_list text, p_id uuid)
returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> p_list) e where e ->> 'id' = p_id::text
$$;

\set mari    '\'0113aaaa-0000-4000-8000-000000000001\''
\set gerente '\'0113aaaa-0000-4000-8000-000000000002\''
\set cook    '\'0113aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0113aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0113aaaa-0000-4000-8000-000000000005\''
\set ana     '\'0113aaaa-0000-4000-8000-000000000006\''
\set lupe    '\'0113aaaa-0000-4000-8000-000000000007\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0113@example.mx', jsonb_build_object('full_name', n || ' 0113')
  from (values (:mari, 'mari'), (:gerente, 'gerente'), (:cook, 'cook'), (:tere, 'tere'),
               (:tendera, 'tendera'), (:ana, 'ana'), (:lupe, 'lupe')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0113', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0113', p_kind => 'cocina') as casa \gset
select public._es(:lupe);
select onboard_workspace(p_display_name => 'Sin menu 0113', p_kind => 'cocina') as nunca \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0113') as ws_t \gset
reset role;
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :gerente, 'manager', 'Gerente 0113'), (:'ws', :cook, 'staff', 'Cook 0113');
-- The restaurant on Tijuana's clock, hours behind the server's.
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';


-- ---- 1. the shape ---------------------------------------------------------------------
select public.chk('1.1 no client role holds any right on the six tables',
  (select count(*) from pg_tables where schemaname = 'servicio'
     and tablename in ('menu_category', 'menu_group', 'menu_option', 'menu_item', 'menu_item_size', 'menu_item_group')) = 6
  and not exists (select 1 from information_schema.role_table_grants g
                   where g.table_schema = 'servicio' and g.table_name like 'menu\_%'
                     and g.grantee in ('anon', 'authenticated', 'PUBLIC')));
select public.chk('1.2 the four functions execute for the signed-in alone, and no helper of theirs for a client',
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
     from unnest(array['public.kitchen_dishes(uuid)', 'public.save_dishes(uuid, jsonb, uuid)', 'public.dishes_of(uuid)',
                       'public.set_dish_out(uuid, text, uuid, boolean, timestamptz, uuid, uuid)']::regprocedure[]) f)
  and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                   where n.nspname = 'servicio'
                     and (p.proname like 'menu\_%' or p.proname like 'dish\_%' or p.proname in ('dishes_answer', 'group_as_saved'))
                     and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))));
select public.chk('1.3 Wera''s switch is there, off',
  (select not is_on from servicio.feature_switch where name = 'platillos'));
select public._save(:tere, 'off', :'casa', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 1), 'name', 'Tamal', 'price', '20')))) as r_off \gset
select public._save(:tere, 'off-rm', :'casa', jsonb_build_object('remove', jsonb_build_object('dishes', jsonb_build_array(public._id('d', 1))))) as r_off_rm \gset
select public.chk('1.4 off, a save is refused and a removal is not', :'r_off' = 'TD024' and :'r_off_rm' = 'ok'
  and public._body('off-rm') -> 'offered' = 'false'::jsonb, :'r_off' || ' ' || :'r_off_rm');
update servicio.feature_switch set is_on = true where name = 'platillos';


-- ---- 2. a name and a price --------------------------------------------------------------
select public._as(:tere, 'nada', format('select public.kitchen_dishes(%L)', :'casa')) as r0 \gset
select public.chk('2.1 with none: three empty lists, offered, and today in her zone', :'r0' = 'ok'
  and public._body('nada') = jsonb_build_object('offered', true, 'categories', '[]'::jsonb, 'groups', '[]'::jsonb,
        'places', '[]'::jsonb, 'dishes', '[]'::jsonb, 'today', to_char(now() at time zone 'America/Mexico_City', 'YYYY-MM-DD')), public._body('nada')::text);
select public._save(:tere, 'casa', :'casa', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 1), 'name', E'  Tamal \n de   mole ', 'price', '20'),
  jsonb_build_object('id', public._id('d', 2), 'name', 'Atole ☕', 'price', '15.50', 'position', 1),
  jsonb_build_object('id', public._id('d', 3), 'name', 'Torta', 'price', '45.00', 'position', 2)))) as r_casa \gset
select public.chk('2.2 three dishes with a name and a price: kept, in order, on sale, with nothing else asked',
  :'r_casa' = 'ok' and (select string_agg(concat_ws('|', e ->> 'name', e ->> 'price', e ->> 'active', e ->> 'out'), ' · ')
                          from jsonb_array_elements(public._body('casa') -> 'dishes') e)
                       = 'Tamal de mole|20.00|true|false · Atole ☕|15.50|true|false · Torta|45.00|true|false',
  coalesce(public._body('casa')::text, :'r_casa'));
select public.chk('2.3 a dish saved is the menu in use at her kitchen',
  (select state from servicio.kitchen_feature where workspace_id = :'casa' and feature = 'menu') = 'on');

create table public._mal (label text, changes jsonb, want text);
insert into public._mal values
  ('no name',            '{"name": " ", "price": "20"}', '22023'),
  ('no price, no size',  '{"name": "X"}', '22023'),
  ('negative',           '{"name": "X", "price": "-5"}', '22023'),
  ('zero',               '{"name": "X", "price": "0"}', '22023'),
  ('a float',            '{"name": "X", "price": 20.5}', '22023'),
  ('three decimals',     '{"name": "X", "price": "20.555"}', '22023'),
  ('price and sizes',    jsonb_build_object('name', 'X', 'price', '20', 'sizes', jsonb_build_array(jsonb_build_object('id', public._id('s', 90), 'name', 'Chico', 'price', '10'))), '22023'),
  ('a size, no price',   jsonb_build_object('name', 'X', 'sizes', jsonb_build_array(jsonb_build_object('id', public._id('s', 90), 'name', 'Chico'))), '22023'),
  ('81 letters',         jsonb_build_object('name', repeat('ñ', 81), 'price', '20'), '22023'),
  ('an unknown key',     '{"name": "X", "price": "20", "precio": "30"}', '22023'),
  ('an hour alone',      '{"name": "X", "price": "20", "from_minute": 480}', '22023'),
  ('hours backwards',    '{"name": "X", "price": "20", "from_minute": 720, "to_minute": 480}', '22023'),
  ('an eighth day',      '{"name": "X", "price": "20", "days": [8]}', '22023'),
  ('a null day',         '{"name": "X", "price": "20", "days": [null]}', '22023'),
  ('another''s photo',   jsonb_build_object('name', 'X', 'price', '20', 'photo_path', gen_random_uuid() || '/' || gen_random_uuid()), '22023'),
  ('a group not there',  jsonb_build_object('name', 'X', 'price', '20', 'groups', jsonb_build_array(public._id('g', 90))), 'TD034'),
  ('a category not there', jsonb_build_object('name', 'X', 'price', '20', 'category_id', public._id('c', 90)), 'TD034');
select coalesce(string_agg(label || ' ' || got, ', ') filter (where got <> want), '') as mal, count(*) as mal_n
  from (select label, want, public._save(:tere, 'mal', :'casa', jsonb_build_object('dishes', jsonb_build_array(
                 changes || jsonb_build_object('id', public._id('d', 90))))) as got from public._mal) x \gset
select public.chk('2.4 seventeen dishes that are not one are refused by the code the phone reads, and none is kept',
  :'mal' = '' and :mal_n = 17
  and not exists (select 1 from servicio.menu_item where workspace_id = :'casa' and id = public._id('d', 90)), :'mal');
select public._save(:tere, 'mal', :'casa', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 4), 'name', 'Bueno', 'price', '20'),
  jsonb_build_object('id', public._id('d', 5), 'name', 'Malo', 'price', '-1')))) as r_half \gset
select public.chk('2.5 one bad dish in a save and none of it is written', :'r_half' = '22023'
  and (select count(*) from servicio.menu_item where workspace_id = :'casa') = 3);


-- ---- 3. a repeated send, and two phones --------------------------------------------------
select (public._one('casa', 'dishes', public._id('d', 1)) ->> 'version')::integer as v1 \gset
select public._save(:tere, 'otra', :'casa', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 1), 'name', 'Tamal de mole', 'price', '20')))) as r_rep \gset
select public.chk('3.1 a new dish sent again after a lost reply is that dish, once, and its version stays',
  :'r_rep' = 'ok' and public._body('otra') = public._body('casa'), :'r_rep');
select public._save(:tere, 'b', :'casa', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 1), 'seen', :v1, 'name', 'Tamal de mole', 'price', '22')))) as r_b \gset
select public._save(:tere, 'a', :'casa', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 2), 'seen', :v1, 'name', 'Atole de fresa', 'price', '16', 'position', 1),
  jsonb_build_object('id', public._id('d', 1), 'seen', :v1, 'name', 'Tamal verde', 'price', '20')))) as r_a \gset
select public.chk('3.2 two phones on one dish: the second is told, and nothing of its save is written',
  :'r_b' = 'ok' and :'r_a' = 'TD034'
  and (select string_agg(name || ' ' || price, ', ' order by position) from servicio.menu_item where workspace_id = :'casa')
      = 'Tamal de mole 22.00, Atole ☕ 15.50, Torta 45.00', :'r_b' || ' ' || :'r_a');
select public._save(:tere, 'b2', :'casa', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 1), 'seen', :v1, 'name', 'Tamal de mole', 'price', '22')))) as r_b2 \gset
select public.chk('3.3 the edit that did land, sent again with the version it saw, is answered and not told off',
  :'r_b2' = 'ok' and public._body('b2') = public._body('b'), :'r_b2');
select public._save(:tere, 'rm', :'casa', jsonb_build_object('remove', jsonb_build_object('dishes', jsonb_build_array(public._id('d', 1))))) as r_rm \gset
select public._save(:tere, 'rm2', :'casa', jsonb_build_object('remove', jsonb_build_object('dishes', jsonb_build_array(public._id('d', 1))))) as r_rm2 \gset
select public._save(:tere, 'tarde', :'casa', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 1), 'seen', :v1 + 1, 'name', 'Tamal de mole', 'price', '23')))) as r_late \gset
select public.chk('3.4 removed, and removed again, is gone; an edit of it from another phone is told, not a new dish',
  :'r_rm' = 'ok' and :'r_rm2' = 'ok' and jsonb_array_length(public._body('rm2') -> 'dishes') = 2 and :'r_late' = 'TD034',
  concat_ws(' ', :'r_rm', :'r_rm2', :'r_late'));
select public._save(:tere, 'deshacer', :'casa', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 1), 'name', 'Tamal de mole', 'price', '22')))) as r_undo \gset
select public.chk('3.5 undone, it is back with its id, and its first version is a moment and not 1',
  :'r_undo' = 'ok' and (public._one('deshacer', 'dishes', public._id('d', 1)) ->> 'version')::integer
    = extract(epoch from (now() - timestamptz '2026-01-01 00:00:00+00'))::integer, :'r_undo');


-- ---- 4. the restaurant ------------------------------------------------------------------
-- Five categories, four groups, forty dishes: 1 to 30 with a price; 31 to 40 with three
-- sizes; 1 to 10 choose a guisado and may add extras; 11 asks for two salsas.
select jsonb_build_object(
  'categories', (select jsonb_agg(jsonb_build_object('id', public._id('c', n), 'name', 'Parte ' || n, 'position', n)) from generate_series(1, 5) n),
  'groups', jsonb_build_array(
    jsonb_build_object('id', public._id('g', 1), 'name', 'Elige tu guisado', 'min_choices', 1, 'max_choices', 1, 'options', jsonb_build_array(
      jsonb_build_object('id', public._id('o', 1), 'name', 'Mole'), jsonb_build_object('id', public._id('o', 2), 'name', 'Tinga'))),
    jsonb_build_object('id', public._id('g', 2), 'name', 'Extras', 'min_choices', 0, 'position', 1, 'options', jsonb_build_array(
      jsonb_build_object('id', public._id('o', 3), 'name', 'Con huevo', 'extra_price', '15'))),
    jsonb_build_object('id', public._id('g', 3), 'name', 'Salsas', 'min_choices', 2, 'max_choices', 2, 'position', 2, 'options', jsonb_build_array(
      jsonb_build_object('id', public._id('o', 4), 'name', 'Verde'), jsonb_build_object('id', public._id('o', 5), 'name', 'Roja'))),
    jsonb_build_object('id', public._id('g', 4), 'name', 'Sin usar', 'position', 3, 'options', jsonb_build_array(
      jsonb_build_object('id', public._id('o', 6), 'name', 'Nada')))),
  'dishes', (select jsonb_agg(jsonb_build_object('id', public._id('d', n), 'name', 'Platillo ' || n, 'position', n,
                       'category_id', public._id('c', 1 + n % 5))
                     || case when n > 30 then jsonb_build_object('sizes', jsonb_build_array(
                          jsonb_build_object('id', public._id('s', n * 10 + 1), 'name', 'Chico', 'price', '30'),
                          jsonb_build_object('id', public._id('s', n * 10 + 2), 'name', 'Mediano', 'price', '45'),
                          jsonb_build_object('id', public._id('s', n * 10 + 3), 'name', 'Grande', 'price', '60')))
                        else jsonb_build_object('price', (20 + n)::text) end
                     || case when n <= 10 then jsonb_build_object('groups', jsonb_build_array(public._id('g', 1), public._id('g', 2)))
                             when n = 11 then jsonb_build_object('groups', jsonb_build_array(public._id('g', 3))) else '{}'::jsonb end)
               from generate_series(1, 40) n)) as menu \gset
select public._save(:mari, 'm', :'ws', :'menu'::jsonb) as r_m \gset
select public.chk('4.1 forty dishes, five categories, four groups and thirty sizes in one save', :'r_m' = 'ok'
  and jsonb_array_length(public._body('m') -> 'dishes') = 40 and jsonb_array_length(public._body('m') -> 'categories') = 5
  and jsonb_array_length(public._body('m') -> 'groups') = 4
  and (select sum(jsonb_array_length(e -> 'sizes')) from jsonb_array_elements(public._body('m') -> 'dishes') e) = 30, :'r_m');
select public._as(:cook, 'cook', format('select public.kitchen_dishes(%L)', :'ws')) as r_cook \gset
select public.chk('4.2 her cook reads what the save answered', :'r_cook' = 'ok' and public._body('cook') = public._body('m'), :'r_cook');
select public._save(:gerente, 'm2', :'ws', :'menu'::jsonb) as r_m2 \gset
select public.chk('4.3 the whole menu sent again changes nothing', :'r_m2' = 'ok' and public._body('m2') = public._body('m'), :'r_m2');
select public.chk('4.4 the ids of another kitchen are its own: hers and Tere''s dish 1 are two dishes',
  (select string_agg(name, ', ' order by name) from servicio.menu_item where id = public._id('d', 1)) = 'Platillo 1, Tamal de mole');
select (public._one('m', 'groups', public._id('g', 1)) ->> 'version')::integer as g1,
       (public._one('m', 'dishes', public._id('d', 1)) ->> 'version')::integer as d1,
       (public._one('m', 'dishes', public._id('d', 31)) ->> 'version')::integer as d31 \gset
select public._out(:cook, :'ws', 'opcion', public._id('o', 1), true) as r_o1 \gset
select public._save(:mari, 'g', :'ws', jsonb_build_object('groups', jsonb_build_array(
  jsonb_build_object('id', public._id('g', 1), 'seen', :g1, 'name', 'Elige tu guisado', 'min_choices', 1, 'max_choices', 1, 'options', jsonb_build_array(
    jsonb_build_object('id', public._id('o', 7), 'name', 'Chicharrón', 'extra_price', '5.5'),
    jsonb_build_object('id', public._id('o', 1), 'name', 'Mole poblano')))))) as r_g \gset
select public.chk('4.5 a group changed once: one option gone, one new and first, one renamed and still out today; its version moves, its dishes'' do not',
  :'r_g' = 'ok' and (select string_agg(concat_ws('|', e ->> 'name', e ->> 'extra_price', (e ->> 'out_on') is not null), ' · ')
                       from jsonb_array_elements(public._one('g', 'groups', public._id('g', 1)) -> 'options') e) = 'Chicharrón|5.50|f · Mole poblano|0.00|t'
  and (public._one('g', 'groups', public._id('g', 1)) ->> 'version')::integer = :g1 + 1
  and (public._one('g', 'dishes', public._id('d', 1)) ->> 'version')::integer = :d1, coalesce(public._one('g', 'groups', public._id('g', 1))::text, :'r_g'));
select public._save(:mari, 'x', :'ws', jsonb_build_object('groups', jsonb_build_array(
         jsonb_build_object('id', public._id('g', 9), 'name', 'Vacío', 'options', '[]'::jsonb)))) as r_empty,
       public._save(:mari, 'x', :'ws', jsonb_build_object('groups', jsonb_build_array(
         jsonb_build_object('id', public._id('g', 9), 'name', 'Al revés', 'min_choices', 2, 'max_choices', 1,
                            'options', jsonb_build_array(jsonb_build_object('id', public._id('o', 90), 'name', 'A')))))) as r_minmax,
       public._save(:mari, 'x', :'ws', jsonb_build_object('groups', jsonb_build_array(
         jsonb_build_object('id', public._id('g', 9), 'name', 'Ajena',
                            'options', jsonb_build_array(jsonb_build_object('id', public._id('o', 3), 'name', 'A')))))) as r_ajena,
       public._save(:mari, 'x', :'ws', jsonb_build_object('groups', jsonb_build_array(
         jsonb_build_object('id', public._id('g', 1), 'seen', :g1, 'name', 'Tarde',
                            'options', jsonb_build_array(jsonb_build_object('id', public._id('o', 1), 'name', 'A')))))) as r_gtarde \gset
select public.chk('4.6 a group with no options, a maximum below the minimum and another group''s option are refused; one changed since is told',
  :'r_empty' = '22023' and :'r_minmax' = '22023' and :'r_ajena' = '22023' and :'r_gtarde' = 'TD034',
  concat_ws(' ', :'r_empty', :'r_minmax', :'r_ajena', :'r_gtarde'));
select public._save(:mari, 'quita', :'ws', jsonb_build_object('remove', jsonb_build_object(
  'categories', jsonb_build_array(public._id('c', 2)), 'groups', jsonb_build_array(public._id('g', 2))))) as r_quita \gset
select public.chk('4.7 a category taken off leaves its dishes with none, a group leaves its dishes; those dishes move a version',
  :'r_quita' = 'ok' and jsonb_array_length(public._body('quita') -> 'dishes') = 40
  and public._one('quita', 'dishes', public._id('d', 1)) -> 'category_id' = 'null'::jsonb
  and public._one('quita', 'dishes', public._id('d', 1)) -> 'groups' = jsonb_build_array(public._id('g', 1))
  and (public._one('quita', 'dishes', public._id('d', 1)) ->> 'version')::integer = :d1 + 2
  and (public._one('quita', 'dishes', public._id('d', 31)) ->> 'version')::integer = :d31 + 1
  and (public._one('quita', 'dishes', public._id('d', 12)) ->> 'version') = (public._one('m', 'dishes', public._id('d', 12)) ->> 'version'),
  coalesce(public._one('quita', 'dishes', public._id('d', 1))::text, :'r_quita'));

-- *Deshacer* of an import, after other people went on working on it.
select public._save(:mari, 'imp', :'ws', jsonb_build_object(
  'categories', jsonb_build_array(jsonb_build_object('id', public._id('c', 20), 'name', 'Traída')),
  'groups', jsonb_build_array(jsonb_build_object('id', public._id('g', 20), 'name', 'Traído', 'options', jsonb_build_array(jsonb_build_object('id', public._id('o', 20), 'name', 'A')))),
  'dishes', jsonb_build_array(jsonb_build_object('id', public._id('d', 80), 'name', 'Traído', 'price', '10', 'category_id', public._id('c', 20))))) as i1 \gset
select (public._one('imp', 'dishes', public._id('d', 80)) ->> 'version')::integer as v80 \gset
select public._save(:gerente, 'despues', :'ws', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 80), 'seen', :v80, 'name', 'Traído y cambiado', 'price', '11'),
  jsonb_build_object('id', public._id('d', 81), 'name', 'Hecho después', 'price', '12', 'category_id', public._id('c', 20), 'groups', jsonb_build_array(public._id('g', 20)))))) as i2 \gset
select public._save(:mari, 'desh', :'ws', jsonb_build_object('remove', jsonb_build_object('categories', jsonb_build_array(public._id('c', 20)),
  'groups', jsonb_build_array(public._id('g', 20)), 'dishes', jsonb_build_array(public._id('d', 80))))) as i3 \gset
select public.chk('4.8 an import undone: a dish somebody changed since goes with it, never TD034; one made since stays, with no category and no group',
  :'i1' = 'ok' and :'i2' = 'ok' and :'i3' = 'ok' and public._one('desh', 'dishes', public._id('d', 80)) is null
  and public._one('desh', 'dishes', public._id('d', 81)) ->> 'name' = 'Hecho después'
  and public._one('desh', 'dishes', public._id('d', 81)) -> 'category_id' = 'null'::jsonb
  and public._one('desh', 'dishes', public._id('d', 81)) -> 'groups' = '[]'::jsonb, concat_ws(' ', :'i1', :'i2', :'i3'));
select public._save(:mari, 'x', :'ws', jsonb_build_object('remove', jsonb_build_object('dishes', jsonb_build_array(public._id('d', 81))))) as i4 \gset

-- ---- 5. when it can be sold --------------------------------------------------------------
-- A day of hers, and the last minute of it and the first of the next, on her clock.
select (now() at time zone 'America/Tijuana')::date as hoy \gset
select (:'hoy'::date + time '23:59') at time zone 'America/Tijuana' as antes,
       (:'hoy'::date + 1 + time '00:01') at time zone 'America/Tijuana' as despues,
       (:'hoy'::date + time '12:00') at time zone 'America/Tijuana' as comida \gset
select public._out(:cook, :'ws', 'platillo', public._id('d', 20), true) as r_out \gset
select public.chk('5.1 Hoy ya no hay, by her cook: out until 23:59 of her day, back at 00:01, nobody touching it',
  :'r_out' = 'ok' and public._body('out') = jsonb_build_object('id', public._id('d', 20), 'found', true, 'out_on', :'hoy')
  and not servicio.dish_sellable(:'ws', public._id('d', 20), :'antes') and servicio.dish_sellable(:'ws', public._id('d', 20), :'despues'),
  public._body('out')::text);
select public.chk('5.2 and the version of the dish did not move',
  (select version from servicio.menu_item where workspace_id = :'ws' and id = public._id('d', 20))
    = (public._one('m', 'dishes', public._id('d', 20)) ->> 'version')::integer);
select public._out(:cook, :'ws', 'platillo', public._id('d', 20), false) as r_back \gset
select public.chk('5.3 taken back, it is on sale', :'r_back' = 'ok' and servicio.dish_sellable(:'ws', public._id('d', 20), :'antes'));
select public._out(:cook, :'ws', 'platillo', public._id('d', 20), true, now() - interval '1 minute') as r_old \gset
select public.chk('5.4 an earlier tap arriving later changes nothing, and is answered how the dish stands',
  :'r_old' = 'ok' and public._body('out') -> 'out_on' = 'null'::jsonb and servicio.dish_sellable(:'ws', public._id('d', 20), :'antes'), public._body('out')::text);
select public._out(:cook, :'ws', 'platillo', public._id('d', 21), true, now() - interval '1 day') as r_yday \gset
select public.chk('5.5 a tap of yesterday sent today says nothing about today',
  :'r_yday' = 'ok' and (public._body('out') ->> 'out_on')::date = :'hoy'::date - 1 and servicio.dish_sellable(:'ws', public._id('d', 21), :'antes'), public._body('out')::text);
select public._out(:cook, :'ws', 'platillo', public._id('d', 22), true, now() + interval '3 days') as r_fast \gset
select public.chk('5.6 a phone whose clock is ahead marks today, and the next tap still wins',
  :'r_fast' = 'ok' and public._body('out') ->> 'out_on' = :'hoy'
  and (select out_tap_at = now() from servicio.menu_item where workspace_id = :'ws' and id = public._id('d', 22)), public._body('out')::text);
select public.chk('5.7 the one option left of a group that must be chosen from: on sale with it',
  servicio.dish_sellable(:'ws', public._id('d', 1), :'antes'));
select public._out(:cook, :'ws', 'opcion', public._id('o', 7), true) as r_o7 \gset
select public._as(:mari, 'agotado', format('select public.kitchen_dishes(%L)', :'ws')) as r_ag \gset
select public.chk('5.8 and out with none: the ten dishes that ask for it are out, no other, and back next day',
  (select count(*) from jsonb_array_elements(public._body('agotado') -> 'dishes') e where (e ->> 'out')::boolean) = 11
  and (public._one('agotado', 'dishes', public._id('d', 10)) ->> 'out')::boolean
  and public._one('agotado', 'dishes', public._id('d', 10)) -> 'out_on' = 'null'::jsonb
  and not servicio.dish_sellable(:'ws', public._id('d', 10), :'antes') and servicio.dish_sellable(:'ws', public._id('d', 10), :'despues'),
  (select count(*)::text from jsonb_array_elements(public._body('agotado') -> 'dishes') e where (e ->> 'out')::boolean));
select public._out(:cook, :'ws', 'tamano', public._id('s', 311), true) as s1, public._out(:cook, :'ws', 'tamano', public._id('s', 312), true) as s2 \gset
select servicio.dish_sellable(:'ws', public._id('d', 31), :'antes') as con_uno \gset
select public._out(:cook, :'ws', 'tamano', public._id('s', 313), true) as s3 \gset
select public.chk('5.9 a dish with sizes sells while one is left, and not with every size out',
  :'con_uno' = 't' and not servicio.dish_sellable(:'ws', public._id('d', 31), :'antes'));
select public._save(:mari, 'mas', :'ws', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 50), 'name', 'Con extra', 'price', '50', 'groups', jsonb_build_array(public._id('g', 5))),
  jsonb_build_object('id', public._id('d', 51), 'name', 'Desayuno', 'price', '50', 'from_minute', 480, 'to_minute', 720),
  jsonb_build_object('id', public._id('d', 52), 'name', 'Hoy no', 'price', '50', 'days', (select jsonb_agg(d) from generate_series(1, 7) d where d <> extract(isodow from :'hoy'::date))),
  jsonb_build_object('id', public._id('d', 53), 'name', 'Siempre', 'price', '50', 'days', '[7,6,5,4,3,2,1]'::jsonb),
  jsonb_build_object('id', public._id('d', 54), 'name', 'Ya no se vende', 'price', '50', 'active', false,
                     'category_id', public._id('c', 6))),
  'categories', jsonb_build_array(jsonb_build_object('id', public._id('c', 6), 'name', 'Solo guardados')),
  'groups', jsonb_build_array(jsonb_build_object('id', public._id('g', 5), 'name', 'Extras', 'min_choices', 0,
                     'options', jsonb_build_array(jsonb_build_object('id', public._id('o', 8), 'name', 'Queso', 'extra_price', '10')))))) as r_mas \gset
select public._out(:cook, :'ws', 'opcion', public._id('o', 8), true) as r_o8 \gset
select public.chk('5.10 an extra that is out does not take the dish with it', :'r_mas' = 'ok' and servicio.dish_sellable(:'ws', public._id('d', 50), :'antes'), :'r_mas');
select public.chk('5.11 its hours and its days, on her clock: 7:59 no, 8:00 yes, 12:00 no; not today, tomorrow yes; all seven is every day',
  not servicio.dish_sellable(:'ws', public._id('d', 51), (:'hoy'::date + time '07:59') at time zone 'America/Tijuana')
  and servicio.dish_sellable(:'ws', public._id('d', 51), (:'hoy'::date + time '08:00') at time zone 'America/Tijuana')
  and not servicio.dish_sellable(:'ws', public._id('d', 51), :'comida')
  and not servicio.dish_sellable(:'ws', public._id('d', 52), :'comida') and servicio.dish_sellable(:'ws', public._id('d', 52), :'despues')
  and public._one('mas', 'dishes', public._id('d', 53)) -> 'days' = 'null'::jsonb);
select public.chk('5.12 a dish no longer sold, and one that is not there, cannot be sold',
  not servicio.dish_sellable(:'ws', public._id('d', 54), :'comida') and not servicio.dish_sellable(:'ws', public._id('d', 99), :'comida'));
select public._out(:cook, :'ws', 'platillo', public._id('d', 99), true) as r_gone \gset
select public.chk('5.13 a tap on a dish that is gone is answered so, never refused',
  :'r_gone' = 'ok' and public._body('out') = jsonb_build_object('id', public._id('d', 99), 'found', false, 'out_on', null), coalesce(public._body('out')::text, :'r_gone'));


-- ---- 6. who may do what ---------------------------------------------------------------------
select jsonb_build_object('dishes', jsonb_build_array(jsonb_build_object('id', public._id('d', 60), 'name', 'Nuevo', 'price', '1'))) as uno \gset
select public._save(:cook, 'x', :'ws', :'uno'::jsonb) as w_cook, public._save(:ana, 'x', :'ws', :'uno'::jsonb) as w_ana,
       public._save(:tere, 'x', :'ws', :'uno'::jsonb) as w_tere, public._save(:tendera, 'x', :'ws_t', :'uno'::jsonb) as w_shop,
       public._save(:gerente, 'x', :'ws', :'uno'::jsonb) as w_ger \gset
select public.chk('6.1 names and prices are the owner''s and a manager''s: not her cook''s, a neighbour''s or another kitchen''s; a shop has no dishes',
  :'w_cook' = '42501' and :'w_ana' = '42501' and :'w_tere' = '42501' and :'w_shop' = 'TD013' and :'w_ger' = 'ok',
  concat_ws(' ', :'w_cook', :'w_ana', :'w_tere', :'w_shop', :'w_ger'));
select public._as(:ana, 'x', format('select public.kitchen_dishes(%L)', :'ws')) as r_ana,
       public._as(:tere, 'x', format('select public.kitchen_dishes(%L)', :'ws')) as r_tere,
       public._out(:ana, :'ws', 'platillo', public._id('d', 1), true) as o_ana,
       public._out(:tere, :'ws', 'platillo', public._id('d', 1), true) as o_tere \gset
select public.chk('6.2 nobody from outside reads the kitchen''s side or marks a dish out',
  :'r_ana' = '42501' and :'r_tere' = '42501' and :'o_ana' = '42501' and :'o_tere' = '42501', concat_ws(' ', :'r_ana', :'r_tere', :'o_ana', :'o_tere'));
select set_config('request.jwt.claims', '', true) as nobody \gset
select public._try(format('select public.kitchen_dishes(%L)', :'ws')) as n1 \gset
select public._try(format('select public.save_dishes(%L, %L)', :'ws', '{}')) as n2 \gset
select public._try(format('select public.set_dish_out(%L, %L, %L, true)', :'ws', 'platillo', public._id('d', 1))) as n3 \gset
select public._try(format('select public.dishes_of(%L)', :'ws')) as n4 \gset
select public.chk('6.3 nobody signed in: all four refuse', :'n1' = '42501' and :'n2' = '42501' and :'n3' = '42501' and :'n4' = '42501',
  concat_ws(' ', :'n1', :'n2', :'n3', :'n4'));


-- ---- 7. the neighbour -----------------------------------------------------------------------
select public._as(:ana, 'ana', format('select public.dishes_of(%L)', :'ws')) as a1 \gset
select public.chk('7.1 she is sent what is on sale: not the dish kept, its category, nor a group no dish uses',
  :'a1' = 'ok' and jsonb_array_length(public._body('ana') -> 'dishes') = 45 and public._one('ana', 'dishes', public._id('d', 54)) is null
  and public._one('ana', 'categories', public._id('c', 6)) is null and public._one('ana', 'groups', public._id('g', 4)) is null
  and public._one('ana', 'groups', public._id('g', 1)) is not null, coalesce(jsonb_array_length(public._body('ana') -> 'dishes')::text, :'a1'));
select public.chk('7.2 a dish with no option left reads out for her, and its options say which',
  (public._one('ana', 'dishes', public._id('d', 1)) ->> 'out')::boolean and not (public._one('ana', 'dishes', public._id('d', 12)) ->> 'out')::boolean
  and (select bool_and((e ->> 'out')::boolean) from jsonb_array_elements(public._one('ana', 'groups', public._id('g', 1)) -> 'options') e));
select public.chk('7.3 and no version, no moment and no mark of the kitchen leaves it',
  public._body('ana')::text !~ '"(version|out_on|out_tap_at|active|offered|workspace_id|position)"');
select public._as(:ana, 'v-shop', format('select public.dishes_of(%L)', :'ws_t')) as a2, public._as(:ana, 'v-none', format('select public.dishes_of(%L)', gen_random_uuid())) as a3,
       public._as(:ana, 'v-null', 'select public.dishes_of(null)') as a4, public._as(:ana, 'v-nunca', format('select public.dishes_of(%L)', :'nunca')) as a5 \gset
select public.chk('7.4 a shop, nothing, no id and a kitchen that never used it answer one empty menu, never a refusal',
  public._body('v-shop') = '{"categories": [], "groups": [], "dishes": []}'::jsonb and public._body('v-none') = public._body('v-shop')
  and public._body('v-null') = public._body('v-shop') and public._body('v-nunca') = public._body('v-shop'), concat_ws(' ', :'a2', :'a3', :'a4', :'a5'));
update public.workspace set is_active = false where id = :'ws';
select public._as(:ana, 'v-inactiva', format('select public.dishes_of(%L)', :'ws')) as a6 \gset
update public.workspace set is_active = true where id = :'ws';
update servicio.kitchen_feature set state = 'off' where workspace_id = :'ws' and feature = 'menu';
select public._as(:ana, 'v-apagado', format('select public.dishes_of(%L)', :'ws')) as a7 \gset
select public._as(:mari, 'suyo', format('select public.kitchen_dishes(%L)', :'ws')) as a8 \gset
update servicio.kitchen_feature set state = 'on' where workspace_id = :'ws' and feature = 'menu';
update servicio.feature_switch set is_on = false where name = 'platillos';
select public._as(:ana, 'v-wera', format('select public.dishes_of(%L)', :'ws')) as a9 \gset
update servicio.feature_switch set is_on = true where name = 'platillos';
select public.chk('7.5 a kitchen not active, one that turned its menu off and Wera''s switch off show none; hers is all still there',
  public._body('v-inactiva') = public._body('v-shop') and public._body('v-apagado') = public._body('v-shop') and public._body('v-wera') = public._body('v-shop')
  and jsonb_array_length(public._body('suyo') -> 'dishes') = 46, concat_ws(' ', :'a6', :'a7', :'a8', :'a9'));


-- ---- 8. the photo ------------------------------------------------------------------------------
select :'ws' || '/0113f0f0-0000-4000-8000-000000000001' as foto \gset
select public.kitchen_picture_named(:'foto' || '/a.jpg') as antes_n, public.kitchen_picture_shown(:'foto' || '/a.jpg') as antes_s \gset
select public._save(:mari, 'f', :'ws', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 70), 'name', 'Con foto', 'price', '50', 'photo_path', :'foto')))) as r_f \gset
select (public._one('f', 'dishes', public._id('d', 70)) ->> 'version')::integer as vf \gset
select public.kitchen_picture_named(:'foto' || '/a.jpg') as con_n, public.kitchen_picture_shown(:'foto' || '/a.jpg') as con_s \gset
select public._save(:mari, 'f', :'ws', jsonb_build_object('dishes', jsonb_build_array(
  jsonb_build_object('id', public._id('d', 70), 'seen', :vf, 'name', 'Con foto', 'price', '50', 'photo_path', :'foto', 'active', false)))) as r_f2 \gset
select public.kitchen_picture_named(:'foto' || '/a.jpg') as sin_n, public.kitchen_picture_shown(:'foto' || '/a.jpg') as sin_s \gset
select public.chk('8.1 a dish''s photo is kept while a dish names it, and a neighbour opens it only while the dish is on sale',
  concat(:'antes_n', :'antes_s', :'con_n', :'con_s', :'sin_n', :'sin_s') = 'fftttf', concat(:'antes_n', :'antes_s', :'con_n', :'con_s', :'sin_n', :'sin_s'));


-- ---- 9. what stayed, two hundred dishes, and the kitchen deleted -----------------------------------
update servicio.feature_switch set is_on = true where name = 'menu';
select public._as(:mari, 'texto', format('select public.set_kitchen_menu(%L, %L)', :'ws', E'# Desayunos\nMolletes $45')) as t1,
       public._as(:ana, 'texto-ana', format('select public.menu_of(%L)', :'ws')) as t2 \gset
select public.chk('9.1 the written menu of 0111 is read and written as before, beside the dishes',
  public._body('texto-ana') = public._body('texto') and public._body('texto-ana') ->> 'body' = E'# Desayunos\nMolletes $45', concat_ws(' ', :'t1', :'t2'));
select public.chk('9.2 the kitchen that never used it has nothing of it, its choices included',
  not exists (select 1 from servicio.menu_item where workspace_id = :'nunca')
  and not exists (select 1 from servicio.kitchen_feature where workspace_id = :'nunca' and feature = 'menu'));
select public._save(:tere, 'muchos', :'casa', jsonb_build_object('dishes',
  (select jsonb_agg(jsonb_build_object('id', public._id('e', n), 'name', 'Platillo ' || n, 'price', '10', 'position', n)) from generate_series(1, 200) n))) as r_200 \gset
select public._save(:tere, 'x', :'casa', jsonb_build_object('dishes',
  (select jsonb_agg(jsonb_build_object('id', public._id('f', n), 'name', 'Platillo ' || n, 'price', '10', 'position', n)) from generate_series(1, 198) n))) as r_401 \gset
select public.chk('9.3 two hundred more dishes come back in one answer; the four hundred and first is refused with its save',
  :'r_200' = 'ok' and jsonb_array_length(public._body('muchos') -> 'dishes') = 203 and :'r_401' = '22023'
  and (select count(*) from servicio.menu_item where workspace_id = :'casa') = 203, :'r_200' || ' ' || :'r_401');
select public._es(:mari);
set local role authenticated;
select public._try(format('select public.delete_my_business(%L, %L)', :'ws', 'Restaurante 0113')) as del \gset
reset role;
select public.chk('9.4 the kitchen deleted by its owner takes every row with it, and no other kitchen''s', :'del' = 'ok'
  and (select count(*) from (select workspace_id from servicio.menu_category union all select workspace_id from servicio.menu_group
         union all select workspace_id from servicio.menu_option union all select workspace_id from servicio.menu_item
         union all select workspace_id from servicio.menu_item_size union all select workspace_id from servicio.menu_item_group) x
        where workspace_id = :'ws') = 0
  and (select count(*) from servicio.menu_item where workspace_id = :'casa') = 203, :'del');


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
  if (select count(*) from public._verify) <> 48 then
    raise exception 'expected 48 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
