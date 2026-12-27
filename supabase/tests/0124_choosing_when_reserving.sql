-- 0124 — choosing a guisado when reserving: publishing with choices, reserving one, what is left of
-- each, both apps' reads, the old door, and the switch.
--
-- ⚠️ NOT HERE: two neighbours at once, which one transaction cannot show
-- (`docs/checks/133-last-of-a-choice.sh`, two real connections).

begin;

create table public._verify (n serial, label text, passed boolean, detail text);

create function public.chk(p_label text, p_cond boolean, p_detail text default '')
returns void language sql as $$
  insert into public._verify (label, passed, detail) values (p_label, coalesce(p_cond, false), p_detail);
  select null::void;
$$;

-- One statement as one person: its json answer, or {"error": sqlstate}.
create function public._as(p_who uuid, p_sql text)
returns jsonb language plpgsql as $$
declare v_body jsonb;
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_who, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    execute p_sql into v_body;
  exception when others then
    v_body := jsonb_build_object('error', sqlstate);
  end;
  reset role;
  perform set_config('request.jwt.claims', '', true);
  return v_body;
end;
$$;

\set mari '''0110aaaa-0000-4000-8000-000000000001'''
\set ana  '''0110aaaa-0000-4000-8000-000000000002'''

\set mari  '''0124aaaa-0000-4000-8000-000000000001'''
\set ana   '''0124aaaa-0000-4000-8000-000000000002'''
\set beto  '''0124aaaa-0000-4000-8000-000000000003'''
\set caro  '''0124aaaa-0000-4000-8000-000000000004'''
\set otra  '''0124aaaa-0000-4000-8000-000000000005'''
\set lm    '''0124bbbb-0000-4000-8000-000000000001'''
\set lp    '''0124bbbb-0000-4000-8000-000000000002'''
\set lx    '''0124bbbb-0000-4000-8000-000000000003'''
\set ra    '''0124cccc-0000-4000-8000-000000000001'''
\set rb    '''0124cccc-0000-4000-8000-000000000002'''
\set rc    '''0124cccc-0000-4000-8000-000000000003'''
\set rd    '''0124cccc-0000-4000-8000-000000000004'''
\set re    '''0124cccc-0000-4000-8000-000000000005'''
\set grupo '''0124dddd-0000-4000-8000-000000000001'''
\set omole '''0124dddd-0000-4000-8000-000000000002'''
\set orajas '''0124dddd-0000-4000-8000-000000000003'''
\set plato '''0124dddd-0000-4000-8000-000000000004'''

select date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00') as q0 \gset

insert into auth.users (id, email, raw_user_meta_data) values
  (:mari, 'mari.0124@example.mx', jsonb_build_object('full_name', 'Mari 0124')),
  (:ana,  'ana.0124@example.mx',  jsonb_build_object('full_name', 'Ana 0124')),
  (:beto, 'beto.0124@example.mx', jsonb_build_object('full_name', 'Beto 0124')),
  (:caro, 'caro.0124@example.mx', jsonb_build_object('full_name', 'Caro 0124')),
  (:otra, 'otra.0124@example.mx', jsonb_build_object('full_name', 'Otra 0124'));

select public._as(:mari, $$select to_jsonb(public.onboard_workspace(p_display_name => 'Fonda 0124', p_kind => 'cocina'))$$) #>> '{}' as ws \gset
select public._as(:otra, $$select to_jsonb(public.onboard_workspace(p_display_name => 'Otra 0124', p_kind => 'cocina'))$$) #>> '{}' as ws2 \gset
select id as loc from public.location where workspace_id = :'ws' \gset
select public._as(:ana,  'select to_jsonb(public.give_my_yes())') as y1 \gset
select public._as(:beto, 'select to_jsonb(public.give_my_yes())') as y2 \gset
select public._as(:caro, 'select to_jsonb(public.give_my_yes())') as y3 \gset

-- Her menu: one list, mole and rajas.
update servicio.feature_switch set is_on = true where name = 'platillos';
select public._as(:mari, format('select public.save_dishes(%L, %L)', :'ws', jsonb_build_object(
  'groups', jsonb_build_array(jsonb_build_object('id', :grupo, 'name', 'Guisado', 'min_choices', 1, 'max_choices', 1, 'options', jsonb_build_array(
    jsonb_build_object('id', :omole, 'name', 'Mole'), jsonb_build_object('id', :orajas, 'name', 'Rajas')))),
  'dishes', jsonb_build_array(jsonb_build_object('id', :plato, 'name', 'Comida corrida', 'price', '85', 'groups', jsonb_build_array(:grupo)))))) as menu \gset

