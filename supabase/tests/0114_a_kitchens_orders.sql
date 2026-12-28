-- ============================================================================
-- 0114 — a kitchen's orders: taken by anybody who works there, copied from the menu,
-- numbered per place and day, and moved from tomado to entregado and back.
--
-- Section 1 the shape and who may call what. 2 off, and an order with a name and a
-- price. 3 what is copied: the menu changes and the order does not. 4 the folio, with
-- signal and without. 5 what cannot be sold now. 6 how far it is. 7 the day's list.
-- 8 who may do what. 9 what is not an order. 10 the kitchen deleted.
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

\set mari    '\'0114aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0114aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0114aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0114aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0114aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0114@example.mx', jsonb_build_object('full_name', n || ' 0114')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0114', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0114', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0114') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0114', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0114'), (:'ws', :otro, 'staff', 'Otro 0114');
-- Cook works at the first place; Otro at the second alone.
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, case when m.user_id = :cook then :'loc'::uuid else :'loc2'::uuid end, m.workspace_id
  from public.workspace_member m where m.workspace_id = :'ws' and m.user_id in (:cook, :otro);


-- ---- 1. the shape ---------------------------------------------------------------------
select public.chk('1.1 no client role holds any right on the three tables',
  (select count(*) from pg_tables where schemaname = 'servicio' and tablename like 'kitchen\_order%') >= 3
  and not exists (select 1 from information_schema.role_table_grants g
                   where g.table_schema = 'servicio' and g.table_name like 'kitchen\_order%'
                     and g.grantee in ('anon', 'authenticated', 'PUBLIC')));
select public.chk('1.2 the three functions execute for the signed-in alone, and no helper for a client',
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
     from unnest(array['public.take_order(uuid, jsonb, uuid)', 'public.kitchen_orders(uuid, date, uuid)',
                       'public.set_order_state(uuid, uuid, text, timestamptz, uuid)']::regprocedure[]) f)
  and (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'servicio' and p.proname like 'order\_%') >= 6
  and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                   where n.nspname = 'servicio' and p.proname like 'order\_%'
                     and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))));
select public.chk('1.3 no column of an order holds a phone, an address, an account or a card',
  not exists (select 1 from information_schema.columns where table_schema = 'servicio' and table_name like 'kitchen\_order%'
                and column_name ~ 'phone|tel|address|street|account|clabe|card|email'));


-- ---- 2. off, then an order with a name and a price ---------------------------------------
select public.chk('2.1 Wera''s switch is there, off', (select not is_on from servicio.feature_switch where name = 'pedidos'));
select public._take(:tere, 'off', :'casa', public._order(1)) as r_off \gset
select public._as(:tere, 'off-list', format('select public.kitchen_orders(%L)', :'casa')) as r_offl \gset
select public.chk('2.2 off, taking one is refused, nothing is kept, and the list still reads', :'r_off' = 'TD024' and :'r_offl' = 'ok'
  and public._body('off-list') -> 'offered' = 'false'::jsonb and public._body('off-list') -> 'orders' = '[]'::jsonb
  and not exists (select 1 from servicio.kitchen_order), :'r_off' || ' ' || :'r_offl');
update servicio.feature_switch set is_on = true where name = 'pedidos';
select public._take(:tere, 'uno', :'casa', public._order(1)) as r1 \gset
select public.chk('2.3 a line with a name and a price, nothing of the menu: folio 1, tomado, today in her zone, her name', :'r1' = 'ok'
  and public._body('uno') @> jsonb_build_object('folio', '1', 'state', 'tomado', 'total', '20.00', 'label', null,
        'day', to_char(now() at time zone 'America/Mexico_City', 'YYYY-MM-DD'))
  and public._body('uno') ->> 'taken_by' is not null
  and public._body('uno')::text not like '%0114aaaa%', coalesce(public._body('uno')::text, :'r1'));
