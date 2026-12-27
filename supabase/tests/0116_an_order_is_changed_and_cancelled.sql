-- ============================================================================
-- 0116 — an order changed and cancelled, and nothing of it erased.
--
-- Section 1 the wall: nothing deletes one. 2 a round. 3 a line cancelled, a line changed.
-- 4 sent twice, and two phones at once. 5 the whole order cancelled. 6 who, and what is
-- not a change. 7 the kitchen deleted.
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

\set mari    '\'0116aaaa-0000-4000-8000-000000000001\''
\set cook    '\'0116aaaa-0000-4000-8000-000000000002\''
\set otro    '\'0116aaaa-0000-4000-8000-000000000003\''
\set tere    '\'0116aaaa-0000-4000-8000-000000000004\''
\set tendera '\'0116aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0116@example.mx', jsonb_build_object('full_name', n || ' 0116')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:tendera, 'tendera')) x (u, n);

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0116', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Desde casa 0116', p_kind => 'cocina') as casa \gset
select public._es(:tendera);
select onboard_workspace(p_display_name => 'Abarrotes 0116') as ws_t \gset
reset role;
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.location (workspace_id, name, timezone) values (:'ws', 'Sucursal 0116', 'America/Tijuana') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0116'), (:'ws', :otro, 'staff', 'Otro 0116');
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


-- ---- 1. nothing deletes one ---------------------------------------------------------------
select public._take(:cook, 'a', :'ws', public._order(1, '{}', '{"quantity": 3, "choices": [{"group": "Salsa", "name": "Verde"}]}')) as r1 \gset
create function public._deletes(p_sql text)
returns text language plpgsql as $$
begin
  execute p_sql;
  return 'deleted';
exception when others then return sqlstate; end;
$$;
select public.chk('1.1 ⚠️ an order, a line and a choice cannot be deleted, not even by the owner of the tables', :'r1' = 'ok'
  and public._deletes('delete from servicio.kitchen_order') = '42501'
  and public._deletes('delete from servicio.kitchen_order_line') = '42501'
  and public._deletes('delete from servicio.kitchen_order_choice') = '42501'
  and (select count(*) from servicio.kitchen_order_line where workspace_id = :'ws') = 1);
select public.chk('1.2 ⚠️ no function anywhere deletes from the three, and no client role holds a right on them',
  not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname in ('public', 'servicio') and p.proname not like '\_%'
                 and p.prosrc ~* '(delete\s+from|truncate)[^;]*kitchen_order')
  and not exists (select 1 from information_schema.role_table_grants g
                   where g.table_schema = 'servicio' and g.table_name like 'kitchen\_order%'
                     and g.grantee in ('anon', 'authenticated', 'PUBLIC')));
select public.chk('1.3 the two functions execute for the signed-in alone, and no helper for a client',
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
     from unnest(array['public.change_order(uuid, uuid, jsonb, uuid)', 'public.cancel_order(uuid, uuid, text, timestamptz, uuid)']::regprocedure[]) f)
  and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                   where n.nspname = 'servicio' and p.proname like 'order\_%'
                     and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))));


-- ---- 2. a round ----------------------------------------------------------------------------
select public._change(:cook, 'r2', :'ws', 1, jsonb_build_object('add', jsonb_build_array(public._line(2, '{"name": "Agua", "price": "15"}')))) as r2a \gset
select public.chk('2.1 one more thing: round 2, the total 3 × 20 + 15, and who added it', :'r2a' = 'ok'
  and public._body('r2') ->> 'total' = '75.00' and public._of('r2', 1) ->> 'round' = '1' and public._of('r2', 2) ->> 'round' = '2'
  and public._of('r2', 2) ->> 'added_by' = 'Cook 0116' and public._body('r2') ->> 'state' = 'tomado', coalesce(public._body('r2')::text, :'r2a'));
