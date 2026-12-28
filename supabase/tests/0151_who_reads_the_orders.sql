-- ============================================================================
-- 0151 — who reads the orders: the posts that work with them.
--
-- 1 off, and the wall. 2 each post. 3 with a PIN on another's login. 4 who was never let in.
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
\set mari    '\'0151aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0151aaaa-0000-4000-8000-000000000002\''
\set tere    '\'0151aaaa-0000-4000-8000-000000000004\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0151@example.mx', jsonb_build_object('full_name', n || ' 0151')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:tere, 'tere')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0151', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0151', p_kind => 'cocina') as casa \gset
reset role;
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :cook, 'staff', 'Cook 0151');
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, :'loc', m.workspace_id from public.workspace_member m where m.workspace_id = :'ws' and m.user_id = :cook;
insert into servicio.sitting (workspace_id, id, location_id, tables, opened_at, by_user) values (:'ws', public._id('s', 1), :'loc', array[public._id('m', 1)], now(), :mari);

-- Today's orders, what is owed, the day, the tables and one sitting | the kitchen's screen, which says no price.
create function public._lee(p_who uuid, p_ws uuid, p_turn uuid default null) returns text language sql as $$
  select concat_ws(' ', public._as(p_who, 'pedidos', format('select public.kitchen_orders(p_workspace_id => %L, p_turn => %L)', p_ws, p_turn)),
    public._as(p_who, 'x', format('select public.kitchen_orders_owed(p_workspace_id => %L, p_turn => %L)', p_ws, p_turn)),
    public._as(p_who, 'x', format('select public.kitchen_day(p_workspace_id => %L, p_turn => %L)', p_ws, p_turn)),
    public._as(p_who, 'x', format('select public.kitchen_tables(p_workspace_id => %L, p_turn => %L)', p_ws, p_turn)),
    public._as(p_who, 'x', format('select public.kitchen_sitting(p_workspace_id => %L, p_sitting_id => %L, p_turn => %L)', p_ws, public._id('s', 1), p_turn)), '|',
    public._as(p_who, 'x', format('select public.kitchen_tickets(p_workspace_id => %L)', p_ws))) $$;
create function public._con(p_ws uuid, p_who uuid, p_posts text[]) returns void language sql as $$ update servicio.person set posts = p_posts where workspace_id = p_ws and user_id = p_who $$;
\set todo  '\'ok ok ok ok ok | ok\''
\set nada  '\'TD040 TD040 TD040 TD040 TD040 | ok\''

-- ---- 1. off, and the wall ----------------------------------------------------------------------
select public._con(:'ws', :cook, '{ofertas}'); select public._lee(:cook, :'ws') as t11 \gset
select public.chk('1.1 ⚠️ off, a post hides nothing', :'t11' = :todo, :'t11');
select public.chk('1.2 who has not signed in runs none of the five, and each is one: no overload', (select count(*) = 5 and not bool_or(has_function_privilege('anon', p.oid, 'execute')) and bool_and(has_function_privilege('authenticated', p.oid, 'execute'))
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('kitchen_orders', 'kitchen_orders_owed', 'kitchen_day', 'kitchen_tables', 'kitchen_sitting'))
  and not has_function_privilege('authenticated', 'servicio.must_read_orders(uuid, uuid)', 'execute'));
update servicio.feature_switch set is_on = true where name = 'equipo';

-- ---- 2. each post ------------------------------------------------------------------------------
select public._lee(:cook, :'ws') as t21 \gset
select public._con(:'ws', :cook, '{compras}'); select public._lee(:cook, :'ws') as t21b \gset
select public._con(:'ws', :cook, '{compras,ofertas}'); select public._lee(:cook, :'ws') as t21c \gset
select public.chk('2.1 ⚠️ offers and purchases, alone or together, read no order nor table; the kitchen''s screen, with no price, yes', :'t21' = :nada and :'t21b' = :nada and :'t21c' = :nada, concat_ws(' / ', :'t21', :'t21b', :'t21c'));
create temp table _uno as select p from unnest(array['caja', 'mesas', 'cocina', 'reparto']) p;
do $$
declare v_one record; v text; v_mal text := '';
begin
  for v_one in select p from _uno loop
    perform public._con((select id from public.workspace where display_name = 'Restaurante 0151'), '0151aaaa-0000-4000-8000-000000000002', array[v_one.p]);
    v := public._lee('0151aaaa-0000-4000-8000-000000000002', (select id from public.workspace where display_name = 'Restaurante 0151'));
    if v <> 'ok ok ok ok ok | ok' then v_mal := v_mal || v_one.p || ': ' || v || '; '; end if;
  end loop;
  perform public.chk('2.2 till, tables, kitchen and delivery read them', v_mal = '', v_mal);
end;
$$;
select public._con(:'ws', :cook, '{ofertas,mesas}'); select public._lee(:cook, :'ws') as t23 \gset
select public._con(:'ws', :cook, '{}'); select public._lee(:cook, :'ws') as t23b \gset
select public._lee(:mari, :'ws') as t23c \gset
select public.chk('2.3 ⚠️ posts add up; with none she is as she was; the owner reads them', :'t23' = :todo and :'t23b' = :todo and :'t23c' = :todo, concat_ws(' / ', :'t23', :'t23b', :'t23c'));
select public._as(:cook, 'x', format('select public.kitchen_orders(%L)', :'ws')) || ' ' || public._as(:cook, 'x', format('select public.kitchen_orders(%L, current_date)', :'ws')) || ' ' || public._as(:cook, 'x', format('select public.kitchen_tables(%L)', :'ws')) as t24 \gset
select public.chk('2.4 a build that sends no turn reads them as it did', :'t24' = 'ok ok ok', :'t24');

-- ---- 3. her PIN on another's login -------------------------------------------------------------
insert into servicio.person (workspace_id, id, name, level, posts) values (:'ws', public._id('p', 1), 'Ofertas', 'staff', '{ofertas}'), (:'ws', public._id('p', 2), 'Mesera', 'staff', '{mesas}'), (:'ws', public._id('p', 3), 'Encargada', 'manager', '{ofertas}');
insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
select :'ws', public._id('p', n), extensions.crypt(servicio.person_pin_mixed('100' || n), extensions.gen_salt('bf', 4)), :mari from generate_series(1, 3) n;
select string_agg(public._as(:cook, 'x', format('select public.open_turn(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('t', n), 'person_id', public._id('p', n), 'pin', '100' || n))), ' ') as t3 from generate_series(1, 3) n \gset
select public._lee(:cook, :'ws', public._id('t', 1)) as t31 \gset
select public._lee(:cook, :'ws', public._id('t', 2)) as t32 \gset
select public._lee(:cook, :'ws', public._id('t', 3)) as t33 \gset
select public.chk('3.1 the post is whose PIN it is: offers, no; tables, yes; whoever runs the kitchen, yes', :'t3' = 'ok ok ok' and :'t31' = :nada and :'t32' = :todo and :'t33' = :todo, concat_ws(' / ', :'t3', :'t31', :'t32', :'t33'));

-- ---- 4. who was never let in -------------------------------------------------------------------
select public._lee(:tere, :'ws') as t41 \gset
select public.chk('4.1 another kitchen''s is refused as before, whatever turn she says', :'t41' = '42501 42501 42501 42501 42501 | 42501' and split_part(public._lee(:tere, :'ws', public._id('t', 2)), ' ', 1) = '42501', :'t41');

select n, case when passed then 'ok' else 'FAIL' end as r, label, case when passed is not true then detail end as detail from public._verify order by n;

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 8 then
    raise exception 'expected 8 checks, % recorded — one was lost, not passed', (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
