-- ============================================================================
-- 0139 — the counter's computer (card wera-mx/pendientes#50): a number shown, typed by an
-- Encargado or the Dueño, and an Empleado's till until one of them closes it.
-- Every call is made AS THE PERSON, or as the computer, under `set role authenticated`.
--
-- Section 1 the shape. Section 2 the number. Section 3 opening. Section 4 what it may do.
-- Section 5 the list and closing. Section 6 what goes with an account or a shop.
--
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK, so `now()` never moves: a number is aged by hand.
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

create function public._login(p_id uuid, p_anon boolean, p_name text default null)
returns void language sql as $$
  insert into auth.users (id, instance_id, aud, role, email, is_anonymous, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          case when not p_anon then lower(p_name) || '@0139.invalid' end, p_anon, now(), now(),
          case when p_anon then '{}'::jsonb else '{"provider":"email"}'::jsonb end,
          case when p_name is null then '{}'::jsonb else jsonb_build_object('full_name', p_name) end);
$$;

\set ana   '''0139aaaa-0000-4000-8000-000000000001'''
\set luis  '''0139aaaa-0000-4000-8000-000000000002'''
\set caja  '''0139aaaa-0000-4000-8000-000000000003'''
\set ajena '''0139aaaa-0000-4000-8000-000000000004'''
\set pc    '''0139aaaa-0000-4000-8000-000000000005'''
\set pc2   '''0139aaaa-0000-4000-8000-000000000006'''
\set pc3   '''0139aaaa-0000-4000-8000-000000000007'''

select public._login(:ana, false, 'Ana'), public._login(:luis, false, 'Luis'), public._login(:caja, false, 'Caja'),
       public._login(:ajena, false, 'Ajena'), public._login(:pc, true), public._login(:pc2, true),
       public._login(:pc3, true) \g /dev/null

