-- ============================================================================
-- 0131 — a kitchen's supplies: what there is, and counting it.
--
-- 1 the wall and the switch. 2 the list. 3 hay, poco, no hay. 4 by quantity. 5 two phones and their clocks. 6 kept.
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
\set mari    '\'0131aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0131aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0131aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0131aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0131aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0131@example.mx', jsonb_build_object('full_name', n || ' 0131')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0131', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0131', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0131') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0131', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0131'), (:'ws', :otro, 'staff', 'Otro 0131');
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

-- ---- 1. the wall and the switch --------------------------------------------------------
select concat_ws(' ', public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(1, 'Masa'))), public._read(:cook, 'nada', :'ws')) as t11 \gset
select public.chk('1.1 off, nothing is saved, and it is read as not offered', :'t11' = 'TD024 ok' and public._body('nada') = '{"offered": false, "changes": false, "buys": false, "supplies": []}', :'t11' || public._body('nada')::text);
update servicio.feature_switch set is_on = true where name = 'insumos';
select concat_ws(' ', public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(1, 'Masa'), public._sup(2, 'Servilletas'))), public._save(:cook, 'x', :'ws', '[]'), public._save(:tere, 'x', :'ws', '[]'), public._save(:tendera, 'x', :'ws_t', '[]'),
  public._read(:tere, 'x', :'ws'), public._mark(:tere, 'x', :'ws', :'loc', 90, 1, public._hay('hay')), public._mark(:cook, 'x', :'ws', :'loc2', 91, 1, public._hay('hay')),
  public._mark(:tere, 'x', :'casa', :'loc', 92, 1, public._hay('hay')), public._mark(:mari, 'x', :'ws', :'loc', 93, 9, public._hay('hay'))) as t12 \gset
select public.chk('1.2 whoever runs the kitchen writes its list; another kitchen nothing, nor a shop; and each marks where she works', :'t12' = 'ok 42501 42501 TD013 42501 42501 42501 42501 42501', :'t12');
select concat_ws(' ', public._as(:mari, 'x', format('select public.set_kitchen_features(%L, %L::jsonb)', :'ws', '{"insumos": "on"}')), public._as(:mari, 'usa', format('select public.my_kitchen_features(%L)', :'ws'))) as t13 \gset
select public.chk('1.3 a kitchen chooses it as it does the others', :'t13' = 'ok ok' and public._body('usa') -> 'available' ? 'insumos' and public._body('usa') #>> '{features,0,feature}' = 'insumos', public._body('usa')::text);

-- ---- 2. the list -----------------------------------------------------------------------
select concat_ws(' ', public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(3, ' masa '))), public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(1, 'Masa', '{"away": true}'), public._sup(3, 'MASA'))),
  public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(1, 'Masa'))), public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(3, 'MASA', '{"away": true}'), public._sup(1, 'Masa')))) as t21 \gset
select public.chk('2.1 a name is once, unless the other was put away; what is put away comes back', :'t21' = 'TD042 ok TD042 ok', :'t21');
select concat_ws(' ', public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(4, 'Queso', '{"by_quantity": true}'))), public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(4, 'Queso', '{"unit": "caja"}'))),
  public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(4, 'Queso', '{"precio": "1"}'))), public._save(:mari, 'x', :'ws', '[]', jsonb_build_array(jsonb_build_object('supply_id', public._id('s', 1), 'location_id', :'loc', 'minimum', '2')))) as t22 \gset
select public.chk('2.2 counted needs a unit, and it is one known; no key is unknown; no minimum without a unit', :'t22' = '22023 22023 22023 22023', :'t22');

