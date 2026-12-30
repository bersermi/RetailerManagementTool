-- ============================================================================
-- 0158 — where each offer is picked up: the place that hands it over, and what is out there.
--
-- Section 1 one place: the answer before. 2 an offer of another place. 3 a guisado out at one place. 4 the first place closed.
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
\set mari '\'0158aaaa-0000-4000-8000-000000000001\''
\set ana  '\'0158aaaa-0000-4000-8000-000000000002\''
\set loc2 '\'0158bbbb-0000-4000-8000-000000000001\''
\set mole '\'0158cccc-0000-4000-8000-000000000001\''
\set pipi '\'0158cccc-0000-4000-8000-000000000002\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0158@example.mx', jsonb_build_object('full_name', n || ' 0158') from (values (:mari, 'mari'), (:ana, 'ana')) x (u, n);
update servicio.feature_switch set is_on = true where name <> 'equipo';
select public._as(:mari, $$select onboard_workspace(p_display_name => 'De prueba 0158', p_kind => 'cocina')$$) as ws \gset
update public.location set created_at = now() - interval '1 day', street = 'Sabino', street_number = '12', colonia = 'Santa Maria',
  pin_lat = 19.45, pin_lng = -99.16 where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into servicio.menu_group (id, workspace_id, name, min_choices, max_choices) values ('0158dddd-0000-4000-8000-000000000001', :'ws', 'Guisado', 1, 1);
insert into servicio.menu_option (id, workspace_id, group_id, name, extra_price, position)
values (:mole, :'ws', '0158dddd-0000-4000-8000-000000000001', 'Mole', 0, 1), (:pipi, :'ws', '0158dddd-0000-4000-8000-000000000001', 'Pipian', 0, 2);

-- An offer of a place, with two guisados to choose. Its number is its place's.
create function public._ofrece(p_n integer, p_ws uuid, p_loc uuid, p_who uuid)
returns void language sql as $$
  insert into public.listing (id, workspace_id, location_id, pickup_start, pickup_end, created_by)
  values (format('0158eeee-0000-4000-8000-00000000000%s', p_n)::uuid, p_ws, p_loc, now(), now() + interval '2 hours', p_who);
  insert into public.listing_line (id, listing_id, workspace_id, location_id, line_no, name, unit_price, quantity)
  values (format('0158eeee-0000-4000-8000-00000000001%s', p_n)::uuid, format('0158eeee-0000-4000-8000-00000000000%s', p_n)::uuid, p_ws, p_loc, 1, 'Comida', 60, 5);
  insert into servicio.offer_choice (id, workspace_id, listing_line_id, asks, name, quantity, menu_option_id, position)
  select format('0158eeee-0000-4000-8000-0000000001%s%s', p_n, x.i)::uuid, p_ws, format('0158eeee-0000-4000-8000-00000000001%s', p_n)::uuid, 'Guisado', x.n, 5, x.o::uuid, x.i
    from (values (1, 'Mole', '0158cccc-0000-4000-8000-000000000001'), (2, 'Pipian', '0158cccc-0000-4000-8000-000000000002')) x (i, n, o);
$$;
create function public._puerta(p_who uuid, p_ws uuid)
returns jsonb language sql as $$
  select k from jsonb_array_elements(public._as(p_who, 'select public.on_offer_now()')::jsonb) k where (k ->> 'id')::uuid = p_ws $$;
create function public._lugar(p_k jsonb, p_n integer)
returns jsonb language sql as $$
  select o -> 'place' from jsonb_array_elements(p_k -> 'on_offer') o where o ->> 'id' = format('0158eeee-0000-4000-8000-00000000000%s', p_n) $$;
-- What is left of each guisado of an offer, as a neighbour reads it.
create function public._quedan(p_who uuid, p_n integer)
returns text language sql as $$
  select string_agg((c ->> 'name') || '=' || (c ->> 'left'), ' ' order by c ->> 'name')
    from jsonb_array_elements(public._as(p_who, format('select public.offer_choices(%L)', format('0158eeee-0000-4000-8000-00000000000%s', p_n)))::jsonb) l,
         jsonb_array_elements(l -> 'options') c $$;
create function public._marca(p_who uuid, p_ws uuid, p_out boolean, p_loc uuid)
returns text language sql as $$
  select public._as(p_who, format('select public.set_dish_out(p_workspace_id => %L, p_what => %L, p_id => %L, p_out => %L, p_at => now(), p_location_id => %L)',
    p_ws, 'opcion', '0158cccc-0000-4000-8000-000000000001', p_out, p_loc)) $$;

