-- ============================================================================
-- 0130 — what was charged by day and by hour, how many sales, and what was sold.
--
-- 1 the wall. 2 when. 3 what. 4 the places and the team.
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

\set mari    '\'0130aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0130aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0130aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0130aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0130aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0130@example.mx', jsonb_build_object('full_name', n || ' 0130')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0130', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0130', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0130') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0130', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0130'), (:'ws', :otro, 'staff', 'Otro 0130');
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

create function public._detail(p_who uuid, p_as text, p_ws uuid, p_from integer, p_to integer)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.kitchen_sales_detail(%L, %L, %L)', p_ws,
    (now() at time zone servicio.kitchen_zone(p_ws))::date + p_from, (now() at time zone servicio.kitchen_zone(p_ws))::date + p_to))
$$;
-- A list of the answer kept under `p_as`: its fields, one line each.
create function public._list(p_as text, p_list text, variadic p_keys text[])
returns text language sql as $$
  select coalesce(string_agg((select string_agg(coalesce(e ->> k, '-'), ' ' order by i) from unnest(p_keys) with ordinality x (k, i)), ' | ' order by n), '')
    from jsonb_array_elements(public._body(p_as) -> p_list) with ordinality u (e, n)
$$;
-- What `kitchen_sales` says was charged those days, what was given back off it.
create function public._charged(p_as text)
returns numeric language sql as $$
  select coalesce(sum((e ->> 'charged')::numeric - (e ->> 'refunded')::numeric), 0) from jsonb_array_elements(public._body(p_as) -> 'sales') e
$$;
create function public._adds(p_as text, p_list text)
returns numeric language sql as $$
  select coalesce(sum((e ->> 'charged')::numeric), 0) from jsonb_array_elements(public._body(p_as) -> p_list) e
$$;
-- The hour `p_h` of the day `p_d` days ago, at the kitchen.
create function public._a(p_d integer, p_h integer)
returns timestamptz language sql as $$
  select (((now() at time zone 'America/Tijuana')::date - p_d) + make_interval(hours => p_h)) at time zone 'America/Tijuana'
$$;

-- ---- 1. the wall -----------------------------------------------------------------------
select concat_ws(' ', public._detail(:mari, 'x', :'ws', 0, 0), public._detail(:otro, 'x', :'ws', 0, 0), public._detail(:cook, 'x', :'ws', 0, 0), public._detail(:tere, 'x', :'ws', 0, 0)) as t11 \gset
select public.chk('1.1 the owner; not a helper, nor another kitchen, nor her manager with the team off, whom nobody let see them', :'t11' = 'ok 42501 42501 42501', :'t11');
select concat_ws(' ', public._detail(:mari, 'x', :'ws', 0, -1), public._detail(:mari, 'x', :'ws', -32, 0), public._detail(:mari, 'nada', :'ws', -31, 0)) as t12 \gset
select public.chk('1.2 a month at most, never backwards; nothing sold is empty lists', :'t12' = '22023 22023 ok' and (public._body('nada') - 'from' - 'to' - 'delivery') = '{"sales": 0, "days": [], "hours": [], "dishes": []}', :'t12' || public._body('nada')::text);

-- ---- 2. when ---------------------------------------------------------------------------
-- Three days ago: 9:00, one of 40 in two parts, the second at 13:00; 13:00, one of 20 with a tip, given back whole two days ago at 18:00;
-- 13:00, one of 60 by an app, 10 of it given back that day at 20:00. Two days ago at 13:00, one of 20.
select concat_ws(' ',
  public._take(:mari, 'x', :'ws', public._order(1, jsonb_build_object('location_id', :'loc', 'taken_at', public._a(3, 9)), '{"quantity":2}')),
  public._take(:mari, 'x', :'ws', public._order(2, jsonb_build_object('location_id', :'loc', 'taken_at', public._a(3, 13)))),
  public._take(:mari, 'x', :'ws', public._order(3, jsonb_build_object('location_id', :'loc', 'taken_at', public._a(3, 13), 'channel', 'rappi', 'eat', 'domicilio'), '{"name":"Pozole","price":"60"}')),
  public._take(:mari, 'x', :'ws', public._order(4, jsonb_build_object('location_id', :'loc', 'taken_at', public._a(2, 13)), '{"name":" tamal "}')),
  public._pay(:mari, 'x', :'ws', 1, jsonb_build_array(public._cash(1, '15')), public._a(3, 9)),
  public._pay(:mari, 'x', :'ws', 1, jsonb_build_array(public._cash(2, '25')), public._a(3, 13)),
  public._pay(:mari, 'x', :'ws', 2, jsonb_build_array(public._cash(3, '20', '{"tip":"3"}')), public._a(3, 13)),
  public._pay(:mari, 'x', :'ws', 3, jsonb_build_array(public._cash(4, '60', '{"method":"plataforma"}')), public._a(3, 13)),
  public._pay(:mari, 'x', :'ws', 4, jsonb_build_array(public._cash(5, '20')), public._a(2, 13)),
  public._back(:mari, 'x', :'ws', 4, 6, '10', jsonb_build_object('at', public._a(3, 20))),
  public._cancel(:mari, 'x', :'ws', 2, 'Se fue', public._a(2, 18)),
  public._back(:mari, 'x', :'ws', 3, 7, '20', jsonb_build_object('tip', '3', 'at', public._a(2, 18))),
  public._detail(:mari, 'todo', :'ws', -5, 0), public._sales(:mari, 'ventas', :'ws', -5, 0)) as t20 \gset
