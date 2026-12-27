-- ============================================================================
-- 0133 — the tables: the plan, and who is sitting at each.
--
-- Section 1 the wall, and off. 2 the plan. 3 sitting down. 4 moving, joining, separating.
-- 5 freeing. 6 it stays written.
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
create function public._take(p_who uuid, p_as text, p_ws uuid, p_order jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.take_order(%L, %L::jsonb)', p_ws, p_order))
$$;
-- Order `p_n`, one line of its own number, with whatever `p_more` says over it.
create function public._order(p_n integer, p_more jsonb default '{}', p_line jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('o', p_n), 'channel', 'mostrador', 'eat', 'aqui', 'lines',
           jsonb_build_array(jsonb_build_object('id', public._id('l', p_n), 'name', 'Tamal', 'price', '20') || p_line)) || p_more
$$;
create function public._state(p_who uuid, p_as text, p_ws uuid, p_n integer, p_state text, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.set_order_state(%L, %L, %L, %L)', p_ws, public._id('o', p_n), p_state, p_at))
$$;

\set mari    '\'0133aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0133aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0133aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0133aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0133aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0133@example.mx', jsonb_build_object('full_name', n || ' 0133')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0133', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0133', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0133') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0133', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0133'), (:'ws', :otro, 'staff', 'Otro 0133');
-- Cook works at the first place; Otro at the second alone.
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, case when m.user_id = :cook then :'loc'::uuid else :'loc2'::uuid end, m.workspace_id
  from public.workspace_member m where m.workspace_id = :'ws' and m.user_id in (:cook, :otro);


create function public._change(p_who uuid, p_as text, p_ws uuid, p_n integer, p_change jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.change_order(%L, %L, %L::jsonb)', p_ws, public._id('o', p_n), p_change))
$$;
create function public._cancel(p_who uuid, p_as text, p_ws uuid, p_n integer, p_reason text, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.cancel_order(%L, %L, %L, %L)', p_ws, public._id('o', p_n), p_reason, p_at))
$$;
-- A line numbered `p_n`; and line `p_n` of the answer kept under `p_as`.
create function public._line(p_n integer, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('l', p_n), 'name', 'Tamal', 'price', '20') || p_more
$$;
create function public._of(p_as text, p_n integer)
returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'lines') e where e ->> 'id' = public._id('l', p_n)::text
$$;
update servicio.feature_switch set is_on = true where name = 'pedidos';


create function public._deletes(p_sql text)
returns text language plpgsql as $$
begin
  execute p_sql;
  return 'deleted';
exception when others then return sqlstate; end;
$$;
create function public._pay(p_who uuid, p_as text, p_ws uuid, p_n integer, p_payments jsonb, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.pay_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', p_n), p_payments, p_at))
$$;
-- Payment `p_n`, in cash unless `p_more` says otherwise.
create function public._cash(p_n integer, p_amount text, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('y', p_n), 'method', 'efectivo', 'amount', p_amount) || p_more
$$;
create function public._back(p_who uuid, p_as text, p_ws uuid, p_pay integer, p_n integer, p_amount text, p_more jsonb default '{}')
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.refund_payment(%L, %L, %L::jsonb)', p_ws, public._id('y', p_pay),
    jsonb_build_object('id', public._id('y', p_n), 'amount', p_amount, 'reason', 'Me equivoqué') || p_more))
$$;
create function public._off(p_who uuid, p_as text, p_ws uuid, p_n integer, p_discount jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.discount_order(%L, %L, %L::jsonb)', p_ws, public._id('o', p_n), p_discount))
$$;
-- total, paid and due of the answer kept under `p_as`.
create function public._tpd(p_as text)
returns text language sql as $$
  select concat_ws(' ', public._body(p_as) ->> 'total', public._body(p_as) ->> 'paid', public._body(p_as) ->> 'due')
$$;
create function public._pago(p_as text, p_n integer)
returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'payments') e where e ->> 'id' = public._id('y', p_n)::text
$$;


update public.workspace_member set role = 'manager' where workspace_id = :'ws' and user_id = :otro;
create function public._team(p_who uuid, p_as text, p_ws uuid)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.my_team(%L)', p_ws)) $$;
create function public._save(p_who uuid, p_as text, p_ws uuid, p_n integer, p_more jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_person(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('p', p_n)) || p_more))
$$;
create function public._setpin(p_who uuid, p_as text, p_ws uuid, p_person uuid, p_pin text)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.set_person_pin(%L, %L, %L)', p_ws, p_person, p_pin)) $$;
create function public._enter(p_who uuid, p_as text, p_ws uuid, p_n integer, p_person uuid, p_more jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.open_turn(%L, %L::jsonb)', p_ws,
    jsonb_build_object('id', public._id('t', p_n), 'person_id', p_person) || p_more))
