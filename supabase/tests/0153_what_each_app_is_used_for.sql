-- ============================================================================
-- 0153 — what each app is used for, on its own Discord channel.
--
-- As `0070`'s suite: what is asserted is what lands in pg_net's QUEUE, and THE WHOLE
-- SUITE IS ONE TRANSACTION THAT ROLLS BACK, so nothing is ever sent. It uses only what
-- the database had at `0112`, because the hosted project may take `0153` before
-- `0113`–`0152`: it was run on both.
--
--   1 with no webhook nothing is queued and nothing is refused · 2 each thing done, one
--   line, on its own app's channel · 3 Cocina Demo · 4 nobody is named · 5 the day in
--   counts · 6 a broken sender never costs a reservation · 7 the walls and the job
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

-- What was queued after an id: channel and words.
create function public._q(p_after bigint)
returns text language sql as $$
  select coalesce(string_agg(split_part(q.url, '/', 4) || '> '
                             || (convert_from(q.body, 'UTF8')::jsonb ->> 'content'), ' | ' order by q.id), '')
    from net.http_request_queue q where q.id > p_after
$$;
create function public._last() returns bigint language sql as $$
  select coalesce(max(id), 0) from net.http_request_queue $$;

\set mari '''0153aaaa-0000-4000-8000-000000000001'''
\set demo '''0153aaaa-0000-4000-8000-000000000002'''
\set real '''0153aaaa-0000-4000-8000-000000000003'''
\set ana  '''0153aaaa-0000-4000-8000-000000000004'''
\set beto '''0153aaaa-0000-4000-8000-000000000005'''
\set l0   '''0153bbbb-0000-4000-8000-000000000000'''
\set l1   '''0153bbbb-0000-4000-8000-000000000001'''
\set ld   '''0153bbbb-0000-4000-8000-000000000002'''
\set r0   '''0153cccc-0000-4000-8000-000000000000'''
\set r1   '''0153cccc-0000-4000-8000-000000000001'''
\set r2   '''0153cccc-0000-4000-8000-000000000002'''
\set r3   '''0153cccc-0000-4000-8000-000000000003'''

delete from vault.secrets where name like 'discord_%';

insert into auth.users (id, created_at, email, raw_user_meta_data)
select u.id::uuid, now(), u.name || '.0153@example.mx', jsonb_build_object('full_name', u.name || ' Zurita0153')
  from (values (:mari, 'mari'), (:demo, 'demo'), (:real, 'real'), (:ana, 'ana'), (:beto, 'beto')) u (id, name);

create function public._cocina(p_user uuid, p_name text)
returns uuid language plpgsql as $$
declare v uuid;
begin
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_user), true);
  set local role authenticated;
  v := public.onboard_workspace(p_display_name => p_name, p_kind => 'cocina');
  reset role;
  return v;
end $$;

create function public._publica(p_user uuid, p_ws uuid, p_id uuid)
returns void language plpgsql as $$
declare v_loc uuid; v_q timestamptz := date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00');
begin
  select id into v_loc from public.location where workspace_id = p_ws;
  perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_user), true);
  set local role authenticated;
  perform public.publish_listing(p_id, v_loc, v_q, v_q + interval '4 hours',
    '[{"name": "Comida corrida", "unit_price": "65.00", "quantity": 20}]'::jsonb);
  reset role;
end $$;

create function public._aparta(p_id uuid, p_listing uuid, p_buyer uuid, p_code integer)
returns void language sql as $$
  insert into public.reservation (id, workspace_id, location_id, listing_id, buyer_id, code, pickup_at, pickup_day,
                                  held_until, payment, eat)
  select p_id, l.workspace_id, l.location_id, l.id, p_buyer, p_code, l.pickup_start, current_date, l.pickup_end,
         'efectivo', 'llevar'
    from public.listing l where l.id = p_listing
$$;

