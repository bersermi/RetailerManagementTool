-- ============================================================================
-- 0141 — what a kitchen buys, from whom, and what it paid.
--
-- 1 the wall and the switch. 2 one purchase. 3 what comes in. 4 who is told the amounts. 5 taken back. 6 the suppliers. 7 kept.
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
\set mari    '\'0141aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0141aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0141aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0141aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0141aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0141@example.mx', jsonb_build_object('full_name', n || ' 0141')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0141', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0141', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0141') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0141', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0141'), (:'ws', :otro, 'staff', 'Otro 0141');
-- Cook works at the first place; Otro at the second alone.
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, case when m.user_id = :cook then :'loc'::uuid else :'loc2'::uuid end, m.workspace_id
  from public.workspace_member m where m.workspace_id = :'ws' and m.user_id in (:cook, :otro);

-- Supply `p_n`, whole.
create function public._sup(p_n integer, p_name text, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('s', p_n), 'name', p_name, 'unit', null, 'by_quantity', false, 'away', false) || p_more
$$;
create function public._save(p_who uuid, p_as text, p_ws uuid, p_supplies jsonb, p_minimums jsonb default '[]')
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_supplies(%L, %L::jsonb)', p_ws, jsonb_build_object('supplies', p_supplies, 'minimums', p_minimums)))
$$;
create function public._read(p_who uuid, p_as text, p_ws uuid)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.kitchen_supplies(%L)', p_ws)) $$;
-- Mark `p_n` of supply `p_s`: tapped `p_ago` before it was sent, on a phone whose clock is `p_wrong` off.
create function public._mark(p_who uuid, p_as text, p_ws uuid, p_loc uuid, p_n integer, p_s integer, p_says jsonb, p_ago interval default '0', p_wrong interval default '0')
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.mark_supply(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('m', p_n), 'supply_id', public._id('s', p_s),
    'location_id', p_loc, 'at', now() + p_wrong - p_ago, 'sent', now() + p_wrong) || p_says))
$$;
create function public._hay(p_state text) returns jsonb language sql immutable as $$ select jsonb_build_object('kind', 'estado', 'state', p_state) $$;
create function public._son(p_quantity text, p_unit text default 'kg', p_kind text default 'conteo') returns jsonb language sql immutable as $$
  select jsonb_build_object('kind', p_kind, 'quantity', p_quantity, 'unit', p_unit) $$;
-- The state, the quantity, what it came to, whether it wants a count and what there was, of supply `p_s` at `p_loc` in the answer kept under `p_as`.
create function public._now(p_as text, p_s integer, p_loc uuid)
returns text language sql as $$
  select concat_ws(' ', coalesce(l ->> 'state', '-'), coalesce(l ->> 'quantity', '-'), coalesce(l ->> 'real', '-'), coalesce(l ->> 'needs_count', '-'), coalesce(l ->> 'before', '-'))
    from (select public._body(p_as) as b) x
    cross join lateral (select e from jsonb_array_elements(case when b ? 'supplies' then b -> 'supplies' else jsonb_build_array(b) end) e where e ->> 'id' = public._id('s', p_s)::text) s
    cross join lateral jsonb_array_elements(s.e -> 'places') l where l ->> 'location_id' = p_loc::text
$$;

-- Purchase `p_n`, by the phone's clock; and its line.
create function public._ln(p_n integer, p_s integer, p_name text, p_more jsonb default '{}')
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('l', p_n), 'supply_id', case when p_s is not null then public._id('s', p_s) end, 'name', p_name) || p_more
$$;
create function public._buy(p_who uuid, p_as text, p_ws uuid, p_loc uuid, p_n integer, p_lines jsonb, p_more jsonb default '{}', p_ago interval default '0', p_turn uuid default null)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_purchase(%L, %L::jsonb, %L)', p_ws,
    jsonb_build_object('id', public._id('b', p_n), 'location_id', p_loc, 'at', now() - p_ago, 'sent', now(), 'lines', p_lines) || p_more, p_turn))
