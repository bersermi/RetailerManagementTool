-- ============================================================================
-- 0107 — several stamps a day, and days counted from her first stamp (`10.9o`;
-- the owner's rulings of 2026-12-12). What a kitchen saves and gives is done AS
-- HER, under `set role authenticated` with her claims, by the neighbour's own
-- code worked out from her phone's secret; stamps of other days are given as
-- postgres through `servicio.give_card_stamp`, the path every stamp takes.
--
-- Section 1 the shape. Section 2 a campaign: *por cuatro, la quinta gratis* in one
-- visit — several at once, the day's limit, no limit, a give sent twice, a build
-- that names no give, her own scan, the handover. Section 3 the two choices: kept,
-- cleared, refused, and what moves a card that is going. Section 4 from her first
-- stamp: what she reads, what the night erases, the reminder's words. Section 5
-- what the screens read. Section 6 her numbers: one day, one visit.
--
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK, so `now()` is one moment throughout. A
-- refused call is made through `_try`, whose handler undoes whatever it began.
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

create function public._try(p_sql text)
returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate;
end;
$$;

-- One call as somebody signed in; its answer, or {"error": its code}.
create function public._as(p_who uuid, p_sql text)
returns jsonb language plpgsql as $$
declare v_body jsonb;
begin
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_who), true);
  set local role authenticated;
  begin
    execute p_sql into v_body;
  exception when others then
    v_body := jsonb_build_object('error', sqlstate);
  end;
  reset role;
  return v_body;
end;
$$;

create function public._kitchen(p_owner uuid, p_name text)
returns uuid language plpgsql as $$
declare v_ws uuid;
begin
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_owner), true);
  v_ws := public.onboard_workspace(p_display_name => p_name, p_kind => 'cocina');
  update public.location set street = 'Sabino', street_number = '99', colonia = 'Santa María la Ribera',
                             city = 'Ciudad de México'
   where workspace_id = v_ws;
  return v_ws;
end;
$$;

-- Her phone's secret, and her code now.
create table public._key (who uuid primary key, key uuid, secret text);
create function public._phone(p_who uuid)
returns void language plpgsql as $$
declare v jsonb := public._as(p_who, 'select public.register_my_key()');
begin
  insert into public._key values (p_who, (v ->> 'key')::uuid, v ->> 'secret');
end;
$$;
create function public._code(p_who uuid)
returns text language sql as $$
  select servicio.hotp(decode(k.secret, 'hex'), servicio.code_minute(now())) from public._key k where k.who = p_who
$$;

-- *Dar sello*: p_owner's phone scanned p_her code and gives p_n, as the give p_give. With no
-- p_give, the call of every build before `10.9o`.
create function public._give(p_owner uuid, p_ws uuid, p_her uuid, p_n integer, p_give uuid)
returns jsonb language sql as $$
  select public._as(p_owner, case
    when p_give is null and p_n is null then format('select public.give_stamp(%L, %L)', p_ws, public._code(p_her))
    when p_give is null then format('select public.give_stamp(%L, %L, p_stamps => %s)', p_ws, public._code(p_her), p_n)
    else format('select public.give_stamp(p_workspace_id => %L, p_code => %L, p_stamps => %s, p_give => %L)',
                p_ws, public._code(p_her), p_n, p_give) end)
$$;
-- What a give answered, short: result/given/won/stamps/stamps_today.
create function public._said(p jsonb)
returns text language sql as $$
  select coalesce(p ->> 'error', concat_ws('/', p ->> 'result', p ->> 'given', p ->> 'won', p ->> 'stamps', p ->> 'stamps_today'))
$$;
create function public._set(p_owner uuid, p_ws uuid, p_rest text)
returns jsonb language sql as $$
  select public._as(p_owner, format('select public.set_card_terms(%L, %s)', p_ws, p_rest))