create function public._publica(p_who uuid, p_id uuid, p_loc uuid, p_choices jsonb)
returns jsonb language sql as $$
  select public._as(p_who, format(
    'select to_jsonb(public.publish_listing_choosing(%L, %L, %L::timestamptz, %L::timestamptz + interval ''4 hours'', %L::jsonb, null, %L::jsonb))',
    p_id, p_loc, date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00'), date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00'),
    '[{"name": "Comida corrida", "unit_price": "85.00", "quantity": 3}, {"name": "Bolsa sorpresa", "unit_price": "50.00", "quantity": 2, "surprise": true}]', p_choices))
$$;
create function public._aparta(p_who uuid, p_id uuid, p_listing uuid, p_line integer, p_choice uuid)
returns jsonb language sql as $$
  select public._as(p_who, format('select public.reserve_plate_choosing(%L, %L, %s, %L, ''efectivo'', null, %L)',
    p_id, p_listing, p_line, date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00'), p_choice))
$$;
-- What is left of one, as a neighbour reads it.
create function public._quedan(p_who uuid, p_listing uuid, p_name text)
returns integer language sql as $$
  select (o ->> 'left')::integer
    from jsonb_array_elements(public._as(p_who, format('select public.offer_choices(%L)', p_listing))) l,
         jsonb_array_elements(l -> 'options') o
   where o ->> 'name' = p_name
$$;
create function public._que(p_name text, p_listing uuid) returns uuid language sql as $$
  select c.id from servicio.offer_choice c join public.listing_line ll on ll.id = c.listing_line_id
   where c.name = p_name and ll.listing_id = p_listing
$$;
select jsonb_build_array(jsonb_build_object('line_no', 1, 'asks', 'Guisado', 'options', jsonb_build_array(
  jsonb_build_object('name', 'Mole', 'quantity', 1, 'menu_option_id', :omole),
  jsonb_build_object('name', 'Rajas', 'quantity', null, 'menu_option_id', :orajas)))) as elige \gset

-- ---- 1. The shape, and Wera's switch ---------------------------------------------------------
select public.chk('1.1 no client role holds any right on the two tables, and RLS is on',
  (select count(*) = 2 and bool_and(relrowsecurity) from pg_class
    where relnamespace = 'servicio'::regnamespace and relname in ('offer_choice', 'reservation_choice'))
  and not exists (select 1 from information_schema.role_table_grants g
                   where g.table_schema = 'servicio' and g.table_name in ('offer_choice', 'reservation_choice')
                     and g.grantee in ('anon', 'authenticated', 'PUBLIC')));
select public.chk('1.2 the five functions execute for the signed-in alone, and no helper for a client',
  (select count(*) = 5 and bool_and(prosecdef and has_function_privilege('authenticated', oid, 'execute') and not has_function_privilege('anon', oid, 'execute'))
     from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('publish_listing_choosing', 'reserve_plate_choosing', 'offer_choices', 'kitchen_choices', 'my_choices'))
  and not exists (select 1 from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname like 'choice\_%'
                     and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))));
select public.chk('1.3 Wera''s switch is there, off', (select not is_on from servicio.feature_switch where name = 'guisados'));
select public._publica(:mari, :lx, :'loc', :'elige') as off1 \gset
select public.chk('1.4 off, publishing with choices is TD024 and publishes nothing',
  :'off1'::jsonb ->> 'error' = 'TD024' and not exists (select 1 from public.listing where id = :lx), :'off1');