$$;
create function public._all(p_who uuid, p_as text, p_ws uuid, p_turn uuid default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.kitchen_purchases(%L, null, %L)', p_ws, p_turn)) $$;
create function public._undo(p_who uuid, p_as text, p_ws uuid, p_n integer, p_turn uuid default null)
returns text language sql as $$ select public._as(p_who, p_as, format('select public.cancel_purchase(%L, %L, %L)', p_ws, public._id('b', p_n), p_turn)) $$;
create function public._sup1(p_who uuid, p_as text, p_ws uuid, p_id uuid, p_name text, p_away boolean default false)
returns text language sql as $$
  select public._as(p_who, p_as, format('select public.save_supplier(%L, %L::jsonb)', p_ws, jsonb_build_object('id', p_id, 'name', p_name, 'away', p_away)))
$$;
-- Purchase `p_n` in the list kept under `p_as`; and its total and first line's amount, `x` for a key that is not there.
create function public._one(p_as text, p_n integer)
returns jsonb language sql as $$
  select e from jsonb_array_elements(public._body(p_as) -> 'purchases') e where e ->> 'id' = public._id('b', p_n)::text
$$;
create function public._pesos(p_b jsonb)
returns text language sql as $$
  select concat_ws(' ', case when p_b ? 'total' then coalesce(p_b ->> 'total', '-') else 'x' end, case when p_b #> '{lines,0}' ? 'paid' then coalesce(p_b #>> '{lines,0,paid}', '-') else 'x' end,
    case when p_b ? 'tax_shown' then coalesce(p_b ->> 'tax_shown', '-') else 'x' end)
$$;
update servicio.feature_switch set is_on = true where name = 'insumos';
select concat_ws(' ', public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(1, 'Masa', '{"unit": "kg"}'), public._sup(2, 'Servilletas'), public._sup(3, 'Refresco', '{"unit": "pza", "by_quantity": true}'), public._sup(4, 'Queso', '{"unit": "kg", "by_quantity": true}'))),
  public._mark(:mari, 'x', :'ws', :'loc', 1, 4, public._son('2'), '2 hours')) as pon \gset
update servicio.supply set quantity_since = now() - interval '20 days' where workspace_id = :'ws';

-- ---- 1. the wall and the switch --------------------------------------------------------
select concat_ws(' ', :'pon', public._buy(:mari, 'x', :'ws', :'loc', 1, jsonb_build_array(public._ln(1, 1, 'Masa'))), public._all(:mari, 'nada', :'ws'), public._sup1(:mari, 'x', :'ws', gen_random_uuid(), 'La Paloma')) as t11 \gset
select public.chk('1.1 off, nothing is kept, and it is read as not offered', :'t11' = 'ok ok TD024 ok TD024' and public._body('nada') ->> 'offered' = 'false' and public._body('nada') -> 'purchases' = '[]'
  and not exists (select 1 from servicio.supply_purchase), :'t11' || public._body('nada')::text);
update servicio.feature_switch set is_on = true where name = 'compras';
select concat_ws(' ', public._buy(:tere, 'x', :'ws', :'loc', 1, jsonb_build_array(public._ln(1, 1, 'Masa'))), public._buy(:cook, 'x', :'ws', :'loc2', 1, jsonb_build_array(public._ln(1, 1, 'Masa'))),
  public._buy(:tere, 'x', :'casa', :'loc', 1, jsonb_build_array(public._ln(1, null, 'Masa'))), public._buy(:tendera, 'x', :'ws_t', :'loc', 1, jsonb_build_array(public._ln(1, null, 'Masa'))),
  public._all(:tere, 'x', :'ws'), public._undo(:tere, 'x', :'ws', 1), public._sup1(:tere, 'x', :'ws', gen_random_uuid(), 'X')) as t12 \gset
