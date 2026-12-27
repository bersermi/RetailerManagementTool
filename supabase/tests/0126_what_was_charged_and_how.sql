-- ============================================================================
-- 0126 — what was charged between two days, by whom and how; and the tills closed.
--
-- 1 the wall. 2 the amounts. 3 the days, the places and the tills.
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

\set mari    '\'0126aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0126aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0126aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0126aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0126aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0126@example.mx', jsonb_build_object('full_name', n || ' 0126')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0126', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0126', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0126') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0126', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0126'), (:'ws', :otro, 'staff', 'Otro 0126');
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

update servicio.feature_switch set is_on = true where name = 'caja';
create function public._sales(p_who uuid, p_as text, p_ws uuid, p_from integer, p_to integer)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.kitchen_sales(%L, %L, %L)', p_ws,
    (now() at time zone servicio.kitchen_zone(p_ws))::date + p_from, (now() at time zone servicio.kitchen_zone(p_ws))::date + p_to))
$$;
-- by channel method payments charged tips refunded refunded_tips, one line each
create function public._rows(p_as text)
returns text language sql as $$
  select coalesce(string_agg(concat_ws(' ', split_part(e ->> 'by', ' ', 1), e ->> 'channel', e ->> 'method', e ->> 'payments', e ->> 'charged', e ->> 'tips', e ->> 'refunded', e ->> 'refunded_tips'), E'\n' order by n), '')
    from jsonb_array_elements(public._body(p_as) -> 'sales') with ordinality u (e, n)
$$;

-- ---- 1. the wall -----------------------------------------------------------------------
select concat_ws(' ', public._sales(:mari, 'x', :'ws', 0, 0), public._sales(:otro, 'x', :'ws', 0, 0), public._sales(:cook, 'x', :'ws', 0, 0), public._sales(:tere, 'x', :'ws', 0, 0)) as t11 \gset
select public.chk('1.1 the owner and her manager; not a helper, nor another kitchen', :'t11' = 'ok ok 42501 42501', :'t11');
select concat_ws(' ', public._sales(:mari, 'x', :'ws', 0, -1), public._sales(:mari, 'x', :'ws', -32, 0), public._sales(:mari, 'x', :'ws', -31, 0)) as t12 \gset
select public.chk('1.2 a month at most, and never backwards', :'t12' = '22023 22023 ok', :'t12');
select public._sales(:mari, 'nada', :'ws', 0, 0) \gset n_
select public.chk('1.3 nothing charged is an empty list', public._body('nada') -> 'sales' = '[]' and public._body('nada') -> 'tills' = '[]', public._body('nada')::text);

