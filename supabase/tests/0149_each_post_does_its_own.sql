-- ============================================================================
-- 0149 — each post does its own: who publishes, and who keeps the supplies.
--
-- 1 off, and the wall. 2 each post, and two together. 3 giving it and reading it. 4 with a PIN on another's login.
-- 5 sent twice, and a build that sends no turn.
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
\set mari    '\'0149aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0149aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0149aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0149aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0149aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0149@example.mx', jsonb_build_object('full_name', n || ' 0149')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0149', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0149', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0149') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0149', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0149'), (:'ws', :otro, 'staff', 'Otro 0149');
-- Cook works at the first place; Otro at the second alone.
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, case when m.user_id = :cook then :'loc'::uuid else :'loc2'::uuid end, m.workspace_id
  from public.workspace_member m where m.workspace_id = :'ws' and m.user_id in (:cook, :otro);

update public.workspace_member set role = 'manager' where workspace_id = :'ws' and user_id = :otro;
-- The hours are whole quarters; offer `p_n`, by the person of `p_turn`.
create function public._publica(p_who uuid, p_loc uuid, p_n integer, p_turn uuid default null, p_choosing boolean default false)
returns text language sql as $$
  select public._as(p_who, 'x', format('select to_jsonb(public.%s(p_id => %L, p_location_id => %L, p_pickup_start => %L::timestamptz, p_pickup_end => %L::timestamptz + interval ''4 hours'', p_lines => %L::jsonb, p_turn => %L))',
    case when p_choosing then 'publish_listing_choosing' else 'publish_listing' end, public._id('f', p_n), p_loc,
    date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00'), date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00'),
    '[{"name": "Taco", "unit_price": "30.00", "quantity": 9}]', p_turn))
$$;
create function public._quedan(p_who uuid, p_n integer, p_turn uuid default null) returns text language sql as $$
  select public._as(p_who, 'x', format('select public.set_listing_quantity(p_listing_id => %L, p_line_no => 1, p_quantity => 5, p_turn => %L)', public._id('f', p_n), p_turn)) $$;
create function public._quita(p_who uuid, p_n integer, p_turn uuid default null) returns text language sql as $$
  select public._as(p_who, 'x', format('select to_jsonb(1) from (select public.withdraw_listing(p_id => %L, p_turn => %L)) x', public._id('f', p_n), p_turn)) $$;
create function public._marca(p_who uuid, p_ws uuid, p_loc uuid, p_n integer, p_turn uuid default null) returns text language sql as $$
  select public._as(p_who, 'x', format('select public.mark_supply(%L, %L::jsonb, %L)', p_ws, jsonb_build_object('id', public._id('m', p_n), 'supply_id', public._id('s', 1), 'location_id', p_loc, 'kind', 'estado', 'state', 'poco'), p_turn)) $$;
create function public._tira(p_who uuid, p_ws uuid, p_loc uuid, p_n integer, p_turn uuid default null) returns text language sql as $$
  select public._as(p_who, 'x', format('select public.save_waste(%L, %L::jsonb, %L)', p_ws, jsonb_build_object('id', public._id('w', p_n), 'supply_id', public._id('s', 1), 'name', 'Sal', 'location_id', p_loc, 'reason', 'otro', 'at', now(), 'sent', now()), p_turn)) $$;
-- Publishes, publishes with choices, says how many are left, takes down | marks a supply, throws away. Numbered from p_n.
create function public._todo(p_who uuid, p_ws uuid, p_loc uuid, p_n integer, p_turn uuid default null) returns text language plpgsql as $$
begin
  return concat_ws(' ', public._publica(p_who, p_loc, p_n, p_turn), public._publica(p_who, p_loc, p_n + 1, p_turn, true), public._quedan(p_who, 1, p_turn), public._quita(p_who, 2, p_turn), '|',
    public._marca(p_who, p_ws, p_loc, p_n, p_turn), public._tira(p_who, p_ws, p_loc, p_n, p_turn));