-- ---- 3. hay, poco, no hay --------------------------------------------------------------
select concat_ws(' ', public._mark(:cook, 'poco', :'ws', :'loc', 1, 1, public._hay('poco')), public._read(:mari, 'dos', :'ws')) as t31 \gset
select public.chk('3.1 any member marks, at her place alone, and no number is ever answered', :'t31' = 'ok ok' and public._now('dos', 1, :'loc') = 'poco - - - -' and public._now('dos', 1, :'loc2') = '- - - - -'
  and not (public._body('dos')::text ~ 'needs_count|quantity":  *"|minimum') and public._body('poco') #>> '{places,0,by}' like 'Cook%', public._body('poco')::text);
select concat_ws(' ', public._mark(:cook, 'otra', :'ws', :'loc', 1, 1, public._hay('poco')), public._mark(:cook, 'x', :'ws', :'loc', 1, 1, public._hay('hay')), public._mark(:cook, 'x', :'ws', :'loc', 2, 1, '{"kind":"estado"}'),
  public._mark(:cook, 'x', :'ws', :'loc', 2, 1, public._son('2')), public._mark(:cook, 'x', :'ws', :'loc', 2, 1, public._hay('mucho'))) as t32 \gset
select public.chk('3.2 the same again answers the same and is written once; another with its id, or half said, is refused', :'t32' = 'ok 22023 22023 22023 22023' and (select count(*) from servicio.supply_mark) = 1, :'t32');

-- ---- 4. by quantity --------------------------------------------------------------------
select concat_ws(' ', public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(4, 'Queso', '{"unit": "kg", "by_quantity": true}')), jsonb_build_array(jsonb_build_object('supply_id', public._id('s', 4), 'location_id', :'loc', 'minimum', '1.5'))),
  public._read(:mari, 'a', :'ws')) as t41 \gset
update servicio.supply set quantity_since = now() - interval '20 days' where id = public._id('s', 4);
select concat_ws(' ', public._mark(:cook, 'b', :'ws', :'loc', 10, 4, public._son('3.250'), '3 days'), public._mark(:cook, 'c', :'ws', :'loc', 11, 4, public._son('2', 'kg', 'salida'), '2 days'), public._mark(:cook, 'd', :'ws', :'loc', 12, 4, public._son('500', 'g', 'entrada'), '1 day'),
  public._mark(:cook, 'e', :'ws', :'loc', 13, 4, public._son('4', 'kg', 'salida'), '5 hours'), public._mark(:cook, 'f', :'ws', :'loc', 14, 4, public._son('0'), '4 hours')) as t42 \gset
select public.chk('4.1 it asks for a count until there is one; then what comes in and goes out moves it, in any unit of the same', :'t41' = 'ok ok' and :'t42' = 'ok ok ok ok ok'
  and concat_ws(' | ', public._now('a', 4, :'loc'), public._now('b', 4, :'loc'), public._now('c', 4, :'loc'), public._now('d', 4, :'loc')) = '- - - true - | hay 3.25 3.25 false - | poco 1.25 1.25 false - | hay 1.75 1.75 false -',
  :'t41' || :'t42' || concat_ws(' | ', public._now('a', 4, :'loc'), public._now('b', 4, :'loc'), public._now('c', 4, :'loc'), public._now('d', 4, :'loc')));
select public.chk('4.2 ⚠️ below nothing it reads 0, says what it came to and wants a count; counted at 0, it does not', concat_ws(' | ', public._now('e', 4, :'loc'), public._now('f', 4, :'loc')) = 'no_hay 0 -2.25 true - | no_hay 0 0 false -',
  concat_ws(' | ', public._now('e', 4, :'loc'), public._now('f', 4, :'loc')));
select concat_ws(' ', public._mark(:cook, 'x', :'ws', :'loc', 15, 4, public._son('2'), '3 hours'), public._mark(:cook, 'g', :'ws', :'loc', 16, 4, public._hay('no_hay'), '2 hours'), public._mark(:cook, 'x', :'ws', :'loc', 17, 4, public._son('2', 'l')), public._mark(:cook, 'x', :'ws', :'loc', 17, 4, public._son('-2')),
  public._mark(:cook, 'x', :'ws', :'loc', 17, 4, public._son('0', 'kg', 'entrada'))) as t43 \gset
select public.chk('4.3 no hay said after a count is newer than it: that is what there is, and it wants a count; litres of cheese are refused', :'t43' = 'ok ok 22023 22023 22023' and public._now('g', 4, :'loc') = 'no_hay - - true 2', :'t43' || ' ' || public._now('g', 4, :'loc'));
select concat_ws(' ', public._mark(:cook, 'x', :'ws', :'loc', 18, 4, public._son('5'), '1 hour'), public._save(:mari, 'apagada', :'ws', jsonb_build_array(public._sup(4, 'Queso', '{"unit": "kg"}'))), public._save(:mari, 'otra vez', :'ws', jsonb_build_array(public._sup(4, 'Queso', '{"unit": "kg", "by_quantity": true}'))),
  public._mark(:cook, 'contado', :'ws', :'loc', 19, 4, public._son('4'))) as t44 \gset