$$;
create function public._link(p_who uuid, p_as text, p_ws uuid, p_person uuid, p_account uuid)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.link_person(%L, %L, %L)', p_ws, p_person, p_account)) $$;
-- The person of a login.
create function public._p(p_ws uuid, p_user uuid)
returns uuid language sql as $$ select id from servicio.person where workspace_id = p_ws and user_id = p_user $$;
create function public._of_team(p_as text, p_id uuid)
returns jsonb language sql as $$ select e from jsonb_array_elements(public._body(p_as) -> 'people') e where e ->> 'id' = p_id::text $$;
-- An order taken in a turn.
create function public._in(p_who uuid, p_as text, p_ws uuid, p_n integer, p_turn uuid)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.take_order(%L, %L::jsonb, %L)', p_ws, public._order(p_n), p_turn))
$$;


update public.workspace_member set role = 'manager' where workspace_id = :'ws' and user_id = :otro;
select location_id as loc from public.member_location where workspace_id = :'ws' order by created_at limit 1 \gset
create function public._pin(p_ws uuid, p_n integer) returns void language sql as $$
  insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
  values (p_ws, public._id('p', p_n), extensions.crypt(servicio.person_pin_mixed('100' || p_n), extensions.gen_salt('bf', 4)), gen_random_uuid());
$$;
create function public._entra(p_who uuid, p_ws uuid, p_t integer, p_n integer, p_checked text default null)
returns text language sql as $$
  select public._as(p_who, 'entra', format('select public.open_turn(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('t', p_t), 'person_id', public._id('p', p_n))
    || case when p_checked is null then jsonb_build_object('pin', '100' || p_n) else jsonb_build_object('checked', p_checked) end)) || (public._body('entra') ->> 'entered')
$$;


create function public._plano(p_who uuid, p_as text, p_ws uuid, p_loc uuid, p_areas jsonb, p_version text default null, p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_tables(%L, %L::jsonb, %L)', p_ws,
    jsonb_strip_nulls(jsonb_build_object('location_id', p_loc, 'version', p_version)) || jsonb_build_object('areas', p_areas), p_turn))
$$;
-- Area `p_n` with the tables numbered.
create function public._area(p_n integer, p_name text, variadic p_tables integer[]) returns jsonb language sql as $$
  select jsonb_build_object('id', public._id('z', p_n), 'name', p_name, 'tables',
    (select coalesce(jsonb_agg(jsonb_build_object('id', public._id('q', i), 'name', 'Mesa ' || i, 'seats', 4) order by n), '[]') from unnest(p_tables) with ordinality u (i, n)))
$$;
create function public._ts(variadic p integer[]) returns jsonb language sql as $$ select jsonb_agg(public._id('q', i)) from unnest(p) i $$;
create function public._sienta(p_who uuid, p_as text, p_ws uuid, p_n integer, p_tables jsonb, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.open_sitting(%L, %L::jsonb, %L)', p_ws, jsonb_build_object('id', public._id('s', p_n), 'tables', p_tables,
    'location_id', (select location_id from public.member_location where workspace_id = p_ws order by created_at limit 1)) || p_more, p_turn))