end; $$;
-- As above, with offers of the owner's to change: 1 on offer and 2 not taken down.
create function public._cada(p_who uuid, p_ws uuid, p_loc uuid, p_n integer, p_turn uuid default null) returns text language plpgsql as $$
begin
  update public.listing set withdrawn_at = null where id in (public._id('f', 1), public._id('f', 2));
  return public._todo(p_who, p_ws, p_loc, p_n, p_turn);
end; $$;

update servicio.feature_switch set is_on = true where name in ('insumos', 'pedidos', 'platillos');
select concat_ws(' ', public._publica(:mari, :'loc', 1), public._publica(:mari, :'loc', 2),
  public._as(:mari, 'x', format('select public.save_supplies(%L, %L::jsonb)', :'ws', jsonb_build_object('supplies', jsonb_build_array(jsonb_build_object('id', public._id('s', 1), 'name', 'Sal', 'unit', null, 'by_quantity', false, 'away', false)), 'minimums', '[]'::jsonb)))) as t0 \gset
\set todo  '\'ok ok ok ok | ok ok\''
\set nada  '\'TD040 TD040 TD040 TD040 | TD040 TD040\''

-- ---- 1. off, and the wall ----------------------------------------------------------------------
update servicio.person set posts = '{reparto}' where workspace_id = :'ws' and user_id = :cook;
select public._cada(:cook, :'ws', :'loc', 10) as t11 \gset
select public.chk('1.1 ⚠️ off, a post refuses nothing', :'t0' = 'ok ok ok' and :'t11' = :todo, :'t0' || ' ' || :'t11');
select public.chk('1.2 who has not signed in runs none of the six, and each is one: no overload', (select count(*) = 6 and not bool_or(has_function_privilege('anon', p.oid, 'execute')) and bool_and(has_function_privilege('authenticated', p.oid, 'execute'))
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('publish_listing', 'publish_listing_choosing', 'withdraw_listing', 'set_listing_quantity', 'save_dishes', 'set_kitchen_menu')));
select public.chk('1.3 ⚠️ off, nobody is written down', not exists (select 1 from servicio.shown_change));
update servicio.feature_switch set is_on = true where name = 'equipo';

-- ---- 2. each post ------------------------------------------------------------------------------
create function public._con(p_ws uuid, p_who uuid, p_posts text[]) returns void language sql as $$ update servicio.person set posts = p_posts where workspace_id = p_ws and user_id = p_who $$;
select public._con(:'ws', :cook, '{cocina}'); select public._cada(:cook, :'ws', :'loc', 20) as t21 \gset
select public.chk('2.1 ⚠️ who cooks publishes nothing, nor takes down nor changes an offer; the supplies are hers', :'t21' = 'TD040 TD040 TD040 TD040 | ok ok', :'t21');
select public._con(:'ws', :cook, '{mesas}'); select public._cada(:cook, :'ws', :'loc', 30) as t22 \gset
select public._con(:'ws', :cook, '{caja,reparto}'); select public._cada(:cook, :'ws', :'loc', 40) as t22b \gset
select public.chk('2.2 tables, till and delivery: neither', :'t22' = :nada and :'t22b' = :nada, :'t22' || ' / ' || :'t22b');
select public._con(:'ws', :cook, '{ofertas}'); select public._cada(:cook, :'ws', :'loc', 50) as t23 \gset
select public.chk('2.3 offers: publishes, and does not keep the supplies', :'t23' = 'ok ok ok ok | TD040 TD040', :'t23');
select public._con(:'ws', :cook, '{compras}'); select public._cada(:cook, :'ws', :'loc', 60) as t24 \gset
select public.chk('2.4 purchases: the supplies alone', :'t24' = 'TD040 TD040 TD040 TD040 | ok ok', :'t24');
select public._con(:'ws', :cook, '{cocina,ofertas}'); select public._cada(:cook, :'ws', :'loc', 70) as t25 \gset
select public.chk('2.5 ⚠️ several posts add up: the owner lets who cooks publish', :'t25' = :todo, :'t25');
select public._con(:'ws', :cook, '{}'); select public._cada(:cook, :'ws', :'loc', 80) as t26 \gset
select public._con(:'ws', :otro, '{reparto}'); select public._cada(:otro, :'ws', :'loc2', 90) as t26b \gset
select public._cada(:mari, :'ws', :'loc', 100) as t26c \gset
select public.chk('2.6 ⚠️ with no post she is as she was; whoever runs the kitchen is not limited by one', :'t26' = :todo and split_part(:'t26b', ' ', 1) = 'ok' and :'t26c' = :todo, concat_ws(' / ', :'t26', :'t26b', :'t26c'));

