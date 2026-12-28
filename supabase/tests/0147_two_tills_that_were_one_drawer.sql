-- ============================================================================
-- 0147 — two tills that were one drawer.
--
-- 1 the wall. 2 two open. 3 taken apart: every figure as it was. 4 what arrives late. 5 one or both closed. 6 what is refused.
-- 7 who, and what is said of it.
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

\set mari    '\'0147aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0147aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0147aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0147aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0147aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0147@example.mx', jsonb_build_object('full_name', n || ' 0147')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0147', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0147', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0147') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
-- ⚠️ THE ONE AT HOME IS WHERE IT IS MIDDAY NOW, as `0061`'s suite does it: 6.9 counts what was charged TODAY, three
-- hours ago, and just after midnight in Mexico City that was yesterday (2026-12-28, 00:12).
select ((12 - extract(hour from now() at time zone 'UTC')::int + 36) % 24) - 12 as off \gset
select case when :off >= 0 then 'Etc/GMT-' || :off else 'Etc/GMT+' || (- :off) end as zona \gset
update public.location set timezone = :'zona' where workspace_id = :'casa';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0147', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0147'), (:'ws', :otro, 'staff', 'Otro 0147');
-- Cook works at the first place; Otro at the second alone.
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, case when m.user_id = :cook then :'loc'::uuid else :'loc2'::uuid end, m.workspace_id
  from public.workspace_member m where m.workspace_id = :'ws' and m.user_id in (:cook, :otro);

update servicio.feature_switch set is_on = true where name = 'pedidos';

create function public._pay(p_who uuid, p_as text, p_ws uuid, p_n integer, p_payments jsonb, p_at timestamptz default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.pay_order(%L, %L, %L::jsonb, %L)', p_ws, public._id('o', p_n), p_payments, p_at))
$$;
-- Payment `p_n`, in cash unless `p_more` says otherwise.
create function public._cash(p_n integer, p_amount text, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('y', p_n), 'method', 'efectivo', 'amount', p_amount) || p_more
$$;

update public.workspace_member set role = 'manager' where workspace_id = :'ws' and user_id = :otro;

update public.workspace_member set role = 'manager' where workspace_id = :'ws' and user_id = :otro;
select location_id as loc from public.member_location where workspace_id = :'ws' order by created_at limit 1 \gset
create function public._abre(p_who uuid, p_as text, p_ws uuid, p_n integer, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.open_till(%L, %L::jsonb, %L)', p_ws, jsonb_build_object('id', public._id('c', p_n), 'float', '500',
    'location_id', (select location_id from public.member_location where workspace_id = p_ws order by created_at limit 1)) || p_more, p_turn))
$$;
create function public._mueve(p_who uuid, p_as text, p_ws uuid, p_c integer, p_n integer, p_kind text, p_amount text, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.move_till(%L, %L, %L::jsonb, %L)', p_ws, public._id('c', p_c),
    jsonb_build_object('id', public._id('m', p_n), 'kind', p_kind, 'amount', p_amount, 'reason', 'Hielo') || p_more, p_turn))
$$;
create function public._cuenta(p_who uuid, p_as text, p_ws uuid, p_c integer, p_n integer, p_counted text, p_closes boolean, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.count_till(%L, %L, %L::jsonb, %L)', p_ws, public._id('c', p_c),
    jsonb_build_object('id', public._id('k', p_n), 'counted', p_counted, 'closes', p_closes) || p_more, p_turn))
$$;
create function public._cajas(p_who uuid, p_as text, p_ws uuid, p_turn uuid default null, p_day date default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.my_tills(%L, %L, %L)', p_ws, p_day, p_turn)) $$;
-- Till `p_c` in an answer of `my_tills`.
create function public._una(p_as text, p_c integer) returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'tills') e where (e ->> 'id')::uuid = public._id('c', p_c)
$$;
-- An order `p_n` of 20 pesos, taken by the owner, and what is paid of it.
create function public._cobra(p_ws uuid, p_n integer, p_more jsonb default '{}', p_at timestamptz default null, p_till integer default null, p_who uuid default '0147aaaa-0000-4000-8000-000000000001')
returns text language sql as $$
  select public._take('0147aaaa-0000-4000-8000-000000000001', 'cobra', p_ws, public._order(p_n) || jsonb_strip_nulls(jsonb_build_object('taken_at', p_at,
            'location_id', (select location_id from public.member_location where workspace_id = p_ws order by created_at limit 1))))
      || public._as(p_who, 'cobra', format('select public.pay_order(%L, %L, %L::jsonb, %L, null, %L)', p_ws, public._id('o', p_n),
            jsonb_build_array(public._cash(p_n, '20') || p_more), p_at, case when p_till is not null then public._id('c', p_till) end))