$$;
create function public._cambia(p_who uuid, p_as text, p_ws uuid, p_s integer, p_n integer, p_kind text, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.change_sitting(%L, %L, %L::jsonb, %L)', p_ws, public._id('s', p_s),
    jsonb_build_object('id', public._id('e', p_n), 'kind', p_kind) || p_more, p_turn)) || coalesce(' ' || (public._body(p_as) ->> 'why'), '')
$$;
create function public._mesas(p_who uuid, p_as text, p_ws uuid) returns text language sql as $$ select public._as(p_who, p_as, format('select public.kitchen_tables(%L)', p_ws)) $$;
create function public._hace(p interval) returns jsonb language sql as $$ select jsonb_build_object('at', to_char((now() - p) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) $$;
-- A sitting as it is written.
create function public._s(p_n integer) returns servicio.sitting language sql as $$ select s from servicio.sitting s where s.id = public._id('s', p_n) $$;
create function public._en(p_n integer) returns text language sql as $$
  select string_agg(right(i::text, 2)::integer::text, ',' order by i) from servicio.sitting s, unnest(s.tables) i where s.id = public._id('s', p_n)
$$;


-- ---- 1. the wall, and off ----------------------------------------------------------------------
select concat_ws(' ', public._plano(:mari, 'x', :'ws', :'loc', '[]'), public._mesas(:cook, 'apagado', :'ws'), public._mesas(:tendera, 'x', :'ws')) as t1 \gset
select public.chk('1.1 off, no plan is saved, and it says it is not offered; whoever is not of the kitchen reads nothing', :'t1' = 'TD024 ok 42501'
  and public._body('apagado') @> '{"offered": false, "sittings": []}', :'t1' || public._body('apagado')::text);
select public.chk('1.2 no client role reaches a table nor what reads them; who has not signed in runs nothing',
  not exists (select 1 from unnest(array['table_area', 'dining_table', 'sitting', 'sitting_event']) t, unnest(array['anon', 'authenticated']) r where has_table_privilege(r, 'servicio.' || t, 'select, insert, update, delete'))
  and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'servicio' and (p.proname like 'sitting\_%' or p.proname like 'table\_plan%') and has_function_privilege('authenticated', p.oid, 'execute'))
  and not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('save_tables', 'open_sitting', 'change_sitting', 'kitchen_tables') and has_function_privilege('anon', p.oid, 'execute')));
update servicio.feature_switch set is_on = true where name in ('mesas', 'pedidos', 'equipo');
select concat_ws(' ', public._as(:mari, 'x', format('select public.set_kitchen_features(%L, %L)', :'ws', '{"mesas": "on"}')), public._as(:mari, 'usa', format('select public.set_kitchen_features(%L, %L)', :'ws', '{"mesas": "on", "pedidos": "on"}'))) as t13 \gset
select public.chk('1.3 each kitchen chooses them, and they need its orders', :'t13' = '22023 ok' and public._body('usa') -> 'available' @> '["mesas"]', :'t13');


-- ---- 2. the plan -------------------------------------------------------------------------------
insert into servicio.person (workspace_id, id, name, level, posts) select :'ws', public._id('p', n), nm, lv::public.workspace_role, ps::text[]
  from (values (1, 'Mesera', 'staff', '{mesas}'), (3, 'Cocinero', 'staff', '{cocina}'), (7, 'Jefa', 'manager', '{}')) x (n, nm, lv, ps);
