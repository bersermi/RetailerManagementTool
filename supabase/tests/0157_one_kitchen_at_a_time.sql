-- ============================================================================
-- 0157 — one kitchen at a time: a tool offered to one, and to nobody else.
--
-- Section 1 born empty. 2 one kitchen and the other. 3 what a neighbour sees. 4 *Ya está listo*. 5 off again. 6 for everybody.
-- That each tool WORKS so is its own suite's: every suite from `0080` on was run with its switches changed for rows (2026-12-28).
--
-- Every call is made AS THE PERSON, under `set role authenticated`. ⚠️ ONE TRANSACTION THAT ROLLS BACK.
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
-- A statement as one person: its answer as text, 'null' for none, or ERR:<sqlstate>.
create function public._as(p_user uuid, p_sql text)
returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', case when p_user is null then '' else format('{"sub":"%s","role":"authenticated"}', p_user) end, true);
  if p_user is null then set local role anon; else set local role authenticated; end if;
  begin
    execute p_sql into v;
  exception when others then
    reset role;
    return 'ERR:' || sqlstate;
  end;
  reset role;
  return coalesce(v, 'null');
end;
$$;
-- What each read of a kitchen says of whether its tool is offered, as `name=t`.
create function public._offered(p_who uuid, p_ws uuid)
returns text language sql as $$
  select string_agg(x.n || '=' || coalesce(public._as(p_who, format('select (%s) ->> %L', format(x.q, p_ws), x.k)), 'null'), ' ' order by x.n)
    from (values
      ('caja', 'public.my_tills(%L)', 'offered'), ('comandas', 'public.kitchen_tickets(%L)', 'offered'),
      ('compras', 'public.kitchen_purchases(%L)', 'offered'), ('domicilio', 'public.kitchen_delivery(%L)', 'offered'),
      ('equipo', 'public.my_powers(%L)', 'offered'), ('guisados', 'public.kitchen_choices(%L, now())', 'offered'),
      ('insumos', 'public.kitchen_supplies(%L)', 'offered'), ('listo', 'public.reservations_ready(%L)', 'offered'),
      ('mesas', 'public.kitchen_tables(%L)', 'offered'), ('pedidos', 'public.kitchen_orders(%L, current_date)', 'offered'),
      ('platillos', 'public.kitchen_dishes(%L)', 'offered'), ('sucursales', 'public.kitchen_places(%L)', 'offered')) x (n, q, k)
$$;
create function public._available(p_who uuid, p_ws uuid)
returns text language sql as $$ select public._as(p_who, format('select public.my_kitchen_features(%L) ->> %L', p_ws, 'available')) $$;
create function public._choose(p_who uuid, p_ws uuid, p_what jsonb)
returns text language sql as $$ select left(public._as(p_who, format('select public.set_kitchen_features(%L, %L)', p_ws, p_what)), 9) $$;

\set mari '\'0157aaaa-0000-4000-8000-000000000001\''
\set tere '\'0157aaaa-0000-4000-8000-000000000002\''
\set ana  '\'0157aaaa-0000-4000-8000-000000000003\''
\set dish '\'0157cccc-0000-4000-8000-000000000001\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0157@example.mx', jsonb_build_object('full_name', n || ' 0157') from (values (:mari, 'mari'), (:tere, 'tere'), (:ana, 'ana')) x (u, n);
select public._as(:mari, $$select onboard_workspace(p_display_name => 'De prueba 0157', p_kind => 'cocina')$$) as ws \gset
select public._as(:tere, $$select onboard_workspace(p_display_name => 'Otra 0157', p_kind => 'cocina')$$) as ws2 \gset
select id as loc from public.location where workspace_id = :'ws' \gset
update servicio.feature_switch set is_on = false;
update servicio.notification_kind set is_on = false where kind = 'listo';
\set todo_no '\'caja=false comandas=false compras=false domicilio=false equipo=false guisados=false insumos=false listo=false mesas=false pedidos=false platillos=false sucursales=false\''