select public.chk('1.2 another kitchen nothing, nor a place where she does not work, nor a shop', :'t12' = '42501 42501 42501 TD013 42501 42501 42501', :'t12');
select public.chk('1.3 no client role reads the two tables nor runs what decides; who has not signed in runs none of the four',
  not exists (select 1 from (values ('anon'), ('authenticated')) r (r), (values ('supply_purchase'), ('supply_purchase_line')) t (t) where has_table_privilege(r, 'servicio.' || t, 'select, insert, update, delete'))
  and (select count(*) from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname in ('purchase_is_hers', 'purchase_total', 'purchase_answer', 'purchase_money', 'purchase_is_kept') and not has_function_privilege('authenticated', p.oid, 'execute')) = 5
  and (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('kitchen_purchases', 'save_purchase', 'cancel_purchase', 'save_supplier') and not has_function_privilege('anon', p.oid, 'execute')) = 4);

-- ---- 2. one purchase -------------------------------------------------------------------
\set compra1 'jsonb_build_array(public._ln(1, 4, ''Queso'', \'{"quantity": "500", "unit": "g", "paid": "80.50"}\'), public._ln(2, 3, ''Refresco'', \'{"quantity": "48", "unit": "pza", "packs": 2, "paid": "300"}\'), public._ln(3, null, ''Bolsas'', \'{"paid": "19.50"}\'))'
select concat_ws(' ', public._buy(:mari, 'uno', :'ws', :'loc', 1, :compra1, '{"supplier": "La Paloma"}', '1 hour'), public._buy(:mari, 'otra', :'ws', :'loc', 1, :compra1, jsonb_build_object('supplier', 'La Paloma', 'sent', now() + interval '9 minutes'), '1 hour'),
  public._buy(:mari, 'x', :'ws', :'loc', 1, :compra1, '{"supplier": "Otra"}', '1 hour')) as t21 \gset
select public.chk('2.1 one with all of it: what its lines add up to; sent twice it is one; another with its id is refused', :'t21' = 'ok ok 22023' and public._body('uno') = public._body('otra') and public._pesos(public._body('uno')) = '400.00 80.50 -'
  and public._body('uno') ->> 'supplier' = 'La Paloma' and (public._body('uno') ->> 'at')::timestamptz = now() - interval '1 hour' and public._body('uno') #>> '{lines,0,quantity}' = '500' and public._body('uno') #>> '{lines,1,packs}' = '2'
  and (select count(*) from servicio.supply_purchase) = 1, :'t21' || public._body('uno')::text);
select concat_ws(' ', public._buy(:mari, 'poco', :'ws', :'loc', 2, jsonb_build_array(public._ln(4, 2, 'Servilletas'))), public._buy(:mari, 'parte', :'ws', :'loc', 3, jsonb_build_array(public._ln(5, null, 'Hielo', '{"paid": "30"}'), public._ln(6, null, 'Limón'))),
  public._buy(:mari, 'suma', :'ws', :'loc', 4, jsonb_build_array(public._ln(7, null, 'Hielo', '{"paid": "30"}'), public._ln(8, null, 'Limón')), '{"total": "75", "tax_shown": "4.14"}')) as t22 \gset
select public.chk('2.2 ⚠️ nothing she may not know is asked, and a whole with a part missing is not made up', :'t22' = 'ok ok ok' and public._pesos(public._body('poco')) = '- - -' and public._body('poco') -> 'supplier' = 'null'
  and public._pesos(public._body('parte')) = '- 30.00 -' and public._pesos(public._body('suma')) = '75.00 30.00 4.14', concat_ws(' | ', :'t22', public._pesos(public._body('poco')), public._pesos(public._body('parte')), public._pesos(public._body('suma'))));
create function public._mal(p_line jsonb, p_more jsonb default '{}')
returns text language sql as $$
  select public._buy('0141aaaa-0000-4000-8000-000000000001', 'x', w.id, (select l.id from public.location l where l.workspace_id = w.id and l.name not like 'Sucursal%'), 90, jsonb_build_array(public._ln(90, null, 'Algo') || p_line), p_more)
    from public.workspace w where w.display_name = 'Restaurante 0141'