select public._state(:cook, 'x', :'ws', 1, 'listo') as r2b \gset
select public._state(:cook, 'x', :'ws', 1, 'entregado') as r2c \gset
select public._change(:cook, 'r3', :'ws', 1, jsonb_build_object('at', to_char((now() - interval '2 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'add', jsonb_build_array(public._line(3)))) as r2d \gset
select public.chk('2.2 ⚠️ a round for one already delivered, even tapped before that and arriving late: preparando again, never lost under entregado',
  :'r2d' = 'ok' and public._body('r3') ->> 'state' = 'preparando' and public._of('r3', 3) ->> 'round' = '3'
  and public._body('r3') -> 'delivered_at' = 'null'::jsonb and public._body('r3') -> 'ready_at' = 'null'::jsonb, coalesce(public._body('r3')::text, :'r2d'));
insert into servicio.menu_item (workspace_id, id, name, price, out_on) values
  (:'ws', public._id('d', 1), 'Flan', 30, (now() at time zone 'America/Tijuana')::date);
select public._change(:cook, 'no', :'ws', 1, jsonb_build_object('add', jsonb_build_array(public._line(4, jsonb_build_object('dish_id', public._id('d', 1)))))) as r2e \gset
select public._change(:cook, 'si', :'ws', 1, jsonb_build_object('even_if_out', true, 'add', jsonb_build_array(public._line(4, jsonb_build_object('dish_id', public._id('d', 1)))))) as r2f \gset
select public.chk('2.3 what is out today is refused by its code, and added if she says so', :'r2e' = 'TD035' and :'r2f' = 'ok', :'r2e' || ' ' || :'r2f');


-- ---- 3. a line cancelled, a line changed ------------------------------------------------------
select public._take(:cook, 'b', :'ws', public._order(10, '{}', '{"quantity": 3}')) as r3 \gset
select public._change(:cook, 'b2', :'ws', 10, jsonb_build_object('add', jsonb_build_array(public._line(11), public._line(12)))) as r3a \gset
select public._change(:mari, 'b3', :'ws', 10, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 11), 'reason', ' Ya no  lo quiso ')))) as r3b \gset
select public.chk('3.1 a line cancelled stays, with why, who and when, and is not charged', :'r3b' = 'ok'
  and jsonb_array_length(public._body('b3') -> 'lines') = 3 and public._body('b3') ->> 'total' = '80.00'
  and public._of('b3', 11) ->> 'cancel_reason' is not null and public._of('b3', 11) ->> 'total' = '20.00'
  and (public._of('b3', 11) ->> 'cancelled_at')::timestamptz = now()
  and public._of('b3', 11) ->> 'cancelled_by' = (select display_name from public.workspace_member where workspace_id = :'ws' and user_id = :mari)
  and public._of('b3', 11) ->> 'added_by' = 'Cook 0116', coalesce(public._body('b3')::text, :'r3b'));
select public._state(:cook, 'x', :'ws', 10, 'listo') as r3c \gset
select public._change(:cook, 'b4', :'ws', 10, jsonb_build_object('add', jsonb_build_array(public._line(13, '{"quantity": 2}')),
  'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 10), 'replaced_by', public._id('l', 13))))) as r3d \gset
select public.chk('3.2 three that become two: the first is kept, the second is in its place and its round, and listo stays listo', :'r3d' = 'ok'
  and public._body('b4') ->> 'total' = '60.00' and public._of('b4', 10) ->> 'replaced_by' = public._id('l', 13)::text
  and public._of('b4', 10) ->> 'quantity' = '3' and public._of('b4', 13) ->> 'round' = '1' and public._body('b4') ->> 'state' = 'listo',
  coalesce(public._body('b4')::text, :'r3d'));
select public._change(:cook, 'no', :'ws', 10, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 12))))) as r3e \gset
select public.chk('3.3 without a reason nor a line in its place it is refused', :'r3e' = '22023', :'r3e');