-- ---- 1. born empty ---------------------------------------------------------------------
select public.chk('1.1 nobody is offered anything by this file: no row, and every tool off in both kitchens',
  not exists (select 1 from servicio.feature_kitchen) and public._offered(:mari, :'ws') = :todo_no and public._offered(:tere, :'ws2') = :todo_no,
  public._offered(:mari, :'ws'));
select public.chk('1.2 no phone reads the table nor asks the function; the row is the database owner''s',
  not has_table_privilege('authenticated', 'servicio.feature_kitchen', 'select') and not has_table_privilege('anon', 'servicio.feature_kitchen', 'select')
  and not has_function_privilege('authenticated', 'servicio.offered(text, uuid)', 'execute')
  and not has_function_privilege('authenticated', 'servicio.ready_offered(uuid)', 'execute'));

select string_agg(p.proname, ', ' order by p.proname) as sueltas from pg_proc p
 where p.pronamespace in ('public'::regnamespace, 'servicio'::regnamespace) and p.prokind = 'f' and pg_get_functiondef(p.oid) ~ 'servicio\.feature_switch' \gset
select public.chk('1.3 ⚠️ a function asks servicio.offered(name, kitchen), never the switches: these are the ones for everybody, and no other',
  :'sueltas' = 'cancel_reservation_as_kitchen, card_switched_on, my_kitchen_features, offered, on_offer_now, promotions_switched_on', :'sueltas');

-- ---- 2. one kitchen, and the other ------------------------------------------------------
insert into servicio.feature_kitchen (workspace_id, name)
select :'ws', n from unnest(array['numeros', 'menu', 'platillos', 'guisados', 'pedidos', 'equipo', 'caja', 'insumos', 'compras', 'mesas', 'comandas', 'domicilio', 'sucursales', 'listo']) n;
select public.chk('2.1 the kitchen being tried is offered all of them',
  public._offered(:mari, :'ws') = replace(:todo_no, 'false', 'true'), public._offered(:mari, :'ws'));
select public.chk('2.2 ⚠️ and no other kitchen any', public._offered(:tere, :'ws2') = :todo_no, public._offered(:tere, :'ws2'));
select public.chk('2.3 her choices show them, and never the other''s',
  public._available(:mari, :'ws')::jsonb = '["numeros", "menu", "pedidos", "caja", "insumos", "mesas", "comandas", "domicilio"]' and public._available(:tere, :'ws2') = '[]',
  public._available(:mari, :'ws') || public._available(:tere, :'ws2'));
select servicio.kitchen_uses(:'ws', 'pedidos') as antes \gset
select public._choose(:mari, :'ws', '{"menu": "on", "pedidos": "on"}') as suya, public._choose(:tere, :'ws2', '{"pedidos": "on"}') as otra \gset
select public.chk('2.4 she still turns each on herself; the other is refused',
  not :'antes'::boolean and :'suya' not like 'ERR%' and servicio.kitchen_uses(:'ws', 'pedidos')
  and :'otra' = 'ERR:TD024' and not servicio.kitchen_uses(:'ws2', 'pedidos'), :'suya' || ' ' || :'otra');