$$;
select concat_ws(' ', public._mal('{"quantity": "2"}'), public._mal('{"quantity": "0", "unit": "kg"}'), public._mal('{"packs": 2}'), public._mal('{"paid": 20}'), public._mal('{"paid": "-1"}'), public._mal('{"paid": "50"}', '{"total": "40"}'),
  public._mal('{"paid": "50"}', '{"tax_shown": "60"}'), public._mal('{"phone": "x"}'), public._mal('{}', '{"supplier": "Don Beto 5512345678"}'), public._mal('{}', '{"sent": null}'), public._mal('{}', '{"lines": []}'),
  public._mal(jsonb_build_object('supply_id', public._id('s', 9)))) as t23 \gset
select public.chk('2.3 half a quantity, an amount that is no text, a whole under its parts, more tax than price, an unknown key, a phone: refused, and nothing of it stays',
  :'t23' = '22023 22023 22023 22023 22023 22023 22023 22023 22023 22023 22023 42501' and not exists (select 1 from servicio.supply_purchase where id = public._id('b', 90)) and not exists (select 1 from public.provider where name like 'Don Beto%'), :'t23');

-- ---- 3. what comes in ------------------------------------------------------------------
select public._read(:mari, 'hay', :'ws') \g /dev/null
select public.chk('3.1 what is counted goes up by what was bought; what is not is said to be there', public._now('hay', 4, :'loc') like 'hay 2.5 %' and public._now('hay', 2, :'loc') like 'hay %' and public._now('hay', 1, :'loc') like '- %' and public._now('hay', 4, :'loc2') like '- %',
  concat_ws(' | ', public._now('hay', 4, :'loc'), public._now('hay', 2, :'loc'), public._now('hay', 3, :'loc')));
select concat_ws(' ', public._buy(:mari, 'x', :'ws', :'loc', 5, jsonb_build_array(public._ln(9, 4, 'Queso', '{"quantity": "3", "unit": "pza", "paid": "90"}'))), public._read(:mari, 'hay2', :'ws')) as t32 \gset
select public.chk('3.2 ⚠️ measured otherwise than it is counted, the purchase stands and moves no quantity', :'t32' = 'ok ok' and public._now('hay2', 4, :'loc') = public._now('hay', 4, :'loc'), :'t32' || public._now('hay2', 4, :'loc'));

select concat_ws(' ', public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(5, 'Pollo', '{"unit": "kg", "by_quantity": true}'))), public._mark(:mari, 'x', :'ws', :'loc', 3, 5, public._son('0'), '2 hours')) as p3 \gset
update servicio.supply set quantity_since = now() - interval '20 days' where id = public._id('s', 5);
select concat_ws(' ', :'p3', public._read(:mari, 'antes', :'ws'), public._buy(:mari, 'x', :'ws', :'loc', 20, jsonb_build_array(public._ln(20, 5, 'Pollo')), '{}', '1 hour'), public._read(:mari, 'luego', :'ws')) as t33 \gset
select public.chk('3.3 ⚠️ gone, and bought without saying how much: there is again, and it wants a count', :'t33' = 'ok ok ok ok ok' and public._now('antes', 5, :'loc') like 'no_hay 0 %' and public._now('luego', 5, :'loc') like 'hay - - true%'
  and public._body('luego') ->> 'buys' = 'true', :'t33' || public._now('luego', 5, :'loc'));