-- ---- 1. one place ----------------------------------------------------------------------
select public._ofrece(1, :'ws', :'loc', :mari);
select public._puerta(:ana, :'ws') as k \gset
select public.chk('1.1 with one place, the kitchen says its address and the offer no place of its own',
  :'k'::jsonb #>> '{address,street}' = 'Sabino' and public._lugar(:'k', 1) = 'null'::jsonb, :'k');
select public._marca(:mari, :'ws', true, null) as m \gset
select public.chk('1.2 with one place, a guisado marked out is none, as before', public._quedan(:ana, 1) = 'Mole=0 Pipian=5', :'m' || ' ' || public._quedan(:ana, 1));
select public._marca(:mari, :'ws', false, null) as m \gset

-- ---- 2. an offer of another place --------------------------------------------------------
-- As `set_google_point` writes it (`0078`).
select set_config('tienda.writing_google_point', 'on', true) as escribe \gset
insert into public.location (id, workspace_id, name, street, street_number, colonia, city, postal_code, directions, google_lat, google_lng, google_at, timezone)
select :loc2, :'ws', 'Centro', 'Madero', '2', 'Centro', 'CDMX', '06000', 'Puerta azul', 19.43, -99.13, now(), l.timezone from public.location l where l.id = :'loc';
select public._ofrece(2, :'ws', :loc2, :mari);
select public._puerta(:ana, :'ws') as k \gset
select public.chk('2.1 ⚠️ the offer of the second place says its address, its directions and its point',
  public._lugar(:'k', 2) = jsonb_build_object('id', :loc2, 'directions', 'Puerta azul',
    'address', jsonb_build_object('street', 'Madero', 'street_number', '2', 'colonia', 'Centro', 'city', 'CDMX', 'postal_code', '06000'),
    'point', jsonb_build_object('lat', 19.43, 'lng', -99.13, 'source', 'google')), public._lugar(:'k', 2)::text);
select public.chk('2.2 the kitchen keeps its own, and so does the offer of the first place',
  :'k'::jsonb #>> '{address,street}' = 'Sabino' and :'k'::jsonb #>> '{point,source}' = 'pin' and public._lugar(:'k', 1) = 'null'::jsonb);
update public.location set google_at = now() - interval '30 days' where id = :loc2;
select public.chk('2.3 Google''s copy of a place is not sent past its days', public._lugar(public._puerta(:ana, :'ws'), 2) -> 'point' = 'null'::jsonb);
select public.chk('2.4 ⚠️ and a visitor with no account still reads nothing', public._as(null, 'select public.on_offer_now()') like 'ERR:%');

-- ---- 3. a guisado out at one place --------------------------------------------------------
select public._marca(:mari, :'ws', true, :loc2) as m \gset
select public.chk('3.1 ⚠️ out at the second place, it is none in its offer and still some in the first''s',
  :'m' not like 'ERR%' and public._quedan(:ana, 2) = 'Mole=0 Pipian=5' and public._quedan(:ana, 1) = 'Mole=5 Pipian=5',
  :'m' || ' ' || public._quedan(:ana, 2) || ' / ' || public._quedan(:ana, 1));
select public.chk('3.2 choosing asks the same: out at the second alone',
  servicio.choice_out('0158eeee-0000-4000-8000-000000000121') and not servicio.choice_out('0158eeee-0000-4000-8000-000000000111')
  and not servicio.choice_out('0158eeee-0000-4000-8000-000000000122'));
select public._marca(:mari, :'ws', false, :loc2) as m \gset
select public.chk('3.3 there is some again there', public._quedan(:ana, 2) = 'Mole=5 Pipian=5', public._quedan(:ana, 2));
update servicio.offer_choice set menu_option_id = null where id = '0158eeee-0000-4000-8000-000000000121';
select public.chk('3.4 a guisado written by hand, of no menu, is never out by a mark', not servicio.choice_out('0158eeee-0000-4000-8000-000000000121'));

-- ---- 4. the first place closed -----------------------------------------------------------
update public.listing set withdrawn_at = now() where id = '0158eeee-0000-4000-8000-000000000001';
insert into servicio.place_closed (location_id, workspace_id, by_user) values (:'loc', :'ws', :mari);
select public._puerta(:ana, :'ws') as k \gset
select public.chk('4.1 ⚠️ the first place closed, the kitchen is where it is still open',
  :'k'::jsonb #>> '{address,street}' = 'Madero' and public._lugar(:'k', 2) = 'null'::jsonb, (:'k'::jsonb -> 'address')::text);
select public.chk('4.2 no phone may ask servicio.choice_out',
  not has_function_privilege('authenticated', 'servicio.choice_out(uuid)', 'execute') and not has_function_privilege('anon', 'servicio.choice_out(uuid)', 'execute'));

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
  if (select count(*) from public._verify) <> 12 then
    raise exception 'expected 12 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