-- ---- 4. sent twice, and two phones at once -------------------------------------------------------
select public._change(:cook, 'b5', :'ws', 10, jsonb_build_object('add', jsonb_build_array(public._line(13, '{"quantity": 2}')),
  'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 10), 'replaced_by', public._id('l', 13))))) as r4a \gset
select public.chk('4.1 the same change again answers the same order', :'r4a' = 'ok' and public._body('b5') = public._body('b4'), :'r4a');
select public._change(:mari, 'no', :'ws', 10, jsonb_build_object('add', jsonb_build_array(public._line(14, '{"quantity": 5}')),
  'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 10), 'replaced_by', public._id('l', 14))))) as r4b \gset
select public._change(:mari, 'no', :'ws', 10, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 10), 'reason', 'Ya no')))) as r4c \gset
select public._change(:mari, 'no', :'ws', 10, jsonb_build_object('add', jsonb_build_array(public._line(14)),
  'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 11), 'replaced_by', public._id('l', 14))))) as r4d \gset
select public.chk('4.2 ⚠️ another phone changing the line first changed, or one cancelled, is told and adds nothing: never charged twice',
  :'r4b' = 'TD034' and :'r4c' = 'TD034' and :'r4d' = 'TD034'
  and not exists (select 1 from servicio.kitchen_order_line where id = public._id('l', 14)), concat_ws(' ', :'r4b', :'r4c', :'r4d'));
select public._change(:cook, 'b6', :'ws', 10, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 11), 'reason', 'Otra razón')))) as r4e \gset
select public.chk('4.3 a line cancelled on both: the first reason stands, and no error', :'r4e' = 'ok'
  and public._of('b6', 11) = public._of('b3', 11), :'r4e');


-- ---- 5. the whole order cancelled ------------------------------------------------------------------
select public._cancel(:cook, 'no', :'ws', 10, '  ') as r5a \gset
select public._cancel(:cook, 'c1', :'ws', 10, 'No vinieron') as r5b \gset
select public._cancel(:mari, 'c2', :'ws', 10, 'Otra') as r5c \gset
select public.chk('5.1 with its reason or not at all; it comes to 0.00, keeps every line, and cancelled again the first stands',
  :'r5a' = '22023' and :'r5b' = 'ok' and :'r5c' = 'ok' and public._body('c1') ->> 'state' = 'cancelado' and public._body('c1') ->> 'total' = '0.00'
  and public._body('c1') ->> 'cancel_reason' = 'No vinieron' and public._body('c1') ->> 'cancelled_by' = 'Cook 0116'
  and jsonb_array_length(public._body('c1') -> 'lines') = 4 and public._body('c2') = public._body('c1'),
  concat_ws(' ', :'r5a', :'r5b', :'r5c'));
select public._state(:cook, 'c3', :'ws', 10, 'entregado') as r5d \gset
select public._change(:cook, 'no', :'ws', 10, jsonb_build_object('add', jsonb_build_array(public._line(15)))) as r5e \gset
select public._change(:cook, 'no', :'ws', 10, jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 12), 'reason', 'Ya no')))) as r5f \gset
select public._take(:cook, 'c4', :'ws', public._order(10, '{}', '{"quantity": 3}')) as r5g \gset
select public.chk('5.2 a late tap leaves it cancelled, adding to it is refused, and its first send repeated does not revive it',
  :'r5d' = 'ok' and public._body('c3') = public._body('c1') and :'r5e' = 'TD036' and :'r5f' = 'TD036'
  and :'r5g' = 'ok' and public._body('c4') = public._body('c1'), concat_ws(' ', :'r5d', :'r5e', :'r5f', :'r5g'));