-- ---- 4. who is told the amounts --------------------------------------------------------
select concat_ws(' ', public._buy(:cook, 'suya', :'ws', :'loc', 6, jsonb_build_array(public._ln(10, 1, 'Masa', '{"quantity": "10", "unit": "kg", "paid": "150"}'))), public._all(:cook, 'cook', :'ws'), public._all(:mari, 'mari', :'ws'), public._all(:otro, 'otro', :'ws')) as t41 \gset
select public.chk('4.1 ⚠️ a helper reads what was bought and not for how much, but for her own that day; elsewhere she reads none', :'t41' = 'ok ok ok ok' and public._pesos(public._one('cook', 6)) = '150.00 150.00 -' and public._pesos(public._one('cook', 1)) = 'x x x'
  and public._one('cook', 1) #>> '{lines,0,name}' = 'Queso' and public._body('cook') ->> 'amounts' = 'false' and public._pesos(public._one('mari', 6)) = '150.00 150.00 -' and public._body('otro') -> 'purchases' = '[]',
  concat_ws(' | ', :'t41', public._pesos(public._one('cook', 6)), public._pesos(public._one('cook', 1)), public._pesos(public._one('mari', 6))));
alter table servicio.supply_purchase disable trigger user;
update servicio.supply_purchase set created_at = now() - interval '26 hours' where id = public._id('b', 6);
alter table servicio.supply_purchase enable trigger user;
select concat_ws(' ', public._all(:cook, 'cook2', :'ws'), public._undo(:cook, 'x', :'ws', 6), public._undo(:cook, 'x', :'ws', 1)) as t42 \gset
select public.chk('4.2 the day after she no longer does, nor takes it back', :'t42' = 'ok 42501 42501' and public._pesos(public._one('cook2', 6)) = 'x x x' and public._one('cook2', 6) ->> 'may_cancel' = 'false', :'t42');
update public.workspace_member set role = 'manager' where workspace_id = :'ws' and user_id = :otro;
select public._all(:otro, 'jefa', :'ws') \g /dev/null
update servicio.feature_switch set is_on = true where name = 'equipo';
select public._all(:otro, 'jefa2', :'ws') \g /dev/null
select public._as(:mari, 'x', format('select public.set_manager_rules(%L, %L)', :'ws', '{"numeros": true}')) as regla \gset
select public._all(:otro, 'jefa3', :'ws') \g /dev/null
select public.chk('4.3 ⚠️ a manager reads the amounts only if the owner lets her see the numbers', :'regla' = 'ok' and public._body('jefa') ->> 'amounts' = 'false' and public._pesos(public._one('jefa', 1)) = 'x x x' and public._pesos(public._one('jefa2', 1)) = 'x x x'
  and public._one('jefa', 1) ->> 'may_cancel' = 'true' and public._pesos(public._one('jefa3', 1)) = '400.00 80.50 -', concat_ws(' | ', :'regla', public._pesos(public._one('jefa', 1)), public._pesos(public._one('jefa2', 1)), public._pesos(public._one('jefa3', 1))));
-- Two people with a PIN on Cook's login: one buys, the other is at the till.
insert into servicio.person (workspace_id, id, name, level, posts) values (:'ws', public._id('p', 1), 'Compradora', 'staff', '{compras}'), (:'ws', public._id('p', 2), 'Cajera', 'staff', '{caja}');
insert into servicio.person_pin (workspace_id, person_id, hash, set_by)
select :'ws', public._id('p', n), extensions.crypt(servicio.person_pin_mixed('100' || n), extensions.gen_salt('bf', 4)), gen_random_uuid() from generate_series(1, 2) n;
create function public._entra(p_who uuid, p_ws uuid, p_n integer) returns text language sql as $$
  select public._as(p_who, 'x', format('select public.open_turn(%L, %L::jsonb)', p_ws, jsonb_build_object('id', public._id('t', p_n), 'person_id', public._id('p', p_n), 'pin', '100' || p_n)))
$$;
select concat_ws(' ', public._entra(:cook, :'ws', 1), public._entra(:cook, :'ws', 2), public._buy(:cook, 'x', :'ws', :'loc', 7, jsonb_build_array(public._ln(11, 1, 'Masa', '{"paid": "60"}')), '{}', '0', public._id('t', 1)),
  public._buy(:cook, 'x', :'ws', :'loc', 8, jsonb_build_array(public._ln(12, 1, 'Masa')), '{}', '0', public._id('t', 2)), public._all(:cook, 'c1', :'ws', public._id('t', 1)), public._all(:cook, 'c2', :'ws', public._id('t', 2)), public._all(:cook, 'c0', :'ws'),
  public._undo(:cook, 'x', :'ws', 7, public._id('t', 2))) as t44 \gset