-- ---- 1. No webhook: nothing queued, everything done ----------------------------------------
select public._last() as q \gset
select public._cocina(:real, 'Fonda Real 0153') as ws_r \gset
select public._publica(:real, :'ws_r', :l0);
select public._aparta(:r0, :l0, :beto, 101);
select servicio.avisar_resumenes_de_uso();
select public.chk('1.1 with no webhook nothing is queued, and the kitchen, the offer and the reservation are there',
  public._q(:q) = '' and exists (select 1 from public.reservation where id = :r0), public._q(:q));

select vault.create_secret('http://127.0.0.1:9/general', 'discord_avisos_webhook') is not null as a \gset
select public._last() as q \gset
select public._cocina(:demo, 'Cocina Demo') as ws_d \gset
select public.chk('1.2 with only the general channel, a new kitchen is told there, in 0098''s words',
  public._q(:q) ~ '^general> 🍲 Nueva cocina en Wera Cocina\. Ya son \d+ cocinas\.$', public._q(:q));

select vault.create_secret('http://127.0.0.1:9/vecinos', 'discord_uso_vecinos_webhook') is not null as a,
       vault.create_secret('http://127.0.0.1:9/cocina',  'discord_uso_cocina_webhook')  is not null as b \gset

-- ---- 2. Each thing done, one line, on its own channel ----------------------------------------
select public._last() as q0 \gset
select public._cocina(:mari, 'PRUEBA Zurita0153') as ws_m \gset
select public.chk('2.1 a tester''s kitchen, on Wera Cocina''s channel and not on the general one',
  public._q(:q0) ~ '^cocina> 🍲 Nueva cocina de prueba en Wera Cocina\. Ya son \d+ cocinas\.$', public._q(:q0));

select public._last() as q \gset
select public._publica(:mari, :'ws_m', :l1);
select public.chk('2.2 an offer', public._q(:q) = 'cocina> 📣 Una cocina de prueba publicó una oferta.', public._q(:q));

select public._last() as q \gset
select public._aparta(:r1, :l1, :ana, 102);
select public._aparta(:r2, :l0, :ana, 103);
select public.chk('2.3 a reservation at a tester''s kitchen, and at any other',
  public._q(:q) = 'vecinos> 🛍️ Un vecino apartó en una cocina de prueba. | vecinos> 🛍️ Un vecino apartó en una cocina.',
  public._q(:q));

select public._last() as q \gset
update public.reservation set handed_over_at = now(), handed_over_by = :mari where id = :r1;
update public.reservation set picked_up_at = now() where id = :r1;
update public.reservation set cancelled_at = now() where id = :r2;
select public.chk('2.4 handed over is the kitchen''s; picked up and cancelled are the neighbour''s',
  public._q(:q) = 'cocina> 🤝 Una cocina de prueba entregó un apartado. | vecinos> ✅ Un vecino marcó «Ya lo tengo» en una cocina de prueba. | vecinos> ↩️ Un vecino canceló su apartado en una cocina.',
  public._q(:q));

select public._last() as q \gset
update public.reservation set picked_up_at = now(), handed_over_at = now() where id = :r1;
update public.reservation set buyer_id = buyer_id where id = :r1;
select public.chk('2.5 written again, nothing is told twice', public._q(:q) = '', public._q(:q));

select public._last() as q \gset
insert into servicio.follow (user_id, workspace_id, following, bell) values (:ana, :'ws_m', false, true);
update servicio.follow set following = true where user_id = :ana;
update servicio.follow set following = true, bell = false where user_id = :ana;
insert into servicio.follow (user_id, workspace_id, following) values (:beto, :'ws_m', true);
insert into servicio.kitchen_rating (reservation_id, stars) values (:r1, 2);
select public.chk('2.6 a follow once — the bell alone is not one — and a rating, without its stars',
  public._q(:q) = 'vecinos> ❤️ Un vecino empezó a seguir a una cocina de prueba. | vecinos> ❤️ Un vecino empezó a seguir a una cocina de prueba. | vecinos> ⭐ Un vecino calificó a una cocina de prueba.',
  public._q(:q));

