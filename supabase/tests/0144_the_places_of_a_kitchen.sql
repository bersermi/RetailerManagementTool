-- ============================================================================
-- 0144 — the places of a kitchen.
--
-- 1 the wall and the switch. 2 adding one changes nothing at the first. 3 who works at one sees nothing of the other.
-- 4 a manager of one alone. 5 what was done with no signal is written. 6 closing one. 7 a PIN. 8 kept.
--
-- ⚠️ 2 AND 3 ASK EVERY READ THERE IS, found in the catalogue and not listed here: one written tomorrow is asked too.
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
\set mari    '\'0144aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0144aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0144aaaa-0000-4000-8000-000000000003\''
\set jefa    '\'0144aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0144aaaa-0000-4000-8000-000000000005\''
\set tere    '\'0144aaaa-0000-4000-8000-000000000006\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0144@example.mx', jsonb_build_object('full_name', n || ' 0144')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:jefa, 'jefa'), (:tendera, 'tendera'), (:tere, 'tere')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0144', p_kind => 'cocina') as ws \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0144') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana', created_at = now() - interval '1 day' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
select public._id('x', 2) as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0144'), (:'ws', :jefa, 'manager', 'Jefa 0144');
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, :'loc', m.workspace_id from public.workspace_member m where m.workspace_id = :'ws' and m.user_id = :cook;
update servicio.feature_switch set is_on = true where name <> 'sucursales';

create function public._place(p_who uuid, p_as text, p_ws uuid, p_place jsonb)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.save_place(%L, %L::jsonb)', p_ws, p_place)) $$;
-- Her id in the team.
create function public._quien(p_ws uuid, p_user uuid)
returns uuid language sql as $$ select id from servicio.person where workspace_id = p_ws and user_id = p_user $$;
create function public._pon(p_who uuid, p_ws uuid, p_person uuid, p_places jsonb)
returns text language sql as $$
  select public._as(p_who, 'pon', format('select public.save_person(%L, %L::jsonb)', p_ws, jsonb_build_object('id', p_person, 'places', p_places))) $$;
create function public._pide(p_who uuid, p_as text, p_ws uuid, p_loc uuid, p_n integer, p_name text default 'Tamal', p_ago interval default '0')
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.take_order(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('o', p_n), 'location_id', p_loc,
    'channel', 'mostrador', 'eat', 'aqui', 'label', p_name, 'taken_at', now() - p_ago, 'folio', 'A' || p_n,
    'lines', jsonb_build_array(jsonb_build_object('id', public._id('l', p_n), 'name', p_name, 'price', '20'))))) $$;
create function public._paga(p_who uuid, p_as text, p_ws uuid, p_n integer)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.pay_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', p_n),
    jsonb_build_array(jsonb_build_object('id', public._id('c', p_n), 'method', 'efectivo', 'amount', '20')), now())) $$;