select public.chk('4.4 ⚠️ on one device with several people, the amounts are of the one who wrote them and entered; her post is what buys', :'t44' = 'ok ok ok TD040 ok ok ok 42501' and public._pesos(public._one('c1', 7)) = '60.00 60.00 -'
  and public._pesos(public._one('c2', 7)) = 'x x x' and public._pesos(public._one('c0', 7)) = 'x x x' and public._one('c1', 7) ->> 'by' like 'Compradora%', concat_ws(' | ', :'t44', public._pesos(public._one('c1', 7)), public._pesos(public._one('c2', 7)), public._pesos(public._one('c0', 7)), public._one('c1', 7) ->> 'by'));
update servicio.feature_switch set is_on = false where name = 'equipo';

-- ---- 5. taken back ---------------------------------------------------------------------
select concat_ws(' ', public._undo(:mari, 'fuera', :'ws', 1), public._undo(:mari, 'fuera2', :'ws', 1), public._read(:mari, 'hay3', :'ws'), public._all(:mari, 'mari2', :'ws')) as t51 \gset
select public.chk('5.1 what came in with it goes out, once; it stays in the list, with who and when', :'t51' = 'ok ok ok ok' and public._now('hay3', 4, :'loc') like 'hay 2 %' and public._body('fuera') = public._body('fuera2')
  and public._one('mari2', 1) ->> 'cancelled_at' is not null and public._one('mari2', 1) ->> 'may_cancel' = 'false' and public._one('mari2', 1) ->> 'cancelled_by' like 'mari%', :'t51' || public._now('hay3', 4, :'loc') || (public._one('mari2', 1) - 'lines')::text);
select concat_ws(' ', public._buy(:mari, 'x', :'ws', :'loc', 9, jsonb_build_array(public._ln(13, 4, 'Queso', '{"quantity": "4", "unit": "kg"}')), '{}', '30 minutes'), public._mark(:mari, 'x', :'ws', :'loc', 2, 4, public._son('5'), '10 minutes'), public._undo(:mari, 'x', :'ws', 9), public._read(:mari, 'hay4', :'ws')) as t52 \gset
select public.chk('5.2 ⚠️ taken back after somebody counted, the count stands', :'t52' = 'ok ok ok ok' and public._now('hay4', 4, :'loc') like 'hay 5 %', :'t52' || public._now('hay4', 4, :'loc'));

-- More went out than was counted: five and a half more. Then ten come in.
select concat_ws(' ', public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(6, 'Crema', '{"unit": "kg", "by_quantity": true}'), public._sup(7, 'Popotes'), public._sup(8, 'Hielo'))), public._mark(:mari, 'x', :'ws', :'loc', 10, 6, public._son('2'), '3 hours')) as t53a \gset
update servicio.supply set quantity_since = now() - interval '20 days' where id = public._id('s', 6);
select concat_ws(' ', :'t53a', public._mark(:mari, 'x', :'ws', :'loc', 11, 6, public._son('7.5', 'kg', 'salida'), '2 hours'), public._read(:mari, 'bajo', :'ws'), public._buy(:mari, 'x', :'ws', :'loc', 30, jsonb_build_array(public._ln(30, 6, 'Crema', '{"quantity": "10", "unit": "kg"}')), '{}', '1 hour'), public._read(:mari, 'diez', :'ws')) as t53 \gset
select concat_ws(' ', public._undo(:mari, 'x', :'ws', 30), public._read(:mari, 'sin_diez', :'ws'), public._mark(:mari, 'x', :'ws', :'loc', 12, 6, public._son('3', 'kg', 'entrada'), '30 minutes'), public._read(:mari, 'tres', :'ws')) as t53b \gset
select public.chk('5.3 ⚠️ more went out than was counted, and ten bought are ten; taken back, it is short as before; what comes in by hand is all there too', :'t53' = 'ok ok ok ok ok ok' and :'t53b' = 'ok ok ok ok' and public._now('bajo', 6, :'loc') like 'no_hay 0 -5.5 true%'
  and public._now('diez', 6, :'loc') like 'hay 10 10 %' and public._now('sin_diez', 6, :'loc') like '% 0 -5.5 %' and public._now('tres', 6, :'loc') like 'hay 3 3 %'
  and not exists (select 1 from servicio.supply_mark where supply_id = public._id('s', 6) and reason is not null and reason not in ('Compra', 'Compra cancelada')),
  concat_ws(' | ', :'t53', :'t53b', public._now('diez', 6, :'loc'), public._now('sin_diez', 6, :'loc'), public._now('tres', 6, :'loc')));