select public._last() as q \gset
insert into servicio.card_terms (workspace_id, reward, stamps, created_by, replaced_at) values (:'ws_m', 'Un agua', 5, :mari, now());
insert into servicio.card_terms (workspace_id, reward, stamps, created_by) values (:'ws_m', 'Un postre', 6, :mari);
insert into servicio.promotion (id, workspace_id, kind, what, days, starts_on, ends_on, conditions)
values (gen_random_uuid(), :'ws_m', 'nuevo', 'Mole', '{1,2,3,4,5,6,7}', current_date, current_date + 7, 'Hasta agotar.');
insert into servicio.promotion (id, workspace_id, kind, what, days, starts_on, ends_on, conditions)
values (gen_random_uuid(), :'ws_m', 'nuevo', 'Pozole', '{1,2,3,4,5,6,7}', current_date, current_date + 7, 'Hasta agotar.');
insert into servicio.kitchen_menu (workspace_id, body) values (:'ws_m', '# Desayunos');
select public.chk('2.7 the card, the promotion and the menu: the first of each, and no more',
  public._q(:q) = 'cocina> 💳 Una cocina de prueba hizo su tarjeta de lealtad. | cocina> 🎉 Una cocina de prueba hizo su primera promoción. | cocina> 📖 Una cocina de prueba escribió su menú.',
  public._q(:q));

-- ---- 3. Cocina Demo ---------------------------------------------------------------------------
select public._last() as q \gset
select public._publica(:demo, :'ws_d', :ld);
select public.chk('3.1 what its robot publishes is told to nobody', public._q(:q) = '', public._q(:q));
select public._aparta(:r3, :ld, :beto, 104);
select public.chk('3.2 a neighbour who reserves there is', public._q(:q) = 'vecinos> 🛍️ Un vecino apartó en Cocina Demo.', public._q(:q));

-- ---- 4. Nobody named ---------------------------------------------------------------------------
select public.chk('4.1 no person, no kitchen, no email, no id in anything queued',
  public._q(:q0) !~* '0153|zurita|fonda|@', public._q(:q0));
select public.chk('4.2 every message pings nobody',
  not exists (select 1 from net.http_request_queue q where q.id > :q0
               and convert_from(q.body, 'UTF8')::jsonb -> 'allowed_mentions' -> 'parse' is distinct from '[]'::jsonb));

-- ---- 5. The day in counts ------------------------------------------------------------------------
-- Old enough to be quiet: Beto's first reservation and the real kitchen, five days ago.
update public.reservation set created_at = now() - interval '5 days' where id in (:r0, :r3);
update servicio.follow set since = now() - interval '5 days' where user_id = :beto;
update public.workspace set created_at = now() - interval '5 days' where id = :'ws_r';
update public.listing set created_at = now() - interval '5 days' where id = :l0;
select public._last() as q \gset
select servicio.avisar_resumenes_de_uso();
select public.chk('5.1 two messages, one on each channel',
  (select string_agg(split_part(url, '/', 4), ' ' order by id) from net.http_request_queue where id > :q) = 'vecinos cocina');
select public.chk('5.2 the neighbours'' day', servicio.resumen_de_uso('vecinos') =
E'📊 **Wera (vecinos), últimas 24 horas**\nVecinos que hicieron algo: **1**\nApartados: 2 (1 en Cocina Demo o de prueba) · cancelados: 1 · «Ya lo tengo»: 1\nCocinas seguidas: 1 · calificaciones: 1\nCuentas nuevas, de cualquiera de las apps: 5\nEn 14 días hicieron algo 2 vecinos; sin hacer nada en los últimos 3: 1.',
  servicio.resumen_de_uso('vecinos'));
select public.chk('5.3 the kitchens'' day, without Cocina Demo', servicio.resumen_de_uso('cocina') =
E'📊 **Wera Cocina, últimas 24 horas**\nCocinas que hicieron algo: **1** (1 de prueba)\nCocinas nuevas: 1 · ofertas publicadas: 1 · apartados entregados: 1\nTarjetas de lealtad nuevas: 1 · promociones: 2\nEn 14 días hicieron algo 2 cocinas; sin hacer nada en los últimos 3: 1.\n_Sin contar a Cocina Demo._',
  servicio.resumen_de_uso('cocina'));