select public.chk('2.4 the row signs with her login and her person, in no turn',
  (select o.by_user = :tere and p.user_id = :tere and o.by_turn is null and l.by_user = :tere and l.by_person = p.id and l.by_turn is null
     from servicio.kitchen_order o join servicio.kitchen_order_line l on l.order_id = o.id
     join servicio.person p on p.workspace_id = o.workspace_id and p.id = o.by_person where o.id = public._id('o', 1)));


-- ---- 3. what is copied -------------------------------------------------------------------
insert into servicio.menu_item (workspace_id, id, name, price) values
  (:'ws', public._id('d', 1), 'Comida corrida', 95), (:'ws', public._id('d', 2), 'Mole', null), (:'ws', public._id('d', 3), 'Flan', 30);
insert into servicio.menu_item_size (workspace_id, id, item_id, name, price) values
  (:'ws', public._id('s', 1), public._id('d', 2), 'Chico', 60), (:'ws', public._id('s', 2), public._id('d', 2), 'Grande', 85);
insert into servicio.menu_group (workspace_id, id, name) values (:'ws', public._id('g', 1), 'Elige tu guisado');
insert into servicio.menu_option (workspace_id, id, group_id, name, extra_price) values
  (:'ws', public._id('p', 1), public._id('g', 1), 'Chile relleno', 15.50), (:'ws', public._id('p', 2), public._id('g', 1), 'Tinga', 0);
insert into servicio.menu_item_group (workspace_id, item_id, group_id) values (:'ws', public._id('d', 1), public._id('g', 1));

select public._take(:cook, 'mesa', :'ws', jsonb_build_object('id', public._id('o', 10), 'channel', 'mesa', 'eat', 'aqui',
  'label', E' Mesa \n 4 ', 'note', 'Sin prisa', 'lines', jsonb_build_array(
    jsonb_build_object('id', public._id('l', 10), 'dish_id', public._id('d', 1), 'name', 'Comida corrida', 'price', '95',
      'quantity', 3, 'note', 'Sin cebolla', 'choices', jsonb_build_array(
        jsonb_build_object('option_id', public._id('p', 1), 'group', 'Elige tu guisado', 'name', 'Chile relleno', 'extra_price', '15.50'),
        jsonb_build_object('option_id', public._id('p', 1), 'group', 'Elige tu guisado', 'name', 'Chile relleno', 'extra_price', '15.50'))),
    jsonb_build_object('id', public._id('l', 101), 'dish_id', public._id('d', 2), 'size_id', public._id('s', 2),
      'name', 'Mole', 'size', 'Grande', 'price', '85.00'),
    jsonb_build_object('id', public._id('l', 102), 'name', 'Refresco', 'price', '25', 'quantity', 2))) ) as r3 \gset
select public.chk('3.1 the total: 3 × (95 + 15.50 + 15.50) + 85 + 2 × 25 = 513.00, to the cent, extras per unit',
  :'r3' = 'ok' and public._body('mesa') ->> 'total' = '513.00'
  and (select string_agg(e ->> 'total', ' ' order by n) from jsonb_array_elements(public._body('mesa') -> 'lines') with ordinality x (e, n))
      = '378.00 85.00 50.00', coalesce(public._body('mesa')::text, :'r3'));