-- ---- 2. the amounts --------------------------------------------------------------------
select public._as(:mari, 'x', format('select public.open_till(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('c', 1), 'location_id', :'loc', 'float', '100', 'at', now() - interval '3 minutes'))) as t20 \gset
select concat_ws(' ', public._take(:mari, 'x', :'ws', public._order(1, jsonb_build_object('location_id', :'loc'))), public._take(:cook, 'x', :'ws', public._order(2, jsonb_build_object('location_id', :'loc'))), public._take(:mari, 'x', :'ws', public._order(3, jsonb_build_object('channel', 'rappi', 'eat', 'domicilio', 'location_id', :'loc'))),
                 public._pay(:mari, 'x', :'ws', 1, jsonb_build_array(public._cash(1, '15', '{"tip":"5"}'), public._cash(2, '5', '{"method":"tarjeta"}'))),
                 public._pay(:cook, 'x', :'ws', 2, jsonb_build_array(public._cash(3, '20'))),
                 public._pay(:mari, 'x', :'ws', 3, jsonb_build_array(public._cash(4, '20', '{"method":"plataforma"}'))),
                 public._cancel(:mari, 'x', :'ws', 1, 'Se fue'), public._back(:mari, 'x', :'ws', 1, 5, '15', '{"tip":"5"}'),
                 public._sales(:mari, 'hoy', :'ws', 0, 0)) as t21 \gset
select public.chk('2.1 by person, by where it came from and by how it was paid; what was given back is beside what was charged',
  public._rows('hoy') = E'Cook mostrador efectivo 1 20.00 0.00 0.00 0.00\nmari mostrador efectivo 1 15.00 5.00 15.00 5.00\nmari mostrador tarjeta 1 5.00 0.00 0.00 0.00\nmari rappi plataforma 1 20.00 0.00 0.00 0.00', :'t20' || ' ' || :'t21' || E'\n' || public._rows('hoy'));

-- ---- 3. the days, the places and the tills ---------------------------------------------
select public.chk('3.1 one still open is not among those closed', public._body('hoy') -> 'tills' = '[]', public._body('hoy') ->> 'tills');
select concat_ws(' ', public._as(:cook, 'x', format('select public.count_till(%L, %L, %L::jsonb)', :'ws', public._id('c', 1), jsonb_build_object('id', public._id('n', 1), 'counted', '110', 'closes', true))), public._sales(:mari, 'cerrada', :'ws', 0, 0)) as t32 \gset
select public.chk('3.2 ⚠️ closed, its cash is the cash charged those days, and says who counted and how far off',
  (select concat_ws(' ', e ->> 'charged', e ->> 'refunded', e ->> 'expected', e #>> '{counts,0,difference}', split_part(e #>> '{counts,0,by}', ' ', 1)) from jsonb_array_elements(public._body('cerrada') -> 'tills') e) = '40.00 20.00 120.00 -10.00 Cook',
  :'t32' || ' ' || (public._body('cerrada') ->> 'tills'));
select public._sales(:mari, 'ayer', :'ws', -1, -1) as t33 \gset
select public.chk('3.3 another day has none of it', :'t33' = 'ok' and public._rows('ayer') = '' and public._body('ayer') -> 'tills' = '[]', public._body('ayer')::text);
select public._sales(:otro, 'sin equipo', :'ws', -1, 0) as t36 \gset
select public.chk('3.6 ⚠️ with the team off nobody let the manager see the numbers: she reads the tills alone', :'t36' = 'ok' and public._body('sin equipo') -> 'sales' = 'null' and jsonb_typeof(public._body('sin equipo') -> 'tills') = 'array', public._body('sin equipo')::text);
update servicio.feature_switch set is_on = true where name = 'equipo';
insert into servicio.person (workspace_id, id, name, level, posts) values (:'ws', public._id('p', 3), 'Cocinero', 'staff', '{cocina}'), (:'ws', public._id('p', 7), 'Jefa', 'manager', '{}');
insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
select :'ws', public._id('p', n), extensions.crypt(servicio.person_pin_mixed('100' || n), extensions.gen_salt('bf', 4)), gen_random_uuid() from unnest(array[3, 7]) n;
select string_agg(public._as(:cook, 'x', format('select public.open_turn(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('t', n), 'person_id', public._id('p', n), 'pin', '100' || n))), ' ') as t34 from unnest(array[3, 7]) n \gset
select concat_ws(' ', public._take(:mari, 'x', :'ws', public._order(4, jsonb_build_object('location_id', :'loc2'))), public._pay(:mari, 'x', :'ws', 4, jsonb_build_array(public._cash(6, '20', '{"method":"transferencia"}'))),
                 public._sales(:mari, 'las dos', :'ws', 0, 0),
                 public._as(:cook, 'callada', format('select public.kitchen_sales(%L, %L, %L, %L)', :'ws', current_date - 1, current_date + 1, public._id('t', 7))),
                 public._as(:mari, 'x', format('select public.set_manager_rules(%L, %L::jsonb)', :'ws', '{"numeros": true}')),
                 public._as(:cook, 'suya', format('select public.kitchen_sales(%L, %L, %L, %L)', :'ws', current_date - 1, current_date + 1, public._id('t', 7))),
                 public._as(:cook, 'x', format('select public.kitchen_sales(%L, %L, %L, %L)', :'ws', current_date - 1, current_date + 1, public._id('t', 3)))) as t35 \gset
select public.chk('3.4 the manager in her turn on an employee''s device, and only the places where that account works; the cook in hers, not',
  :'t35' = 'ok ok ok ok ok ok 42501' and public._rows('las dos') like '%transferencia%' and public._rows('suya') = public._rows('hoy'), :'t34' || ' ' || :'t35' || E'\n' || public._rows('suya'));
select public.chk('3.5 ⚠️ until the owner lets her see the numbers, the manager reads the tills and not what was charged',
  public._body('callada') -> 'sales' = 'null' and jsonb_array_length(public._body('callada') -> 'tills') = 1, public._body('callada')::text);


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
  if (select count(*) from public._verify) <> 10 then
    raise exception 'expected 10 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
