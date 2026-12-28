-- ============================================================================
-- 0110 — `reserve_plate` reads the login (card wera-mx/pendientes#117). The calls are
-- made AS THE PERSON, under `set role authenticated` with her claims, on an offer that
-- is open and has plates.
--
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK. A refused call is made through `_as`, whose
-- handler undoes whatever it began.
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

\set mari '''0110aaaa-0000-4000-8000-000000000001'''
\set ana  '''0110aaaa-0000-4000-8000-000000000002'''
\set beto '''0110aaaa-0000-4000-8000-000000000003'''
\set lm   '''0110bbbb-0000-4000-8000-000000000001'''
\set ra   '''0110cccc-0000-4000-8000-000000000001'''
\set rb   '''0110cccc-0000-4000-8000-000000000002'''

select date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00') as q0 \gset

insert into auth.users (id, email, raw_user_meta_data) values
  (:mari, 'mari.0110@example.mx', jsonb_build_object('full_name', 'Mari 0110')),
  (:ana,  'ana.0110@example.mx',  jsonb_build_object('full_name', 'Ana 0110')),
  (:beto, 'beto.0110@example.mx', jsonb_build_object('full_name', 'Beto 0110'));

select public._as(:mari, $$select to_jsonb(public.onboard_workspace(p_display_name => 'Fonda 0110', p_kind => 'cocina'))$$) #>> '{}' as ws \gset
select id as loc from public.location where workspace_id = :'ws' \gset
select public._as(:mari, format(
  $$select to_jsonb(public.publish_listing(%L, %L, %L::timestamptz, %L::timestamptz + interval '4 hours',
      '[{"name": "Pozole", "unit_price": "85.00", "quantity": 5}]'::jsonb) is not null)$$,
  :lm, :'loc', :'q0', :'q0')) as publicada \gset

create function public._reserve(p_who uuid, p_id uuid, p_listing uuid, p_at timestamptz)
returns jsonb language sql as $$
  select public._as(p_who, format('select public.reserve_plate(%L, %L, 1, %L, ''efectivo'')', p_id, p_listing, p_at))
$$;

select public._as(:ana, 'select to_jsonb(public.give_my_yes())') as y1 \gset
select public._as(:beto, 'select to_jsonb(public.give_my_yes())') as y2 \gset

-- ---- 1. Her login is there ----------------------------------------------------------------
select public._reserve(:ana, :ra, :lm, :'q0') as a1 \gset
select public.chk('1.1 a neighbour reserves as she always did', :'a1'::jsonb ? 'code', :'a1');
select public._reserve(:ana, :ra, :lm, :'q0') as a2 \gset
select public.chk('1.2 asked again, the same reservation is answered',
  :'a2'::jsonb = :'a1'::jsonb, :'a2');

-- ---- 2. The login is not there -------------------------------------------------------------
delete from auth.users where id = :beto;
select public._as(:beto, 'select to_jsonb(public.give_my_yes())') as y3 \gset
select public._reserve(:beto, :rb, :lm, :'q0') as b1 \gset
select public.chk('2.1 with no login behind the call: 42501, and nothing is written',
  :'b1'::jsonb ->> 'error' = '42501' and not exists (select 1 from public.reservation where id = :rb), :'b1');
select public.chk('2.2 the offer keeps its plates: one taken, hers',
  (select public.listing_line_taken(ll.id) = 1 from public.listing_line ll where ll.listing_id = :lm));

-- ---- 3. The shape --------------------------------------------------------------------------
select public.chk('3.1 one function, for a signed-in person only, with its comment',
  (select count(*) = 1 and bool_and(prosecdef) and bool_and(obj_description(oid, 'pg_proc') is not null)
     from pg_proc where proname = 'reserve_plate' and pronamespace = 'public'::regnamespace)
  and has_function_privilege('authenticated', 'public.reserve_plate(uuid, uuid, integer, timestamptz, text, text)', 'execute')
  and not has_function_privilege('anon', 'public.reserve_plate(uuid, uuid, integer, timestamptz, text, text)', 'execute'));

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
  if (select count(*) from public._verify) <> 5 then
    raise exception 'expected 5 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
