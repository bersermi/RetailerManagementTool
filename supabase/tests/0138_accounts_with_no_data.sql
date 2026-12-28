-- ============================================================================
-- 0138 — accounts with no data (card wera-mx/pendientes#12, `10.9p-i`): what one
-- may not do, joined into a saved one, the wall's days, ninety days unused.
-- Every call is made AS THE PERSON, under `set role authenticated` with her
-- claims; the nightly job's function is run as postgres, as pg_cron runs it.
--
-- Section 1 the shape. Section 2 what it may not do, and what it may. Section 3
-- the wall. Section 4 the token. Section 5 the cards joined, a kitchen per rule.
-- Section 6 forgotten. Section 7 Discord's line.
--
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK. A refused call is made through `_try`,
-- whose handler undoes whatever it began.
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

create function public._login(p_id uuid, p_anon boolean, p_email text default null, p_at timestamptz default now())
returns void language sql as $$
  insert into auth.users (id, instance_id, aud, role, email, is_anonymous, created_at, updated_at, raw_app_meta_data)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', p_email, p_anon, p_at, p_at,
          case when p_anon then '{}'::jsonb else '{"provider":"email"}'::jsonb end);
$$;

-- `n` stamps on a card, one a day, the last `ago` days ago, given as the kitchen gives them.
create function public._stamps(p_ws uuid, p_user uuid, p_cook uuid, p_n integer, p_ago integer, p_via text default 'su_codigo')
returns void language plpgsql as $$
begin
  for i in reverse p_n - 1 .. 0 loop
    perform servicio.give_card_stamps(p_ws, p_user, now() - make_interval(days => p_ago + i), p_cook, p_via, null, 1, null);
  end loop;
end;
$$;

create function public._card(p_ws uuid, p_user uuid)
returns text language sql as $$
  select coalesce((select c.stamps || '/' || t.stamps from servicio.loyalty_card c
                     join servicio.card_terms t on t.id = c.terms_id
                    where c.workspace_id = p_ws and c.user_id = p_user), '-')
         || ' ' || (select count(*) from servicio.card_reward r
                     where r.workspace_id = p_ws and r.user_id = p_user and r.claimed_at is null)
$$;

\set cook  '''0138aaaa-0000-4000-8000-000000000001'''
\set ana   '''0138aaaa-0000-4000-8000-000000000002'''
\set sin   '''0138aaaa-0000-4000-8000-000000000003'''
\set sin2  '''0138aaaa-0000-4000-8000-000000000004'''
\set sin3  '''0138aaaa-0000-4000-8000-000000000005'''
\set otra  '''0138aaaa-0000-4000-8000-000000000006'''
\set vieja '''0138aaaa-0000-4000-8000-000000000007'''
\set usada '''0138aaaa-0000-4000-8000-000000000008'''
\set sello '''0138aaaa-0000-4000-8000-000000000009'''
\set tel   '''0138aaaa-0000-4000-8000-000000000011'''
\set tarde '''0138aaaa-0000-4000-8000-000000000012'''
\set caja  '''0138aaaa-0000-4000-8000-000000000013'''
\set cajab '''0138aaaa-0000-4000-8000-000000000014'''
\set guard '''0138aaaa-0000-4000-8000-000000000010'''

update servicio.feature_switch set is_on = true where name = 'tarjeta';
select public._login(:cook, false, 'cook@0138.invalid'), public._login(:ana, false, 'ana@0138.invalid'),
       public._login(:otra, false, 'otra@0138.invalid'), public._login(:sin, true), public._login(:sin2, true),
       public._login(:sin3, true) \g /dev/null

