-- ============================================================================
-- 0154 — a delivery charge lowered is told, and a cancelled order says all it came to.
--
-- Section 1 lowered and taken off. 2 what is not told. 3 whose it is. 4 a cancelled one.
--
-- Every call is made AS THE PERSON, under `set role authenticated`.
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK, so `now()` is one moment throughout: each saying of a charge has its own `at`.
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
  select jsonb_build_object('id', public._id('o', p_n), 'channel', 'telefono', 'eat', 'domicilio', 'lines',
           jsonb_build_array(jsonb_build_object('id', public._id('l', p_n), 'name', 'Tamal', 'price', '20') || p_line)) || p_more
$$;
create function public._say(p_who uuid, p_as text, p_ws uuid, p_n integer, p_delivery jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.set_order_delivery(%L, %L, %L::jsonb)', p_ws, public._id('o', p_n), p_delivery))
$$;
create function public._save(p_who uuid, p_as text, p_ws uuid, p_how jsonb)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_delivery(%L, %L::jsonb)', p_ws,
    jsonb_build_object('location_id', (select l.id from public.location l where l.workspace_id = p_ws order by l.created_at, l.id limit 1)) || p_how))
$$;
create function public._fee(p_ws uuid, p_area uuid, p_dishes numeric)
returns text language sql as $$
  select coalesce(servicio.delivery_fee((select l.id from public.location l where l.workspace_id = p_ws order by l.created_at, l.id limit 1), p_area, p_dishes)::text, 'cotizar')
$$;

\set mari    '\'0152aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0152aaaa-0000-4000-8000-000000000002\''
\set tere    '\'0152aaaa-0000-4000-8000-000000000003\''
\set tendera '\'0152aaaa-0000-4000-8000-000000000004\''
insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0152@example.mx', jsonb_build_object('full_name', n || ' 0152')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);
select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Fonda 0152', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0152', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0152') as ws_t \gset
reset role;
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :cook, 'staff', 'cook 0152');
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, l.id, m.workspace_id from public.workspace_member m join public.location l on l.workspace_id = m.workspace_id where m.workspace_id = :'ws' and m.user_id = :cook;
update servicio.feature_switch set is_on = true where name = 'pedidos';

update servicio.feature_switch set is_on = true where name = 'domicilio';
create function public._told(p_who uuid, p_ws uuid)
returns text language plpgsql as $$
declare v_hoy date := (now() at time zone servicio.kitchen_zone(p_ws))::date;
begin
  if public._as(p_who, 'h', format('select public.kitchen_history(%L, %L, %L)', p_ws, v_hoy - 1, v_hoy)) <> 'ok' then return 'no'; end if;
  -- ⚠️ Which order by its own id, never its number: an hour ago may be yesterday, and each day counts from 1.
  return coalesce((select string_agg(concat_ws(' ', r ->> 'what', right(r ->> 'order_id', 1), r ->> 'amount', r ->> 'detail'), ', ' order by r ->> 'order_id', r ->> 'at')
                     from jsonb_array_elements(public._body('h') -> 'rows') r), '');
end;
$$;
-- Delivery `p_d` of order `p_n`, said `p_ago` minutes ago; it was taken an hour ago.
create function public._costs(p_who uuid, p_ws uuid, p_n integer, p_d integer, p_fee text, p_ago integer)
returns text language sql as $$
  select public._say(p_who, 'd', p_ws, p_n, jsonb_build_object('id', public._id('d', p_d), 'fee', p_fee, 'at', now() - p_ago * interval '1 minute'))
$$;
create function public._deliver(p_who uuid, p_ws uuid, p_n integer, p_d integer, p_fee text)
returns text language sql as $$
  select public._take(p_who, 'o' || p_n, p_ws, public._order(p_n, jsonb_build_object('taken_at', now() - interval '60 minutes',
    'delivery', jsonb_build_object('id', public._id('d', p_d), 'fee', p_fee, 'at', now() - interval '60 minutes'))))