select public._pin(:'ws', n) from unnest(array[1, 3, 7]) n \g /dev/null
select string_agg(public._entra(:cook, :'ws', n, n), ' ') as entran from unnest(array[1, 3, 7]) n \gset
select jsonb_build_array(public._area(1, 'Salón', 1, 2, 3, 4), public._area(2, 'Terraza', 5, 6)) as plano \gset
select concat_ws(' ', public._plano(:cook, 'x', :'ws', :'loc', :'plano', null, public._id('t', 1)), public._plano(:tendera, 'x', :'ws', :'loc', :'plano'), public._plano(:mari, 'p1', :'ws', :'loc', :'plano'), public._plano(:cook, 'x', :'ws', :'loc', :'plano', null, public._id('t', 7))) as t2 \gset
select public._mesas(:cook, 'lee', :'ws') as z \g /dev/null
select public.chk('2.1 whoever runs the kitchen draws it, the manager in her turn too; every member reads it, in its order', :'t2' = '42501 42501 ok ok'
  and jsonb_path_query_array(public._body('lee'), '$.places[*].areas[*].tables[*].name') = '["Mesa 1", "Mesa 2", "Mesa 3", "Mesa 4", "Mesa 5", "Mesa 6"]'
  and public._body('p1') -> 'plan' = public._body('lee') -> 'places' -> 0, :'t2' || public._body('lee')::text);
select public._body('p1') -> 'plan' ->> 'version' as v1 \gset
select concat_ws(' ', public._plano(:mari, 'p2', :'ws', :'loc', jsonb_build_array(public._area(2, 'Terraza', 6, 5, 4), public._area(1, 'Adentro', 1, 2)), :'v1'), public._plano(:mari, 'p3', :'ws', :'loc', :'plano', :'v1')) as t22 \gset
select public.chk('2.2 ⚠️ drawn over a plan somebody else changed, it is told and nothing is lost', :'t22' = 'ok ok' and (public._body('p2') ->> 'saved')::boolean
  and public._body('p3') @> '{"saved": false, "why": "cambio"}' and public._body('p3') -> 'plan' = public._body('p2') -> 'plan'
  and jsonb_path_query_array(public._body('p3'), '$.plan.areas[*].tables[*].name') = '["Mesa 6", "Mesa 5", "Mesa 4", "Mesa 1", "Mesa 2"]', public._body('p3')::text);
select public.chk('2.3 one left out is hidden, not deleted', (select removed_at is not null from servicio.dining_table where id = public._id('q', 3)) and (select count(*) = 6 from servicio.dining_table where workspace_id = :'ws'));
select public._plano(:mari, 'x', :'ws', :'loc', :'plano') as z \g /dev/null
select public.chk('2.4 and drawn again it is back', (select removed_at is null and area_id = public._id('z', 1) from servicio.dining_table where id = public._id('q', 3)));
insert into public.location (id, workspace_id, name, timezone) select public._id('b', 1), :'ws', 'Otra', timezone from public.location where id = :'loc';
insert into servicio.table_area (workspace_id, id, location_id, name, position) values (:'ws', public._id('z', 9), public._id('b', 1), 'Lejos', 1);
insert into servicio.dining_table (workspace_id, id, area_id, name, position) values (:'ws', public._id('q', 9), public._id('z', 9), 'Mesa 9', 1);
select string_agg(public._plano(:mari, 'x', :'ws', :'loc', a), ' ' order by n) as t25 from unnest(array[
  jsonb_build_array(public._area(1, 'A', 1, 1)), jsonb_build_array(public._area(1, 'A', 1), public._area(1, 'B', 2)), jsonb_build_array(public._area(9, 'A', 1)), jsonb_build_array(public._area(1, 'A', 9)),
  jsonb_build_array(jsonb_build_object('id', public._id('z', 1), 'name', 'A', 'tables', jsonb_build_array(jsonb_build_object('id', public._id('q', 1), 'name', 'uno'), jsonb_build_object('id', public._id('q', 2), 'name', 'UNO')))),
  jsonb_build_array(jsonb_build_object('id', public._id('z', 1), 'name', 'A', 'tables', jsonb_build_array(jsonb_build_object('id', public._id('q', 1), 'name', 'a', 'x', 3)))),
  jsonb_build_array(jsonb_build_object('id', public._id('z', 1), 'name', 'A', 'tables', jsonb_build_array(jsonb_build_object('id', public._id('q', 1), 'name', 'a', 'seats', 0)))),
  jsonb_build_array(jsonb_build_object('id', public._id('z', 1), 'name', 'A', 'tables', jsonb_build_array(jsonb_build_object('id', public._id('q', 1), 'name', 'a', 'seats', 2.5)))),
  '{}'::jsonb]) with ordinality u (a, n) \gset