select public.chk('2.5 what is for everybody cannot be given to one', (
  select bool_and(pg_get_constraintdef(c.oid) not like '%''' || n || '''%') from pg_constraint c, unnest(array['tarjeta', 'promociones', 'kitchen_cancel', 'proximamente']) n
   where c.conname = 'feature_kitchen_known'));

-- ---- 3. what a neighbour sees -----------------------------------------------------------
\set platillo '{"dishes": [{"id": "0157cccc-0000-4000-8000-000000000001", "name": "Mole", "price": "65.00"}]}'
select left(public._as(:mari, format('select public.save_dishes(%L, %L)', :'ws', :'platillo')), 9) as suya,
       left(public._as(:tere, format('select public.save_dishes(%L, %L)', :'ws2', replace(:'platillo', '0157cccc', '0157dddd'))), 9) as otra \gset
select public.chk('3.1 the kitchen being tried saves a dish; the other is refused', :'suya' not like 'ERR%' and :'otra' = 'ERR:TD024', :'suya' || ' ' || :'otra');
select public.chk('3.2 a neighbour reads that kitchen''s dishes, being its switch and not hers',
  public._as(:ana, format('select public.dishes_of(%L)', :'ws')) like '%Mole%' and public._as(:ana, format('select public.dishes_of(%L)', :'ws2')) not like '%Mole%',
  public._as(:ana, format('select public.dishes_of(%L)', :'ws')));

-- ---- 4. *Ya está listo*, whose switch is its message's ----------------------------------
insert into public.listing (id, workspace_id, location_id, pickup_start, pickup_end, created_by)
values ('0157bbbb-0000-4000-8000-000000000001', :'ws', :'loc', now() - interval '1 hour', now() + interval '2 hours', :mari);
insert into public.listing_line (id, listing_id, workspace_id, location_id, line_no, name, unit_price, quantity)
values ('0157bbbb-0000-4000-8000-000000000002', '0157bbbb-0000-4000-8000-000000000001', :'ws', :'loc', 1, 'Mole', 65, 5);
insert into public.reservation (id, workspace_id, location_id, listing_id, buyer_id, code, pickup_at, pickup_day, held_until, payment, eat)
select '0157eeee-0000-4000-8000-000000000001', :'ws', :'loc', '0157bbbb-0000-4000-8000-000000000001', :ana, 101, now() + interval '30 minutes',
       (now() at time zone l.timezone)::date, now() + interval '2 hours', 'efectivo', 'llevar' from public.location l where l.id = :'loc';
insert into public.reservation_line (reservation_id, listing_line_id, workspace_id, location_id, line_no, quantity, unit_price)
values ('0157eeee-0000-4000-8000-000000000001', '0157bbbb-0000-4000-8000-000000000002', :'ws', :'loc', 1, 1, 65);
select public._as(:ana, $$select public.register_push_token(p_app => 'itacate', p_token => 'ExponentPushToken[ana0157]', p_platform => 'android',
  p_allowed => true, p_channels => '{apartados,cocinas}')$$);
select public._as(:mari, $$select public.mark_reservation_ready('0157eeee-0000-4000-8000-000000000001', true)$$) as marcado \gset
select servicio.send_due_notices(now() + interval '61 seconds');
select public.chk('4.1 marked at the kitchen being tried, its message leaves though its kind is off for everybody',
  :'marcado' not like 'ERR%' and exists (select 1 from servicio.notice n where n.kind = 'listo' and n.workspace_id = :'ws' and n.sent_at is not null)
  and exists (select 1 from net.http_request_queue q where convert_from(q.body, 'UTF8') like '%ana0157%'), :'marcado');

-- ---- 5. off again -----------------------------------------------------------------------
delete from servicio.feature_kitchen where workspace_id = :'ws';
select public.chk('5.1 its rows deleted, it is as any other, and what it saved stays',
  public._offered(:mari, :'ws') = :todo_no and public._available(:mari, :'ws') = '[]'
  and exists (select 1 from servicio.menu_item where workspace_id = :'ws' and id = :dish), public._offered(:mari, :'ws'));

-- ---- 6. for everybody -------------------------------------------------------------------
update servicio.feature_switch set is_on = true where name = 'caja';
select public.chk('6.1 the switch still turns it on for all, with no row',
  public._offered(:mari, :'ws') like 'caja=true comandas=false%' and public._offered(:tere, :'ws2') like 'caja=true comandas=false%');
select public.chk('6.2 a row goes with its kitchen',
  (select c.confdeltype = 'c' from pg_constraint c where c.conrelid = 'servicio.feature_kitchen'::regclass and c.contype = 'f'));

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
  if (select count(*) from public._verify) <> 14 then
    raise exception 'expected 14 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