select public.chk('4.4 ⚠️ turned off, what there was is still said, with no number; turned on again it wants a count and says what there was', :'t44' = 'ok ok ok ok'
  and concat_ws(' | ', public._now('apagada', 4, :'loc'), public._now('otra vez', 4, :'loc'), public._now('contado', 4, :'loc')) = 'hay - - - - | hay - - true 5 | hay 4 4 false -',
  :'t44' || concat_ws(' | ', public._now('apagada', 4, :'loc'), public._now('otra vez', 4, :'loc'), public._now('contado', 4, :'loc')));
select concat_ws(' ', public._save(:mari, 'gramos', :'ws', jsonb_build_array(public._sup(4, 'Queso', '{"unit": "g", "by_quantity": true}'))), public._save(:mari, 'piezas', :'ws', jsonb_build_array(public._sup(4, 'Queso', '{"unit": "pza", "by_quantity": true}')))) as t45 \gset
select public.chk('4.5 from kilos to grams it is the same cheese; to pieces, nothing it had is said in pieces, nor its minimum', :'t45' = 'ok ok' and public._now('gramos', 4, :'loc') = 'hay 4000 4000 false -' and public._now('piezas', 4, :'loc') = 'hay - - true -'
  and not exists (select 1 from servicio.supply_minimum), public._now('gramos', 4, :'loc') || ' | ' || public._now('piezas', 4, :'loc'));

-- ---- 5. two phones and their clocks ----------------------------------------------------
-- Both count the oil with no signal: Cook at 7 kg five hours ago, Mari at 6 one hour ago. Mari's arrives first.
select public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(5, 'Aceite', '{"unit": "l", "by_quantity": true}'), public._sup(6, 'Sal', '{"unit": "kg", "by_quantity": true}'), public._sup(7, 'Arroz', '{"unit": "kg", "by_quantity": true}'))) as t50 \gset
update servicio.supply set quantity_since = now() - interval '60 days' where id in (public._id('s', 5), public._id('s', 6), public._id('s', 7));
select concat_ws(' ', public._mark(:mari, 'x', :'ws', :'loc', 20, 5, public._son('6', 'l'), '1 hour'), public._mark(:cook, 'cocina', :'ws', :'loc', 21, 5, public._son('7', 'l'), '5 hours')) as t51 \gset
select public.chk('5.1 ⚠️ of two that counted the same with no signal, the last to count decides, whichever arrives first', :'t51' = 'ok ok' and public._now('cocina', 5, :'loc') = 'hay 6 6 false -', public._now('cocina', 5, :'loc'));
-- The same, and Cook's phone is a day ahead; then Mari's a year behind.
select concat_ws(' ', public._mark(:mari, 'x', :'ws', :'loc', 22, 6, public._son('6'), '1 hour'), public._mark(:cook, 'adelantado', :'ws', :'loc', 23, 6, public._son('7'), '5 hours', '1 day'),
  public._mark(:cook, 'x', :'ws', :'loc', 24, 7, public._son('7'), '5 hours'), public._mark(:mari, 'atrasado', :'ws', :'loc', 25, 7, public._son('6'), '1 hour', '-1 year')) as t52 \gset
select public.chk('5.2 ⚠️ and so with a phone a day ahead, or a year behind', :'t52' = 'ok ok ok ok' and public._now('adelantado', 6, :'loc') = 'hay 6 6 false -' and public._now('atrasado', 7, :'loc') = 'hay 6 6 false -'
  and (select bool_and(marked_at = now() - interval '5 hours') from servicio.supply_mark where id in (public._id('m', 21), public._id('m', 23), public._id('m', 24))), public._now('adelantado', 6, :'loc') || ' | ' || public._now('atrasado', 7, :'loc'));
select concat_ws(' ', public._mark(:cook, 'x', :'ws', :'loc', 26, 7, public._son('5'), '-3 days'), public._mark(:cook, 'x', :'ws', :'loc', 27, 7, public._son('5'), '400 days'), public._mark(:cook, 'x', :'ws', :'loc', 28, 7, public._son('5') || '{"sent": null}')) as t53 \gset
select public.chk('5.3 a clock put right between the tap and the sending: never later than now, nor older than a month; half a clock is refused',
  :'t53' = 'ok ok 22023' and (select array_agg(now() - marked_at order by id) from servicio.supply_mark where id in (public._id('m', 26), public._id('m', 27))) = array['0'::interval, '30 days'::interval], :'t53');
