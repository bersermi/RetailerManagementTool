-- ============================================================================
-- 0133 — every device at once.
--
-- Section 1 the wall, and off. 2 one announcement for each kind. 3 who hears.
--
-- ⚠️ What is announced is read from `wera.announced`, which `announce` writes: `realtime.messages`
-- has a partition for each day that the Realtime service makes, and without that service there is
-- none to write in. The checks that need one say so, and hold without it.
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK, so between calls what was announced is forgotten by hand.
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
-- What has been announced since the last time this was asked, and forgets it.
create function public._said()
returns text language plpgsql as $$
declare v text := coalesce(current_setting('wera.announced', true), '');
begin
  perform set_config('wera.announced', '', true);
  return (select coalesce(string_agg(split_part(x, ':', 2), ',' order by split_part(x, ':', 2)), '') from unnest(string_to_array(trim(v), ' ')) x where x <> '');
end;
$$;

\set mari '\'0133aaaa-0000-4000-8000-000000000001\''
\set cook '\'0133aaaa-0000-4000-8000-000000000002\''
\set tere '\'0133aaaa-0000-4000-8000-000000000003\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0133@example.mx', jsonb_build_object('full_name', n || ' 0133')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:tere, 'tere')) x (u, n);
select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Restaurante 0133', p_kind => 'cocina') as ws \gset
select public._es(:tere);
select onboard_workspace(p_display_name => 'Otra 0133', p_kind => 'cocina') as otra \gset
reset role;
select id as loc from public.location where workspace_id = :'ws' \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values (:'ws', :cook, 'staff', 'Cook 0133');
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, :'loc', m.workspace_id from public.workspace_member m where m.workspace_id = :'ws' and m.user_id = :cook;
select exists (select 1 from pg_inherits i join pg_class c on c.oid = i.inhrelid
                where i.inhparent = 'realtime.messages'::regclass and c.relname = 'messages_' || to_char(now() at time zone 'utc', 'YYYY_MM_DD')) as hay \gset
create function public._order(p_n integer)
returns jsonb language sql immutable as $$
  select jsonb_build_object('id', public._id('o', p_n), 'channel', 'mostrador', 'eat', 'aqui', 'lines',
           jsonb_build_array(jsonb_build_object('id', public._id('l', p_n), 'name', 'Tamal', 'price', '20'),
                             jsonb_build_object('id', public._id('m', p_n), 'name', 'Atole', 'price', '15')))
$$;

-- 1. The wall, and off
select public.chk('1.1 nobody signed in may call either', not bool_or(has_function_privilege(r, f, 'execute')))
  from unnest(array['anon', 'authenticated']) r, unnest(array['servicio.announce(uuid, text)', 'servicio.announce_change()']) f;
update servicio.feature_switch set is_on = false;
select public._said();
insert into servicio.table_area (workspace_id, location_id, id, name, position) values (:'ws', :'loc', public._id('z', 1), 'Salón', 0);
select public.chk('1.2 with the switch off nothing is announced', public._said() = '');
update servicio.feature_switch set is_on = true where name in ('pedidos', 'mesas');

-- 2. One announcement for each kind
select public.chk('2.1 an order of two lines is one announcement, and the order is kept',
  public._as(:mari, 'o1', format('select public.take_order(%L, %L::jsonb)', :'ws', public._order(1))) = 'ok' and public._said() = 'pedidos');
select public.chk('2.2 so is its charge',
  public._as(:mari, 'p1', format('select public.pay_order(%L, %L, %L::jsonb, null)', :'ws', public._id('o', 1),
    jsonb_build_array(jsonb_build_object('id', public._id('y', 1), 'method', 'efectivo', 'amount', '35')))) = 'ok' and public._said() like '%pedidos%');
select public.chk('2.3 and how far along it is',
  public._as(:cook, 's1', format('select public.set_order_state(%L, %L, %L, null)', :'ws', public._id('o', 1), 'listo')) = 'ok' and public._said() = 'pedidos');
update servicio.table_area set name = 'Terraza' where workspace_id = :'ws';
select public.chk('2.4 her tables are another kind', public._said() = 'mesas');
insert into servicio.till (workspace_id, location_id, id, name, float, opened_at, by_user)
values (:'ws', :'loc', public._id('t', 1), 'Caja', 0, now(), :mari);
select public.chk('2.5 and her till', public._said() = 'caja');
select public.chk('2.6 what cannot be announced never stops the call',
  (select count(*) from (select servicio.announce(null, 'pedidos')) x) = 1 and public._said() = '');

-- 3. Who hears
select public.chk('3.1 what travels says only the kind, in the private topic of that kitchen',
  not :'hay'::boolean or (select count(*) > 0 and bool_and(m.private and m.event = 'cambio' and m.payload - 'id' - 'que' = '{}'::jsonb)
                            from realtime.messages m where m.topic = 'cocina:' || :'ws'), 'partition: ' || :'hay');
create function public._hears(p_who uuid, p_topic text)
returns bigint language plpgsql as $$
declare v bigint;
begin
  perform public._es(p_who);
  perform set_config('realtime.topic', p_topic, true);
  set local role authenticated;
  select count(*) into v from realtime.messages m where m.topic = p_topic;
  reset role;
  return v;
end;
$$;
select public.chk('3.2 whoever is in the kitchen hears it',
  not :'hay'::boolean or (public._hears(:mari, 'cocina:' || :'ws') > 0 and public._hears(:cook, 'cocina:' || :'ws') > 0));
select public.chk('3.3 nobody else does, nor under a topic that is no kitchen',
  public._hears(:tere, 'cocina:' || :'ws') = 0 and public._hears(:tere, 'cocina:') = 0 and public._hears(:tere, 'x') = 0);
create function public._announces(p_who uuid, p_topic text)
returns text language plpgsql as $$
begin
  perform public._es(p_who);
  perform set_config('realtime.topic', p_topic, true);
  set local role authenticated;
  begin
    insert into realtime.messages (topic, extension, event, payload, private) values (p_topic, 'broadcast', 'cambio', '{}', true);
  exception when others then
    reset role;
    return sqlstate;
  end;
  reset role;
  return 'ok';
end;
$$;
select public.chk('3.4 nobody signed in announces anything, not even the owner', public._announces(:mari, 'cocina:' || :'ws') <> 'ok');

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