$$;
create function public._devuelve(p_ws uuid, p_pay integer, p_n integer, p_amount text, p_till integer default null, p_at timestamptz default null)
returns text language sql as $$
  select public._as('0147aaaa-0000-4000-8000-000000000001', 'x', format('select public.refund_payment(%L, %L, %L::jsonb, null, %L)', p_ws, public._id('y', p_pay),
    jsonb_strip_nulls(jsonb_build_object('id', public._id('y', p_n), 'amount', p_amount, 'reason', 'x', 'at', p_at)), case when p_till is not null then public._id('c', p_till) end))
$$;

create function public._junta(p_who uuid, p_as text, p_ws uuid, p_n integer, p_one integer, p_two integer, p_float text, p_more jsonb default '{}', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.join_tills(%L, %L::jsonb, %L)', p_ws, jsonb_build_object('id', public._id('j', p_n), 'till_id', public._id('c', p_one),
    'other_id', public._id('c', p_two), 'float', p_float) || p_more, p_turn))
$$;
create function public._separa(p_who uuid, p_as text, p_ws uuid, p_n integer, p_turn uuid default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.split_tills(%L, %L, %L)', p_ws, public._id('j', p_n), p_turn)) $$;
-- ⚠️ Every figure any screen reads of the tills, whole; what the joinings themselves left in the history is said apart.
create function public._foto(p_ws uuid)
returns jsonb language plpgsql as $$
declare
  c_mari constant uuid := '0147aaaa-0000-4000-8000-000000000001';
  v_day date := (now() at time zone servicio.kitchen_zone(p_ws))::date;
  v_all jsonb;
begin
  perform public._as(c_mari, 'f1', format('select public.my_tills(%L)', p_ws)), public._as(c_mari, 'f2', format('select public.kitchen_sales(%L, %L, %L)', p_ws, v_day - 20, v_day)),
          public._as(c_mari, 'f3', format('select public.kitchen_history(%L, %L, %L)', p_ws, v_day - 20, v_day)),
          public._as(c_mari, 'f4', format('select jsonb_agg(public.till_sheet(%L, x) order by x) from unnest(%L::uuid[]) x', p_ws, (select array_agg(t.id) from servicio.till t where t.workspace_id = p_ws)));
  v_all := jsonb_build_object('tills', public._body('f1'), 'sales', public._body('f2'), 'sheets', public._body('f4'),
    'history', (select jsonb_agg(e order by n) from jsonb_array_elements(public._body('f3') -> 'rows') with ordinality u (e, n) where e ->> 'what' not like 'caja\_%'));
  return v_all;
end;
$$;

-- ---- 1. the wall -------------------------------------------------------------------------------
select public._junta(:mari, 'x', :'ws', 1, 1, 2, '500') as t1 \gset
update servicio.feature_switch set is_on = true where name = 'caja';
select concat_ws(' ', public._abre(:mari, 'x', :'ws', 1, jsonb_build_object('at', now() - interval '5 hours')), public._abre(:cook, 'x', :'ws', 2, jsonb_build_object('at', now() - interval '290 minutes')),
  public._junta(:cook, 'x', :'ws', 1, 1, 2, '500'), public._junta(:tendera, 'x', :'ws', 1, 1, 2, '500'), public._separa(:cook, 'x', :'ws', 1), public._separa(:mari, 'x', :'ws', 1)) as t1b \gset
select public.chk('1.1 with no till there is nothing to join; a helper joins none, nor does another kitchen, and nobody takes apart what is not joined',
  :'t1' = '42501' and :'t1b' = 'ok ok 42501 42501 42501 42501', :'t1' || ' ' || :'t1b');
select public.chk('1.2 no client role reads the table nor runs what is under it; who has not signed in runs neither',
  not exists (select 1 from (values ('anon'), ('authenticated')) r (r) where has_table_privilege(r, 'servicio.till_join', 'select, insert, update, delete'))
  and not exists (select 1 from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname like 'till\_%' and has_function_privilege('authenticated', p.oid, 'execute'))
  and not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('join_tills', 'split_tills') and has_function_privilege('anon', p.oid, 'execute'))
  and (select count(*) = 1 from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname = 'signatures'));