$$;
-- Her card there: stamps, and the terms it is on.
create function public._card(p_ws uuid, p_user uuid)
returns text language sql as $$
  select concat_ws('/', c.stamps, t.stamps, coalesce(t.per_day::text, 'sin'), case when t.from_first then 'primero' else 'último' end)
    from servicio.loyalty_card c join servicio.card_terms t on t.id = c.terms_id
   where c.workspace_id = p_ws and c.user_id = p_user
$$;
create function public._rows(p_ws uuid, p_user uuid)
returns integer language sql as $$
  select count(*)::integer from servicio.card_stamp s where s.workspace_id = p_ws and s.user_id = p_user
$$;

\set mari '''0107aaaa-0000-4000-8000-000000000001'''
\set nora '''0107aaaa-0000-4000-8000-000000000002'''
\set olga '''0107aaaa-0000-4000-8000-000000000003'''
\set pepa '''0107aaaa-0000-4000-8000-000000000004'''
\set ana  '''0107cccc-0000-4000-8000-000000000001'''
\set beto '''0107cccc-0000-4000-8000-000000000002'''
\set cata '''0107cccc-0000-4000-8000-000000000003'''
\set dani '''0107cccc-0000-4000-8000-000000000004'''
\set eva  '''0107cccc-0000-4000-8000-000000000005'''
\set fede '''0107cccc-0000-4000-8000-000000000006'''
\set g1   '''0107dddd-0000-4000-8000-000000000001'''
\set g2   '''0107dddd-0000-4000-8000-000000000002'''
\set g3   '''0107dddd-0000-4000-8000-000000000003'''
\set g4   '''0107dddd-0000-4000-8000-000000000004'''
\set g5   '''0107dddd-0000-4000-8000-000000000005'''
\set g6   '''0107dddd-0000-4000-8000-000000000006'''
\set g7   '''0107dddd-0000-4000-8000-000000000007'''
\set r1   '''0107eeee-0000-4000-8000-000000000001'''
\set r2   '''0107eeee-0000-4000-8000-000000000002'''

insert into auth.users (id, email, raw_user_meta_data)
select u.id::uuid, u.id || '.0107@example.mx', jsonb_build_object('full_name', u.name)
  from (values (:mari, 'Mari 0107'), (:nora, 'Nora 0107'), (:olga, 'Olga 0107'), (:pepa, 'Pepa 0107'),
               (:ana, 'Ana Ruiz'), (:beto, 'Beto Ríos'), (:cata, 'Cata Mora'), (:dani, 'Dani Paz'),
               (:eva, 'Eva Sol'), (:fede, 'Fede Luna')) u(id, name);

update servicio.feature_switch set is_on = true where name = 'tarjeta';

select public._kitchen(:mari, 'Bar Mari 0107') as ws_m, public._kitchen(:nora, 'Cocina Nora 0107') as ws_n,
       public._kitchen(:olga, 'Cocina Olga 0107') as ws_o, public._kitchen(:pepa, 'Cocina Pepa 0107') as ws_p \gset
select public._phone(:ana), public._phone(:beto), public._phone(:cata), public._phone(:dani), public._phone(:eva);


-- ---- 1. the shape ---------------------------------------------------------------------
select public.chk('1.1 card_terms: per_day 1 unless said, 1 to 12, NULL no limit; from_first false unless said, never NULL',
  (select pg_get_expr(d.adbin, d.adrelid) = '1' and not a.attnotnull
     from pg_attribute a join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where a.attrelid = 'servicio.card_terms'::regclass and a.attname = 'per_day')
  and (select pg_get_expr(d.adbin, d.adrelid) = 'false' and a.attnotnull
         from pg_attribute a join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
        where a.attrelid = 'servicio.card_terms'::regclass and a.attname = 'from_first')
  and (select pg_get_constraintdef(c.oid) from pg_constraint c
        where c.conrelid = 'servicio.card_terms'::regclass and c.conname = 'card_terms_per_day')
      = 'CHECK (((per_day >= 1) AND (per_day <= 12)))');