select public.chk('2.1 by day: what was given back comes off the day it was, and a sale is of the day it was first charged',
  public._list('todo', 'days', 'charged', 'tips', 'sales') = '110.00 3.00 2 | 0.00 -3.00 1', :'t20' || ' ' || public._list('todo', 'days', 'day', 'charged', 'tips', 'sales'));
select public.chk('2.2 ⚠️ by hour of the kitchen: a refund comes off the hour of the sale it undoes; one paid in parts is one sale',
  public._list('todo', 'hours', 'hour', 'charged', 'sales') = '9 15.00 1 | 13 95.00 2', public._list('todo', 'hours', 'hour', 'charged', 'sales'));
select public.chk('2.3 ⚠️ days, hours and kitchen_sales come to the same', public._charged('ventas') = 110 and public._adds('todo', 'days') = 110 and public._adds('todo', 'hours') = 110,
  concat_ws(' ', public._charged('ventas'), public._adds('todo', 'days'), public._adds('todo', 'hours')));
select public.chk('2.4 how many sales: three, the one given back whole is none', public._body('todo') ->> 'sales' = '3', public._body('todo') ->> 'sales');
select concat_ws(' ', public._detail(:mari, 'un dia', :'ws', -2, -2), public._sales(:mari, 'ese dia', :'ws', -2, -2)) as t25 \gset
select public.chk('2.5 one day alone comes to what kitchen_sales says of it, though a sale of another day was given back in it',
  :'t25' = 'ok ok' and public._charged('ese dia') = 0 and public._adds('un dia', 'days') = 0 and public._adds('un dia', 'hours') = 0 and public._body('un dia') ->> 'sales' = '1', public._body('un dia')::text);

-- ---- 3. what ---------------------------------------------------------------------------
select public.chk('3.1 in pieces, the most first; the same name is the same; what was cancelled is not sold', public._list('todo', 'dishes', 'dish_id', 'name', 'quantity') = '- tamal 3 | - Pozole 1',
  public._list('todo', 'dishes', 'dish_id', 'name', 'quantity'));