-- ---- 2. two open, of one drawer: 500 and 500 ---------------------------------------------------
select concat_ws(' ', public._cobra(:'ws', 1, '{"tip": "3"}', now() - interval '4 hours', 1), public._cobra(:'ws', 2, '{}', now() - interval '4 hours', 2), public._cobra(:'ws', 3, '{"method": "tarjeta"}', now() - interval '4 hours'),
  public._devuelve(:'ws', 2, 102, '5', 2, now() - interval '3 hours'), public._mueve(:mari, 'x', :'ws', 2, 1, 'retiro', '100', jsonb_build_object('at', now() - interval '3 hours')),
  public._mueve(:mari, 'x', :'ws', 1, 2, 'entrada', '10', jsonb_build_object('at', now() - interval '3 hours')),
  public._cuenta(:mari, 'x', :'ws', 1, 1, '440', false, jsonb_build_object('at', now() - interval '2 hours'))) as t2 \gset
select public._foto(:'ws') as antes \gset
select public._junta(:mari, 'ver', :'ws', 1, 2, 1, '500', '{"preview": true}') as t2b \gset
select public.chk('2.1 ⚠️ seen before it is done: the two as they are, what it would leave, and nothing written', :'t2' = 'okok okok okok ok ok ok ok' and :'t2b' = 'ok'
  and public._body('ver') @> '{"joined": false, "why": "solo_ver", "two_counts": false}'
  and (select string_agg(e ->> 'expected', ' ') from jsonb_array_elements(public._body('ver') -> 'before') e) = '533.00 415.00' and public._body('ver') -> 'till' ->> 'expected' = '448.00'
  and not exists (select 1 from servicio.till_join) and public._foto(:'ws') = :'antes'::jsonb, :'t2' || :'t2b' || public._body('ver')::text);
select concat_ws(' ', public._junta(:mari, 'j1', :'ws', 1, 2, 1, '500'), public._junta(:mari, 'j1b', :'ws', 1, 2, 1, '500'), public._junta(:mari, 'j1c', :'ws', 1, 2, 1, '400'),
  public._junta(:mari, 'j1d', :'ws', 2, 1, 2, '500'), public._cajas(:mari, 'c', :'ws')) as t22 \gset
select public.chk('2.2 one is left, the one opened first; sent twice it is one joining, and joined by another phone it says so',
  :'t22' = 'ok ok 22023 ok ok' and public._body('j1') -> 'till' = public._body('ver') -> 'till'
  and (public._body('j1') -> 'till' ->> 'id')::uuid = public._id('c', 1) and public._body('j1b') @> '{"joined": true}' and public._body('j1d') @> '{"joined": false, "why": "ya"}'
  and jsonb_array_length(public._body('c') -> 'tills') = 1 and (select count(*) = 1 from servicio.till_join), :'t22');
select public.chk('2.3 ⚠️ the float once, and every charge, movement and count of both, each with its hour and who: 500 + 23 + 20 - 5 - 100 + 10',
  public._una('c', 1) @> '{"float": "500.00", "expected": "448.00", "charged": "43.00", "refunded": "5.00"}' and jsonb_array_length(public._una('c', 1) -> 'movements') = 2
  and (public._una('c', 1) ->> 'opened_at')::timestamptz = now() - interval '5 hours'
  and public._una('c', 1) -> 'joined' -> 0 @> '{"float": "500.00", "said": "500.00", "floats_were": "1000.00", "by": "mari 0147", "opened_by": "Cook 0147", "apart": true}', public._una('c', 1)::text);