select public.chk('2.5 a table twice, an area twice, those of another place, two of one name, half a square, no seat: none is a plan', :'t25' = '22023 22023 22023 22023 22023 22023 22023 22023 22023', :'t25');


-- ---- 3. sitting down ---------------------------------------------------------------------------
select concat_ws(' ', public._sienta(:cook, 'uno', :'ws', 1, public._ts(1), '{"people": 6}', public._id('t', 1)), public._sienta(:cook, 'x', :'ws', 2, public._ts(2), '{}', public._id('t', 3)), public._sienta(:tendera, 'x', :'ws', 2, public._ts(2)),
  public._sienta(:mari, 'otra', :'ws', 2, public._ts(1)), public._sienta(:mari, 'x', :'ws', 2, public._ts(9)), public._sienta(:mari, 'x', :'ws', 2, '[]'), public._sienta(:mari, 'x', :'ws', 2, public._ts(2), '{"people": 0}'),
  public._sienta(:mari, 'x', :'ws', 2, public._ts(9), jsonb_build_object('location_id', public._id('b', 1)))) as t3 \gset
select public.chk('3.1 who takes orders seats them, saying how many or not; the cook does not; at one taken she is told who is there', :'t3' = 'ok TD040 42501 ok 22023 22023 22023 ok'
  and public._body('uno') @> '{"opened": true, "sitting": {"people": 6, "by": "Mesera", "joined_into": null, "freed_at": null}}' and public._body('otra') @> jsonb_build_object('opened', false, 'why', 'ocupada', 'sitting', jsonb_build_object('id', public._id('s', 1))), :'t3' || public._body('uno')::text);
delete from public.member_location ml using public.workspace_member m where m.id = ml.member_id and m.user_id = :cook and ml.location_id = public._id('b', 1);
select public._sienta(:cook, 'x', :'ws', 30, public._ts(9), jsonb_build_object('location_id', public._id('b', 1))) || public._cambia(:cook, 'x', :'ws', 2, 90, 'liberar') || public._mesas(:cook, 'suyas', :'ws') as t32 \gset
select public.chk('3.2 only at the places where she works', :'t32' like '4250142501%ok' and jsonb_array_length(public._body('suyas') -> 'sittings') = 1 and jsonb_array_length(public._body('suyas') -> 'places') = 1, :'t32' || public._body('suyas')::text);
select concat_ws(' ', public._sienta(:cook, 'sin', :'ws', 3, public._ts(1), public._hace('5 minutes')), public._sienta(:cook, 'sin', :'ws', 3, public._ts(1), public._hace('5 minutes')), public._sienta(:mari, 'dos', :'ws', 4, public._ts(4, 3))) as t33 \gset
select public.chk('3.3 ⚠️ done with no signal at one taken, it is kept and joined to who was there; sent twice, once', :'t33' = 'ok ok ok' and public._body('sin') @> jsonb_build_object('opened', true, 'sitting', jsonb_build_object('joined_into', public._id('s', 1), 'joined_alone', true))
  and (select count(*) = 1 from servicio.sitting where id = public._id('s', 3)), public._body('sin')::text);
select public.chk('3.4 some people at two tables', public._en(4) = '3,4' and (public._s(4)).people is null);
select concat_ws(' ', public._sienta(:mari, 'x', :'ws', 5, public._ts(5)), public._plano(:mari, 'x', :'ws', :'loc', jsonb_build_array(public._area(1, 'Salón', 1, 2, 3, 4), public._area(2, 'Terraza', 6)))) as t35 \gset
select public.chk('3.5 ⚠️ one with people at it is not taken off the plan', :'t35' = 'ok TD041' and (select removed_at is null from servicio.dining_table where id = public._id('q', 5)), :'t35');