insert into servicio.menu_item (workspace_id, id, name, price) values (:'ws', public._id('d', 1), 'TAMAL', 20);
select concat_ws(' ', public._take(:mari, 'x', :'ws', public._order(5, jsonb_build_object('location_id', :'loc2'), jsonb_build_object('dish_id', public._id('d', 1), 'quantity', 4))),
  public._change(:mari, 'x', :'ws', 5, jsonb_build_object('add', jsonb_build_array(public._line(6, '{"name":"Agua"}')), 'cancel', '[]'::jsonb)),
  public._change(:mari, 'x', :'ws', 5, jsonb_build_object('add', '[]'::jsonb, 'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 6), 'reason', 'Ya no')))),
  public._detail(:mari, 'mas', :'ws', -5, 0)) as t32 \gset
select public.chk('3.2 one of her menu is told by its name there; a line taken off is not sold; one not charged yet is, and it is no sale',
  public._list('mas', 'dishes', 'dish_id', 'name', 'quantity') = public._id('d', 1) || ' TAMAL 7 | - Pozole 1' and public._body('mas') ->> 'sales' = '3', :'t32' || ' ' || public._list('mas', 'dishes', 'dish_id', 'name', 'quantity'));

-- An *apartado* collected, and one that was not.
insert into public.listing (id, workspace_id, location_id, pickup_start, pickup_end, created_by)
select public._id('g', 1), :'ws', :'loc', now() - interval '2 hours', now() + interval '2 hours', :mari;
insert into public.listing_line (id, listing_id, workspace_id, location_id, line_no, name, unit_price, quantity) values (public._id('h', 1), public._id('g', 1), :'ws', :'loc', 1, 'Pozole', 50, 9);
insert into public.reservation (id, workspace_id, location_id, listing_id, code, pickup_at, pickup_day, held_until, payment, eat, handed_over_at)
select public._id('r', n), :'ws', :'loc', public._id('g', 1), 100 + n, now(), (now() at time zone 'America/Tijuana')::date, now() + interval '2 hours', 'efectivo', 'llevar', case n when 1 then now() end from unnest(array[1, 2]) n;
insert into public.reservation_line (reservation_id, line_no, workspace_id, location_id, listing_line_id, quantity, unit_price)
select public._id('r', n), 1, :'ws', :'loc', public._id('h', 1), 2, 50 from unnest(array[1, 2]) n;
select public._detail(:mari, 'apartado', :'ws', 0, 0) as t33 \gset
select public.chk('3.3 an apartado is sold once it is collected', public._list('apartado', 'dishes', 'name', 'quantity') = 'TAMAL 4 | Pozole 2', :'t33' || ' ' || public._list('apartado', 'dishes', 'name', 'quantity'));

-- ---- 4. the places and the team --------------------------------------------------------
-- A till open from the 20:00 of a night to the 1:00 of the next day: 20 at 23:00, 30 at 0:30.
select concat_ws(' ',
  public._as(:mari, 'x', format('select public.open_till(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('c', 1), 'location_id', :'loc', 'float', '100', 'at', public._a(7, 20)))),
  public._take(:mari, 'x', :'ws', public._order(8, jsonb_build_object('location_id', :'loc', 'taken_at', public._a(7, 23)))),
  public._take(:mari, 'x', :'ws', public._order(7, jsonb_build_object('location_id', :'loc', 'taken_at', public._a(6, 0)), '{"price":"30"}')),
  public._pay(:mari, 'x', :'ws', 8, jsonb_build_array(public._cash(8, '20')), public._a(7, 23)),
  public._pay(:mari, 'x', :'ws', 7, jsonb_build_array(public._cash(9, '30')), public._a(6, 0) + interval '30 minutes'),
  public._as(:mari, 'x', format('select public.count_till(%L, %L, %L::jsonb)', :'ws', public._id('c', 1), jsonb_build_object('id', public._id('n', 1), 'counted', '150', 'closes', true, 'at', public._a(6, 1)))),
  public._detail(:mari, 'noche', :'ws', -7, -6), public._sales(:mari, 'la caja', :'ws', -7, -6)) as t41 \gset
select public.chk('4.1 ⚠️ a till open past midnight: each charge is of its own day and hour, and the two days come to what the till charged',
  public._list('noche', 'days', 'charged', 'sales') = '20.00 1 | 30.00 1' and public._list('noche', 'hours', 'hour', 'charged') = '0 30.00 | 23 20.00'
  and (select string_agg(concat_ws(' ', e ->> 'charged', e ->> 'expected'), '|') from jsonb_array_elements(public._body('la caja') -> 'tills') e) = '50.00 150.00',
  :'t41' || ' ' || public._list('noche', 'days', 'day', 'charged', 'sales') || ' ' || (public._body('la caja') ->> 'tills'));
update servicio.feature_switch set is_on = true where name = 'equipo';
select concat_ws(' ', public._detail(:otro, 'x', :'ws', 0, 0), public._as(:mari, 'x', format('select public.set_manager_rules(%L, %L::jsonb)', :'ws', '{"numeros": true}')), public._detail(:otro, 'x', :'ws', 0, 0)) as t42 \gset
select public.chk('4.2 with the team on, the manager once the owner lets her see the numbers', :'t42' = '42501 ok ok', :'t42');
insert into servicio.person (workspace_id, id, name, level, posts) values (:'ws', public._id('p', 7), 'Jefa', 'manager', '{}');
insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
select :'ws', public._id('p', 7), extensions.crypt(servicio.person_pin_mixed('1007'), extensions.gen_salt('bf', 4)), gen_random_uuid();
select concat_ws(' ', public._as(:cook, 'x', format('select public.open_turn(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('t', 7), 'person_id', public._id('p', 7), 'pin', '1007'))),
  public._as(:cook, 'suya', format('select public.kitchen_sales_detail(%L, %L, %L, %L)', :'ws', current_date - 6, current_date, public._id('t', 7)))) as t43 \gset
select public.chk('4.3 in her turn on an employee''s device, only the places where that account works', :'t43' = 'ok ok' and public._list('suya', 'dishes', 'name', 'quantity') ~ 'Pozole 3' and public._list('suya', 'dishes', 'name', 'quantity') !~* 'tamal 7',
  :'t43' || ' ' || public._list('suya', 'dishes', 'name', 'quantity'));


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
  if (select count(*) from public._verify) <> 13 then
    raise exception 'expected 13 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