select public.chk('2.4 ⚠️ what was counted was the whole drawer: 93 short before, 8 now, and the count is as it was',
  :'antes'::jsonb #>> '{tills,tills,0,counts,0,difference}' = '-93.00' and public._una('c', 1) -> 'counts' -> 0 @> '{"counted": "440.00", "expected": "448.00", "difference": "-8.00"}', (public._una('c', 1) -> 'counts')::text);
select public._as(:mari, 'h1', format('select public.till_sheet(%L, %L)', :'ws', public._id('c', 1))) || public._as(:mari, 'h2', format('select public.till_sheet(%L, %L)', :'ws', public._id('c', 2))) as t25 \gset
select public.chk('2.5 its sheet is the same asked by either, adds up, and does not say another was open', :'t25' = 'okok' and public._body('h1') = public._body('h2')
  and public._body('h1') -> 'cash' = '{"float": "500.00", "in": "10.00", "out": "100.00", "charged": "40.00", "tips": "3.00", "refunded": "5.00", "expected": "448.00"}' and public._body('h1') ->> 'shared' = 'false'
  and :'antes'::jsonb #>> '{sheets,0,shared}' = 'true' and public._body('h1') -> 'others' -> 0 ->> 'charged' = '20.00', public._body('h1')::text);

-- ---- 3. taken apart ----------------------------------------------------------------------------
select concat_ws(' ', public._separa(:mari, 's1', :'ws', 1), public._separa(:mari, 's1b', :'ws', 1)) as t3 \gset
select public.chk('3.1 ⚠️⚠️ taken apart, every figure is exactly as before it: the tills, their sheets, the sales and what each count was off by',
  :'t3' = 'ok ok' and public._body('s1') @> '{"split": true}' and jsonb_array_length(public._body('s1') -> 'tills') = 2 and public._body('s1b') @> '{"split": true}' and public._foto(:'ws') = :'antes'::jsonb, :'t3');

-- ---- 4. what arrives late ----------------------------------------------------------------------
select concat_ws(' ', public._junta(:mari, 'x', :'ws', 3, 1, 2, '500'),
  public._cobra(:'ws', 4, '{}', now() - interval '100 minutes', 2), public._mueve(:cook, 'tarde', :'ws', 2, 4, 'retiro', '7', jsonb_build_object('at', now() - interval '100 minutes')),
  public._cobra(:'ws', 5, '{}', now() - interval '90 minutes'), public._abre(:mari, 'otra', :'ws', 9, '{"fresh": true}'), public._cajas(:mari, 'c4', :'ws')) as t4 \gset
select public.chk('4.1 ⚠️⚠️ a phone that never knew they were joined: its charge and its movement are in the drawer, and keep the till they were sent to',
  :'t4' = 'ok okok ok okok ok ok' and public._una('c4', 1) ->> 'expected' = '481.00' and public._body('tarde') @> '{"moved": true}' and (public._body('tarde') -> 'till' ->> 'id')::uuid = public._id('c', 1)
  and (select till_id from servicio.kitchen_payment where id = public._id('y', 4)) = public._id('c', 2), :'t4' || (public._una('c4', 1) ->> 'expected'));
select public.chk('4.2 with one drawer, a charge that says none is in it, and opening again answers it',
  (select till_id from servicio.kitchen_payment where id = public._id('y', 5)) = public._id('c', 1) and public._body('otra') @> '{"opened": false, "why": "abierta"}' and (public._body('otra') -> 'till' ->> 'id')::uuid = public._id('c', 1));
select concat_ws(' ', public._separa(:mari, 'x', :'ws', 3), public._cajas(:mari, 'c5', :'ws')) as t43 \gset
select public.chk('4.3 ⚠️ taken apart, each has what was sent to it: 415 + 20 - 7, and 533 + 20', :'t43' = 'ok ok' and public._una('c5', 2) ->> 'expected' = '428.00' and public._una('c5', 1) ->> 'expected' = '553.00', :'t43');
select concat_ws(' ', public._junta(:mari, 'x', :'ws', 4, 1, 2, '500'), public._cuenta(:cook, 'k', :'ws', 2, 5, '300', true, jsonb_build_object('at', now() - interval '80 minutes')), public._cajas(:mari, 'c6', :'ws')) as t44 \gset
select public.chk('4.4 ⚠️ closed there before they were joined, and sent now: the drawer goes on open, and that is a count more of it',
  :'t44' = 'ok ok ok' and public._body('k') @> '{"counted": true}' and public._una('c6', 1) ->> 'closed_at' is null
  and (public._una('c6', 1) -> 'counts' -> 1) @> '{"closes": false, "closed_other": true, "counted": "300.00", "expected": "481.00"}' and public._una('c6', 1) -> 'joined' -> 0 ->> 'apart' = 'true', public._una('c6', 1)::text);
select concat_ws(' ', public._cuenta(:cook, 'k2', :'ws', 2, 6, '481', true), public._cuenta(:cook, 'k2b', :'ws', 2, 6, '481', true), public._separa(:mari, 's4', :'ws', 4), public._cajas(:mari, 'c7', :'ws')) as t45 \gset
select public.chk('4.5 ⚠️ counted after, though by a phone that says the other: it closes the drawer, and it is not taken apart any more',
  :'t45' = 'ok ok ok ok' and public._body('k2') @> '{"counted": true}' and public._body('k2b') = public._body('k2') and public._body('s4') @> '{"split": false, "why": "contada"}'
  and public._una('c7', 1) ->> 'closed_at' is not null and public._una('c7', 1) -> 'joined' -> 0 ->> 'apart' = 'false' and public._una('c7', 2) is null
  and (select till_id from servicio.till_count where id = public._id('k', 6)) = public._id('c', 1), :'t45' || public._body('s4')::text);

-- ---- 5. one or both closed ---------------------------------------------------------------------
create function public._par(p_ws uuid, p_n integer, p_name text) returns text language sql as $$
  select public._abre('0147aaaa-0000-4000-8000-000000000001', 'x', p_ws, p_n, jsonb_build_object('name', p_name, 'at', now() - interval '5 hours'))
      || public._abre('0147aaaa-0000-4000-8000-000000000001', 'x', p_ws, p_n + 1, jsonb_build_object('name', p_name, 'at', now() - interval '4 hours'))
$$;
create function public._cierra(p_ws uuid, p_c integer, p_n integer, p_much text, p_ago interval) returns text language sql as $$
  select public._cuenta('0147aaaa-0000-4000-8000-000000000001', 'x', p_ws, p_c, p_n, p_much, true, jsonb_build_object('at', now() - p_ago)) $$;
select concat_ws(' ', public._par(:'ws', 20, 'Uno'), public._cobra(:'ws', 20, '{}', now() - interval '3 hours', 21), public._cierra(:'ws', 20, 20, '520', '2 hours')) as t5 \gset
select public._foto(:'ws') as antes \gset
select concat_ws(' ', public._junta(:mari, 'j5', :'ws', 20, 20, 21, '500'), public._separa(:mari, 'x', :'ws', 20)) as t5b \gset
select public.chk('5.1 one closed and nothing in the other after: closed with that count, which squares; and back as it was',
  :'t5' || :'t5b' = 'okok okok okok ok' and (public._body('j5') -> 'till' ->> 'id')::uuid = public._id('c', 20) and public._body('j5') -> 'till' ->> 'closed_at' is not null
  and public._body('j5') -> 'till' -> 'counts' -> 0 @> '{"closes": true, "counted": "520.00", "difference": "0.00"}' and public._foto(:'ws') = :'antes'::jsonb, public._body('j5')::text);
select public._cobra(:'ws', 21, '{}', now() - interval '1 hour', 21) as t52 \gset
select public._foto(:'ws') as antes \gset
select concat_ws(' ', public._junta(:mari, 'j5', :'ws', 21, 21, 20, '500'), public._separa(:mari, 'x', :'ws', 21)) as t52b \gset
select public.chk('5.2 ⚠️ one closed and cash in the other after: open, and that closing is a count of it',
  :'t52' || :'t52b' = 'okokok ok' and (public._body('j5') -> 'till' ->> 'id')::uuid = public._id('c', 21) and public._body('j5') -> 'till' -> 'closed_at' = 'null'
  and public._body('j5') -> 'till' -> 'counts' -> 0 @> '{"closes": false, "closed_other": true, "counted": "520.00", "difference": "0.00"}' and public._body('j5') -> 'till' ->> 'expected' = '540.00'
  and public._foto(:'ws') = :'antes'::jsonb, public._body('j5')::text);
select concat_ws(' ', public._cierra(:'ws', 21, 21, '40', '30 minutes'), public._par(:'ws', 30, 'Dos'), public._cierra(:'ws', 30, 30, '0', '2 hours'), public._cierra(:'ws', 31, 31, '500', '1 hour')) as t53 \gset
select public._foto(:'ws') as antes \gset
select concat_ws(' ', public._junta(:mari, 'dos', :'ws', 22, 20, 21, '500', '{"preview": true}'), public._junta(:mari, 'cero', :'ws', 23, 30, 31, '500'), public._separa(:mari, 'x', :'ws', 23)) as t53b \gset
select public.chk('5.3 ⚠️ both closed with money counted: said before anything is done; the last closing is the one, and the other stays in sight as a count',
  :'t53' || :'t53b' = 'ok okok ok okok ok ok' and public._body('dos') @> '{"two_counts": true}' and (public._body('dos') -> 'till' ->> 'id')::uuid = public._id('c', 21)
  and (select string_agg(concat(e ->> 'closes', e ->> 'counted', e ->> 'closed_other'), ' ') from jsonb_array_elements(public._body('dos') -> 'till' -> 'counts') e) = 'false520.00true true40.00', public._body('dos')::text);
select public.chk('5.4 and one of them with none in it is not two drawers; taken apart, all as it was', public._body('cero') @> '{"joined": true, "two_counts": false}' and public._foto(:'ws') = :'antes'::jsonb, public._body('cero')::text);

select concat_ws(' ', public._par(:'ws', 32, 'Consejo'), public._cierra(:'ws', 32, 32, '1000', '2 hours'), public._cierra(:'ws', 33, 33, '0', '1 hour'), public._par(:'ws', 34, 'Vacia'), public._cierra(:'ws', 35, 35, '0', '2 hours')) as t55 \gset
select concat_ws(' ', public._junta(:mari, 'consejo', :'ws', 24, 32, 33, '1000', '{"preview": true}'), public._junta(:mari, 'vacia', :'ws', 25, 34, 35, '500', '{"preview": true}')) as t55b \gset
select public.chk('5.5 ⚠️ everything counted in one and 0 put in the other, as the app told her: the one with the money stays, and an open one before a closing of 0',
  :'t55' || :'t55b' = 'okok ok ok okok okok ok' and (public._body('consejo') -> 'till' ->> 'id')::uuid = public._id('c', 32) and public._body('consejo') -> 'till' -> 'counts' -> 0 @> '{"closes": true, "difference": "0.00"}'
  and (public._body('vacia') -> 'till' ->> 'id')::uuid = public._id('c', 34) and public._body('vacia') -> 'till' -> 'closed_at' = 'null', public._body('consejo')::text);

-- ---- 6. what is refused ------------------------------------------------------------------------
insert into public.location (id, workspace_id, name, timezone) select public._id('b', 1), :'ws', 'Otra', timezone from public.location where id = :'loc';
select concat_ws(' ', public._abre(:mari, 'x', :'ws', 40, jsonb_build_object('name', 'Lejos', 'at', now() - interval '5 hours', 'location_id', public._id('b', 1))),
  public._abre(:mari, 'x', :'ws', 41, jsonb_build_object('name', 'Sola', 'at', now() - interval '20 minutes')), public._abre(:mari, 'x', :'ws', 42, jsonb_build_object('name', 'Vieja', 'at', now() - interval '9 days')),
  public._abre(:mari, 'x', :'ws', 43, jsonb_build_object('name', 'Vieja', 'at', now() - interval '9 days')), public._cierra(:'ws', 42, 42, '500', '8 days')) as t6 \gset
select concat_ws(' ', public._junta(:mari, 'x', :'ws', 40, 40, 41, '500'), public._junta(:mari, 'no', :'ws', 40, 20, 41, '500'), public._junta(:mari, 'mucho', :'ws', 40, 42, 43, '500'), public._junta(:mari, 'x', :'ws', 40, 41, 41, '500'),
  public._junta(:mari, 'x', :'ws', 40, 41, 43, null), public._junta(:mari, 'x', :'ws', 40, 41, 43, '-1'), public._junta(:mari, 'x', :'ws', 40, 41, 43, '1', '{"preview": false}'), public._junta(:mari, 'x', :'ws', 40, 41, 99, '1')) as t6b \gset
select public.chk('6.1 of two places, itself, no float, one there is not; and never open at once, or closed more than a week ago, says why',
  :'t6' = 'ok ok ok ok ok' and :'t6b' = '22023 ok ok 22023 22023 22023 22023 42501' and public._body('no') @> '{"joined": false, "why": "no_a_la_vez"}' and public._body('mucho') @> '{"joined": false, "why": "hace_mucho"}', :'t6b');
-- Three phones.
select concat_ws(' ', public._par(:'ws', 50, 'Tres'), public._abre(:mari, 'x', :'ws', 52, jsonb_build_object('name', 'Tres', 'at', now() - interval '6 hours')), public._cobra(:'ws', 50, '{}', now() - interval '1 hour', 51)) as t62 \gset
select public._foto(:'ws') as antes \gset
select concat_ws(' ', public._junta(:mari, 'x', :'ws', 50, 50, 51, '500'), public._junta(:mari, 'tres', :'ws', 51, 51, 52, '450'), public._separa(:mari, 'primera', :'ws', 50)) as t62b \gset
select public.chk('6.2 three phones: one drawer with what was said last, asked by any of them; the first joining waits for the second to be taken back',
  :'t62' || :'t62b' = 'okok ok okokok ok ok' and (public._body('tres') -> 'till' ->> 'id')::uuid = public._id('c', 52) and public._body('tres') -> 'till' @> '{"float": "450.00", "expected": "470.00"}'
  and (select string_agg(e ->> 'apart', ' ') from jsonb_array_elements(public._body('tres') -> 'till' -> 'joined') e order by 1) in ('false true', 'true false') and public._body('primera') @> '{"split": false, "why": "otra"}', :'t62b' || public._body('tres')::text);
select concat_ws(' ', public._separa(:mari, 'x', :'ws', 51), public._separa(:mari, 'x', :'ws', 50)) as t63 \gset
select public.chk('6.3 taken back one after the other, all as it was', :'t63' = 'ok ok' and public._foto(:'ws') = :'antes'::jsonb, :'t63');
create function public._toca(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end;
$$;
select string_agg(public._toca(q), ' ') as t64 from unnest(array['delete from servicio.till_join', 'update servicio.till_join set float = 1', 'update servicio.till_join set cancelled_at = null, cancelled_by = null where cancelled_at is not null']) q \gset
select public.chk('6.4 ⚠️ a joining is not edited nor deleted, nor is one taken back put back', :'t64' = '42501 42501 42501', :'t64');

-- ---- 6b. what the first review found -----------------------------------------------------------
-- The one that stays was closed with no signal before they were joined, with 0, and the other went on.
select concat_ws(' ', public._par(:'ws', 60, 'Tarde'), public._junta(:mari, 'x', :'ws', 70, 60, 61, '500')) as t65 \gset
select concat_ws(' ', public._cuenta(:mari, 'k0', :'ws', 60, 60, '0', true, jsonb_build_object('at', now() - interval '2 hours')), public._cuenta(:mari, 'k0b', :'ws', 60, 60, '0', true, jsonb_build_object('at', now() - interval '2 hours')),
  public._cobra(:'ws', 60, '{}', now() - interval '1 hour', 61), public._cuenta(:mari, 'k1', :'ws', 60, 61, '520', true)) as t65b \gset
select public.chk('6.5 ⚠️ closed with 0 before they were joined and sent now, the one that stays goes on open: that 0 is a count with nothing missing, and the real one closes it',
  :'t65' || :'t65b' = 'okok okok ok okok ok' and public._body('k0') @> '{"counted": true}' and public._body('k0b') = public._body('k0') and public._body('k0') -> 'till' -> 'closed_at' = 'null'
  and public._body('k0') -> 'till' -> 'counts' -> 0 @> '{"closes": false, "closed_other": true, "counted": "0.00"}' and not (public._body('k0') -> 'till' -> 'counts' -> 0) ? 'difference'
  and public._body('k1') @> '{"counted": true}' and public._body('k1') -> 'till' -> 'counts' -> 1 @> '{"closes": true, "difference": "0.00"}', :'t65b' || public._body('k1')::text);
select concat_ws(' ', public._par(:'ws', 62, 'Antes'), public._junta(:mari, 'x', :'ws', 72, 62, 63, '500'), public._cuenta(:mari, 'k2', :'ws', 62, 62, '500', true, jsonb_build_object('at', now() - interval '2 hours'))) as t66 \gset
select public.chk('6.6 and with its money counted and nothing in the other after, it closes the two', :'t66' = 'okok ok ok' and public._body('k2') -> 'till' ->> 'closed_at' is not null
  and public._body('k2') -> 'till' -> 'counts' -> 0 @> '{"closes": true, "difference": "0.00"}', :'t66' || public._body('k2')::text);
select concat_ws(' ', public._junta(:mari, 'x', :'ws', 73, 32, 33, '1000'), public._as(:mari, 'h', format('select public.kitchen_history(%L, %L, %L)', :'ws', ((now() - interval '1 day') at time zone servicio.kitchen_zone(:'ws'))::date, (now() at time zone servicio.kitchen_zone(:'ws'))::date))) as t67 \gset
select public.chk('6.7 ⚠️ who put 0 in the other, as the app told her, is not said to be missing the whole drawer', :'t67' = 'ok ok'
  and not exists (select 1 from jsonb_array_elements(public._body('h') -> 'rows') e where e ->> 'what' = 'corte' and (e ->> 'id')::uuid in (public._id('k', 32), public._id('k', 33), public._id('k', 60))), public._body('h')::text);
select concat_ws(' ', public._separa(:mari, 'x', :'ws', 72), public._par(:'ws', 64, 'Otra vez'), public._junta(:mari, 'x', :'ws', 74, 64, 65, '500'), public._separa(:mari, 'x', :'ws', 74), public._junta(:mari, 'otravez', :'ws', 74, 64, 65, '500')) as t68 \gset
select public.chk('6.8 ⚠️ sent again once somebody took them apart, it says they are two', :'t68' = 'ok okok ok ok ok' and public._body('otravez') @> '{"joined": false, "why": "separadas"}' and jsonb_array_length(public._body('otravez') -> 'before') = 2, :'t68' || public._body('otravez')::text);
-- Two of one drawer, and a third phone that charges to neither.
insert into public.member_location (member_id, location_id, workspace_id) select m.id, l.id, m.workspace_id from public.workspace_member m join public.location l on l.workspace_id = m.workspace_id
 where m.workspace_id = :'casa' and not exists (select 1 from public.member_location x where x.workspace_id = :'casa');
select concat_ws(' ', public._abre(:tere, 'x', :'casa', 80, jsonb_build_object('at', now() - interval '5 hours')), public._abre(:tere, 'x', :'casa', 81, jsonb_build_object('at', now() - interval '4 hours')),
  public._take(:tere, 'x', :'casa', public._order(80) || jsonb_build_object('taken_at', now() - interval '3 hours')), public._pay(:tere, 'x', :'casa', 80, jsonb_build_array(public._cash(80, '20')), now() - interval '3 hours'),
  public._cajas(:tere, 'sueltos', :'casa'), public._junta(:tere, 've', :'casa', 80, 80, 81, '500', '{"preview": true}'), public._junta(:tere, 'x', :'casa', 80, 80, 81, '500'), public._cajas(:tere, 'juntos', :'casa'),
  public._as(:tere, 'hoja', format('select public.till_sheet(%L, %L)', :'casa', public._id('c', 80))), public._separa(:tere, 'x', :'casa', 80), public._cajas(:tere, 'aparte', :'casa')) as t69 \gset
select public.chk('6.9 ⚠️ cash charged with neither said, while only those two were open, is in the drawer once they are one, and in none again once they are not',
  :'t69' = 'ok ok ok ok ok ok ok ok ok ok ok' and (select till_id is null from servicio.kitchen_payment where id = public._id('y', 80)) and public._body('sueltos') ->> 'outside' = '20.00'
  and public._body('ve') -> 'till' ->> 'expected' = '520.00' and public._una('juntos', 80) ->> 'expected' = '520.00' and public._body('juntos') ->> 'outside' = '0.00'
  and public._body('juntos') -> 'outside_by_place' = '{}' and (select sum(value::numeric) from jsonb_each_text(public._body('sueltos') -> 'outside_by_place')) = 20
  and public._body('hoja') @> '{"outside": "0.00"}' and public._body('hoja') -> 'cash' ->> 'charged' = '20.00' and public._body('aparte') = public._body('sueltos'), :'t69' || public._body('juntos')::text);

-- ---- 7. who, and what is said of it ------------------------------------------------------------
select public._as(:mari, 'h', format('select public.kitchen_history(%L, %L, %L)', :'ws', ((now() - interval '1 day') at time zone servicio.kitchen_zone(:'ws'))::date, (now() at time zone servicio.kitchen_zone(:'ws'))::date)) as t7 \gset
select public.chk('7.1 ⚠️ who joined them and who took them apart is in the history, with what the float came down by',
  (select count(*) filter (where e ->> 'what' = 'caja_junta') = (select count(*) from servicio.till_join where workspace_id = :'ws') and count(*) filter (where e ->> 'what' = 'caja_separa') = (select count(*) from servicio.till_join where workspace_id = :'ws' and cancelled_at is not null)
     and bool_and(e ->> 'by' = 'mari 0147') and bool_or(e ->> 'amount' = '500.00') from jsonb_array_elements(public._body('h') -> 'rows') e where e ->> 'what' like 'caja\_%'), :'t7');
update servicio.feature_switch set is_on = true where name = 'equipo';
select public._as(:mari, 'x', format('select public.save_person(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('p', 1), 'name', 'Caja', 'posts', jsonb_build_array('caja')))) as t72 \gset
select concat_ws(' ', public._junta(:cook, 'x', :'ws', 60, 50, 51, '500'), public._junta(:mari, 'equipo', :'ws', 60, 50, 51, '500')) as t72b \gset
select public.chk('7.2 with the team on, a helper still does not, and it is signed', :'t72b' = '42501 ok' and (select by_person is not null from servicio.till_join where id = public._id('j', 60)), concat_ws(' ', :'t72', :'t72b'));
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0147')) as t73 \gset
select public.chk('7.3 with the business deleted, its joinings go', :'t73' = 'ok' and not exists (select 1 from servicio.till_join where workspace_id = :'ws'), :'t73');

select n, case when passed then 'ok' else 'FAIL' end as r, label, case when passed is not true then detail end as detail from public._verify order by n;

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 30 then
    raise exception 'expected 30 checks, % recorded — one was lost, not passed', (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