$$;

-- ---- 1. lowered and taken off ----
select public.chk('1.1 as it was charged, nothing is told', public._deliver(:mari, :'ws', 1, 1, '40') = 'ok' and public._told(:mari, :'ws') = '');
select public.chk('1.2 lowered, by how much',
  public._costs(:mari, :'ws', 1, 2, '25', 50) = 'ok' and public._told(:mari, :'ws') = 'envio 1 15.00', public._told(:mari, :'ws'));
select public.chk('1.3 taken off', public._costs(:mari, :'ws', 1, 3, '0', 40) = 'ok' and public._told(:mari, :'ws') = 'envio 1 15.00, envio 1 25.00 quitado', public._told(:mari, :'ws'));
select public.chk('1.4 sent twice, told once', public._costs(:mari, :'ws', 1, 3, '0', 40) = 'ok' and public._told(:mari, :'ws') = 'envio 1 15.00, envio 1 25.00 quitado');
select public.chk('1.5 one that arrives late is told against what was before it, and the rest against it',
  public._costs(:mari, :'ws', 1, 4, '35', 55) = 'ok' and public._told(:mari, :'ws') = 'envio 1 5.00, envio 1 10.00, envio 1 25.00 quitado', public._told(:mari, :'ws'));

-- ---- 2. what is not told ----
select public.chk('2.1 quoted later, and raised',
  public._deliver(:mari, :'ws', 2, 5, null) = 'ok' and public._costs(:mari, :'ws', 2, 6, '30', 50) = 'ok' and public._costs(:mari, :'ws', 2, 7, '45', 40) = 'ok'
  and public._told(:mari, :'ws') not like '% 2 %', public._told(:mari, :'ws'));
select public.chk('2.2 left to be quoted again and then nothing, told once',
  public._costs(:mari, :'ws', 2, 8, null, 30) = 'ok' and public._costs(:mari, :'ws', 2, 9, '0', 20) = 'ok'
  and public._told(:mari, :'ws') like '%, envio 2 45.00 quitado' and public._told(:mari, :'ws') not like '%envio 2 %envio 2 %', public._told(:mari, :'ws'));

-- ---- 3. whose it is ----
select public.chk('3.1 who did it, the owner reading',
  public._deliver(:mari, :'ws', 3, 10, '20') = 'ok' and public._costs(:cook, :'ws', 3, 11, '5', 10) = 'ok' and public._told(:mari, :'ws') like '%envio 3 15.00%'
  and (select r ->> 'by' like 'cook%' or r ->> 'account' like 'cook%' from jsonb_array_elements(public._body('h') -> 'rows') r where right(r ->> 'order_id', 1) = '3'),
  (select r::text from jsonb_array_elements(public._body('h') -> 'rows') r where right(r ->> 'order_id', 1) = '3'));
select public.chk('3.2 a helper does not read it, nor does another kitchen', public._told(:cook, :'ws') = 'no' and public._told(:tere, :'ws') = 'no');
select public.chk('3.3 and hers has none of it', public._told(:tere, :'casa') = '');

-- ---- 4. a cancelled one ----
select public.chk('4.1 with what it was charged for delivering it',
  public._deliver(:mari, :'ws', 4, 12, '30') = 'ok'
  and public._as(:mari, 'x', format('select public.cancel_order(%L, %L, %L)', :'ws', public._id('o', 4), 'No llego')) = 'ok'
  and public._told(:mari, :'ws') like '%cancelado 4 50.00', public._told(:mari, :'ws'));
select public.chk('4.2 one that nobody delivers, its dishes',
  public._take(:mari, 'o5', :'ws', public._order(5, '{"eat": "llevar"}')) = 'ok'
  and public._as(:mari, 'x', format('select public.cancel_order(%L, %L, %L)', :'ws', public._id('o', 5), 'No llego')) = 'ok'
  and public._told(:mari, :'ws') like '%cancelado 5 20.00', public._told(:mari, :'ws'));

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