-- ---- 3. giving the post, and reading it --------------------------------------------------------
select public._as(:mari, 'p', format('select public.save_person(%L, %L::jsonb)', :'ws', jsonb_build_object('id', (select id from servicio.person where workspace_id = :'ws' and user_id = :cook), 'posts', '["caja", "mesas", "cocina", "reparto", "compras", "ofertas"]'::jsonb))) as t31 \gset
select public._as(:mari, 'x', format('select public.save_person(%L, %L::jsonb)', :'ws', jsonb_build_object('id', (select id from servicio.person where workspace_id = :'ws' and user_id = :cook), 'posts', '["gerencia"]'::jsonb))) as t31b \gset
select public.chk('3.1 the owner gives it, with all the others; one that is none is refused', :'t31' = 'ok' and :'t31b' = '22023' and exists (select 1 from servicio.person where workspace_id = :'ws' and user_id = :cook and cardinality(posts) = 6), :'t31' || ' ' || :'t31b');
select public._con(:'ws', :cook, '{cocina}'); select public._as(:cook, 'mios', format('select public.my_powers(%L)', :'ws')) as t32 \gset
select public.chk('3.2 the app reads the same table', public._body('mios') -> 'powers' @> '{"publicar": "no", "insumos": "si", "pedir": "no", "cobrar": "no"}', public._body('mios')::text);