-- What went out between the two counts belongs to the first one, though it arrive the last.
select public._mark(:cook, 'entre', :'ws', :'loc', 29, 5, public._son('3', 'l', 'salida'), '2 hours') as t54 \gset
select public.chk('5.4 what went out before the last count does not move it, though it arrive after', :'t54' = 'ok' and public._now('entre', 5, :'loc') = 'hay 6 6 false -', public._now('entre', 5, :'loc'));

-- Cook taps hay, which takes four seconds on the road, and no hay a second later, which takes none: by the waits alone, hay is the later.
select public._save(:mari, 'x', :'ws', jsonb_build_array(public._sup(8, 'Crema', '{"unit": "l", "by_quantity": true}'))) as t55 \gset
insert into servicio.supply_mark (workspace_id, id, supply_id, location_id, kind, state, marked_at, tapped_at, by_user)
values (:'ws', public._id('m', 40), public._id('s', 8), :'loc', 'estado', 'hay', now() - interval '100 milliseconds', now() - interval '4 seconds', :cook);
select public._mark(:cook, 'corrige', :'ws', :'loc', 41, 8, public._hay('no_hay'), '3 seconds') as t56 \gset
select public.chk('5.5 ⚠️ what she tapped last is what there is, though the send before it was slow', :'t55' = 'ok' and :'t56' = 'ok' and split_part(public._now('corrige', 8, :'loc'), ' ', 1) = 'no_hay', public._now('corrige', 8, :'loc'));
select public._mark(:mari, 'otra', :'ws', :'loc', 42, 8, public._hay('poco'), '3 seconds') as t57 \gset
select public.chk('5.6 of two people it is still by when each tapped', :'t57' = 'ok' and split_part(public._now('otra', 8, :'loc'), ' ', 1) = 'no_hay', public._now('otra', 8, :'loc'));

-- ---- 6. kept ---------------------------------------------------------------------------
select concat_ws(' ', public._as(:mari, 'marcas', format('select public.supply_marks(%L, %L, %L)', :'ws', public._id('s', 5), :'loc')), public._as(:cook, 'x', format('select public.supply_marks(%L, %L, %L)', :'ws', public._id('s', 5), :'loc'))) as t61 \gset
select public.chk('6.1 whoever runs the kitchen reads what was said, by whom, and what each count should have come to', :'t61' = 'ok 42501' and
  (select string_agg(concat_ws(' ', e ->> 'kind', e ->> 'quantity', e ->> 'unit', coalesce(e ->> 'expected', '-'), split_part(e ->> 'by', ' ', 1)), ' | ' order by n) from jsonb_array_elements(public._body('marcas')) with ordinality u (e, n))
    = 'conteo 6 l 4 mari | salida 3 l - Cook | conteo 7 l - Cook', public._body('marcas')::text);
do $$ begin
  begin update servicio.supply_mark set quantity = 1 where kind = 'conteo'; insert into public._answer values ('edita', '"si"'); exception when others then insert into public._answer values ('edita', to_jsonb(sqlstate)); end;
  begin delete from servicio.supply_mark; insert into public._answer values ('borra', '"si"'); exception when others then insert into public._answer values ('borra', to_jsonb(sqlstate)); end;
end; $$;
select public.chk('6.2 nothing said is edited nor deleted', public._body('edita') = '"42501"' and public._body('borra') = '"42501"', public._body('edita')::text || public._body('borra')::text);
select coalesce(string_agg(c.table_name, ' ' order by c.table_name), '') as t65 from information_schema.columns c
 where c.table_schema = 'servicio' and c.column_name = 'by_person' and not exists (select 1 from servicio.signatures() s where s.signed = c.table_name and s.slot = 'by') \gset
select public.chk('6.5 ⚠️ every table somebody signs is among the signatures, so her turn completes it when it arrives', :'t65' = '', :'t65');
update servicio.feature_switch set is_on = false where name = 'insumos';
select concat_ws(' ', public._mark(:cook, 'x', :'ws', :'loc', 30, 5, public._son('5', 'l')), public._save(:mari, 'x', :'ws', '[]')) as t63 \gset
select public.chk('6.3 switched off, what was tapped before is still kept; the list is not changed', :'t63' = 'ok TD024', :'t63');
delete from vault.secrets where name = 'discord_avisos_webhook';
select public._as(:mari, 'x', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0131')) as t64 \gset
select public.chk('6.4 a business deleted takes them with it', :'t64' = 'ok' and not exists (select 1 from servicio.supply) and not exists (select 1 from servicio.supply_mark));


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
  if (select count(*) from public._verify) <> 23 then
    raise exception 'expected 23 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