-- ⚠️ With no signal: what had come in before lands after, and an older purchase is taken back.
select concat_ws(' ', public._mark(:mari, 'x', :'ws', :'loc', 15, 6, public._son('6', 'kg', 'entrada'), '150 minutes'), public._read(:mari, 'tarde', :'ws'), public._mark(:mari, 'x', :'ws', :'loc', 16, 6, public._son('1', 'kg', 'salida'), '20 minutes'),
  public._buy(:mari, 'x', :'ws', :'loc', 33, jsonb_build_array(public._ln(34, 6, 'Crema', '{"quantity": "4", "unit": "kg"}')), '{}', '170 minutes'), public._read(:mari, 'mas', :'ws'), public._undo(:mari, 'x', :'ws', 33), public._read(:mari, 'menos', :'ws')) as t53c \gset
select public.chk('5.3b ⚠️ what lands late covers what was short, and is not counted twice', :'t53c' = 'ok ok ok ok ok ok ok' and public._now('tarde', 6, :'loc') like 'hay 3.5 3.5 %' and public._now('mas', 6, :'loc') like 'hay 6.5 6.5 %' and public._now('menos', 6, :'loc') like 'hay 2.5 2.5 %',
  concat_ws(' | ', :'t53c', public._now('tarde', 6, :'loc'), public._now('mas', 6, :'loc'), public._now('menos', 6, :'loc')));

-- Bought with no amount: one that was gone, and one nobody had spoken of.
select concat_ws(' ', public._mark(:mari, 'x', :'ws', :'loc', 13, 7, public._hay('no_hay'), '2 hours'), public._buy(:mari, 'x', :'ws', :'loc', 31, jsonb_build_array(public._ln(31, 7, 'Popotes'), public._ln(32, 8, 'Hielo')), '{}', '1 hour'), public._read(:mari, 'con', :'ws'),
  public._undo(:mari, 'x', :'ws', 31), public._read(:mari, 'sin', :'ws'), public._as(:mari, 'dicho', format('select public.supply_marks(%L, %L, %L)', :'ws', public._id('s', 7), :'loc')),
  public._buy(:mari, 'x', :'ws', :'loc', 32, jsonb_build_array(public._ln(33, 7, 'Popotes')), '{}', '50 minutes'), public._mark(:mari, 'x', :'ws', :'loc', 14, 7, public._hay('poco'), '10 minutes'), public._undo(:mari, 'x', :'ws', 32), public._read(:mari, 'despues', :'ws')) as t54 \gset