-- ---- 4. her PIN on another's login -------------------------------------------------------------
insert into servicio.person (workspace_id, id, name, level, posts) values (:'ws', public._id('p', 1), 'Cocinero', 'staff', '{cocina}'), (:'ws', public._id('p', 2), 'De todo', 'staff', '{}'), (:'ws', public._id('p', 3), 'Ofertas', 'staff', '{ofertas}');
insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
select :'ws', public._id('p', n), extensions.crypt(servicio.person_pin_mixed('100' || n), extensions.gen_salt('bf', 4)), :mari from generate_series(1, 3) n;
select public._con(:'ws', :cook, '{}');
select string_agg(public._as(:cook, 'x', format('select public.open_turn(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('t', n), 'person_id', public._id('p', n), 'pin', '100' || n))), ' ') as t4 from generate_series(1, 3) n \gset
select public._cada(:cook, :'ws', :'loc', 110, public._id('t', 1)) as t41 \gset
select public._cada(:cook, :'ws', :'loc', 120, public._id('t', 2)) as t42 \gset
select public._cada(:cook, :'ws', :'loc', 130, public._id('t', 3)) as t43 \gset
select public.chk('4.1 the post is whose PIN it is: who cooks, no; who does everything, all; who does offers, those', :'t4' = 'ok ok ok' and :'t41' = 'TD040 TD040 TD040 TD040 | ok ok' and :'t42' = :todo and :'t43' = 'ok ok ok ok | TD040 TD040', concat_ws(' / ', :'t4', :'t41', :'t42', :'t43'));

-- ---- 5. sent twice, and yesterday's builds -----------------------------------------------------
select public._con(:'ws', :cook, '{reparto}');
select concat_ws(' ', public._publica(:cook, :'loc', 80), public._marca(:cook, :'ws', :'loc', 80), public._tira(:cook, :'ws', :'loc', 80)) as t51 \gset
select public.chk('5.1 ⚠️ what was already kept is answered, though her post changed since', :'t51' = 'ok ok ok', :'t51');
select public._con(:'ws', :cook, '{}');
select public._as(:cook, 'x', format('select to_jsonb(public.publish_listing(%L, %L, %L::timestamptz, %L::timestamptz + interval ''4 hours'', %L::jsonb))', public._id('f', 200), :'loc',
  date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00'), date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00'), '[{"name": "Taco", "unit_price": "30.00", "quantity": 9}]')) as t52 \gset
select public.chk('5.2 a build that sends no turn publishes as it did', :'t52' = 'ok', :'t52');

-- ---- 6. who changed what the neighbours read ----------------------------------------------------
-- As p_who, by the person of p_turn: a dish saved, the menu as text, and the dish taken off.
create function public._menu(p_who uuid, p_ws uuid, p_n integer, p_turn uuid default null) returns text language sql as $$
  select concat_ws(' ', public._as(p_who, 'x', format('select public.save_dishes(%L, %L::jsonb, %L)', p_ws, jsonb_build_object('dishes', (select jsonb_agg(jsonb_build_object('id', public._id('d', p_n + g), 'name', 'Platillo ' || g, 'price', '50.00', 'position', g)) from generate_series(1, 5) g)), p_turn)),
    public._as(p_who, 'x', format('select public.set_kitchen_menu(%L, %L, %L)', p_ws, 'Menú ' || p_n, p_turn)),
    public._as(p_who, 'x', format('select public.set_kitchen_menu(%L, %L, %L)', p_ws, 'Menú ' || p_n, p_turn)),
    public._as(p_who, 'x', format('select public.save_dishes(%L, %L::jsonb, %L)', p_ws, jsonb_build_object('remove', jsonb_build_object('dishes', jsonb_build_array(public._id('d', p_n + 1)))), p_turn))) $$;
-- What is written down since a moment, the oldest first: what, whose, the place, the dishes.
create function public._dice(p_ws uuid, p_since timestamptz) returns text language sql as $$
  select string_agg(concat_ws(':', s.what, coalesce(p.name, 'cuenta'), s.location_id is not null, s.detail), ' | ' order by s.at)
    from servicio.shown_change s left join servicio.person p on p.workspace_id = s.workspace_id and p.id = s.by_person where s.workspace_id = p_ws and s.at > p_since $$;
update servicio.feature_switch set is_on = true where name = 'menu';
insert into servicio.person (workspace_id, id, name, level, posts) values (:'ws', public._id('p', 4), 'Encargada', 'manager', '{}'), (:'ws', public._id('p', 5), 'Mesera', 'staff', '{mesas}');
insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
select :'ws', public._id('p', n), extensions.crypt(servicio.person_pin_mixed('100' || n), extensions.gen_salt('bf', 4)), :mari from generate_series(4, 5) n;
-- On the owner's own phone, which she lends.
select string_agg(public._as(:mari, 'x', format('select public.open_turn(%L, %L::jsonb)', :'ws', jsonb_build_object('id', public._id('t', n), 'person_id', public._id('p', n), 'pin', '100' || n))), ' ') as t6 from generate_series(4, 5) n \gset
select clock_timestamp() as m1 \gset
select public._menu(:mari, :'ws', 100, public._id('t', 5)) as t61, public._publica(:mari, :'loc', 301, public._id('t', 5)) as t61b \gset
select public.chk('6.1 ⚠️ who waits tables changes no menu and publishes nothing on the owner''s phone, and nothing is written down', :'t6' = 'ok ok' and :'t61' = 'TD040 TD040 TD040 TD040' and :'t61b' = 'TD040' and public._dice(:'ws', :'m1') is null, concat_ws(' / ', :'t6', :'t61', :'t61b', public._dice(:'ws', :'m1')));
select public._menu(:mari, :'ws', 200, public._id('t', 4)) as t62 \gset
select public.chk('6.2 ⚠️ the menu is signed by whose PIN it is, with its first dishes; the same text again is no change; a dish taken off keeps its name', :'t62' = 'ok ok ok ok'
  and public._dice(:'ws', :'m1') = 'menu:Encargada:f:Platillo 1, Platillo 2, Platillo 3 +2 | menu:Encargada:f | menu:Encargada:f:Platillo 1', :'t62' || ' / ' || public._dice(:'ws', :'m1'));
select clock_timestamp() as m2 \gset
select concat_ws(' ', public._publica(:cook, :'loc', 302, public._id('t', 3)), public._publica(:cook, :'loc', 302, public._id('t', 3)), public._publica(:cook, :'loc', 303, public._id('t', 3), true),
  public._quedan(:cook, 302, public._id('t', 3)), public._quita(:cook, 302, public._id('t', 3)), public._quita(:cook, 302, public._id('t', 3))) as t63 \gset
select public.chk('6.3 an offer: published and taken down, each once though sent twice; how many are left is not there', :'t63' = 'ok ok ok ok ok ok'
  and public._dice(:'ws', :'m2') = 'publico:Ofertas:t:Taco | publico:Ofertas:t:Taco | bajo_oferta:Ofertas:t:Taco', :'t63' || ' / ' || public._dice(:'ws', :'m2'));
select public._as(p.who, p.a, format('select public.kitchen_history(p_workspace_id => %L, p_from => current_date - 1, p_to => current_date + 1, p_location_id => %L)', :'ws', p.lugar))
  from (values (:mari::uuid, 'todas', null), (:mari, 'una', :'loc'), (:mari, 'otra', :'loc2')) p (who, a, lugar);
create function public._veces(p_who text, p_what text) returns bigint language sql as $$ select count(*) from jsonb_array_elements(public._body(p_who) -> 'rows') e where e ->> 'what' = p_what $$;
select public.chk('6.4 the owner reads them, the menu asking for every place alone; at another place, none of the first''s', public._veces('todas', 'menu') = 3 and public._veces('una', 'menu') = 0 and public._veces('una', 'publico') >= 2 and public._veces('otra', 'bajo_oferta') = 0
  and exists (select 1 from jsonb_array_elements(public._body('todas') -> 'rows') e where e ->> 'what' = 'bajo_oferta' and e ->> 'by' = 'Ofertas' and e ->> 'detail' = 'Taco'),
  concat_ws(' ', public._veces('todas', 'menu'), public._veces('una', 'menu'), public._veces('una', 'publico'), public._veces('otra', 'bajo_oferta')));
select public._as(:cook, 'x', format('select public.kitchen_history(%L, current_date, current_date)', :'ws')) as t65 \gset
do $$ begin delete from servicio.shown_change; raise exception 'deleted'; exception when insufficient_privilege then null; end; $$;
select public.chk('6.5 nobody else reads it; no client reaches the table; it is not deleted', :'t65' = '42501' and not has_table_privilege('authenticated', 'servicio.shown_change', 'select') and exists (select 1 from servicio.shown_change), :'t65');
select public._as(:mari, 'x', format('select public.save_dishes(p_workspace_id => %L, p_changes => %L::jsonb)', :'ws', jsonb_build_object('dishes', '[]'::jsonb))) as t66 \gset
select public.chk('6.6 a build that sends no turn saves the menu as it did', :'t66' = 'ok', :'t66');

select n, case when passed then 'ok' else 'FAIL' end as r, label, case when passed is not true then detail end as detail from public._verify order by n;

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 20 then
    raise exception 'expected 20 checks, % recorded — one was lost, not passed', (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