-- ---- 4. moving, joining, separating ------------------------------------------------------------
select concat_ws(' ', public._cambia(:cook, 'x', :'ws', 5, 1, 'mover', jsonb_build_object('tables', public._ts(6)), public._id('t', 1)), public._cambia(:cook, 'x', :'ws', 5, 1, 'mover', jsonb_build_object('tables', public._ts(6)), public._id('t', 1)),
  public._cambia(:mari, 'ocupada', :'ws', 5, 2, 'mover', jsonb_build_object('tables', public._ts(4))), public._cambia(:cook, 'x', :'ws', 5, 3, 'mover', jsonb_build_object('tables', public._ts(5)), public._id('t', 3)), public._cambia(:mari, 'x', :'ws', 5, 4, 'mover'),
  public._cambia(:mari, 'x', :'ws', 5, 1, 'liberar')) as t4 \gset
select public.chk('4.1 they move, once though sent twice; not to one taken, which says by whom', :'t4' = 'ok ok ok ocupada TD040 22023 22023' and public._en(5) = '6' and public._body('ocupada') -> 'there' ->> 'id' = public._id('s', 4)::text
  and (select count(*) = 1 and bool_and(servicio.signed(e.workspace_id, e.by_user, e.by_person) = 'Mesera') from servicio.sitting_event e where e.sitting_id = public._id('s', 5)), :'t4');
update servicio.sitting set opened_at = now() - interval '1 hour' where id = public._id('s', 5);
select concat_ws(' ', public._cambia(:mari, 'x', :'ws', 5, 5, 'personas', '{"people": 4}'), public._cambia(:mari, 'x', :'ws', 5, 6, 'personas', '{"people": 9}' || public._hace('10 minutes')), public._cambia(:mari, 'x', :'ws', 5, 7, 'mover', jsonb_build_object('tables', public._ts(5)) || public._hace('10 minutes'))) as t42 \gset
select public.chk('4.2 ⚠️ of two phones the later tap stays, whichever arrives last; both are written', :'t42' = 'ok ok ok' and (public._s(5)).people = 4 and public._en(5) = '6' and (select count(*) = 4 from servicio.sitting_event where sitting_id = public._id('s', 5)), :'t42');
select concat_ws(' ', public._cambia(:mari, 'x', :'ws', 4, 8, 'juntar', jsonb_build_object('with', public._id('s', 5))), public._cambia(:mari, 'x', :'ws', 5, 9, 'juntar', jsonb_build_object('with', public._id('s', 3))), public._cambia(:mari, 'x', :'ws', 5, 10, 'juntar', jsonb_build_object('with', public._id('s', 5))),
  public._cambia(:mari, 'x', :'ws', 5, 11, 'juntar', jsonb_build_object('with', public._id('s', 2)))) as t43 \gset
select public.chk('4.3 ⚠️ joined, always to one that is not joined itself, and those joined to it go along; not with itself nor with another place''s', :'t43' = 'ok ok 22023 22023'
  and (select array_agg(joined_into) from servicio.sitting where id in (public._id('s', 3), public._id('s', 4), public._id('s', 5))) = array_fill(public._id('s', 1), array[3]) and (public._s(1)).joined_into is null, :'t43');
select concat_ws(' ', public._cambia(:mari, 'x', :'ws', 5, 12, 'mover', jsonb_build_object('tables', public._ts(1))), public._cambia(:mari, 'x', :'ws', 1, 13, 'separar'), public._cambia(:mari, 'x', :'ws', 4, 14, 'separar'),
  public._cambia(:mari, 'x', :'ws', 3, 15, 'separar', jsonb_build_object('tables', public._ts(4))), public._cambia(:mari, 'x', :'ws', 3, 16, 'separar', jsonb_build_object('tables', public._ts(2)))) as t44 \gset