select public.chk('5.4 no third app: nothing sent, nothing raised',
  servicio.resumen_de_uso('tienda') is null and not servicio.avisar_uso('tienda', 'hola'));

-- ---- 5b. Whoever says no ----------------------------------------------------------------------------
select public.chk('5.5 an email nobody has changes nothing',
  servicio.no_contar_uso('nadie.0153@example.mx') like 'NADA CAMBIÓ%' and not exists (select 1 from servicio.fuera_de_uso));
select servicio.no_contar_uso(' ANA.0153@example.mx ') as a, servicio.no_contar_uso('mari.0153@example.mx') as b \gset
select public._last() as q \gset
select public._aparta('0153cccc-0000-4000-8000-000000000007', :l0, :ana, 107);
update public.reservation set picked_up_at = now(), handed_over_at = now(), handed_over_by = :real
 where id = '0153cccc-0000-4000-8000-000000000007';
select public.chk('5.6 what she does is not told; what the kitchen did is',
  public._q(:q) = 'cocina> 🤝 Una cocina entregó un apartado.', public._q(:q));
select public._last() as q \gset
select public._publica(:mari, :'ws_m', '0153bbbb-0000-4000-8000-000000000009');
select public._cocina(:mari, 'Otra Prueba 0153') is not null as x \gset
select public._aparta('0153cccc-0000-4000-8000-000000000008', :l1, :beto, 108);
select public.chk('5.7 nor what a kitchen whose owner said no does; a neighbour who reserves there is',
  public._q(:q) = 'vecinos> 🛍️ Un vecino apartó en una cocina de prueba.', public._q(:q));
select public.chk('5.8 and neither is in a count',
  not exists (select 1 from servicio.movimientos_de_uso(now() - interval '14 days') m
               where m.quien in (:ana, :'ws_m')), servicio.resumen_de_uso('vecinos'));
delete from servicio.fuera_de_uso;

-- ---- 6. A message lost is never a reservation lost --------------------------------------------------
alter function servicio.clase_de_cocina(uuid) rename to clase_de_cocina_rota;
select public._aparta('0153cccc-0000-4000-8000-000000000009', :l1, :ana, 105);
select public.chk('6.1 with the line''s own function broken, the reservation is made',
  exists (select 1 from public.reservation where id = '0153cccc-0000-4000-8000-000000000009'));
alter function servicio.clase_de_cocina_rota(uuid) rename to clase_de_cocina;

-- ---- 7. The walls and the job ------------------------------------------------------------------------
select public.chk('7.1 no client role may run any of them, nor read who said no',
  not has_table_privilege('authenticated', 'servicio.fuera_de_uso', 'select') and (select count(*) = 9 and not bool_or(has_function_privilege('anon', p.oid, 'execute')
                                       or has_function_privilege('authenticated', p.oid, 'execute'))
     from pg_proc p
    where p.pronamespace = 'servicio'::regnamespace
      and p.proname in ('avisar_uso', 'clase_de_cocina', 'aviso_de_uso', 'aviso_tienda_nueva',
                        'movimientos_de_uso', 'resumen_de_uso', 'no_contar_uso', 'cocina_fuera_de_uso', 'avisar_resumenes_de_uso')));
select public.chk('7.2 the job runs at 03:00 UTC, 21:00 in Mexico City',
  exists (select 1 from cron.job where jobname = 'resumenes-de-uso' and active and schedule = '0 3 * * *'
           and command = 'select servicio.avisar_resumenes_de_uso()'));

-- ---------------------------------------------------------------- verdict ---
select n, case when passed then 'PASS' else 'FAIL' end as result, label, detail
  from public._verify order by n;

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 24 then
    raise exception 'expected 24 checks, % recorded — one was lost, not passed', (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;
rollback;