select (public._as(:ana, 'select to_jsonb(public.onboard_workspace(''Tienda 0139''))') #>> '{}')::uuid as ws \gset
select (public._as(:ajena, 'select to_jsonb(public.onboard_workspace(''Ajena 0139''))') #>> '{}')::uuid as otra \gset
select (public._as(:ajena, 'select to_jsonb(public.onboard_workspace(''Fonda 0139'', true, null, ''cocina''))') #>> '{}')::uuid as fonda \gset
select id as loc from public.location where workspace_id = :'ws' \gset
select id as locotra from public.location where workspace_id = :'otra' \gset
select id as locfonda from public.location where workspace_id = :'fonda' \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name)
values (:'ws', :luis, 'manager', 'Luis'), (:'ws', :caja, 'staff', 'Caja');
insert into public.member_location (member_id, location_id, workspace_id)
select wm.id, :'loc', :'ws' from public.workspace_member wm where wm.workspace_id = :'ws' and wm.user_id in (:luis, :caja);

create function public._open(p_who uuid, p_loc uuid, p_number text) returns jsonb language sql as $$
  select public._as(p_who, format('select public.open_counter(%L, %L)', p_loc, p_number));
$$;


-- ---- 1. the shape ----------------------------------------------------------------------
select public.chk('no client role reaches the table',
  not exists (select 1 from unnest(array['anon', 'authenticated']) r(n)
               where has_table_privilege(r.n, 'servicio.counter', 'SELECT, INSERT, UPDATE, DELETE')));
select public.chk('five doors, for the signed-in only',
  (select count(*) = 5 and bool_and(has_function_privilege('authenticated', p.oid, 'EXECUTE')
                                    and not has_function_privilege('anon', p.oid, 'EXECUTE'))
     from pg_proc p where p.pronamespace = 'public'::regnamespace
      and p.proname in ('my_counter', 'ask_counter_number', 'open_counter', 'counters_of', 'close_counter')));


-- ---- 2. the number ---------------------------------------------------------------------
select public.chk('before it asks, it is no counter', public._as(:pc, 'select public.my_counter()') = '{"state": "ninguna"}');
select public._as(:pc, 'select public.ask_counter_number()') as n1 \gset
select (:'n1'::jsonb ->> 'number') as num \gset
select public.chk('it is shown six digits, for ten minutes',
  :'n1'::jsonb ->> 'state' = 'espera' and :'num' ~ '^[0-9]{6}$'
  and (:'n1'::jsonb ->> 'expires_at')::timestamptz = now() + interval '10 minutes', :'n1');
select public.chk('asked again, the same number',
  public._as(:pc, 'select public.ask_counter_number()') = :'n1'::jsonb
  and public._as(:pc, 'select public.my_counter()') = :'n1'::jsonb);
select public.chk('another computer is shown another',
  public._as(:pc2, 'select public.ask_counter_number()') ->> 'number' <> :'num');
select public.chk('a saved account is given none',
  public._as(:caja, 'select public.ask_counter_number()') = '{"error": "22023"}');
select public.chk('waiting, it reads no shop',
  public._as(:pc, 'select to_jsonb(count(*)) from public.workspace') = '0');


-- ---- 3. opening ------------------------------------------------------------------------
select public.chk('⚠️ an Empleado opens none', public._open(:caja, :'loc', :'num') = '{"error": "42501"}');
select public.chk('⚠️ nobody opens one in a shop that is not hers', public._open(:luis, :'locotra', :'num') = '{"error": "42501"}');
select public.chk('nor in a kitchen that is not hers', public._open(:luis, :'locfonda', :'num') = '{"error": "42501"}');
select public.chk('nor does the computer open itself', public._open(:pc, :'loc', :'num') = '{"error": "42501"}');
select public.chk('a number nobody shows opens nothing',
  public._open(:luis, :'loc', case when :'num' = '000000' then '000001' else '000000' end) = '{"result": "no_valido"}'
  and public._open(:luis, :'loc', 'hola') = '{"result": "no_valido"}'
  and public._open(:luis, :'loc', null) = '{"result": "no_valido"}');
update servicio.counter set expires_at = now() where user_id = :pc;
select public.chk('⚠️ after ten minutes the number is no longer good', public._open(:luis, :'loc', :'num') = '{"result": "no_valido"}'
  and public._as(:pc, 'select public.my_counter()') = '{"state": "ninguna"}');
select public._as(:pc, 'select public.ask_counter_number()') ->> 'number' as num \gset
select public.chk('an Encargado opens it, typed with its space',
  public._open(:luis, :'loc', left(:'num', 3) || ' ' || right(:'num', 3)) = '{"result": "abierta"}');
select public.chk('⚠️ the number is spent', public._open(:ana, :'loc', :'num') = '{"result": "no_valido"}');
select public.chk('the computer is told who opened it',
  public._as(:pc, 'select public.my_counter()') @> '{"state": "abierta", "opened_by": "Luis"}',
  public._as(:pc, 'select public.my_counter()')::text);
select public.chk('asked for a number while open, it says it is open',
  public._as(:pc, 'select public.ask_counter_number()') ->> 'state' = 'abierta');
select public.chk('a build of today reads it as an Empleado with a name of its own',
  (select role = 'staff' and is_active and display_name = 'Luis (computadora)'
     from public.workspace_member where workspace_id = :'ws' and user_id = :pc));


-- ---- 4. what it may do -----------------------------------------------------------------
select public.chk('it works at that store and no other',
  public._as(:pc, 'select jsonb_agg(l) from public.my_locations() l') = jsonb_build_array(:'loc'));
insert into public.product_family (workspace_id, name) values (:'ws', 'Fam 0139') returning id as fam \gset
insert into public.product_variant
  (workspace_id, family_id, name, base_unit_code, purchase_unit_code, sell_unit_code, price_unit_code)
values (:'ws', :'fam', 'Pieza', 'pza', 'pza', 'pza', 'pza') returning id as var \gset
create function public._sell(p_who uuid, p_id uuid, p_loc uuid, p_var uuid) returns jsonb language sql as $$
  select public._as(p_who, format('select public.record_sale(%L, %L, %L)', p_id, p_loc,
    jsonb_build_array(jsonb_build_object('variant_id', p_var, 'qty_display', 1, 'qty_display_unit', 'pza', 'unit_price_gross_per_base', 10))));
$$;
select public._sell(:pc, '0139bbbb-0000-4000-8000-000000000001', :'loc', :'var') as venta \gset
select public.chk('it sells', (select created_by = :pc from public.sale where id = '0139bbbb-0000-4000-8000-000000000001'), :'venta');
select public._sell(:ana, '0139bbbb-0000-4000-8000-000000000002', :'loc', :'var') \g /dev/null
select public.chk('⚠️ it reads what was sold on it and not the shop''s',
  public._as(:pc, 'select to_jsonb(count(*)) from public.sale') = '1'
  and public._as(:ana, 'select to_jsonb(count(*)) from public.sale') = '2');
select public.chk('⚠️ nobody makes it an Encargado, the Dueño included',
  public._as(:ana, format('with u as (update public.workspace_member set role = ''manager'' where user_id = %L returning 1) select to_jsonb(count(*)) from u', :pc))
    = '{"error": "23514"}');
select public.chk('an Empleado who is a person still rises',
  public._as(:ana, format('with u as (update public.workspace_member set role = ''manager'' where user_id = %L returning 1) select to_jsonb(count(*)) from u', :caja))
    = '1');
update public.workspace_member set role = 'staff' where workspace_id = :'ws' and user_id = :caja;
select public.chk('⚠️ an account with no data still enters no shop by another way',
  public._as(:ana, format('with i as (insert into public.workspace_member (workspace_id, user_id) values (%L, %L) returning 1) select to_jsonb(count(*)) from i', :'ws', :pc3))
    = '{"error": "TD033"}');
select public.chk('it opens no computer itself', public._open(:pc, :'loc', '123456') = '{"error": "42501"}');


select public.chk('⚠️ whoever stands at it cannot delete its account, and it goes on selling',
  public._as(:pc, 'select public.delete_my_account()') = '{"error": "42501"}'
  and exists (select 1 from auth.users where id = :pc)
  and public._as(:pc, 'select public.my_counter()') ->> 'state' = 'abierta');


-- ---- 5. the list and closing -----------------------------------------------------------
select public._as(:ana, format('select jsonb_agg(c) from public.counters_of(%L) c', :'ws')) as lista \gset
select public.chk('the Dueño sees it: who opened it, and its last sale',
  jsonb_array_length(:'lista'::jsonb) = 1 and :'lista'::jsonb -> 0 @> jsonb_build_object('id', :pc, 'opened_by', 'Luis')
  and (:'lista'::jsonb -> 0 ->> 'last_used_at')::timestamptz = now(), :'lista');
select public.chk('an Empleado, the computer and a stranger see no list',
  public._as(:caja, format('select jsonb_agg(c) from public.counters_of(%L) c', :'ws')) = '{"error": "42501"}'
  and public._as(:pc, format('select jsonb_agg(c) from public.counters_of(%L) c', :'ws')) = '{"error": "42501"}'
  and public._as(:ajena, format('select jsonb_agg(c) from public.counters_of(%L) c', :'ws')) = '{"error": "42501"}');
select public.chk('⚠️ nor do they close it',
  public._as(:caja, format('select to_jsonb(public.close_counter(%L)::text)', :pc)) = '{"error": "42501"}'
  and public._as(:pc, format('select to_jsonb(public.close_counter(%L)::text)', :pc)) = '{"error": "42501"}'
  and public._as(:ajena, format('select to_jsonb(public.close_counter(%L)::text)', :pc)) = '{"error": "42501"}');
select public.chk('closing one that is not a computer is refused',
  public._as(:ana, format('select to_jsonb(public.close_counter(%L)::text)', :caja)) = '{"error": "42501"}');
select public._as(:ana, format('select to_jsonb(public.close_counter(%L)::text)', :pc)) \g /dev/null
select public.chk('⚠️ closed, it sells no more and reads nothing',
  public._sell(:pc, '0139bbbb-0000-4000-8000-000000000003', :'loc', :'var') = '{"error": "42501"}'
  and public._as(:pc, 'select to_jsonb(count(*)) from public.sale') = '0'
  and public._as(:pc, 'select public.my_counter()') = '{"state": "cerrada"}');
select public.chk('it left the list, and what it sold stays under who opened it',
  public._as(:ana, format('select to_jsonb(count(*)) from public.counters_of(%L)', :'ws')) = '0'
  and (select wm.display_name from public.sale s join public.workspace_member wm
         on wm.user_id = s.created_by and wm.workspace_id = s.workspace_id
        where s.id = '0139bbbb-0000-4000-8000-000000000001') = 'Luis (computadora)');
select public.chk('⚠️ that login is given no other number',
  public._as(:pc, 'select public.ask_counter_number()') = '{"state": "cerrada"}');
select public.chk('closed twice, nothing', public._as(:ana, format('select to_jsonb(public.close_counter(%L)::text)', :pc)) ->> 'error' is null);
insert into servicio.code_miss (user_id) select :luis from generate_series(1, 20);
select public.chk('⚠️ twenty wrong numbers refuse the next',
  public._open(:luis, :'loc', (select number from servicio.counter where user_id = :pc2)) = '{"error": "TD028"}');


-- a kitchen's opens the same way (card wera-mx/pendientes#52)
select public._open(:ajena, :'locfonda', (select number from servicio.counter where user_id = :pc2)) as fondaabre \gset
select public.chk('a kitchen''s owner opens its computer, as a helper',
  :'fondaabre' = '{"result": "abierta"}'
  and public._as(:pc2, format('select to_jsonb(public.my_role(%L))', :'fonda')) = '"staff"'
  and public._as(:ajena, format('select jsonb_agg(c) from public.counters_of(%L) c', :'fonda')) -> 0
        @> jsonb_build_object('id', :pc2, 'last_used_at', null), :'fondaabre');
select k.version as sello from servicio.kitchen_seal_key k where k.workspace_id = :'fonda' and k.retired_at is null \gset
select public._as(:ajena, format('select to_jsonb(public.close_counter(%L)::text)', :pc2)) \g /dev/null
select public.chk('⚠️ closed, the kitchen''s sealing secret is another',
  public._as(:pc2, 'select public.my_counter()') = '{"state": "cerrada"}'
  and (select k.version <> :'sello' from servicio.kitchen_seal_key k where k.workspace_id = :'fonda' and k.retired_at is null));
delete from servicio.counter where user_id = :pc2;
delete from public.workspace_member where user_id = :pc2;
select public._as(:pc2, 'select public.ask_counter_number()') \g /dev/null


-- ---- 6. what goes with an account or a shop --------------------------------------------
select public.chk('the Dueño opens the second', public._open(:ana, :'loc', (select number from servicio.counter where user_id = :pc2)) = '{"result": "abierta"}');
update auth.users set created_at = now() - interval '200 days' where id in (:pc, :pc2, :pc3);
select servicio.forget_accounts_with_no_data() \g /dev/null
select public.chk('⚠️ a computer in a shop is not forgotten after ninety days; one never opened is',
  exists (select 1 from auth.users where id = :pc2) and not exists (select 1 from auth.users where id = :pc3));
select public.chk('⚠️ nor one closed long ago: what it sold keeps its author',
  exists (select 1 from auth.users where id = :pc)
  and exists (select 1 from public.sale where id = '0139bbbb-0000-4000-8000-000000000001' and created_by = :pc));
delete from public.workspace_member where workspace_id = :'ws' and user_id in (:pc, :pc2);
select servicio.forget_accounts_with_no_data() as olvidadas \gset
select public.chk('⚠️ nor with its membership deleted by hand, nor asked for by itself',
  :olvidadas = 0 and (select count(*) from auth.users where id in (:pc, :pc2)) = 2
  and not servicio.delete_account_with_no_data(:pc2));
select public.chk('a computer is a device and nobody of the team; a person is not one',
  servicio.is_device(:pc) and servicio.is_device(:pc2) and not servicio.is_device(:luis)
  and not exists (select 1 from servicio.person p where p.user_id in (:pc, :pc2))
  and exists (select 1 from servicio.person p where p.user_id = :luis));
select public._as(:ana, 'select public.delete_my_account(''Tienda 0139'')') as borrada \gset
select public.chk('the shop deleted, its computers are nowhere and may start again',
  not exists (select 1 from servicio.counter where workspace_id = :'ws')
  and public._as(:pc2, 'select public.my_counter()') = '{"state": "ninguna"}', :'borrada');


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
  if (select count(*) from public._verify) <> 44 then
    raise exception 'expected 44 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