select public.chk('3.2 the lines in order, the size and the note kept, the same option twice, the label on one line',
  public._body('mesa') #>> '{lines,0,note}' = 'Sin cebolla' and public._body('mesa') #>> '{lines,1,size}' = 'Grande'
  and jsonb_array_length(public._body('mesa') #> '{lines,0,choices}') = 2 and public._body('mesa') ->> 'label' = 'Mesa 4');
update servicio.menu_item set name = 'Menú del día', price = 120 where id = public._id('d', 1) and workspace_id = :'ws';
update servicio.menu_option set name = 'Chile en nogada', extra_price = 60 where id = public._id('p', 1) and workspace_id = :'ws';
delete from servicio.menu_item where id = public._id('d', 2) and workspace_id = :'ws';
delete from servicio.menu_option where id = public._id('p', 1) and workspace_id = :'ws';
select public._as(:cook, 'lista', format('select public.kitchen_orders(%L)', :'ws')) as r3b \gset
select public.chk('3.3 a dish renamed and dearer, another deleted, an option deleted: the order says what it said, and only the links are gone',
  :'r3b' = 'ok' and public._body('lista') #>> '{orders,0,total}' = '513.00'
  and public._body('lista') #>> '{orders,0,lines,0,name}' = 'Comida corrida'
  and public._body('lista') #>> '{orders,0,lines,0,dish_id}' = public._id('d', 1)::text
  and public._body('lista') #>> '{orders,0,lines,0,choices,0,name}' = 'Chile relleno'
  and public._body('lista') #> '{orders,0,lines,0,choices,0,option_id}' = 'null'::jsonb
  and public._body('lista') #>> '{orders,0,lines,1,size}' = 'Grande'
  and public._body('lista') #> '{orders,0,lines,1,dish_id}' = 'null'::jsonb
  and public._body('lista') #> '{orders,0,lines,1,size_id}' = 'null'::jsonb, public._body('lista')::text);


-- ---- 4. the folio ------------------------------------------------------------------------
select public._take(:cook, 'f2', :'ws', public._order(11)) as r4a \gset
select public._take(:cook, 'f2b', :'ws', public._order(11, '{"label": "otra vez"}')) as r4b \gset
select public.chk('4.1 the next one is 2; sent again, it is the same order, not a third', :'r4a' = 'ok' and :'r4b' = 'ok'
  and public._body('f2') ->> 'folio' = '2' and public._body('f2b') = public._body('f2')
  and (select count(*) from servicio.kitchen_order where workspace_id = :'ws') = 2);
select public._take(:cook, 'mal', :'ws', public._order(11, '{}', jsonb_build_object('id', public._id('l', 99)))) as r4c \gset
select public._take(:cook, 'mal', :'ws', public._order(98, '{}', jsonb_build_object('id', public._id('l', 11)))) as r4d \gset
select public.chk('4.2 its id with other lines, and another''s line in a new one, are refused and never lost in silence',
  :'r4c' = '22023' and :'r4d' = '22023', :'r4c' || ' ' || :'r4d');
select public._take(:cook, 'b1', :'ws', public._order(12, '{"folio": "B12"}')) as r4e \gset
select public._take(:cook, 'b2', :'ws', public._order(13, '{"folio": "B12"}')) as r4f \gset
select public._take(:cook, 'b3', :'ws', public._order(14, '{"folio": "B12"}')) as r4g \gset
select public._take(:cook, 'f3', :'ws', public._order(15)) as r4h \gset
select public.chk('4.3 a phone''s own folio is kept; the same one twice more is B12-2 and B12-3; and the count goes on at 3',
  public._body('b1') ->> 'folio' = 'B12' and public._body('b2') ->> 'folio' = 'B12-2'
  and public._body('b3') ->> 'folio' = 'B12-3' and public._body('f3') ->> 'folio' = '3',
  concat_ws(' ', :'r4e', :'r4f', :'r4g', :'r4h'));
select public._take(:otro, 'suc', :'ws', public._order(16, jsonb_build_object('location_id', :'loc2'))) as r4i \gset
select public._take(:cook, 'ayer', :'ws', public._order(17, jsonb_build_object('taken_at', to_char((now() - interval '1 day') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))) as r4j \gset
select public.chk('4.4 another place counts its own, and so does yesterday',
  :'r4i' = 'ok' and public._body('suc') ->> 'folio' = '1' and :'r4j' = 'ok' and public._body('ayer') ->> 'folio' = '1'
  and (public._body('ayer') ->> 'day')::date = (now() at time zone 'America/Tijuana')::date - 1, :'r4i' || ' ' || :'r4j');
select public._take(:cook, 'futuro', :'ws', public._order(18, '{"taken_at": "2099-01-01T10:00:00Z"}')) as r4k \gset
select public._take(:cook, 'viejo', :'ws', public._order(19, '{"taken_at": "2020-01-01T10:00:00Z"}')) as r4l \gset
select public.chk('4.5 a phone''s clock years ahead or behind files it today',
  (public._body('futuro') ->> 'taken_at')::timestamptz = now() and (public._body('viejo') ->> 'taken_at')::timestamptz = now(),
  :'r4k' || ' ' || :'r4l');
select public.chk('4.6 the day is the place''s, not the server''s: 23:30 in Tijuana is still that day',
  (select (timestamptz '2026-12-27 07:30:00+00' at time zone timezone)::date = date '2026-12-26' from public.location where id = :'loc'));


-- ---- 5. what cannot be sold now ------------------------------------------------------------
update servicio.menu_item set out_on = (now() at time zone 'America/Tijuana')::date where workspace_id = :'ws' and id = public._id('d', 3);
\set flan 'jsonb_build_object(\'dish_id\', public._id(\'d\', 3), \'name\', \'Flan\', \'price\', \'30\')'
select public._take(:cook, 'no', :'ws', public._order(20, '{}', :flan)) as r5a \gset
select public._take(:cook, 'aun', :'ws', public._order(20, '{"even_if_out": true}', :flan)) as r5b \gset
select public._take(:cook, 'sin', :'ws', public._order(21, '{"folio": "C1"}', :flan)) as r5c \gset
select public.chk('5.1 a dish out today is refused by its code and writes nothing; taken anyway if she says so, or if it was made with no signal',
  :'r5a' = 'TD035' and :'r5b' = 'ok' and :'r5c' = 'ok' and public._body('sin') #>> '{lines,0,dish_id}' = public._id('d', 3)::text,
  concat_ws(' ', :'r5a', :'r5b', :'r5c'));
select public._take(:cook, 'no', :'ws', public._order(22, '{}', jsonb_build_object('dish_id', public._id('d', 77)))) as r5d \gset
select public._take(:cook, 'ido', :'ws', public._order(22, '{"folio": "C2"}', jsonb_build_object('dish_id', public._id('d', 77)))) as r5e \gset
select public.chk('5.2 a dish no longer on the menu: refused with signal, kept with no link without it',
  :'r5d' = 'TD035' and :'r5e' = 'ok' and public._body('ido') #> '{lines,0,dish_id}' = 'null'::jsonb, :'r5d' || ' ' || :'r5e');
insert into servicio.menu_item_size (workspace_id, id, item_id, name, price, out_on) values
  (:'ws', public._id('s', 5), public._id('d', 1), 'Media', 50, (now() at time zone 'America/Tijuana')::date);
select public._take(:cook, 'no', :'ws', public._order(23, '{}', jsonb_build_object('dish_id', public._id('d', 1), 'size_id', public._id('s', 5)))) as r5f \gset
update servicio.menu_option set out_on = (now() at time zone 'America/Tijuana')::date where workspace_id = :'ws' and id = public._id('p', 2);
insert into servicio.menu_option (workspace_id, id, group_id, name) values (:'ws', public._id('p', 3), public._id('g', 1), 'Rajas');
delete from servicio.menu_item_size where workspace_id = :'ws' and id = public._id('s', 5);
select public._take(:cook, 'no', :'ws', public._order(23, '{}', jsonb_build_object('dish_id', public._id('d', 1), 'choices',
  jsonb_build_array(jsonb_build_object('option_id', public._id('p', 2), 'group', 'Guisado', 'name', 'Tinga'))))) as r5g \gset
select public.chk('5.3 and so is a size out today, and an option', :'r5f' = 'TD035' and :'r5g' = 'TD035'
  and not exists (select 1 from servicio.kitchen_order where id = public._id('o', 23)), :'r5f' || ' ' || :'r5g');


-- ---- 6. how far it is ----------------------------------------------------------------------
\set hace 'now() - interval'
update servicio.kitchen_order set taken_at = now() - interval '1 hour' where workspace_id = :'ws' and id = public._id('o', 11);
select public._state(:cook, 'e1', :'ws', 11, 'preparando', :hace '50 minutes') as r6a \gset
select public._state(:cook, 'e2', :'ws', 11, 'listo', :hace '30 minutes') as r6b \gset
select public._state(:cook, 'e3', :'ws', 11, 'listo', :hace '20 minutes') as r6c \gset
select public.chk('6.1 preparando, listo; listo said twice keeps its first moment', :'r6a' = 'ok' and :'r6b' = 'ok' and :'r6c' = 'ok'
  and public._body('e1') ->> 'state' = 'preparando' and public._body('e3') ->> 'state' = 'listo'
  and (public._body('e3') ->> 'ready_at')::timestamptz = now() - interval '30 minutes');
select public._state(:cook, 'e4', :'ws', 11, 'preparando', :hace '40 minutes') as r6d \gset
select public.chk('6.2 an older tap arriving late changes nothing, and is no error', :'r6d' = 'ok' and public._body('e4') ->> 'state' = 'listo');
select public._state(:cook, 'e5', :'ws', 11, 'entregado', :hace '10 minutes') as r6e \gset
select public._state(:cook, 'e6', :'ws', 11, 'listo', :hace '5 minutes') as r6f \gset
select public.chk('6.3 delivered by mistake and back to listo, with the moment it was ready', public._body('e5') ->> 'state' = 'entregado'
  and public._body('e6') ->> 'state' = 'listo' and public._body('e6') -> 'delivered_at' = 'null'::jsonb
  and (public._body('e6') ->> 'ready_at')::timestamptz = now() - interval '30 minutes', :'r6e' || ' ' || :'r6f');
select public._state(:cook, 'e7', :'ws', 11, 'tomado') as r6g \gset
select public._state(:cook, 'e8', :'ws', 12, 'entregado', '2099-01-01Z') as r6h \gset
select public.chk('6.4 all the way back; and straight to entregado, never later than now, the skipped moments empty',
  public._body('e7') ->> 'state' = 'tomado' and public._body('e7') -> 'ready_at' = 'null'::jsonb
  and public._body('e8') ->> 'state' = 'entregado' and (public._body('e8') ->> 'delivered_at')::timestamptz = now()
  and public._body('e8') -> 'preparing_at' = 'null'::jsonb and public._body('e8') -> 'ready_at' = 'null'::jsonb, :'r6g' || ' ' || :'r6h');
select public._state(:cook, 'mal', :'ws', 11, 'cancelado') as r6i \gset
select public.chk('6.5 a state it does not know is refused', :'r6i' = '22023');


-- ---- 7. the day's list ---------------------------------------------------------------------
select public._as(:cook, 'hoy', format('select public.kitchen_orders(%L)', :'ws')) as r7a \gset
select public._state(:cook, 'x', :'ws', 17, 'entregado') as r7b \gset
select public._as(:cook, 'hoy2', format('select public.kitchen_orders(%L)', :'ws')) as r7c \gset
select public._as(:cook, 'ayer2', format('select public.kitchen_orders(%L, %L)', :'ws', (now() at time zone 'America/Tijuana')::date - 1)) as r7d \gset
select public.chk('7.1 today''s, and yesterday''s while it is open; delivered, it is only under its day',
  jsonb_array_length(public._body('hoy') -> 'orders') = jsonb_array_length(public._body('hoy2') -> 'orders') + 1
  and public._body('hoy') #>> '{orders,0,id}' = public._id('o', 17)::text
  and jsonb_array_length(public._body('ayer2') -> 'orders') = 1, concat_ws(' ', :'r7a', :'r7b', :'r7c', :'r7d'));
select public.chk('7.2 one delivered today stays in today''s', exists (select 1 from jsonb_array_elements(public._body('hoy2') -> 'orders') e
  where e ->> 'id' = public._id('o', 12)::text and e ->> 'state' = 'entregado'));


-- ---- 8. who may do what --------------------------------------------------------------------
select public.chk('8.1 who works at the second place alone does not see the first''s, and the owner sees both',
  public._as(:otro, 'otro', format('select public.kitchen_orders(%L)', :'ws')) = 'ok'
  and jsonb_array_length(public._body('otro') -> 'orders') = 1
  and public._as(:mari, 'mari', format('select public.kitchen_orders(%L)', :'ws')) = 'ok'
  and jsonb_array_length(public._body('mari') -> 'orders') = jsonb_array_length(public._body('hoy2') -> 'orders') + 1);
select public.chk('8.2 nor takes one there, nor moves one of theirs, nor reads it by sending its id again',
  public._take(:otro, 'no', :'ws', public._order(30, jsonb_build_object('location_id', :'loc'))) = '42501'
  and public._state(:otro, 'no', :'ws', 11, 'listo') = '42501'
  and public._take(:otro, 'no', :'ws', public._order(11)) = '42501');
select public.chk('8.3 another kitchen''s owner neither reads, takes nor moves, and naming hers as the place does not help',
  public._as(:tere, 'no', format('select public.kitchen_orders(%L)', :'ws')) = '42501'
  and public._take(:tere, 'no', :'ws', public._order(31)) = '42501'
  and public._take(:tere, 'no', :'casa', public._order(31, jsonb_build_object('location_id', :'loc'))) = '42501'
  and public._state(:tere, 'no', :'ws', 11, 'listo') = '42501' and public._state(:tere, 'no', :'casa', 11, 'listo') = '42501');
select public._take(:tere, 'dos', :'casa', public._order(11)) as r8d \gset
select public.chk('8.4 the same id at two kitchens is two orders',
  :'r8d' = 'ok' and (select count(*) from servicio.kitchen_order where id = public._id('o', 11)) = 2);
select public.chk('8.5 another kitchen''s dish leaves no link', public._take(:tere, 'ajeno', :'casa',
    public._order(32, '{"even_if_out": true}', jsonb_build_object('dish_id', public._id('d', 1)))) = 'ok'
  and public._body('ajeno') #> '{lines,0,dish_id}' = 'null'::jsonb);
select public.chk('8.6 a shop takes none', public._take(:tendera, 'no', :'ws_t', public._order(33)) = 'TD013');
update servicio.feature_switch set is_on = false where name = 'pedidos';
select public.chk('8.7 switched off afterwards: one already taken is moved, and its repeated send is answered',
  public._state(:cook, 'x', :'ws', 15, 'listo') = 'ok' and public._take(:cook, 'x', :'ws', public._order(15)) = 'ok'
  and public._take(:cook, 'x', :'ws', public._order(34)) = 'TD024');
update servicio.feature_switch set is_on = true where name = 'pedidos';

-- Her own choice, among the ones of `0081`.
-- ⚠️ The stand-in webhook never leaves this transaction (`0081`'s suite).
\set url   '''http://127.0.0.1:9/discord-0081'''
delete from vault.secrets where name = 'discord_avisos_webhook';
select vault.create_secret(:url, 'discord_avisos_webhook', 'stand-in, 0114 suite') is not null as made \gset
update servicio.feature_switch set is_on = false where name = 'pedidos';
select public._as(:tere, 'sin-oferta', format('select public.set_kitchen_features(%L, %L)', :'casa', '{"pedidos": "on"}')) as r8h \gset
select public._as(:tere, 'quiere', format('select public.set_kitchen_features(%L, %L)', :'casa', '{"pedidos": "interesada"}')) as r8i \gset
select public.chk('8.8 not offered while Wera has it off: on is refused, Me interesa is taken and tells us which',
  :'r8h' = 'TD024' and :'r8i' = 'ok' and not public._body('quiere') -> 'available' @> '["pedidos"]'
  and exists (select 1 from net.http_request_queue where convert_from(body, 'UTF8') like '%Una cocina quiere: Pedidos.%'), :'r8h' || ' ' || :'r8i');
update servicio.feature_switch set is_on = true where name = 'pedidos';
select public._as(:tere, 'elige', format('select public.set_kitchen_features(%L, %L)', :'casa', '{"pedidos": "on"}')) as r8j \gset
select public._as(:tere, 'apaga', format('select public.set_kitchen_features(%L, %L)', :'casa', '{"pedidos": "off", "menu": "off"}')) as r8k \gset
select public._as(:tere, 'pasados', format('select public.kitchen_orders(%L)', :'casa')) as r8l \gset
select public.chk('8.9 offered, she turns it on, and it is the last of the list; off again, her orders are all still read',
  :'r8j' = 'ok' and public._body('elige') -> 'available' ->> -1 = 'pedidos' and public._body('elige') #>> '{features,0,state}' = 'on'
  and :'r8k' = 'ok' and public._body('apaga') #>> '{features,-1,feature}' = 'pedidos' and public._body('apaga') #>> '{features,-1,state}' = 'off'
  and jsonb_array_length(public._body('pasados') -> 'orders') = (select count(*) from servicio.kitchen_order where workspace_id = :'casa'),
  concat_ws(' ', :'r8j', :'r8k', :'r8l'));


-- ---- 9. what is not an order -----------------------------------------------------------------
create table public._mal (label text, more jsonb, line jsonb);
insert into public._mal values
  ('no lines',          '{"lines": []}', '{}'),
  ('an unknown key',    '{"telefono": "55"}', '{}'),
  ('a line''s unknown', '{}', '{"precio": "20"}'),
  ('no channel',        '{"channel": null}', '{}'),
  ('another channel',   '{"channel": "wera"}', '{}'),
  ('another way',       '{"eat": "parado"}', '{}'),
  ('a number folio',    '{"folio": "12"}', '{}'),
  ('a small letter',    '{"folio": "b12"}', '{}'),
  ('a moment, no zone', '{"due_at": "2026-12-27T10:00:00"}', '{}'),
  ('no such moment',    '{"due_at": "2026-13-45T10:00:00Z"}', '{}'),
  ('no name',           '{}', '{"name": " "}'),
  ('no price',          '{}', '{"price": null}'),
  ('a float',           '{}', '{"price": 20.5}'),
  ('negative',          '{}', '{"price": "-1"}'),
  ('none of it',        '{}', '{"quantity": 0}'),
  ('half of one',       '{}', '{"quantity": 0.5}'),
  ('a choice, no name', '{}', '{"choices": [{"group": "Salsa"}]}'),
  ('even if, in words', '{"even_if_out": "si"}', '{}');
select coalesce(string_agg(label || ' ' || got, ', ') filter (where got <> '22023'), '') as mal, count(*) as mal_n
  from (select label, public._take(:cook, 'mal', :'ws', public._order(90, more, line)) as got from public._mal) x \gset
select public.chk('9.1 eighteen that are not an order are refused by the code the phone reads, and none leaves a row',
  :'mal' = '' and :mal_n = 18 and not exists (select 1 from servicio.kitchen_order where id = public._id('o', 90)), :'mal');

select public._take(:cook, 'dicho', :'casa', public._order(40)) as r3c \gset
select public._take(:mari, 'dicho', :'ws', public._order(41, jsonb_build_object('location_id', :'loc2'),
  jsonb_build_object('dish_id', public._id('d', 1), 'name', 'Comida corrida', 'price', '95'))) as r3d \gset
select public.chk('9.2 the name and the price kept are the ones sent, what the person was told, not today''s menu''s',
  :'r3c' = '42501' and :'r3d' = 'ok' and public._body('dicho') #>> '{lines,0,name}' = 'Comida corrida' and public._body('dicho') ->> 'total' = '95.00',
  :'r3c' || ' ' || :'r3d');


-- ---- 10. the kitchen deleted -------------------------------------------------------------------
select public._as(:mari, 'del', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0114')) as r10 \gset
select public.chk('10.1 deleting her kitchen takes its orders with it, and no other''s', :'r10' = 'ok'
  and not exists (select 1 from servicio.kitchen_order where workspace_id = :'ws')
  and not exists (select 1 from servicio.kitchen_order_line where workspace_id = :'ws')
  and not exists (select 1 from servicio.kitchen_order_choice where workspace_id = :'ws')
  and exists (select 1 from servicio.kitchen_order where workspace_id = :'casa'), :'r10');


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
  if (select count(*) from public._verify) <> 38 then
    raise exception 'expected 38 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