select public.chk('1.2 card_stamp: one a day is no longer the table''s; her own scan still is, and a give''s stamps are each once',
  not exists (select 1 from pg_constraint c where c.conrelid = 'servicio.card_stamp'::regclass and c.conname = 'card_stamp_one_a_day')
  and (select count(*) from pg_index i join pg_class k on k.oid = i.indexrelid
        where i.indrelid = 'servicio.card_stamp'::regclass and i.indisunique
          and k.relname in ('card_stamp_one_self_scan_a_day', 'card_stamp_one_give')) = 2);
select public.chk('1.3 give_stamp and set_card_terms are one function each, definers with an empty path, for the signed-in alone; the helpers are nobody''s',
  (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('give_stamp', 'set_card_terms')) = 2
  and (select bool_and(p.prosecdef and p.proconfig = array['search_path=""'] and has_function_privilege('authenticated', p.oid, 'execute')
                       and not has_function_privilege('anon', p.oid, 'execute'))
         from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('give_stamp', 'set_card_terms'))
  and (select bool_and(not has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute'))
         from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname in ('card_ends', 'give_card_stamps', 'give_card_stamp')));
-- ⚠️ THE ONE PLACE A CARD'S END IS WORKED OUT: a reading that adds the days to her last stamp by
-- itself would be wrong for every card counted from its first.
select public.chk('1.4 no function but card_ends works a card''s end out of its stamps: none adds days to last_stamp_at',
  not exists (select 1 from pg_proc p where p.pronamespace in ('servicio'::regnamespace, 'public'::regnamespace)
                and p.prosrc ~ 'last_stamp_at *\+'),
  (select string_agg(p.proname, ', ') from pg_proc p where p.pronamespace in ('servicio'::regnamespace, 'public'::regnamespace)
      and p.prosrc ~ 'last_stamp_at *\+'));


-- ---- 2. a campaign -------------------------------------------------------------------------
-- Mari: four stamps, up to four a day. Nora: four stamps, no limit. Olga: an older build's card.
select public._set(:mari, :'ws_m', $q$'Una orden de tacos', 4, 30, '', 4, false$q$) as m_set,
       public._set(:nora, :'ws_n', $q$'Una orden de tacos', 4, 30, '', 0, false$q$) as n_set,
       public._set(:olga, :'ws_o', $q$'Una orden de tacos', 8, 30$q$) as o_set \gset
select public.chk('2.1 up to four a day, no limit (0), and an older build''s call with four arguments: one a day, from her last',
  :'m_set'::jsonb -> 'terms' ->> 'per_day' = '4' and :'m_set'::jsonb -> 'terms' -> 'from_first' = 'false'
  and :'n_set'::jsonb -> 'terms' -> 'per_day' = 'null'
  and :'o_set'::jsonb -> 'terms' ->> 'per_day' = '1' and :'o_set'::jsonb -> 'terms' -> 'from_first' = 'false',
  concat_ws(' ', :'m_set', :'n_set', :'o_set'));

select public._give(:mari, :'ws_m', :ana, 3, :g1) as a1 \gset
select public.chk('2.2 three at once, her first ever there: primer, 3 of 4, three rows of one give',
  public._said(:'a1') = 'primer/3/0/3/3' and public._rows(:'ws_m', :ana) = 3
  and (select array_agg(s.count_after order by s.seq) from servicio.card_stamp s where s.give_id = :g1) = '{1,2,3}',
  :'a1');
select public._give(:mari, :'ws_m', :ana, 3, :g1) as a1_again \gset
select public.chk('2.3 the same give sent again — its answer was lost — gives nothing more and says what it gave',
  public._said(:'a1_again') = 'primer/3/0/3/3' and public._rows(:'ws_m', :ana) = 3, :'a1_again');
select public._give(:mari, :'ws_m', :ana, 3, :g2) as a2 \gset
select public.chk('2.4 three more with one left today: one given, the card completed the same day, its reward won, back to zero',
  public._said(:'a2') = 'gano/1/1/0/4' and public._rows(:'ws_m', :ana) = 4 and public._card(:'ws_m', :ana) is null
  and (select count(*) from servicio.card_reward r where r.workspace_id = :'ws_m' and r.user_id = :ana) = 1,
  :'a2');
select public._give(:mari, :'ws_m', :ana, 1, :g3) as a3, public._give(:mari, :'ws_m', :ana, 3, :g2) as a2_again \gset
select public.chk('2.5 four today: no more (ya_hoy, nothing given); and the give that won, sent again, still says it won',
  public._said(:'a3') = 'ya_hoy/0/0/0/4' and public._said(:'a2_again') = 'gano/1/1/0/4' and public._rows(:'ws_m', :ana) = 4,
  concat_ws(' ', :'a3', :'a2_again'));

select public._give(:nora, :'ws_n', :ana, 9, :g4) as n9, public._give(:nora, :'ws_n', :ana, 4, :g5) as n4 \gset
select public.chk('2.6 no limit: nine at once on a card of four are two rewards and one on the next card; four more, another',
  public._said(:'n9') = 'gano/9/2/1/9' and public._said(:'n4') = 'gano/4/1/1/13'
  and (select count(*) from servicio.card_reward r where r.workspace_id = :'ws_n' and r.user_id = :ana and r.claimed_at is null) = 3
  and jsonb_array_length(:'n4'::jsonb -> 'rewards') = 3,
  concat_ws(' ', :'n9', :'n4'));

select public._give(:mari, :'ws_m', :beto, null, null) as b1, public._give(:mari, :'ws_m', :beto, null, null) as b2,
       public._give(:mari, :'ws_m', :beto, 3, null) as b3 \gset
select public.chk('2.7 a build that names no give gives one a day, whatever the kitchen chose: a send twice is harmless, as ever',
  public._said(:'b1') = 'primer/1/0/1/1' and public._said(:'b2') = 'ya_hoy/0/0/1/1' and public._said(:'b3') = 'ya_hoy/0/0/1/1'
  and public._rows(:'ws_m', :beto) = 1,
  concat_ws(' ', :'b1', :'b2', :'b3'));
select public.chk('2.8 none, thirteen, or a number missing is refused (22023), nothing given',
  public._said(public._give(:mari, :'ws_m', :beto, 0, :g6)) = '22023' and public._said(public._give(:mari, :'ws_m', :beto, 13, :g6)) = '22023'
  and public._said(public._as(:mari, format('select public.give_stamp(%L, %L, p_stamps => null)', :'ws_m', public._code(:beto)))) = '22023'
  and public._rows(:'ws_m', :beto) = 1);

-- She scans the kitchen's code from her table.
select public._as(:mari, format('select public.register_kitchen_key(%L)', :'ws_m')) ->> 'secret' as km \gset
select servicio.hotp(decode(:'km', 'hex'), servicio.code_minute(now())) as km_code \gset
select public._as(:cata, format('select public.stamp_with_code(%L, %L)', :'km_code', :'ws_m')) as c1,
       public._as(:cata, format('select public.stamp_with_code(%L, %L)', :'km_code', :'ws_m')) as c2,
       public._give(:mari, :'ws_m', :cata, 2, :g6) as c3 \gset
select public.chk('2.9 her own scan is one a day even where four are allowed; the kitchen''s hand gives the rest',
  :'c1'::jsonb ->> 'result' = 'primer' and :'c2'::jsonb ->> 'result' = 'ya_hoy' and public._said(:'c3') = 'sello/2/0/3/3',
  concat_ws(' ', :'c1', :'c2', :'c3'));

-- Reservations handed over: the trigger's own call, one per reservation.
select servicio.give_card_stamp(:'ws_m', :cata, now(), :mari, 'entrega', :r1) as h1,
       servicio.give_card_stamp(:'ws_m', :cata, now(), :mari, 'entrega', :r2) as h2 \gset
select public.chk('2.10 a handover takes the stamp she scanned herself that day as its own; a second reservation the same day is its own stamp',
  :'h1' = 'ya_hoy' and :'h2' = 'gano'
  and (select s.reservation_id = :r1 from servicio.card_stamp s where s.workspace_id = :'ws_m' and s.user_id = :cata and s.via = 'codigo_cocina')
  and (select count(*) from servicio.card_stamp s where s.workspace_id = :'ws_m' and s.user_id = :cata and s.via = 'entrega') = 1,
  concat_ws(',', :'h1', :'h2'));
select servicio.give_card_stamp(:'ws_o', :dani, now(), :olga, 'entrega', :r1) as d1,
       servicio.give_card_stamp(:'ws_o', :dani, now(), :olga, 'entrega', :r2) as d2,
       public._give(:olga, :'ws_o', :dani, 2, :g7) as d3 \gset
select public.chk('2.11 a kitchen on one a day is as it was: the second handover and a give of two are ya_hoy',
  :'d1' = 'primer' and :'d2' = 'ya_hoy' and public._said(:'d3') = 'ya_hoy/0/0/1/1' and public._rows(:'ws_o', :dani) = 1,
  concat_ws(' ', :'d1', :'d2', :'d3'));


-- ---- 3. the two choices, and the cards going ------------------------------------------------
select servicio.give_card_stamp(:'ws_o', :eva, now() - interval '3 days', :olga, 'su_codigo', null) as e1 \gset
select public._set(:olga, :'ws_o', $q$'Una orden de tacos', 8, 30, null, 4, null$q$) as o4 \gset
select public.chk('3.1 from one a day to four is easier: the card going moves to it',
  public._card(:'ws_o', :eva) = '1/8/4/último', public._card(:'ws_o', :eva));
select public._set(:olga, :'ws_o', $q$'Una orden de tacos', 8, 30$q$) as o_old,
       (select count(*) from servicio.card_terms t where t.workspace_id = :'ws_o') as versions \gset
select public.chk('3.2 an older build saving the same four keeps the two it does not know, and writes no version',
  :'o_old'::jsonb -> 'terms' ->> 'per_day' = '4' and :'versions'::int = 2, :'o_old');
select public._set(:olga, :'ws_o', $q$'Una orden de tacos', 8, 30, null, 2, null$q$) is not null as o2 \gset
select public.chk('3.3 fewer a day is harder: her card keeps four', public._card(:'ws_o', :eva) = '1/8/4/último', public._card(:'ws_o', :eva));
savepoint her_own;
select public._give(:olga, :'ws_o', :eva, 5, '0107dddd-0000-4000-8000-000000000008') as e_own,
       public._give(:olga, :'ws_o', :beto, 5, '0107dddd-0000-4000-8000-000000000009') as b_new \gset
rollback to savepoint her_own;
select public.chk('3.3b the day''s limit is her card''s own: four for hers, while a new card takes the kitchen''s two',
  public._said(:'e_own') = 'sello/4/0/5/4' and public._said(:'b_new') = 'primer/2/0/2/2', concat_ws(' ', :'e_own', :'b_new'));
select public._set(:olga, :'ws_o', $q$'Una orden de tacos', 8, 60, null, 4, true$q$) as o_first \gset
select public.chk('3.4 from her first when hers counts from her last is harder, though the days are more: it keeps its own',
  :'o_first'::jsonb -> 'terms' -> 'from_first' = 'true' and public._card(:'ws_o', :eva) = '1/8/4/último', public._card(:'ws_o', :eva));
select servicio.give_card_stamp(:'ws_o', :fede, now() - interval '2 days', :olga, 'su_codigo', null) as f1 \gset
select public._card(:'ws_o', :fede) as fede_before \gset
select public._set(:olga, :'ws_o', $q$'Una orden de tacos', 8, 60, null, 0, false$q$) is not null as o_last \gset
select public.chk('3.5 back to counting from her last, and no limit, is easier for a card counted from its first: it moves',
  :'fede_before' = '1/8/4/primero' and public._card(:'ws_o', :fede) = '1/8/sin/último', concat_ws(' ', :'fede_before', public._card(:'ws_o', :fede)));
select public._set(:olga, :'ws_o', $q$'Una orden de tacos', 8, 0, null, null, true$q$) as o_never \gset
select public.chk('3.6 with Nunca nothing counts: from_first is not kept; and the limit chosen stays when it is not sent',
  :'o_never'::jsonb -> 'terms' -> 'from_first' = 'false' and :'o_never'::jsonb -> 'terms' -> 'per_day' = 'null', :'o_never');
select public.chk('3.7 thirteen a day, or a negative one, is refused (22023)',
  public._set(:olga, :'ws_o', $q$'Una orden de tacos', 8, 30, null, 13$q$) ->> 'error' = '22023'
  and public._set(:olga, :'ws_o', $q$'Una orden de tacos', 8, 30, null, -1$q$) ->> 'error' = '22023');


-- ---- 4. from her first stamp ------------------------------------------------------------------
-- Pepa's card: eight stamps, thirty days from the first. Ana began 29 days ago and came yesterday;
-- Beto began 31 days ago and came yesterday; Cata began 24 days ago and came today.
select public._set(:pepa, :'ws_p', $q$'Un postre', 8, 30, null, 1, true$q$) is not null as p_set \gset
select servicio.give_card_stamp(:'ws_p', u.id, now() - make_interval(days => d.days), :pepa, 'su_codigo', null)
  from (values (1, :ana::uuid, 29), (2, :ana::uuid, 1), (3, :beto::uuid, 29), (4, :cata::uuid, 24), (5, :cata::uuid, 0)) d(n, who, days)
  join lateral (select d.who as id) u on true
 order by d.n;
update servicio.loyalty_card set started_at = now() - interval '31 days', last_stamp_at = now() - interval '1 day', stamps = 5
 where workspace_id = :'ws_p' and user_id = :beto;
select public._as(:ana, 'select public.my_cards()') as ana_cards, public._as(:beto, 'select public.my_cards()') as beto_cards \gset
select public.chk('4.1 her stamp of yesterday does not move the date: it ends thirty days after her first',
  (select k ->> 'stamps' = '2' and k -> 'from_first' = 'true'
          and k ->> 'expires_on' = to_char((now() + interval '1 day') at time zone 'America/Mexico_City', 'YYYY-MM-DD')
     from jsonb_array_elements(:'ana_cards') k where k ->> 'id' = :'ws_p'),
  :'ana_cards');
select public.chk('4.2 thirty-one days after her first, the card is over though she came yesterday: no read shows it, hers or the kitchen''s',
  not exists (select 1 from jsonb_array_elements(:'beto_cards') k where k ->> 'id' = :'ws_p')
  and (public._as(:pepa, format('select public.kitchen_card(%L)', :'ws_p')) ->> 'cards')::int = 2
  and (select count(*) from servicio.card_holders(:'ws_p', now())) = 2,
  :'beto_cards');
savepoint night;
select servicio.forget_cards() as forgot \gset
select public._card(:'ws_p', :beto) is null and public._card(:'ws_p', :ana) is not null and public._card(:'ws_p', :cata) is not null as night_cards,
       (select coalesce(jsonb_object_agg(e.day, e.cards), '{}') from servicio.card_erased e where e.workspace_id = :'ws_p') as night_erased \gset
-- Back to before the night, for 4.4 — and the check below it, or it would go with it.
rollback to savepoint night;
select public.chk('4.3 the night erases it and no other, counted on the day its thirty ran out: yesterday',
  :'night_cards' = 't'
  and :'night_erased'::jsonb = jsonb_build_object(((now() - interval '1 day') at time zone 'America/Mexico_City')::date, 1),
  :'night_erased');
select servicio.give_card_stamp(:'ws_p', :beto, now(), :pepa, 'su_codigo', null) as beto_new \gset
select public.chk('4.4 her next stamp starts a new card, its thirty days from today; the old one counted once',
  :'beto_new' = 'sello' and public._card(:'ws_p', :beto) = '1/8/1/primero'
  and (select c.started_at = now() from servicio.loyalty_card c where c.workspace_id = :'ws_p' and c.user_id = :beto)
  and (select sum(e.cards) from servicio.card_erased e where e.workspace_id = :'ws_p') = 1);

-- The reminder: the rule's days before, at any hour here; told tomorrow, the day after Cata's stamp.
update servicio.notification_kind set is_on = true, send_at = '00:00', days_before = 7, min_days = 14 where kind = 'sellos';
select servicio.give_card_stamp(:'ws_n', :eva, now() - interval '24 days', :nora, 'su_codigo', null) as eva_last \gset
delete from servicio.notice where kind = 'sellos';
select servicio.queue_timed_notices(now() + interval '1 day') is not null as q1, servicio.queue_timed_notices(now() + interval '1 day') is not null as q2 \gset
select public.chk('4.5 the reminder of a card counted from its first says the date alone, once, though she came in its last days; from the last, as before',
  (select count(*) = 1 and bool_and(n.body = '2 de 8 sellos. Vencen el '
            || servicio.day_words(((now() + interval '6 days') at time zone 'America/Mexico_City')::date) || '.')
     from servicio.notice n where n.kind = 'sellos' and n.user_id = :cata and n.workspace_id = :'ws_p')
  and (select count(*) = 1 and bool_and(n.body like '1 de 4 sellos. Vencen el % si no vienes.')
         from servicio.notice n where n.kind = 'sellos' and n.user_id = :eva and n.workspace_id = :'ws_n'),
  (select string_agg(n.body, ' | ') from servicio.notice n where n.kind = 'sellos'));
select n.id as cata_notice from servicio.notice n where n.kind = 'sellos' and n.user_id = :cata and n.workspace_id = :'ws_p' \gset
select public.chk('4.6 and it is still true when it goes: the card ends the day it says',
  servicio.notice_still_true(:cata_notice, now()));


-- ---- 5. what the screens read ------------------------------------------------------------------
select public._as(:mari, format('select public.kitchen_card(%L)', :'ws_m')) as m_card \gset
select public.chk('5.1 the kitchen''s lines of today are one per give, with how many — Ana''s three (3 of 4), then the one that completed it',
  (select jsonb_agg(jsonb_build_array(l ->> 'kind', (l ->> 'stamps')::int, (l ->> 'given')::int) order by (l ->> 'given')::int desc)
     from jsonb_array_elements(:'m_card'::jsonb -> 'today') l where l ->> 'name' = 'Ana R.')
    = '[["sello", 3, 3], ["gano", 4, 1]]'::jsonb
  and (:'m_card'::jsonb ->> 'stamps_today')::int = (select count(*) from servicio.card_stamp s where s.workspace_id = :'ws_m'),
  :'m_card');
select public.chk('5.2 a give that completes two cards is three lines: 4, 4 and the one left over',
  (select jsonb_agg(jsonb_build_array(l ->> 'kind', (l ->> 'stamps')::int, (l ->> 'given')::int) order by o)
     from jsonb_array_elements(public._as(:nora, format('select public.kitchen_card(%L)', :'ws_n')) -> 'today') with ordinality x(l, o)
    where (l ->> 'of')::int = 4 and l ->> 'name' = 'Ana R.')
    @> '[["sello", 1, 1], ["gano", 4, 4], ["gano", 4, 4]]'::jsonb,
  public._as(:nora, format('select public.kitchen_card(%L)', :'ws_n')) ->> 'today');
select public._as(:mari, format('select public.card_of_code(%L, %L)', :'ws_m', public._code(:cata))) as seen \gset
select public.chk('5.3 the kitchen scanning her code reads the limit and how many she has today — what *Dar sello* offers',
  :'seen'::jsonb ->> 'result' = 'suya' and (:'seen'::jsonb ->> 'per_day')::int = 4 and (:'seen'::jsonb ->> 'stamps_today')::int = 4
  and :'seen'::jsonb -> 'stamped_today' = 'true',
  :'seen');
select date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00') as q0 \gset
select id as loc_p from public.location where workspace_id = :'ws_p' \gset
select public._as(:pepa, format($q$ select to_jsonb(public.publish_listing('0107bbbb-0000-4000-8000-000000000001', %L, %L::timestamptz,
         %L::timestamptz + interval '4 hours', '[{"name": "Comida corrida", "unit_price": "65.00", "quantity": 20}]'::jsonb)) $q$,
         :'loc_p', :'q0', :'q0')) as published \gset
select public.chk('5.4 the door carries both before her first stamp: what she starts on',
  (select k -> 'card' = '{"reward": "Un postre", "stamps": 8, "expiry_days": 30, "conditions": null, "per_day": 1, "from_first": true}'::jsonb
     from jsonb_array_elements(public._as(:dani, 'select public.on_offer_now()')) k where k ->> 'id' = :'ws_p'),
  :'published');


-- ---- 6. her numbers ------------------------------------------------------------------------------
select public._as(:nora, format('select public.kitchen_numbers(%L)', :'ws_n')) -> 'dia' as n_day \gset
select public.chk('6.1 thirteen stamps to one neighbour today are thirteen stamps and one visit',
  (:'n_day'::jsonb ->> 'stamps')::int = 13 and (:'n_day'::jsonb ->> 'visits')::int = 1, :'n_day');
-- Her account gone: two gives that day, two visits — never thirteen.
update servicio.card_stamp set user_id = null where workspace_id = :'ws_n' and user_id = :ana;
select public.chk('6.2 once her account is deleted each give stays one visit, never one per stamp',
  (public._as(:nora, format('select public.kitchen_numbers(%L)', :'ws_n')) -> 'dia' ->> 'visits')::int = 2);
-- Five neighbours who came twice, ten days apart, with three stamps each time: the gap is ten days.
insert into servicio.card_stamp (workspace_id, user_id, day, given_at, given_by, via, count_after, of_stamps, give_id, seq)
select :'ws_n', ('0107ffff-0000-4000-8000-00000000000' || p)::uuid, (w.at at time zone 'America/Mexico_City')::date, w.at, :nora, 'su_codigo',
       w.k * 3 + s, 12, ('0107ffff-0000-4000-8000-0000000000' || w.k || p)::uuid, s
  from generate_series(1, 5) p, generate_series(1, 3) s,
       lateral (values (0, now() - interval '10 days'), (1, now())) w(k, at);
select public.chk('6.3 the median days between visits reads her days, not her stamps: ten, not zero',
  (public._as(:nora, format('select public.kitchen_numbers(%L)', :'ws_n')) -> 'dia' ->> 'return_days')::int = 10,
  public._as(:nora, format('select public.kitchen_numbers(%L)', :'ws_n')) -> 'dia' ->> 'return_days');
-- The same five at a kitchen whose days count from the first, at moments already past.
create function public._going(p_first boolean, p_at timestamptz) returns integer language sql as $$
  select servicio.cards_going_at(
    (select array_agg(s) from servicio.card_stamp s where s.user_id::text like '0107ffff%'),
    array(select row(gen_random_uuid(), gen_random_uuid(), 'x', 12, 14, now() - interval '90 days', gen_random_uuid(), null, null, null, 1, p_first)::servicio.card_terms),
    p_at)
$$;
select public.chk('6.4 how many cards were going at a past moment asks the same end: fourteen days after the first, gone; after the last, still going',
  public._going(false, now() + interval '5 days') = 5 and public._going(true, now() + interval '5 days') is null
  and public._going(true, now() + interval '3 days') = 5);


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
  if (select count(*) from public._verify) <> 37 then
    raise exception 'expected 37 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