-- A day of work at a place, by whoever is there: an order paid and one still open, a till, a table, a count, a purchase and waste.
create function public._dia(p_who uuid, p_ws uuid, p_loc uuid, p_n integer, p_name text)
returns text language sql as $$
  select concat_ws(' ', public._pide(p_who, 'x', p_ws, p_loc, p_n, p_name), public._paga(p_who, 'x', p_ws, p_n), public._pide(p_who, 'x', p_ws, p_loc, p_n + 1, p_name),
    public._as(p_who, 'x', format('select public.open_till(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('t', p_n), 'location_id', p_loc, 'name', p_name, 'float', '100', 'at', now()))),
    public._as(p_who, 'x', format('select public.open_sitting(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('s', p_n), 'location_id', p_loc, 'tables', jsonb_build_array(public._id('m', p_n)), 'people', 2, 'at', now()))),
    public._as(p_who, 'x', format('select public.mark_supply(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('k', p_n), 'supply_id', public._id('i', 1), 'location_id', p_loc, 'kind', 'conteo', 'quantity', p_n::text, 'unit', 'kg', 'at', now(), 'sent', now()))),
    public._as(p_who, 'x', format('select public.save_purchase(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('b', p_n), 'location_id', p_loc, 'at', now(), 'sent', now(),
      'lines', jsonb_build_array(jsonb_build_object('id', public._id('j', p_n), 'supply_id', public._id('i', 1), 'name', p_name, 'quantity', '1', 'unit', 'kg', 'paid', p_n::text))))),
    public._as(p_who, 'x', format('select public.save_waste(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('w', p_n), 'location_id', p_loc, 'supply_id', public._id('i', 1), 'name', p_name, 'quantity', '0.5', 'unit', 'kg', 'reason', 'sobro', 'at', now(), 'sent', now())))) $$;
create function public._mesas(p_ws uuid, p_loc uuid, p_n integer, p_who uuid)
returns text language sql as $$
  select public._as(p_who, 'x', format('select public.save_tables(%L, %L::jsonb)', p_ws, jsonb_build_object('location_id', p_loc, 'version', null, 'areas',
    jsonb_build_array(jsonb_build_object('id', public._id('a', p_n), 'name', 'Zona ' || p_n, 'tables', jsonb_build_array(jsonb_build_object('id', public._id('m', p_n), 'name', p_n::text, 'seats', 4, 'x', 1, 'y', 1))))))) $$;

-- ⚠️ EVERY READ A SIGNED-IN PERSON CAN MAKE OF A KITCHEN, as `p_who`: each stable function of the catalogue whose first argument is
-- the kitchen, with today for its days and what is at the first place for its ids. What it answers, or its refusal.
create function public._todo(p_who uuid, p_ws uuid, p_loc uuid)
returns jsonb language plpgsql as $$
declare
  v_one record;
  v_all jsonb := '{}';
  v_got text;
begin
  for v_one in
    select p.proname, p.pronargs - p.pronargdefaults as n, p.proargnames as names, p.proargtypes::oid[] as types
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.provolatile = 's' and p.proargnames[1] = 'p_workspace_id'
       and has_function_privilege('authenticated', p.oid, 'execute')
  loop
    v_got := public._as(p_who, 'todo', format('select coalesce((select jsonb_agg(to_jsonb(x)) from public.%I(%s) x), ''[]''::jsonb)', v_one.proname,
      (select string_agg(format('%I => %s', v_one.names[i],
                case v_one.names[i]
                  when 'p_workspace_id' then quote_literal(p_ws)
                  when 'p_min'          then quote_literal('staff')
                  when 'p_till_id'      then quote_literal(public._id('t', 1))
                  when 'p_sitting_id'   then quote_literal(public._id('s', 1))
                  when 'p_supply_id'    then quote_literal(public._id('i', 1))
                  when 'p_location_id'  then quote_literal(p_loc)
                  when 'p_provider_id'  then quote_literal(p_ws)
                  when 'p_month'        then quote_literal(date_trunc('month', now())::date)
                  when 'p_since'        then quote_literal(now()::date - 1)
                  when 'p_from'         then quote_literal(case when v_one.types[i - 1] = 'date'::regtype then (now()::date - 1)::text else (now() - interval '1 day')::text end)
                  when 'p_to'           then quote_literal(case when v_one.types[i - 1] = 'date'::regtype then (now()::date + 1)::text else (now() + interval '1 day')::text end)
                  else 'null' end), ', ' order by i)
         from generate_series(1, v_one.n) i)));
    v_all := v_all || jsonb_build_object(v_one.proname, case when v_got = 'ok' then public._body('todo') else to_jsonb(v_got) end);
  end loop;
  return v_all;
end;
$$;
create table public._foto (que text primary key, todo jsonb);
create function public._toma(p_que text, p_who uuid, p_ws uuid, p_loc uuid)
returns void language sql as $$ insert into public._foto values (p_que, public._todo(p_who, p_ws, p_loc)); select null::void $$;
-- What answers otherwise in one photo than in the other; and which of its answers name one of these.
create function public._cambio(p_que text, p_hoy text)
returns text language sql as $$
  select coalesce(string_agg(k, ' ' order by k), '-') from public._foto f, public._foto h, jsonb_object_keys(h.todo || f.todo) k where f.que = p_que and h.que = p_hoy and h.todo -> k is distinct from f.todo -> k $$;
create function public._nombra(p_que text, variadic p_names text[])
returns text language sql as $$
  select coalesce(string_agg(k, ' ' order by k), '-') from public._foto f, jsonb_each(f.todo) e (k, v) where f.que = p_que and exists (select 1 from unnest(p_names) n where v::text like '%' || n || '%') $$;

-- ---- 1. the wall and the switch --------------------------------------------------------
select concat_ws(' ', public._place(:mari, 'x', :'ws', jsonb_build_object('id', :'loc2', 'name', 'Centro')),
  public._pon(:mari, :'ws', public._quien(:'ws', :jefa), jsonb_build_array(:'loc')), public._as(:cook, 'lugares', format('select public.kitchen_places(%L)', :'ws'))) as t11 \gset
select public.chk('1.1 off, no place is added nor anybody given one, and hers is read',
  :'t11' = 'TD024 TD024 ok' and public._body('lugares') ->> 'offered' = 'false' and public._body('lugares') #>> '{places,0,id}' = :'loc', :'t11' || public._body('lugares')::text);
update servicio.feature_switch set is_on = true where name = 'sucursales';
select concat_ws(' ', public._place(:cook, 'x', :'ws', jsonb_build_object('id', :'loc2', 'name', 'Centro')), public._place(:jefa, 'x', :'ws', jsonb_build_object('id', :'loc2', 'name', 'Centro')),
  public._place(:tendera, 'x', :'ws', jsonb_build_object('id', :'loc2', 'name', 'Centro')), public._place(:tendera, 'x', :'ws_t', jsonb_build_object('id', :'loc2', 'name', 'Centro')),
  public._place(:mari, 'x', :'ws', jsonb_build_object('id', :'loc2')), public._place(:mari, 'x', :'ws', jsonb_build_object('id', :'loc2', 'name', 'Centro', 'x', 1)),
  public._as(:tendera, 'x', format('select public.kitchen_places(%L)', :'ws'))) as t12 \gset
select public.chk('1.2 the owner alone, of a kitchen, with its name', :'t12' = '42501 42501 42501 TD013 22023 22023 42501', :'t12');
select public.chk('1.3 no client role reads the four tables nor runs what decides; who has not signed in runs neither of the two',
  not exists (select 1 from (values ('anon'), ('authenticated')) r (r), (values ('place_closed'), ('place_lead'), ('person_place'), ('place_left')) t (t)
               where has_table_privilege(r, 'servicio.' || t, 'select, insert, update, delete'))
  and (select count(*) from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname in ('person_places', 'person_here', 'person_seen', 'places_to_write', 'set_person_places', 'place_said')
          and not has_function_privilege('authenticated', p.oid, 'execute')) = 6
  and (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('kitchen_places', 'save_place') and not has_function_privilege('anon', p.oid, 'execute')) = 2);

-- ---- 2. adding one changes nothing at the first ----------------------------------------
select concat_ws(' ', public._as(:mari, 'x', format('select public.set_manager_rules(%L, %L)', :'ws', '{"numeros": true, "equipo": true, "promociones": true}')),
  public._as(:mari, 'x', format('select public.set_kitchen_features(%L, %L)', :'ws', '{"insumos": "on"}')),
  public._as(:mari, 'x', format('select public.save_supplies(%L, %L::jsonb)', :'ws', jsonb_build_object('minimums', '[]'::jsonb, 'supplies',
    jsonb_build_array(jsonb_build_object('id', public._id('i', 1), 'name', 'Masa', 'unit', 'kg', 'by_quantity', true, 'away', false))))),
  public._mesas(:'ws', :'loc', 1, :mari), public._dia(:cook, :'ws', :'loc', 1, 'Tamal')) as t20 \gset
select public.chk('2.0 a day of work at her one place', :'t20' = 'ok ok ok ok ok ok ok ok ok ok ok ok', :'t20');
select public._toma('cook', :cook, :'ws', :'loc'), public._toma('jefa', :jefa, :'ws', :'loc'), public._toma('mari', :mari, :'ws', :'loc') \gset _
select public.chk('2.1 the photo holds that day in every read of it',
  not exists (select 1 from public._foto f, (values ('kitchen_orders', 'Tamal'), ('kitchen_tables', 'Zona 1'), ('my_tills', 'Tamal'), ('kitchen_supplies', 'Masa'),
    ('kitchen_purchases', 'Tamal'), ('kitchen_waste', 'Tamal'), ('kitchen_tickets', 'Tamal'), ('kitchen_sales', '20.00'), ('kitchen_history', 'Cook'), ('kitchen_sitting', 'location_id')) x (k, v)
     where f.que = 'jefa' and coalesce(f.todo ->> x.k, '') not like '%' || x.v || '%')
  and (select count(*) from public._foto f, jsonb_object_keys(f.todo)) >= 130,
  (select left(string_agg(k || ': ' || left(coalesce(f.todo ->> k, 'NADA'), 60), ' | '), 1500) from public._foto f, unnest(array['kitchen_orders', 'kitchen_tables', 'my_tills', 'kitchen_supplies', 'kitchen_purchases', 'kitchen_waste', 'kitchen_tickets', 'kitchen_sales', 'kitchen_history', 'kitchen_sitting']) k where f.que = 'jefa'));
select public._place(:mari, 'nueva', :'ws', jsonb_build_object('id', :'loc2', 'name', ' Centro ')) as t22a \gset
select public._place(:mari, 'otra vez', :'ws', jsonb_build_object('id', :'loc2', 'name', ' Centro ')) as t22b \gset
select public.chk('2.2 one more, once though it is sent twice, with the hour of the first',
  :'t22a' = 'ok' and :'t22b' = 'ok' and public._body('nueva') = public._body('otra vez') and public._body('nueva') #>> '{place,name}' = 'Centro'
  and (select array_agg(timezone) from public.location where workspace_id = :'ws') = array['America/Tijuana', 'America/Tijuana'], :'t22a' || :'t22b' || public._body('nueva')::text);
select public._toma('cook2', :cook, :'ws', :'loc'), public._toma('jefa2', :jefa, :'ws', :'loc'), public._toma('mari2', :mari, :'ws', :'loc') \gset _
select public.chk('2.3 who helps at the first reads every single thing as before, and that hers is not the only one', public._cambio('cook', 'cook2') = 'kitchen_places'
  and (select (f.todo #> '{kitchen_places,0,several}') = 'false' and (h.todo #> '{kitchen_places,0}') = (f.todo #> '{kitchen_places,0}') || '{"several": true}' from public._foto f, public._foto h where f.que = 'cook' and h.que = 'cook2'), public._cambio('cook', 'cook2'));
select public.chk('2.4 for the owner and her manager one more place is there, and nothing else is another',
  public._cambio('jefa', 'jefa2') = 'kitchen_delivery kitchen_places kitchen_supplies kitchen_tables month_statement' and public._cambio('mari', 'mari2') = 'kitchen_delivery kitchen_places kitchen_supplies kitchen_tables month_statement', public._cambio('jefa', 'jefa2') || ' / ' || public._cambio('mari', 'mari2'));
select public._place(:mari, 'igual', :'ws', jsonb_build_object('id', public._id('x', 3), 'name', 'CENTRO')) as t25 \gset
select public.chk('2.5 a name another has is said', :'t25' = 'ok' and public._body('igual') = '{"saved": false, "why": "nombre"}', :'t25');

-- ---- 3. who works at one sees nothing of the other ---------------------------------------
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :otro, 'staff', 'Otro Secreto');
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, :'loc2', m.workspace_id from public.workspace_member m where m.workspace_id = :'ws' and m.user_id = :otro;
create function public._gente(p_who uuid, p_ws uuid, p_n integer, p_more jsonb)
returns text language sql as $$
  select public._as(p_who, 'x', format('select public.save_person(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('p', p_n), 'level', 'manager', 'posts', '[]'::jsonb) || p_more)) $$;
create function public._pin(p_who uuid, p_ws uuid, p_n integer, p_pin text)
returns text language sql as $$ select public._as(p_who, 'x', format('select public.set_person_pin(%L, %L, %L)', p_ws, public._id('p', p_n), p_pin)) $$;
select concat_ws(' ', public._mesas(:'ws', :'loc2', 11, :mari), public._dia(:otro, :'ws', :'loc2', 11, 'Secreto'),
  public._gente(:mari, :'ws', 1, jsonb_build_object('name', 'Lupe Secreto', 'places', jsonb_build_array(:'loc2'))), public._gente(:mari, :'ws', 2, '{"name": "Toda"}'),
  public._pin(:mari, :'ws', 1, '2468'), public._pin(:mari, :'ws', 2, '1357')) as t30 \gset
select public.chk('3.0 a day of work at the second, with its own people', :'t30' = 'ok ok ok ok ok ok ok ok ok ok ok ok ok', :'t30');
select public._toma('cook3', :cook, :'ws', :'loc'), public._toma('otro3', :otro, :'ws', :'loc2'), public._toma('jefa3', :jefa, :'ws', :'loc') \gset _
select public.chk('3.1 of all that, who helps at the first reads one thing: somebody new who works at both',
  public._cambio('cook2', 'cook3') = 'my_team' and public._nombra('cook3', :'loc2', 'Secreto') = '-', public._cambio('cook2', 'cook3') || ' / ' || public._nombra('cook3', :'loc2', 'Secreto'));
select public.chk('3.2 and who helps at the second, nothing of the first', public._nombra('otro3', :'loc', 'Tamal', 'Cook') = '-', public._nombra('otro3', :'loc', 'Tamal', 'Cook'));
select concat_ws(' ', public._pide(:cook, 'x', :'ws', :'loc2', 90), public._paga(:cook, 'x', :'ws', 12),
  public._as(:cook, 'x', format('select public.till_sheet(%L, %L)', :'ws', public._id('t', 11))), public._as(:cook, 'x', format('select public.kitchen_sitting(%L, %L)', :'ws', public._id('s', 11)))) as t33 \gset
select public.chk('3.3 nor does she write there, nor charge there, nor open its till or its table by their ids', :'t33' ~ '^42501 42501' and :'t33' !~ 'ok', :'t33');

-- ---- 4. a manager of one alone ---------------------------------------------------------
select public.chk('4.0 the manager there was sees both, as she did', public._nombra('jefa3', 'Secreto') like '%kitchen_history%kitchen_orders%', public._nombra('jefa3', 'Secreto'));
select concat_ws(' ', public._pon(:jefa, :'ws', public._quien(:'ws', :cook), jsonb_build_array(:'loc', :'loc2')),
  public._pon(:mari, :'ws', public._quien(:'ws', :mari), jsonb_build_array(:'loc')), public._pon(:mari, :'ws', public._quien(:'ws', :cook), 'null'), public._pon(:mari, :'ws', public._quien(:'ws', :cook), '[]'),
  public._pon(:mari, :'ws', public._quien(:'ws', :cook), jsonb_build_array((select id from public.location where workspace_id = :'ws_t'))), public._pon(:mari, :'ws', public._quien(:'ws', :cook), '"todas"')) as t41 \gset
select public.chk('4.1 only the owner says where; not of herself, and of who helps at least one of hers', :'t41' = '42501 22023 22023 22023 22023 22023', :'t41');
select public._pon(:mari, :'ws', public._quien(:'ws', :jefa), jsonb_build_array(:'loc')) as t42 \gset
select public._body('pon')::text as jefa_es \gset
select public._toma('jefa4', :jefa, :'ws', :'loc') \gset _
select public.chk('4.2 given one alone she reads nothing of the other, and is still a manager in the team', :'t42' = 'ok' and public._nombra('jefa4', :'loc2', 'Secreto') = '-'
  and :'jefa_es'::jsonb ->> 'level' = 'manager' and :'jefa_es'::jsonb -> 'places' = jsonb_build_array(:'loc'), :'t42' || ' ' || public._nombra('jefa4', :'loc2', 'Secreto') || :'jefa_es');
select public.chk('4.3 hers she reads as before: her orders, her tills with what there should be, her numbers, what was done',
  (select bool_and(h.todo -> k = f.todo -> k or (k = 'app_fees' and (h.todo ->> k) = replace(f.todo ->> k, '"changes": true', '"changes": false'))) from public._foto f, public._foto h, unnest(array['kitchen_orders', 'my_tills', 'kitchen_sales', 'kitchen_sales_detail', 'kitchen_waste', 'till_sheet', 'supply_marks', 'app_fees']) k where f.que = 'jefa' and h.que = 'jefa4'),
  public._cambio('jefa', 'jefa4'));
select public.chk('4.3b her suppliers are every place''s and she changes none; what was bought at hers she takes back',
  (select f.todo #> '{kitchen_purchases,0,changes}' = 'true' and h.todo #> '{kitchen_purchases,0,changes}' = 'false' and h.todo #> '{kitchen_purchases,0,purchases,0,may_cancel}' = 'true' from public._foto f, public._foto h where f.que = 'jefa' and h.que = 'jefa4'),
  (select h.todo ->> 'kitchen_purchases' from public._foto h where h.que = 'jefa4'));
create function public._comun(p_who uuid, p_ws uuid)
returns text language sql as $$
  select concat_ws(' ', public._as(p_who, 'x', format('select public.save_dishes(%L, ''{"categories": [], "groups": [], "dishes": [], "remove": {"categories": [], "groups": [], "dishes": []}}''::jsonb)', p_ws)),
    public._as(p_who, 'x', format('select public.save_recipes(%L, ''{"recipes": []}''::jsonb)', p_ws)), public._as(p_who, 'x', format('select public.save_supplies(%L, ''{"supplies": [], "minimums": []}''::jsonb)', p_ws)),
    public._gente(p_who, p_ws, 2, '{"name": "Toda", "level": "staff"}'),
    public._as(p_who, 'x', format('select to_jsonb(public.supply_prices(%L))', p_ws)),
    public._as(p_who, 'x', format('select to_jsonb(1) from public.set_app_commission(%L, ''rappi'', 20)', p_ws))) $$;
select public._comun(:jefa, :'ws') as t44 \gset
select public.chk('4.4 what is every place''s is not hers: the menu, the recipes, the list of supplies, the team, what they cost, an app''s commission', :'t44' = '42501 42501 42501 42501 42501 42501', :'t44');
-- (Not what her phone kept from before: 5.)
update servicio.place_left set left_at = now() - interval '8 days';
select concat_ws(' ', public._as(:jefa, 'x', format('select public.cancel_order(%L, %L, %L)', :'ws', public._id('o', 12), 'Ya no')),
  public._as(:jefa, 'x', format('select public.discount_order(%L, %L, %L::jsonb)', :'ws', public._id('o', 2), jsonb_build_object('id', public._id('d', 1), 'amount', '5', 'reason', 'Cortesía')))) as t45 \gset
select public.chk('4.5 at the other she touches nothing, and at hers she gives a discount with no other PIN', :'t45' = '42501 ok', :'t45');
select public._pon(:mari, :'ws', public._quien(:'ws', :jefa), 'null') as t46 \gset
select public.chk('4.6 given every one again, she is the manager there was', :'t46' = 'ok' and (select role from public.workspace_member where workspace_id = :'ws' and user_id = :jefa) = 'manager'
  and not exists (select 1 from servicio.place_lead) and not exists (select 1 from servicio.place_left) and not exists (select 1 from public.member_location ml join public.workspace_member m on m.id = ml.member_id where m.user_id = :jefa), :'t46');
select public._pon(:mari, :'ws', public._quien(:'ws', :jefa), jsonb_build_array(:'loc', :'loc2')) as t47 \gset
update public.workspace_member set role = 'staff' where workspace_id = :'ws' and user_id = :jefa;
select public.chk('4.7 her role said again, by an invitation, is the last word', :'t47' = 'ok' and not exists (select 1 from servicio.place_lead) and servicio.person_level(p) = 'staff', servicio.person_level(p)) from servicio.person p where p.user_id = :jefa;

select public._as(:cook, 'con', format('select public.my_powers(%L)', :'ws')) as p1 \gset
update servicio.feature_switch set is_on = false where name = 'equipo';
select public._as(:cook, 'sin', format('select public.my_powers(%L)', :'ws')) as p2 \gset
update servicio.feature_switch set is_on = true where name = 'equipo';
select public.chk('4.8 what she may do comes with whether the team is offered: off, every one says yes', :'p1' = 'ok' and :'p2' = 'ok' and public._body('con') -> 'offered' = 'true' and public._body('con') #>> '{powers,historial}' = 'no'
  and public._body('sin') -> 'offered' = 'false' and public._body('sin') #>> '{powers,historial}' = 'si', concat(public._body('con'), public._body('sin')));

-- ---- 5. what was done with no signal is written ------------------------------------------
select public._pon(:mari, :'ws', public._quien(:'ws', :cook), jsonb_build_array(:'loc2')) as t50 \gset
select concat_ws(' ', :'t50', public._pide(:cook, 'x', :'ws', :'loc', 21, 'Tarde', '1 hour'), public._paga(:cook, 'x', :'ws', 21), public._paga(:cook, 'x', :'ws', 2),
  public._as(:cook, 'x', format('select public.save_waste(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('w', 5), 'location_id', :'loc', 'supply_id', public._id('i', 1), 'name', 'Masa', 'quantity', '0.5', 'unit', 'kg', 'reason', 'sobro', 'at', now(), 'sent', now()))),
  public._as(:cook, 'x', format('select public.count_till(%L, %L, %L::jsonb)', :'ws', public._id('t', 1), jsonb_build_object('id', public._id('n', 5), 'counted', '100', 'closes', false, 'at', now())))) as t51 \gset
select public.chk('5.1 moved to the other place, what her phone kept from the first is written there: a sale, its charge, another''s, waste, a count', :'t51' = 'ok ok ok ok ok ok'
  and (select location_id from servicio.kitchen_order where id = public._id('o', 21)) = :'loc', :'t51');
select public._toma('cook5', :cook, :'ws', :'loc') \gset _
select public.chk('5.2 and she reads nothing of it any more', public._nombra('cook5', :'loc', 'Tarde') = '-', public._nombra('cook5', :'loc', 'Tarde'));
select public._as(:cook, 'x', format('select public.take_order(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('o', 22), 'channel', 'mostrador', 'eat', 'aqui', 'lines', jsonb_build_array(jsonb_build_object('id', public._id('l', 22), 'name', 'Tamal', 'price', '20'))))) as t53 \gset
select public.chk('5.3 one that names no place is where she works now', :'t53' = 'ok' and (select location_id from servicio.kitchen_order where id = public._id('o', 22)) = :'loc2', :'t53');
update servicio.place_left set left_at = now() - interval '8 days';
select public._pide(:cook, 'x', :'ws', :'loc', 23) as t54 \gset
select public.chk('5.4 a week later, one made now is not taken there', :'t54' = '42501', :'t54');
select concat_ws(' ', public._pide(:cook, 'x', :'ws', :'loc', 24, 'Muy tarde', '9 days'),
  public._as(:cook, 'x', format('select public.pay_order(%L, %L, %L::jsonb, %L)', :'ws', public._id('o', 24), jsonb_build_array(jsonb_build_object('id', public._id('c', 24), 'method', 'efectivo', 'amount', '20')), now() - interval '9 days')),
  public._pide(:cook, 'x', :'ws', :'loc', 24, 'Muy tarde', '9 days'), public._paga(:cook, 'x', :'ws', 1),
  public._as(:cook, 'x', format('select public.cancel_order(%L, %L, %L, %L)', :'ws', public._id('o', 24), 'Ya no', now() - interval '9 days'))) as t55 \gset
select public.chk('5.5 but a sale made there before she left, and its charge, are written whenever they come; charged now, or cancelled, they are not', :'t55' = 'ok ok ok 42501 42501'
  and (select servicio.order_paid(o) from servicio.kitchen_order o where o.id = public._id('o', 24)) = 20 and not exists (select 1 from servicio.kitchen_order where id = public._id('o', 24) and cancelled_at is not null), :'t55');

-- As `0036` and `0055` do it: the rows are taken off and put again, and nobody says it here.
create function public._invitada(p_ws uuid, p_user uuid, p_loc uuid, p_role text)
returns text language plpgsql as $$
begin
  update servicio.place_left set left_at = now() - interval '8 days';
  update public.workspace_member set role = p_role::public.workspace_role where workspace_id = p_ws and user_id = p_user;
  delete from public.member_location ml using public.workspace_member m where m.id = ml.member_id and m.workspace_id = p_ws and m.user_id = p_user;
  insert into public.member_location (workspace_id, member_id, location_id) select p_ws, m.id, p_loc from public.workspace_member m where m.workspace_id = p_ws and m.user_id = p_user and p_loc is not null;
  return (select coalesce(string_agg(x.location_id::text, ' '), '-') from servicio.place_left x where x.user_id = p_user and x.left_at = now());
end;
$$;
select public._invitada(:'ws', :cook, :'loc', 'staff') as i1 \gset
select public._pide(:cook, 'x', :'ws', :'loc2', 25, 'Tarde') as i2 \gset
select public._invitada(:'ws', :jefa, null, 'manager') as i3 \gset
select public._invitada(:'ws', :jefa, :'loc', 'staff') as i4 \gset
select public._invitada(:'ws', :cook, :'loc2', 'staff') as i5 \gset
select public.chk('5.6 an invitation that moves her does the same: what she left is written, what she was given is not left; from every place to one, the others',
  :'i1' = :'loc2' and :'i2' = 'ok' and :'i3' = '-' and :'i4' = :'loc2' and :'i5' = :'loc', concat_ws(' ', :'i1', :'i2', :'i3', :'i4', :'i5'));

-- ---- 6. closing one ----------------------------------------------------------------------
create function public._cierra(p_who uuid, p_ws uuid, p_loc uuid, p_closed boolean)
returns text language plpgsql as $$
declare
  v text := public._place(p_who, 'cierra', p_ws, jsonb_build_object('id', p_loc, 'closed', p_closed));
begin
  return case when v = 'ok' then coalesce(public._body('cierra') ->> 'why', 'si') else v end;
end;
$$;
select public._cierra(:mari, :'ws', :'loc2', true) as c1 \gset
update servicio.kitchen_order set ready_at = coalesce(ready_at, now()), delivered_at = now() where workspace_id = :'ws' and location_id = :'loc2';
select public._cierra(:mari, :'ws', :'loc2', true) as c2 \gset
update servicio.sitting set freed_at = now(), freed_with = public._id('f', 1) where workspace_id = :'ws' and location_id = :'loc2';
select public._cierra(:mari, :'ws', :'loc2', true) as c3 \gset
select public._as(:mari, 'x', format('select public.count_till(%L, %L, %L::jsonb)', :'ws', public._id('t', 11), jsonb_build_object('id', public._id('n', 1), 'counted', '100', 'closes', true, 'at', now()))) as c4 \gset
select public._cierra(:mari, :'ws', :'loc2', true) as c5 \gset
select public._cierra(:mari, :'ws', :'loc', true) as c6 \gset
select public.chk('6.1 not with orders to hand over, nor people at a table, nor a till open; nor the last one open', concat_ws(' ', :'c1', :'c2', :'c3', :'c4', :'c5', :'c6') = 'pedidos mesas caja ok si ultima', concat_ws(' ', :'c1', :'c2', :'c3', :'c4', :'c5', :'c6'));
select public._toma('cerrada', :mari, :'ws', :'loc') \gset _
select public.chk('6.2 closed, it says so, and what it sold is still in her numbers', public._nombra('cerrada', 'Secreto') like '%kitchen_history%kitchen_purchases%'
  and (select (e ->> 'closed_at') is not null from public._foto f, jsonb_array_elements(f.todo #> '{kitchen_places,0,places}') e where f.que = 'cerrada' and e ->> 'id' = :'loc2'), public._nombra('cerrada', 'Secreto'));
select public._pide(:otro, 'x', :'ws', :'loc2', 31, 'Secreto', '2 hours') as t63 \gset
select public.chk('6.3 a sale made there with no signal is written', :'t63' = 'ok', :'t63');
create function public._publica(p_ws uuid, p_loc uuid, p_n integer)
returns text language plpgsql as $$
begin
  insert into public.listing (id, workspace_id, location_id, pickup_start, pickup_end, created_by) values (public._id('g', p_n), p_ws, p_loc, now() + interval '1 hour', now() + interval '2 hours', (select user_id from public.workspace_member where workspace_id = p_ws and role = 'owner'));
  return 'ok';
exception when others then return sqlstate; end;
$$;
select public._publica(:'ws', :'loc2', 1) as p1 \gset
select public._publica(:'ws', :'loc', 2) as p2 \gset
select public._cierra(:mari, :'ws', :'loc2', false) as p3 \gset
select public._publica(:'ws', :'loc2', 3) as p4 \gset
update servicio.kitchen_order set ready_at = coalesce(ready_at, now()), delivered_at = now() where workspace_id = :'ws' and location_id = :'loc2';
select public._cierra(:mari, :'ws', :'loc2', true) as p5 \gset
select public.chk('6.4 closed it publishes nothing; opened again it does, and does not close with that up', concat_ws(' ', :'p1', :'p2', :'p3', :'p4', :'p5') = 'TD045 ok si ok apartados', concat_ws(' ', :'p1', :'p2', :'p3', :'p4', :'p5'));

-- ---- 7. a PIN ----------------------------------------------------------------------------
create function public._entra(p_who uuid, p_as text, p_ws uuid, p_t integer, p_person integer, p_pin text)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.open_turn(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('u', p_t), 'person_id', public._id('p', p_person), 'pin', p_pin))) $$;
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :tere, 'staff', 'Tableta');
insert into public.member_location (member_id, location_id, workspace_id) select m.id, :'loc', m.workspace_id from public.workspace_member m where m.workspace_id = :'ws' and m.user_id = :tere;
select concat_ws(' ', public._entra(:tere, 'no', :'ws', 1, 1, '2468'), public._entra(:tere, 'si', :'ws', 2, 2, '1357'), public._entra(:otro, 'suya', :'ws', 3, 1, '2468'), public._entra(:mari, 'duena', :'ws', 4, 1, '2468'),
  public._as(:tere, 'permite', format('select public.allow_once(%L, %L::jsonb)', :'ws', jsonb_build_object('person_id', public._id('p', 1), 'pin', '2468', 'what', 'devolver', 'targets', jsonb_build_array(public._id('z', 1)))))) as t71 \gset
select public.chk('7.1 her PIN enters where she works and not at the other, nor allows anything there; with every place, anywhere',
  :'t71' = 'ok ok ok ok ok' and public._body('no') = '{"entered": false, "why": "otra_sucursal"}' and public._body('si') ->> 'entered' = 'true' and public._body('suya') ->> 'entered' = 'true'
  and public._body('duena') ->> 'entered' = 'true' and public._body('permite') = '{"allowed": false, "why": "otra_sucursal"}', concat(:'t71', public._body('no'), public._body('si'), public._body('suya'), public._body('permite')));
select concat_ws(' ', public._as(:mari, 'pu', format('select public.my_powers(%L, %L)', :'ws', public._id('u', 4))), public._as(:otro, 'po', format('select public.my_powers(%L, %L)', :'ws', public._id('u', 3)))) as t72 \gset
select public.chk('7.2 a manager of one place, on a login that reaches both, reads no numbers; on one of hers, hers', public._body('pu') #>> '{powers,numeros}' = 'no' and public._body('pu') #>> '{powers,historial}' = 'no' and public._body('pu') #>> '{powers,ver_esperado}' = 'no'
  and public._body('po') #>> '{powers,numeros}' = 'si' and public._body('po') #>> '{powers,de_todas}' = 'no' and public._body('po') #>> '{powers,ver_esperado}' = 'si', concat(public._body('pu') -> 'powers', public._body('po') -> 'powers'));

-- ---- 8. kept -----------------------------------------------------------------------------
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0144')) as t81 \gset
select public.chk('8.1 the owner deletes her kitchen, and all of it goes', :'t81' = 'ok' and not exists (select 1 from servicio.person_place) and not exists (select 1 from servicio.place_left) and not exists (select 1 from public.location where workspace_id = :'ws'), :'t81');

select n, case when passed then 'ok' else 'FAIL' end as r, label, case when passed is not true then detail end as detail from public._verify order by n;

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 36 then
    raise exception 'expected 36 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