select public._publica(:mari, :lp, :'loc', '[]') as off2 \gset
select public.chk('1.5 off, with none it is publish_listing', :'off2'::jsonb #>> '{}' = :lp, :'off2');
update servicio.feature_switch set is_on = true where name = 'guisados';

-- ---- 2. Publishing ---------------------------------------------------------------------------
select public._publica(:mari, :lm, :'loc', :'elige') as p1 \gset
select public._publica(:mari, :lm, :'loc', :'elige') as p2 \gset
select public.chk('2.1 published with its choices, and sent twice it is there once',
  :'p1'::jsonb #>> '{}' = :lm and :'p2' = :'p1'
  and (select count(*) from servicio.offer_choice c join public.listing_line ll on ll.id = c.listing_line_id where ll.listing_id = :lm) = 2, :'p1');
select public.chk('2.2 refused whole: a surprise, a line that is not there, a line twice, a name twice, none, an unknown key',
  (select bool_and(public._publica(:mari, :lx, :'loc', v) ->> 'error' = '22023') and count(*) = 6
     from (values
       (jsonb_build_array(:'elige'::jsonb -> 0 || '{"line_no": 2}')),
       (jsonb_build_array(:'elige'::jsonb -> 0 || '{"line_no": 7}')),
       (:'elige'::jsonb || :'elige'::jsonb),
       ('[{"line_no": 1, "asks": "Guisado", "options": [{"name": "Mole"}, {"name": "Mole"}]}]'::jsonb),
       ('[{"line_no": 1, "asks": "Guisado", "options": []}]'::jsonb),
       ('[{"line_no": 1, "asks": "Guisado", "options": [{"name": "Mole", "price": 5}]}]'::jsonb)) t(v))
  and not exists (select 1 from public.listing where id = :lx),
  (select string_agg(coalesce(public._publica(:mari, :lx, :'loc', v)::text, 'null'), ' ')
     from (values (jsonb_build_array(:'elige'::jsonb -> 0 || '{"line_no": 2}'))) t(v)));
select public._publica(:ana, :lx, :'loc', :'elige') as ajena \gset
select public.chk('2.3 nobody publishes for a kitchen that is not hers', :'ajena'::jsonb ->> 'error' = '42501', :'ajena');

-- ---- 3. Reserving ----------------------------------------------------------------------------
select public.chk('3.1 a count of its own is its own, and none is as many as the dish',
  public._quedan(:ana, :lm, 'Mole') = 1 and public._quedan(:ana, :lm, 'Rajas') = 3);
select public._aparta(:ana, :ra, :lm, 1, public._que('Mole', :lm)) as a1 \gset
select public._aparta(:ana, :ra, :lm, 1, public._que('Mole', :lm)) as a2 \gset
select public.chk('3.2 she reserves the last mole, and asked again it is the same reservation',
  :'a1'::jsonb ->> 'choice' = 'Mole' and :'a1'::jsonb ? 'code' and :'a2'::jsonb = :'a1'::jsonb, :'a1');
select public.chk('3.3 none is left of it, and no other has more than the dish',
  public._quedan(:beto, :lm, 'Mole') = 0 and public._quedan(:beto, :lm, 'Rajas') = 2);
select public._aparta(:beto, :rb, :lm, 1, public._que('Mole', :lm)) as b1 \gset
select public.chk('3.4 the next one asking for it is TD035, and keeps nothing',
  :'b1'::jsonb ->> 'error' = 'TD035' and not exists (select 1 from public.reservation where id = :rb), :'b1');
select public._as(:beto, format('select public.reserve_plate(%L, %L, 1, %L, ''efectivo'')', :rb, :lm, :'q0')) as b2 \gset
select public.chk('3.5 a build that knows nothing of this still reserves, and takes a plate from every choice',
  :'b2'::jsonb ? 'code' and public._quedan(:caro, :lm, 'Rajas') = 1, :'b2');
select public._aparta(:caro, :rc, :lm, 2, public._que('Rajas', :lm)) as c1 \gset
select public._aparta(:caro, :rc, :lp, 1, public._que('Rajas', :lm)) as c2 \gset
select public.chk('3.6 a choice of another dish, or of another offer, is refused and keeps nothing',
  :'c1'::jsonb ->> 'error' = '22023' and :'c2'::jsonb ->> 'error' = '22023'
  and not exists (select 1 from public.reservation where id = :rc), :'c1' || ' ' || :'c2');
select public._aparta(:caro, :rc, :lp, 1, null) as c3 \gset
select public.chk('3.7 with no choice it is reserve_plate', :'c3'::jsonb ? 'code' and :'c3'::jsonb -> 'choice' = 'null'::jsonb, :'c3');
select public._as(:ana, format('select to_jsonb(public.cancel_my_reservation(%L)::text)', :ra)) as cancela \gset
select public._as(:caro, format('select to_jsonb(public.cancel_my_reservation(%L)::text)', :rc)) as cancela2 \gset
select public.chk('3.8 cancelled, the mole is back', public._quedan(:beto, :lm, 'Mole') = 1, :'cancela');

-- ---- 4. Hoy ya no hay --------------------------------------------------------------------------
update servicio.menu_option set out_on = (:'q0'::timestamptz at time zone servicio.kitchen_zone(:'ws'))::date where id = :orajas;
select public._aparta(:caro, :rd, :lm, 1, public._que('Rajas', :lm)) as d1 \gset
select public.chk('4.1 out on the day of the pickup: none left, and TD035',
  :'menu'::jsonb ? 'dishes' and public._quedan(:caro, :lm, 'Rajas') = 0 and :'d1'::jsonb ->> 'error' = 'TD035', :'d1');
update servicio.menu_option set out_on = out_on - 1 where id = :orajas;
select public.chk('4.2 out the day before is not out', public._quedan(:caro, :lm, 'Rajas') = 2);
select public._as(:mari, format('select public.save_dishes(%L, %L)', :'ws',
  jsonb_build_object('remove', jsonb_build_object('groups', jsonb_build_array(:grupo))))) as quita \gset
select public.chk('4.3 the list taken off her menu, today''s offer still has its choices',
  not exists (select 1 from servicio.menu_option where id = :orajas) and public._quedan(:caro, :lm, 'Rajas') = 2, left(:'quita', 200));

-- ---- 5. Who reads what ---------------------------------------------------------------------------
select public._aparta(:ana, :re, :lm, 1, public._que('Mole', :lm)) as e1 \gset
select public._as(:mari, format('select public.kitchen_choices(%L)', :'ws')) as k \gset
select public.chk('5.1 the kitchen reads what each asks and has left, and what each reservation chose',
  :'k'::jsonb -> 'offered' = 'true'::jsonb and jsonb_array_length(:'k'::jsonb -> 'offers') = 1
  and :'k'::jsonb #>> '{offers,0,options,0,left}' = '0' and :'k'::jsonb #>> '{offers,0,options,0,quantity}' = '1'
  and exists (select 1 from jsonb_array_elements(:'k'::jsonb -> 'chosen') c where c ->> 'reservation_id' = :re and c ->> 'name' = 'Mole')
  and not exists (select 1 from jsonb_array_elements(:'k'::jsonb -> 'chosen') c where c ->> 'reservation_id' = :rb), :'k');
select public.chk('5.1b asked since a moment, only the windows that ended after it',
  jsonb_array_length(public._as(:mari, format('select public.kitchen_choices(%L, now() + interval ''1 day'')', :'ws')) -> 'offers') = 0
  and jsonb_array_length(public._as(:mari, format('select public.kitchen_choices(%L, now() - interval ''1 hour'')', :'ws')) -> 'offers') = 1);
select public._as(:otra, format('select public.kitchen_choices(%L)', :'ws')) as k2 \gset
select public._as(:ana, format('select public.kitchen_choices(%L)', :'ws')) as k3 \gset
select public.chk('5.2 and nobody else', :'k2'::jsonb ->> 'error' = '42501' and :'k3'::jsonb ->> 'error' = '42501', :'k2' || :'k3');
select public._as(:beto, 'select public.my_choices()') as m1 \gset
select public._as(:caro, 'select public.my_choices()') as m2 \gset
select public._as(:ana, 'select public.my_choices()') as m3 \gset
select public.chk('5.3 each neighbour reads her own: chosen, at pickup, and nothing for a dish that asks nothing',
  :'m1'::jsonb = jsonb_build_array(jsonb_build_object('reservation_id', :rb, 'asks', 'Guisado', 'name', null))
  and :'m2'::jsonb = '[]'::jsonb
  and :'m3'::jsonb @> jsonb_build_array(jsonb_build_object('reservation_id', :re, 'asks', 'Guisado', 'name', 'Mole')), :'m1' || :'m2' || :'m3');
update servicio.feature_switch set is_on = false where name = 'guisados';
select public.chk('5.4 switched off: nobody is asked, and what was chosen is still read',
  public._as(:caro, format('select public.offer_choices(%L)', :lm)) = '[]'::jsonb
  and public._as(:ana, 'select public.my_choices()') = :'m3'::jsonb
  and public._as(:mari, format('select public.kitchen_choices(%L)', :'ws')) -> 'offered' = 'false'::jsonb);
update servicio.feature_switch set is_on = true where name = 'guisados';
update public.listing set withdrawn_at = now() where id = :lm;
select public.chk('5.5 an offer taken down asks nothing', public._as(:caro, format('select public.offer_choices(%L)', :lm)) = '[]'::jsonb);

-- ---- 6. The deletions ----------------------------------------------------------------------------
-- A kitchen is not deleted with a reservation waiting (`TD014`).
select public._as(:beto, format('select to_jsonb(public.cancel_my_reservation(%L)::text)', :rb)) as z1 \gset
select public._as(:ana, format('select to_jsonb(public.cancel_my_reservation(%L)::text)', :re)) as z2 \gset
select public._as(:mari, format('select to_jsonb(public.delete_my_business(%L, %L)::text)', :'ws', 'Fonda 0124')) as borra \gset
select public.chk('6.1 her kitchen deleted, no choice is left behind',
  not exists (select 1 from public.workspace where id = :'ws')
  and not exists (select 1 from servicio.offer_choice where workspace_id = :'ws')
  and not exists (select 1 from servicio.reservation_choice where reservation_id in (:ra, :rb, :re)), :'borra');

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
  if (select count(*) from public._verify) <> 26 then
    raise exception 'expected 26 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