select public.chk('4.4 ⚠️ separated, each keeps what was its own, and goes to another table if it is said, not to one taken; within those joined a table is shared', :'t44' = 'ok ok sola ok ok ocupada ok'
  and (public._s(4)).joined_into is null and public._en(4) = '3,4' and (public._s(3)).joined_into is null and not (public._s(3)).joined_alone and public._en(3) = '2' and public._en(1) = '1' and (public._s(5)).joined_into = public._id('s', 1), :'t44');


-- ---- 5. freeing --------------------------------------------------------------------------------
select concat_ws(' ', public._cambia(:cook, 'x', :'ws', 5, 20, 'liberar', '{}', public._id('t', 3)), public._cambia(:cook, 'libre', :'ws', 1, 21, 'liberar', '{}', public._id('t', 1)), public._cambia(:mari, 'x', :'ws', 1, 22, 'liberar'), public._cambia(:mari, 'x', :'ws', 5, 23, 'mover', jsonb_build_object('tables', public._ts(5))),
  public._cambia(:mari, 'x', :'ws', 4, 24, 'juntar', jsonb_build_object('with', public._id('s', 1)))) as t5 \gset
select public._mesas(:mari, 'quedan', :'ws') as z \g /dev/null
select public.chk('5.1 freed with those joined to it, once; then nothing is done to it, and who did it and what was owed is written', :'t5' = 'TD040 ok ok libre ok libre ok libre'
  and public._body('libre') @> '{"changed": true, "owed": "0.00"}' and (public._s(1)).freed_at is not null and (public._s(5)).freed_at is not null and (public._s(4)).freed_at is null
  and (select servicio.signed(e.workspace_id, e.by_user, e.by_person) = 'Mesera' and e.owed = 0 from servicio.sitting_event e where e.id = public._id('e', 21))
  and (select array_agg(e ->> 'id' order by e ->> 'id') from jsonb_array_elements(public._body('quedan') -> 'sittings') e where e ->> 'location_id' = :'loc') = array[public._id('s', 3)::text, public._id('s', 4)::text], :'t5' || public._body('quedan')::text);
select concat_ws(' ', public._cambia(:mari, 'x', :'ws', 5, 25, 'reabrir'), public._cambia(:mari, 'x', :'ws', 5, 26, 'reabrir')) as t52 \gset
select public.chk('5.2 freed by mistake, it comes back with those it was freed with', :'t52' = 'ok ok abierta' and (public._s(1)).freed_at is null and (public._s(5)).freed_at is null and (public._s(5)).joined_into = public._id('s', 1), :'t52');
select concat_ws(' ', public._cambia(:mari, 'x', :'ws', 5, 33, 'mover', jsonb_build_object('tables', public._ts(6))), public._cambia(:mari, 'x', :'ws', 5, 27, 'liberar'), public._sienta(:mari, 'x', :'ws', 6, public._ts(6)), public._cambia(:mari, 'x', :'ws', 5, 28, 'reabrir')) as t53 \gset
select public.chk('5.3 ⚠️ a joined one is freed alone; it does not come back to a table taken since', :'t53' = 'ok ok ok ok ocupada' and (public._s(1)).freed_at is null and (public._s(5)).freed_at is not null, :'t53');
select concat_ws(' ', public._cambia(:mari, 'x', :'ws', 6, 29, 'liberar'), public._cambia(:mari, 'x', :'ws', 1, 30, 'liberar'), public._cambia(:mari, 'x', :'ws', 5, 31, 'reabrir')) as t54 \gset
select public.chk('5.4 back once whom it was joined to is gone, it is on its own', :'t54' = 'ok ok ok' and (public._s(5)).joined_into is null and (public._s(5)).freed_at is null and (public._s(1)).freed_at is not null, :'t54');
-- A phone that was away: it seated and freed people long ago, and there are others there now.
select concat_ws(' ', public._sienta(:mari, 'x', :'ws', 7, public._ts(1)), public._sienta(:cook, 'x', :'ws', 8, public._ts(1), public._hace('3 hours')), public._cambia(:cook, 'x', :'ws', 8, 32, 'liberar', public._hace('2 hours'))) as t55 \gset
select public.chk('5.5 ⚠️ a phone that was away and sends an old sitting and its freeing does not empty the table of who is there now', :'t55' = 'ok ok ok' and (select joined_into is null and freed_at is null from servicio.sitting where id = public._id('s', 7)) and (public._s(8)).freed_at < now() - interval '1 hour', :'t55');