select public._take(:cook, 'd', :'ws', public._order(20, jsonb_build_object('taken_at', to_char((now() - interval '1 day') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))) as r5h \gset
select public._cancel(:cook, 'x', :'ws', 20, 'No vinieron') as r5i \gset
select public._as(:cook, 'hoy', format('select public.kitchen_orders(%L)', :'ws')) as r5j \gset
select public.chk('5.3 cancelled today, it is still in the day''s; yesterday''s, cancelled, is no longer open',
  exists (select 1 from jsonb_array_elements(public._body('hoy') -> 'orders') e where e ->> 'id' = public._id('o', 10)::text and e ->> 'state' = 'cancelado')
  and not exists (select 1 from jsonb_array_elements(public._body('hoy') -> 'orders') e where e ->> 'id' = public._id('o', 20)::text), :'r5h' || ' ' || :'r5i' || ' ' || :'r5j');


-- ---- 6. who, and what is not a change ----------------------------------------------------------------
select public._take(:cook, 'e', :'ws', public._order(30)) as r6 \gset
select public._take(:tere, 'e2', :'casa', public._order(31)) as r6b \gset
select public.chk('6.1 not who works at another place, nor another kitchen, under either kitchen''s name',
  public._change(:otro, 'no', :'ws', 30, jsonb_build_object('add', jsonb_build_array(public._line(32)))) = '42501'
  and public._cancel(:otro, 'no', :'ws', 30, 'x') = '42501' and public._cancel(:tere, 'no', :'ws', 30, 'x') = '42501'
  and public._cancel(:tere, 'no', :'casa', 30, 'x') = '42501'
  and public._change(:tere, 'no', :'ws', 30, jsonb_build_object('add', jsonb_build_array(public._line(32)))) = '42501');
create table public._mal (label text, change jsonb);
insert into public._mal values
  ('nothing',              '{}'),
  ('an unknown key',       '{"borrar": true}'),
  ('another order''s line', jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 12), 'reason', 'x')))),
  ('its line, added here', jsonb_build_object('add', jsonb_build_array(public._line(12)))),
  ('twice',                jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 30), 'reason', 'x'), jsonb_build_object('id', public._id('l', 30), 'reason', 'x')))),
  ('a place already there', jsonb_build_object('cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 30), 'replaced_by', public._id('l', 30))))),
  ('the one just added',   jsonb_build_object('add', jsonb_build_array(public._line(33)), 'cancel', jsonb_build_array(jsonb_build_object('id', public._id('l', 33), 'reason', 'x')))),
  ('a line with no price', jsonb_build_object('add', jsonb_build_array(public._line(33, '{"price": null}')))),
  ('even if, in words',    '{"even_if_out": "si"}');
select coalesce(string_agg(label || ' ' || got, ', ') filter (where got <> '22023'), '') as mal, count(*) as mal_n
  from (select label, public._change(:cook, 'mal', :'ws', 30, change) as got from public._mal) x \gset
select public.chk('6.2 nine that are not a change are refused, and the order is as it was', :'mal' = '' and :mal_n = 9
  and public._take(:cook, 'e3', :'ws', public._order(30)) = 'ok' and public._body('e3') = public._body('e'), :'mal');
update servicio.feature_switch set is_on = false where name = 'pedidos';
select public.chk('6.3 switched off afterwards, one already taken is still changed and cancelled',
  public._change(:cook, 'x', :'ws', 30, jsonb_build_object('add', jsonb_build_array(public._line(34)))) = 'ok'
  and public._cancel(:cook, 'x', :'ws', 30, 'x') = 'ok');


-- ---- 7. the kitchen deleted ----------------------------------------------------------------------------
select public._as(:mari, 'del', format('select to_jsonb(public.delete_my_business(%L, %L))', :'ws', 'Restaurante 0116')) as r7 \gset
select public.chk('7.1 the wall lets a kitchen take its orders with it, and no other''s', :'r7' = 'ok'
  and not exists (select 1 from servicio.kitchen_order where workspace_id = :'ws')
  and not exists (select 1 from servicio.kitchen_order_line where workspace_id = :'ws')
  and exists (select 1 from servicio.kitchen_order where workspace_id = :'casa'), :'r7');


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
  if (select count(*) from public._verify) <> 19 then
    raise exception 'expected 19 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
