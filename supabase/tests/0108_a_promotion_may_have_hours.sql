-- ============================================================================
-- 0108 — a promotion may have hours (card wera-mx/pendientes#80). Every call is
-- made AS THE PERSON, under `set role authenticated` with her claims; Wera's
-- switches, and an hour moved on a promotion already made, are set as postgres.
--
-- Section 1 the shape. Section 2 making one. Section 3 the hours refused.
-- Section 4 an offer joins within them. Section 5 what a neighbour sees.
-- Section 6 the words of the alert.
--
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK, so `now()` is one moment throughout. The
-- windows of section 4 start tomorrow at 0:00 in the kitchen's zone, which is
-- always within `publish_listing`'s 24 hours, whatever the hour this runs at.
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

create or replace function public._try(p_sql text)
returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate;
end;
$$;
grant execute on function public._try(text) to authenticated, anon;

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

create function public._a(p_who text)
returns jsonb language sql as $$ select a.body from public._answer a where a.who = p_who $$;

-- A kitchen as the door sends it, from an answer kept under `p_who`.
create function public._kitchen(p_who text, p_ws text)
returns jsonb language sql as $$
  select k from jsonb_array_elements(public._a(p_who)) k where k ->> 'id' = p_ws
$$;

-- One promotion of a kitchen's, from a `kitchen_promotions` answer kept under `p_who`.
create function public._promo(p_who text, p_id text)
returns jsonb language sql as $$
  select p from jsonb_array_elements(public._a(p_who) -> 'promotions') p where p ->> 'id' = p_id
$$;

\set mari    '''0108aaaa-0000-4000-8000-000000000001'''
\set ana     '''0108aaaa-0000-4000-8000-000000000002'''
\set p1      '''0108bbbb-0000-4000-8000-000000000001'''
\set p2      '''0108bbbb-0000-4000-8000-000000000002'''
\set px      '''0108bbbb-0000-4000-8000-000000000003'''

insert into auth.users (id, email, raw_user_meta_data) values
  (:mari, 'mari.0108@example.mx', jsonb_build_object('full_name', 'Mari 0108')),
  (:ana,  'ana.0108@example.mx',  jsonb_build_object('full_name', 'Ana Rodríguez'));
select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', :mari), true);
set local role authenticated;
select onboard_workspace(p_display_name => 'Fonda Doña Mari 0108', p_kind => 'cocina') as ws_m \gset
reset role;
select id as loc_m from public.location where workspace_id = :'ws_m' \gset
select servicio.kitchen_today(:'ws_m') as today,
       (servicio.kitchen_today(:'ws_m') + 1)::timestamp at time zone servicio.kitchen_zone(:'ws_m') as manana \gset
update servicio.feature_switch set is_on = true where name = 'promociones';

-- The call *Publicar promoción* makes with hours, as SQL.
create function public._mk(p_ws text, p_id text, p_ends date, p_from integer, p_to integer)
returns text language sql as $$
  select format('select public.create_promotion(p_workspace_id => %L, p_id => %L, p_kind => %L, p_what => %L, '
                'p_more => null, p_image_path => null, p_days => %L::integer[], p_ends_on => %L::date, '
                'p_conditions => %L, p_from_minute => %L, p_to_minute => %L)',
                p_ws, p_id, 'temporada', 'Dos por uno', '{1,2,3,4,5,6,7}', p_ends, 'Todos los días, de 13:00 a 17:00.', p_from, p_to)
$$;
grant execute on function public._mk(text, text, date, integer, integer) to authenticated;

-- An offer picked up from `p_start` for `p_length`, joining `p1` — its SQLSTATE, or ok.
create function public._join(p_n integer, p_loc text, p_start timestamptz, p_length interval)
returns text language sql as $$
  select public._try(format('select public.publish_listing(%L, %L, %L::timestamptz, %L::timestamptz, %L::jsonb, %L)',
    '0108cccc-0000-4000-8000-0000000000' || lpad(p_n::text, 2, '0'), p_loc, p_start, p_start + p_length,
    '[{"name": "Pozole rojo", "unit_price": "70.00", "quantity": 10}]', '0108bbbb-0000-4000-8000-000000000001'))
$$;
grant execute on function public._join(integer, text, timestamptz, interval) to authenticated;


-- ---- 1. The shape ------------------------------------------------------------------------
select public.chk('1.1 two nullable columns, no default: every promotion made before reads the whole day',
  (select count(*) = 2 and bool_and(is_nullable = 'YES' and column_default is null)
     from information_schema.columns
    where table_schema = 'servicio' and table_name = 'promotion' and column_name in ('from_minute', 'to_minute')));
select public.chk('1.2 create_promotion is ONE function, its two hours last and defaulted (never an overload)',
  (select count(*) from pg_proc where proname = 'create_promotion' and pronamespace = 'public'::regnamespace) = 1
  and (select pronargs = 11 and pronargdefaults = 2 and proargnames[10] = 'p_from_minute' and proargnames[11] = 'p_to_minute'
         from pg_proc where proname = 'create_promotion' and pronamespace = 'public'::regnamespace));
select public.chk('1.3 made again, it answers a signed-in person and nobody signed out; the words answer no client',
  has_function_privilege('authenticated', 'public.create_promotion(uuid, uuid, text, text, text, text, integer[], date, text, integer, integer)', 'execute')
  and not has_function_privilege('anon', 'public.create_promotion(uuid, uuid, text, text, text, text, integer[], date, text, integer, integer)', 'execute')
  and not has_function_privilege('authenticated', 'servicio.hours_words(smallint, smallint)', 'execute'));


-- ---- 2. Making one ------------------------------------------------------------------------
select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', :mari), true);
set local role authenticated;
select public._call_as_me('made', public._mk(:'ws_m', :p1, (:'today'::date + 14), 780, 1020)) as made \gset
-- The nine arguments every build in the field sends.
select public._call_as_me('old', format('select public.create_promotion(p_workspace_id => %L, p_id => %L, p_kind => %L, '
  'p_what => %L, p_more => null, p_image_path => null, p_days => %L::integer[], p_ends_on => %L::date, p_conditions => %L)',
  :'ws_m', :p2, 'nuevo', 'Enchiladas', '{1,2,3,4,5,6,7}', (:'today'::date + 14), 'Todos los días.')) as old_call \gset
reset role;
select public.chk('2.1 her promotion carries its hours, and her list answers them',
  :'made' = 'ok'
  and public._promo('made', :p1) -> 'from_minute' = '780'::jsonb
  and public._promo('made', :p1) -> 'to_minute' = '1020'::jsonb, coalesce(public._promo('made', :p1)::text, :'made'));
select public.chk('2.2 a call without them, as the builds in the field make it, is the whole day',
  :'old_call' = 'ok'
  and public._promo('old', :p2) -> 'from_minute' = 'null'::jsonb
  and public._promo('old', :p2) -> 'to_minute' = 'null'::jsonb, coalesce(public._promo('old', :p2)::text, :'old_call'));


-- ---- 3. The hours refused -----------------------------------------------------------------
set local role authenticated;
select public._try(public._mk(:'ws_m', :px, (:'today'::date + 14), 780, null)) as solo_de,
       public._try(public._mk(:'ws_m', :px, (:'today'::date + 14), null, 1020)) as solo_a,
       public._try(public._mk(:'ws_m', :px, (:'today'::date + 14), 1200, 60)) as cruza,
       public._try(public._mk(:'ws_m', :px, (:'today'::date + 14), 780, 780)) as igual,
       public._try(public._mk(:'ws_m', :px, (:'today'::date + 14), -1, 60)) as antes,
       public._try(public._mk(:'ws_m', :px, (:'today'::date + 14), 1200, 1441)) as despues \gset
select public._try(public._mk(:'ws_m', :px, (:'today'::date + 14), 0, 1440)) as todo \gset
reset role;
select public.chk('3.1 one alone, across midnight, no time at all, before 0:00 and after 24:00: 22023, and nothing is made',
  concat_ws(' ', :'solo_de', :'solo_a', :'cruza', :'igual', :'antes', :'despues') = '22023 22023 22023 22023 22023 22023',
  concat_ws(' ', :'solo_de', :'solo_a', :'cruza', :'igual', :'antes', :'despues'));
select public.chk('3.2 from 0:00 to 24:00 is taken', :'todo' = 'ok', :'todo');
select public.chk('3.3 the table holds the same rule, whoever writes',
  public._try(format('update servicio.promotion set to_minute = null where id = %L', :p1)) = '23514'
  and public._try(format('update servicio.promotion set from_minute = 1200, to_minute = 60 where id = %L', :p1)) = '23514');


-- ---- 4. An offer joins within them --------------------------------------------------------
-- The window is tomorrow, 0:00 to 2:00 in her zone; the hours move under it.
update servicio.promotion set from_minute = 60, to_minute = 180 where id = :p1;
set local role authenticated;
select public._join(1, :'loc_m', :'manana', interval '2 hours') as parte \gset
reset role;
update servicio.promotion set from_minute = 120, to_minute = 180 where id = :p1;
set local role authenticated;
select public._join(2, :'loc_m', :'manana', interval '2 hours') as toca \gset
reset role;
update servicio.promotion set from_minute = 780, to_minute = 1020 where id = :p1;
set local role authenticated;
select public._join(3, :'loc_m', :'manana', interval '2 hours') as fuera \gset
reset role;
-- Hours that are over when the window opens: from 0:00 to the minute it starts, 23:45 the day before at the earliest.
select date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00') + interval '15 minutes' as pronto \gset
select greatest(1, (extract(hour from :'pronto'::timestamptz at time zone servicio.kitchen_zone(:'ws_m')) * 60
                    + extract(minute from :'pronto'::timestamptz at time zone servicio.kitchen_zone(:'ws_m')))::integer) as min_pronto \gset
update servicio.promotion set from_minute = 0, to_minute = :min_pronto where id = :p1;
set local role authenticated;
select public._join(4, :'loc_m', :'pronto', interval '1 hour') as pasada \gset
reset role;
update servicio.promotion set from_minute = null, to_minute = null where id = :p1;
set local role authenticated;
select public._join(5, :'loc_m', :'manana', interval '2 hours') as todo_el_dia \gset
reset role;
select public.chk('4.1 a window open for part of its hours joins it', :'parte' = 'ok', :'parte');
select public.chk('4.2 a window that closes as they begin, or is over before them, does not: TD031, and nothing is published',
  :'toca' = 'TD031' and :'fuera' = 'TD031'
  and not exists (select 1 from public.listing where id in ('0108cccc-0000-4000-8000-000000000002', '0108cccc-0000-4000-8000-000000000003')),
  concat_ws(' ', :'toca', :'fuera'));
-- At exactly midnight there is no minute before the window: the hours are then 0:00 to 0:01, which it does reach.
select public.chk('4.3 a window that opens once they are over does not either',
  :'pasada' = case when extract(hour from :'pronto'::timestamptz at time zone servicio.kitchen_zone(:'ws_m')) = 0
                    and extract(minute from :'pronto'::timestamptz at time zone servicio.kitchen_zone(:'ws_m')) = 0
                   then 'ok' else 'TD031' end, :'pasada');
select public.chk('4.4 with no hours, any window of its days, as before', :'todo_el_dia' = 'ok', :'todo_el_dia');


-- ---- 5. What a neighbour sees -------------------------------------------------------------
update servicio.promotion set from_minute = 780, to_minute = 1020 where id = :p1;
-- A day that is not today's: still shown, for her to plan.
update servicio.promotion set days = array[(extract(isodow from :'today'::date)::int % 7) + 1]::smallint[] where id = :p1;
select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', :ana), true);
set local role authenticated;
select public._call_as_me('door', 'select public.on_offer_now()') as door \gset
reset role;
select public.chk('5.1 the door sends it on a day that is not its own, with its hours',
  :'door' = 'ok'
  and (select p -> 'from_minute' = '780'::jsonb and p -> 'to_minute' = '1020'::jsonb
         from jsonb_array_elements(public._kitchen('door', :'ws_m') -> 'promotions') p where p ->> 'id' = :p1),
  :'door');
select public.chk('5.2 and a null in each for one of the whole day',
  (select p -> 'from_minute' = 'null'::jsonb and p -> 'to_minute' = 'null'::jsonb
     from jsonb_array_elements(public._kitchen('door', :'ws_m') -> 'promotions') p where p ->> 'id' = :p2));


-- ---- 6. The words of the alert ------------------------------------------------------------
select public.chk('6.1 its hours as both apps write them; nothing for the whole day',
  servicio.hours_words(780::smallint, 1020::smallint) = ', de 13:00 a 17:00'
  and servicio.hours_words(545::smallint, 1440::smallint) = ', de 9:05 a 24:00'
  and servicio.hours_words(null, null) = '');
update servicio.notification_kind set is_on = true where kind = 'promocion_cocina';
insert into servicio.follow (workspace_id, user_id, following, bell) values (:'ws_m', :ana, true, false);
update servicio.promotion set days = array[2]::smallint[] where id = :p1;
select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', :mari), true);
set local role authenticated;
select public._call_as_me('alert', format('select public.alert_promotion(%L, %L)', :'ws_m', :p1)) as alert \gset
reset role;
select public.chk('6.2 the alert to those who follow her says them after the days',
  :'alert' = 'ok'
  and (select n.body like 'Los martes, de 13:00 a 17:00, hasta el %' from servicio.notice n
        where n.user_id = :ana and n.kind = 'promocion_cocina'),
  coalesce((select n.body from servicio.notice n where n.user_id = :ana and n.kind = 'promocion_cocina'), :'alert'));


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
  if (select count(*) from public._verify) <> 16 then
    raise exception 'expected 16 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