-- Freed on a phone whose charge had not been sent: others sat down there before it arrived.
select concat_ws(' ', public._sienta(:mari, 'x', :'ws', 50, public._ts(5), public._hace('90 minutes')), public._sienta(:mari, 'x', :'ws', 51, public._ts(5), public._hace('80 minutes')), public._sienta(:cook, 'x', :'ws', 52, public._ts(5), public._hace('10 minutes')),
  public._cambia(:mari, 'x', :'ws', 50, 50, 'liberar', public._hace('20 minutes'))) as t56 \gset
select public.chk('5.6 ⚠️ freed late, it takes along who was joined by then, and nobody who sat down after', :'t56' = 'ok ok ok ok' and (public._s(51)).freed_at is not null
  and (select freed_at is null and joined_into is null and not joined_alone from servicio.sitting where id = public._id('s', 52)), :'t56');

-- Freed alone, and whom it was joined to went on to others before it came back.
select public._cambia(:mari, 'x', :'ws', n, 60 + n, 'liberar') from unnest(array[3, 4]) n \g /dev/null
select concat_ws(' ', public._sienta(:mari, 'x', :'ws', 60, public._ts(2)), public._sienta(:mari, 'x', :'ws', 61, public._ts(3)), public._sienta(:mari, 'x', :'ws', 62, public._ts(4)), public._cambia(:mari, 'x', :'ws', 61, 70, 'juntar', jsonb_build_object('with', public._id('s', 60))),
  public._cambia(:mari, 'x', :'ws', 61, 71, 'liberar'), public._cambia(:mari, 'x', :'ws', 60, 72, 'juntar', jsonb_build_object('with', public._id('s', 62))), public._cambia(:mari, 'x', :'ws', 61, 73, 'reabrir')) as t57 \gset
select public.chk('5.7 ⚠️ back when whom it was joined to is with others now, it is with those: one level, always', :'t57' = 'ok ok ok ok ok ok ok' and (public._s(61)).joined_into = public._id('s', 62) and (public._s(60)).joined_into = public._id('s', 62), :'t57');

-- ---- 6. it stays written -----------------------------------------------------------------------
create function public._toca(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end;
$$;
select string_agg(public._toca(q), ' ' order by n) as t6 from unnest(array['delete from servicio.sitting', 'delete from servicio.sitting_event', 'update servicio.sitting_event set owed = 0']) with ordinality u (q, n) \gset
select public.chk('6.1 no sitting is deleted, nor what was done to one edited', :'t6' = '42501 42501 42501', :'t6');
update servicio.feature_switch set is_on = false where name = 'mesas';
select concat_ws(' ', public._cambia(:mari, 'x', :'ws', 7, 40, 'liberar'), public._sienta(:mari, 'x', :'ws', 40, public._ts(1))) as t62 \gset
select public.chk('6.2 switched off with people sitting, those are freed; nobody else sits', :'t62' = 'ok TD024', :'t62');
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0133')) as t63 \gset
select public.chk('6.3 with the business deleted, all of it goes', :'t63' = 'ok' and not exists (select 1 from servicio.sitting where workspace_id = :'ws') and not exists (select 1 from servicio.sitting_event where workspace_id = :'ws')
  and not exists (select 1 from servicio.dining_table where workspace_id = :'ws') and not exists (select 1 from servicio.table_area where workspace_id = :'ws'), :'t63');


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
  if (select count(*) from public._verify) <> 27 then
    raise exception 'expected 27 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