-- Nine kitchens of the cook's, each with a card of 4 stamps, no days, one a day.
create table public._k (name text primary key, id uuid);
insert into public._k
select k.name, (public._as(:cook, format('select to_jsonb(public.onboard_workspace(%L, true, null, ''cocina''))', k.name)) #>> '{}')::uuid
  from unnest(array['suma', 'llena', 'nueva', 'mismodia', 'vencida', 'propia', 'cerrada', 'tarde', 'sigue']) as k(name);
insert into servicio.card_terms (workspace_id, reward, stamps, expiry_days, created_by)
select k.id, 'Una comida', 4, case when k.name = 'vencida' then 14 end, :cook from public._k k where k.name <> 'sigue';
create function public._w(p text) returns uuid language sql stable as $$ select id from public._k where name = p $$;


-- ---- 1. the shape ----------------------------------------------------------------------
select public.chk('no client role reaches the two tables',
  not exists (select 1 from unnest(array['servicio.wall_rule', 'servicio.join_token']) t(n),
                            unnest(array['anon', 'authenticated']) r(n)
               where has_table_privilege(r.n, t.n, 'SELECT, INSERT, UPDATE, DELETE')));
select public.chk('no client role runs what is only called inside',
  not exists (select 1 from pg_proc p, unnest(array['anon', 'authenticated']) r(n)
               where p.pronamespace = 'servicio'::regnamespace
                 and p.proname in ('sin_datos', 'join_cards', 'delete_account_with_no_data', 'forget_accounts_with_no_data')
                 and has_function_privilege(r.n, p.oid, 'EXECUTE')));
select public.chk('three doors, for the signed-in only',
  (select count(*) = 3 and bool_and(has_function_privilege('authenticated', p.oid, 'EXECUTE')
                                    and not has_function_privilege('anon', p.oid, 'EXECUTE') and p.prosecdef)
     from pg_proc p where p.pronamespace = 'public'::regnamespace
      and p.proname in ('my_wall', 'make_join_token', 'join_my_account')));
select public.chk('the nightly job is scheduled once',
  (select count(*) = 1 from cron.job where jobname = 'forget-accounts-with-no-data' and schedule = '29 9 * * *'));


-- ---- 2. what it may not do, and what it may ----------------------------------------------
select public._as(:sin, 'select to_jsonb(public.onboard_workspace(''Mi fonda'', true, null, ''cocina''))') as r \gset
select public.chk('⚠️ it opens no business, and none is left half made',
  :'r'::jsonb ->> 'error' = 'TD033' and not exists (select 1 from public.workspace where display_name = 'Mi fonda'), :'r');
select public._as(:sin, 'select public.reserve_plate(gen_random_uuid(), gen_random_uuid(), 1, now(), ''efectivo'')') as r \gset
select public._as(:ana, 'select public.reserve_plate(gen_random_uuid(), gen_random_uuid(), 1, now(), ''efectivo'')') as s \gset
select public.chk('⚠️ it reserves nothing; a saved account gets as far as the offer',
  :'r'::jsonb ->> 'error' = 'TD033' and :'s'::jsonb ->> 'error' = 'TD015', concat_ws(' ', :'r', :'s'));
select public._as(:sin, 'select public.reserve_plate_choosing(gen_random_uuid(), gen_random_uuid(), 1, now(), ''efectivo'')') as r \gset
select public.chk('⚠️ nor by the door that chooses, `0123`''s', :'r'::jsonb ->> 'error' = 'TD033', :'r');
select public._as(:cook, format('select public.invite_helper(%L)', public._w('suma'))) as inv \gset
select public._as(:sin, format('select public.redeem_invite(%L)', coalesce(:'inv'::jsonb ->> 'token', :'inv'::jsonb ->> 'code'))) as r \gset
select public._as(:otra, format('select public.redeem_invite(%L)', coalesce(:'inv'::jsonb ->> 'token', :'inv'::jsonb ->> 'code'))) as s \gset
select public.chk('⚠️ a helper''s code does not let it into a kitchen, and is not spent on it',
  :'r'::jsonb ->> 'error' = 'TD033' and :'s'::jsonb ->> 'member_id' is not null, concat_ws(' ', :'r', :'s'));
select public._as(:cook, format('with i as (insert into public.workspace_member (workspace_id, user_id, role) values (%L, %L, ''staff'') returning 1) select to_jsonb(count(*)) from i', public._w('suma'), :sin)) as r \gset
select public.chk('nor its owner''s own hand', :'r'::jsonb ->> 'error' = 'TD033', :'r');
select public._as(:sin, format('select public.set_my_follow(%L, true, null)', public._w('sigue'))) as r \gset
select public._as(:sin, 'select public.my_cards()') as s \gset
select public._as(:sin, 'select public.register_my_key()') as k \gset
select public.chk('it follows, reads its cards and has its code',
  :'r'::jsonb = '{"following": true, "bell": false}' and :'s'::jsonb = '[]' and :'k'::jsonb ? 'secret', concat_ws(' ', :'r', :'s'));


-- ---- 3. the wall -------------------------------------------------------------------------
select public._as(:sin, 'select public.my_wall()') as r \gset
update servicio.wall_rule set days = 10;
select public._as(:sin, 'select public.my_wall()') as s \gset
select public._as(:ana, 'select public.my_wall()') as t \gset
select public.chk('seven days from its first moment, and ten once the row says ten',
  (:'r'::jsonb ->> 'asks_at')::timestamptz = now() + interval '7 days' and :'r'::jsonb ->> 'saved' = 'false'
  and (:'s'::jsonb ->> 'asks_at')::timestamptz = now() + interval '10 days', concat_ws(' ', :'r', :'s'));
select public.chk('a saved account is asked nothing',
  :'t'::jsonb = '{"saved": true, "days": 10, "since": null, "asks_at": null}', :'t');


-- ---- 4. the token ------------------------------------------------------------------------
select public._as(:ana, 'select public.make_join_token()') as r \gset
select public.chk('a saved account makes none', :'r'::jsonb ->> 'error' = '22023', :'r');
select public._as(:sin, 'select public.make_join_token()') ->> 'token' as viejo \gset
select public._as(:sin, 'select public.make_join_token()') ->> 'token' as tok \gset
select public.chk('stored hashed, one live per account',
  (select count(*) = 1 and bool_and(token_hash <> :'tok' and length(:'tok') = 64) from servicio.join_token where user_id = :sin));
select public._as(:ana, format('select public.join_my_account(%L)', :'viejo')) as r \gset
select public._as(:ana, 'select public.join_my_account(null)') as s \gset
select public._as(:sin2, format('select public.join_my_account(%L)', :'tok')) as t \gset
select public.chk('⚠️ the replaced one, none, and another account with no data: nothing is joined',
  :'r'::jsonb ->> 'result' = 'no_valido' and :'s'::jsonb ->> 'result' = 'no_valido' and :'t'::jsonb ->> 'error' = 'TD033'
  and exists (select 1 from auth.users where id = :sin), concat_ws(' ', :'r', :'s', :'t'));


-- ---- 5. the cards joined -------------------------------------------------------------------
-- suma: 1 + 2 = 3 of 4.  llena: 3 + 3 = a prize and 2.  nueva: hers alone, 2, and a prize already won.
-- mismodia: two scans of one day are one.  vencida: its days ran out.  propia: ana works there.
-- cerrada: 3 + 2 with the card closed: a prize, and the 1 left stays on its terms.
select public._stamps(public._w('suma'), :ana, :cook, 1, 10), public._stamps(public._w('suma'), :sin, :cook, 2, 1),
       public._stamps(public._w('llena'), :ana, :cook, 3, 10), public._stamps(public._w('llena'), :sin, :cook, 3, 1),
       public._stamps(public._w('nueva'), :sin, :cook, 6, 1),
       public._stamps(public._w('mismodia'), :ana, :cook, 1, 0, 'codigo_cocina'), public._stamps(public._w('mismodia'), :sin, :cook, 2, 0, 'codigo_cocina'),
       public._stamps(public._w('vencida'), :sin, :cook, 2, 20),
       public._stamps(public._w('propia'), :sin, :cook, 5, 1),
       public._stamps(public._w('cerrada'), :ana, :cook, 3, 10), public._stamps(public._w('cerrada'), :sin, :cook, 2, 1) \g /dev/null
insert into public.workspace_member (workspace_id, user_id, role) values (public._w('propia'), :ana, 'staff');
update servicio.card_terms set closed_at = now() where workspace_id = public._w('cerrada');
select public._as(:ana, format('select public.set_my_follow(%L, true, true)', public._w('suma'))),
       public._as(:sin, format('select public.set_my_follow(%L, true, null)', public._w('suma'))) \g /dev/null
select (:'k'::jsonb ->> 'key')::uuid as llave \gset
select count(*) as sellos from servicio.card_stamp \gset

select public._as(:ana, format('select public.join_my_account(%L)', :'tok')) as j \gset
select public.chk('it says what came: six kitchens, ten stamps, two prizes won now, three to claim, two follows',
  :'j'::jsonb = '{"result": "juntada", "kitchens": 6, "stamps": 10, "won": 2, "prizes": 3, "follows": 2}', :'j');
select public.chk('summed on her card', public._card(public._w('suma'), :ana) = '3/4 0', public._card(public._w('suma'), :ana));
select public.chk('full, a prize, and the rest carried', public._card(public._w('llena'), :ana) = '2/4 1', public._card(public._w('llena'), :ana));
select public.chk('with no card there, its own as it was, and the prize it had won', public._card(public._w('nueva'), :ana) = '2/4 1', public._card(public._w('nueva'), :ana));
select public.chk('⚠️ two scans of one day are one', public._card(public._w('mismodia'), :ana) = '2/4 0', public._card(public._w('mismodia'), :ana));
select public.chk('stamps whose days ran out are erased, and counted',
  public._card(public._w('vencida'), :ana) = '- 0'
  and (select sum(cards) = 1 from servicio.card_erased where workspace_id = public._w('vencida')), public._card(public._w('vencida'), :ana));
select public.chk('⚠️ a kitchen she works at gives her nothing', public._card(public._w('propia'), :ana) = '- 0', public._card(public._w('propia'), :ana));
select public.chk('a closed card: the prize, and the rest on the terms it had', public._card(public._w('cerrada'), :ana) = '1/4 1', public._card(public._w('cerrada'), :ana));
select public.chk('every stamp the kitchens gave is still counted, and one with no card there twice pointed to nobody',
  (select count(*) = :sellos and count(*) filter (where user_id = :sin) = 0 from servicio.card_stamp)
  and (select count(*) = 2 from servicio.card_stamp where workspace_id = public._w('mismodia') and user_id = :ana));
select public.chk('follows joined, a bell of hers kept',
  (select jsonb_object_agg(k.name, f.following || ' ' || f.bell) = '{"suma": "true true", "sigue": "true false"}'
     from servicio.follow f join public._k k on k.id = f.workspace_id where f.user_id = :ana));
select public.chk('her phone''s secret is hers now', (select user_id = :ana from servicio.neighbour_key where id = :'llave'));
select public.chk('and the other account is gone, with nothing left of it',
  not exists (select 1 from auth.users where id = :sin)
  and not exists (select 1 from servicio.loyalty_card where user_id = :sin)
  and not exists (select 1 from servicio.card_reward where user_id = :sin)
  and not exists (select 1 from servicio.follow where user_id = :sin));
select public._as(:ana, format('select public.join_my_account(%L)', :'tok')) as r \gset
select public._as(:otra, format('select public.join_my_account(%L)', :'tok')) as s \gset
select public.chk('⚠️ asked again it repeats its answer and gives nothing more; to anybody else it is spent',
  :'r'::jsonb = :'j'::jsonb and :'s'::jsonb = '{"result": "no_valido"}' and public._card(public._w('suma'), :ana) = '3/4 0',
  concat_ws(' ', :'r', :'s'));

select public._as(:sin, 'select public.reserve_plate(gen_random_uuid(), gen_random_uuid(), 1, now(), ''efectivo'')') as r \gset
select public._as(:sin, 'select to_jsonb(public.onboard_workspace(''Mi fonda'', true, null, ''cocina''))') as s \gset
select public.chk('an id with no login: neither of the two, a business refused as it always was',
  :'r'::jsonb ->> 'error' = '42501' and :'s'::jsonb ->> 'error' = '23503', concat_ws(' ', :'r', :'s'));
select servicio.give_card_stamps(public._w('nueva'), :sin, now(), :cook, 'su_codigo', null, 1, null) ->> 'result' as r \gset
select public.chk('a stamp on its way to the joined account lands on her saved one',
  :'r' = 'sello' and public._card(public._w('nueva'), :ana) = '3/4 1'
  and not exists (select 1 from servicio.card_stamp where user_id = :sin), public._card(public._w('nueva'), :ana));

select public._as(:sin2, 'select public.make_join_token()') ->> 'token' as tok2 \gset
select public._as(:sin3, 'select public.make_join_token()') ->> 'token' as tok3 \gset
update auth.users set is_anonymous = false, email = 'sin2@0138.invalid' where id = :sin2;
update servicio.join_token set expires_at = now() where user_id = :sin3;
select public.chk('⚠️ it lasts ninety days, as long as the account it opens can go unused',
  (select bool_and(expires_at - made_at = interval '90 days') from servicio.join_token where user_id = :sin2));
select public._as(:ana, format('select public.join_my_account(%L)', :'tok2')) as r \gset
select public._as(:ana, format('select public.join_my_account(%L)', :'tok3')) as s \gset
select public.chk('⚠️ saved meanwhile, it stays its own; past its days, the token is nothing',
  :'r'::jsonb = '{"result": "ya_guardada"}' and :'s'::jsonb = '{"result": "no_valido"}'
  and (select count(*) = 2 from auth.users where id in (:sin2, :sin3)), concat_ws(' ', :'r', :'s'));
-- She signs in, loses her signal before joining, and comes back eleven weeks later; the nightly job ran meanwhile.
select public._login(:tarde, true, null, now() - interval '80 days') \g /dev/null
select public._as(:tarde, 'select public.make_join_token()') ->> 'token' as tokt \gset
update servicio.join_token set made_at = made_at - interval '80 days', expires_at = expires_at - interval '80 days' where user_id = :tarde;
select public._stamps(public._w('tarde'), :tarde, :cook, 3, 1) \g /dev/null
select servicio.forget_accounts_with_no_data() \g /dev/null
select public._as(:ana, format('select public.join_my_account(%L)', :'tokt')) as r \gset
select public._as(:otra, format('select public.join_my_account(%L)', :'tokt')) as s \gset
select public.chk('⚠️ back eighty days later her stamps are joined, once, and to nobody else',
  :'r'::jsonb ->> 'result' = 'juntada' and :'r'::jsonb ->> 'stamps' = '3' and :'s'::jsonb = '{"result": "no_valido"}'
  and public._card(public._w('tarde'), :ana) = '3/4 0' and not exists (select 1 from auth.users where id = :tarde),
  concat_ws(' ', :'r', :'s'));
select public.chk('saved, it may now open a business',
  public._as(:sin2, 'select to_jsonb(public.onboard_workspace(''Ya guardada'', true, null, ''cocina''))') -> 'error' is null);


-- ---- 6. ninety days unused -----------------------------------------------------------------
select public._login(:tel, true, null, now() - interval '91 days'), public._login(:vieja, true, null, now() - interval '91 days'), public._login(:usada, true, null, now() - interval '91 days'),
       public._login(:sello, true, null, now() - interval '91 days'), public._login(:guard, false, 'guard@0138.invalid', now() - interval '400 days') \g /dev/null
insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at)
values (gen_random_uuid(), :vieja, now() - interval '91 days', now() - interval '91 days', null),
       (gen_random_uuid(), :usada, now() - interval '91 days', now() - interval '2 days', (now() - interval '2 days') at time zone 'UTC');