select public.chk('5.4 ⚠️ taken back, what it said there was goes with it: gone again, or never said; what somebody said since stands. ⚠️ Never counted, what was said of it is read', :'t54' = 'ok ok ok ok ok ok ok ok ok ok'
  and public._now('con', 7, :'loc') like 'hay %' and public._now('con', 8, :'loc') like 'hay %' and public._now('sin', 7, :'loc') like 'no_hay %' and public._now('sin', 8, :'loc') like '- %' and public._now('despues', 7, :'loc') like 'poco %'
  and public._body('dicho') #>> '{0,reason}' = 'Compra cancelada', concat_ws(' | ', :'t54', public._now('con', 7, :'loc'), public._now('sin', 7, :'loc'), public._now('sin', 8, :'loc'), public._now('despues', 7, :'loc'), public._body('dicho')::text));

-- ---- 6. the suppliers ------------------------------------------------------------------
select id as paloma from public.provider where workspace_id = :'ws' and name = 'La Paloma' \gset
select concat_ws(' ', public._buy(:mari, 'x', :'ws', :'loc', 10, jsonb_build_array(public._ln(14, null, 'Pan')), '{"supplier": " la paloma "}'), public._buy(:mari, 'gen', :'ws', :'loc', 11, jsonb_build_array(public._ln(15, null, 'Pan')), '{"supplier": "Genérico"}'),
  public._buy(:mari, 'x', :'ws', :'loc', 12, jsonb_build_array(public._ln(16, null, 'Pan')), '{"supplier": "Don Beto"}')) as t61 \gset
select public.chk('6.1 one by its name however it is written; Wera''s own generic one is nobody, and is never listed', :'t61' = 'ok ok ok' and (select count(*) from public.provider where workspace_id = :'ws' and not is_generic) = 2 and public._body('gen') -> 'supplier' = 'null', :'t61' || public._body('gen')::text);
select concat_ws(' ', public._sup1(:cook, 'x', :'ws', :'paloma', 'X'), public._sup1(:mari, 'x', :'ws', :'paloma', 'Don Beto'), public._sup1(:mari, 'x', :'ws', :'paloma', 'Paloma 55 1234 5678'), public._sup1(:mari, 'x', :'ws', :'paloma', 'Paloma 5512345678'), public._sup1(:mari, 'lista', :'ws', :'paloma', 'Cremería Paloma', true),
  public._all(:mari, 'mari3', :'ws')) as t62 \gset
select public.chk('6.2 another name, or off the list, and what was bought from it stays; never another''s name nor a phone however it is spaced', :'t62' = '42501 TD042 22023 22023 ok ok' and jsonb_array_length(public._body('lista')) = 1 and public._one('mari3', 1) ->> 'supplier' = 'Cremería Paloma'
  and jsonb_array_length(public._body('mari3') -> 'suppliers') = 1, :'t62' || public._body('lista')::text);
select concat_ws(' ', public._buy(:mari, 'x', :'ws', :'loc', 13, jsonb_build_array(public._ln(17, null, 'Pan')), '{"supplier": "Cremería Paloma"}')) as t63 \gset
select public.chk('6.3 bought from again, it is back on the list', :'t63' = 'ok' and (select is_active from public.provider where id = :'paloma'), :'t63');

-- ---- 7. kept ---------------------------------------------------------------------------
create function public._deletes(p_sql text)
returns text language plpgsql as $$
begin
  execute p_sql;
  return 'done';
exception when others then return sqlstate; end;
$$;
select concat_ws(' ', public._deletes('delete from servicio.supply_purchase'), public._deletes('update servicio.supply_purchase set total = 1'), public._deletes('update servicio.supply_purchase set cancelled_at = null, cancelled_by = null where cancelled_at is not null'),
  public._deletes('update servicio.supply_purchase_line set paid = 1'), public._deletes('delete from servicio.supply_purchase_line')) as t71 \gset
select public.chk('7.1 not edited, not deleted, not uncancelled, even here', :'t71' = '42501 42501 42501 42501 42501', :'t71');
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0141')) as t72 \gset
select public.chk('7.2 the owner deletes her kitchen, and they go with it', :'t72' = 'ok' and not exists (select 1 from servicio.supply_purchase_line where workspace_id = :'ws'), :'t72');

select n, case when passed then 'ok' else 'FAIL' end as r, label, case when passed is not true then detail end as detail from public._verify order by n;

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 23 then
    raise exception 'expected 23 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