insert into servicio.push_token (user_id, app, token, platform, allowed, seen_at)
values (:tel, 'itacate', 'ExponentPushToken[t0138]', 'ios', true, now() - interval '3 days');
select public._stamps(public._w('nueva'), :sello, :cook, 1, 5) \g /dev/null
-- The counter's computer (card wera-mx/pendientes#50): an account with no data that belongs to a kitchen, one open and
-- one closed, neither used for over a year. Written past the trigger, which refuses it until that card opens the way.
select public._login(:caja, true, null, now() - interval '400 days'), public._login(:cajab, true, null, now() - interval '400 days') \g /dev/null
set local session_replication_role = replica;
insert into public.workspace_member (workspace_id, user_id, role, is_active, display_name)
values (public._w('nueva'), :caja, 'staff', true, 'Computadora'), (public._w('nueva'), :cajab, 'staff', false, 'Computadora');
set local session_replication_role = origin;
select servicio.forget_accounts_with_no_data() as n \gset
select public.chk('⚠️ only the unused one goes: not one used two days ago, not one whose phone was seen, not one stamped, never a saved account',
  :n = 1 and not exists (select 1 from auth.users where id = :vieja)
  and (select count(*) = 5 from auth.users where id in (:usada, :tel, :sello, :guard, :sin3)), :'n');
select servicio.forget_accounts_with_no_data(now() + interval '100 days') as n \gset
select public.chk('and the rest in their turn, the stamps the kitchen gave still counted; the spent tokens too',
  :n = 4 and exists (select 1 from auth.users where id = :guard)
  and exists (select 1 from servicio.card_stamp where workspace_id = public._w('nueva') and user_id is null)
  and not exists (select 1 from servicio.join_token), :'n');
select public.chk('⚠️⚠️ the counter''s computer is never forgotten, open or closed, and its place in the team stays',
  (select count(*) = 2 from auth.users where id in (:caja, :cajab))
  and (select count(*) = 2 from public.workspace_member where user_id in (:caja, :cajab))
  and not servicio.delete_account_with_no_data(:caja) and not servicio.delete_account_with_no_data(:cajab));
select public._as(:caja, 'select public.make_join_token()') ->> 'token' as tokc \gset
select public._as(:guard, format('select public.join_my_account(%L)', :'tokc')) as r \gset
select public.chk('⚠️ nor joined into anybody''s account by whoever stands at it',
  :'r'::jsonb ->> 'error' = '55000' and exists (select 1 from auth.users where id = :caja), :'r');
select public.chk('⚠️ the deleting itself refuses a saved account',
  not servicio.delete_account_with_no_data(:guard) and exists (select 1 from auth.users where id = :guard));


-- ---- 7. Discord's line ---------------------------------------------------------------------
create table public._said (n serial, words text);
create or replace function servicio.avisar_a_wera(p_texto text) returns void language sql security definer set search_path = ''
as $$ insert into public._said (words) values (p_texto) $$;
select count(*) + 1 as saved from auth.users where not is_anonymous \gset
select public._login(:sin, true) \g /dev/null
select count(*) as antes from public._said \gset
update auth.users set updated_at = now() where id = :sin;
update auth.users set is_anonymous = false, raw_app_meta_data = '{"provider":"google"}' where id = :sin;
select public.chk('⚠️ *Empezar* says nothing; saving it says one line, and counts the saved ones',
  :antes = 0 and (select array_agg(words) = array[format('👤 Nueva cuenta (con Google). Ya son %s cuentas.', :saved)] from public._said),
  (select string_agg(words, ' | ') from public._said));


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
  if (select count(*) from public._verify) <> 40 then
    raise exception 'expected 40 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
