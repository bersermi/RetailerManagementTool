-- ============================================================================
-- 0153 — WHAT EACH APP IS USED FOR, ON ITS OWN DISCORD CHANNEL
-- ============================================================================
-- The owner's request of 2026-12-27: separate notifications about the use of Wera
-- (vecinos) and of Wera Cocina, on Discord, while the closed tests run.
--
-- TWO CHANNELS, TWO SECRETS in the hosted Vault, `discord_uso_vecinos_webhook` and
-- `discord_uso_cocina_webhook`, beside `0070`'s `discord_avisos_webhook`, which keeps
-- what belongs to no one app (a new account, a shop). ⚠️ WITH NO SECRET NOTHING IS
-- SENT: this file changes nothing until `docs/runbooks/set-discord-webhook.sh vecinos`
-- (or `cocina`) stores one.
--
-- WHAT IS SENT
--   Wera (vecinos)   a plate reserved, cancelled by the neighbour, or *Ya lo tengo*;
--                    a kitchen followed; a kitchen rated.
--   Wera Cocina      a kitchen opened (`0098`'s line, moved here once this channel
--                    exists); an offer published; a plate handed over; a loyalty card,
--                    a promotion or a menu made for the first time.
--   each, at 21:00   the last 24 hours in counts, sent on a day of zeros too: a quiet
--                    day is what it is for.
--
-- ⚠️ NO PERSON AND NO BUSINESS IN A MESSAGE (`0070`). A line says only whether it was at
-- Cocina Demo (Wera's own), at a kitchen of a test (*Prueba* in its name, as the testers
-- are asked to write) or at any other. A name is an aviso change first.
--
-- ⚠️ WHAT IT CANNOT SAY: that somebody opened an app and did nothing. The database sees
-- what is done, and an open reaches it only from a phone that allowed notifications.
--
-- ⚠️ COCINA DEMO'S OWN OFFERS ARE NOT USE: a robot publishes them every day
-- (`docs/runbooks/cocina-demo.mjs`). What neighbours do there counts.
--
-- ⚠️ WHOEVER SAYS NO IS NOT COUNTED, as the aviso offers: `servicio.fuera_de_uso`, written
-- by the owner with `select servicio.no_contar_uso('<email>')`. No line, and in no count:
-- what she does as a neighbour, and the kitchens she owns.
--
-- ⚠️ THE HOSTED PROJECT MAY TAKE THIS FILE BEFORE `0113`–`0152`, so it names nothing they
-- made, and nothing they made is rewritten here.
--
-- As `0070`: pg_net only queues, after the commit; every function swallows its own error
-- into a warning, so no reservation is ever lost to a message.
-- The field rule: nothing a client calls is added, changed or removed.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. The sender, by app. False when that app has no channel.
-- ----------------------------------------------------------------------------
create function servicio.avisar_uso(p_app text, p_texto text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
begin
  if p_app is null or p_app not in ('vecinos', 'cocina') then
    raise warning 'servicio.avisar_uso: no such app %', p_app;
    return false;
  end if;

  select s.decrypted_secret into v_url
    from vault.decrypted_secrets s
   where s.name = 'discord_uso_' || p_app || '_webhook'
   limit 1;

  if btrim(coalesce(v_url, '')) = '' or btrim(coalesce(p_texto, '')) = '' then
    return false;
  end if;

  perform net.http_post(
    url     := v_url,
    body    := jsonb_build_object(
                 'content', left(p_texto, 2000),
                 'allowed_mentions', jsonb_build_object('parse', jsonb_build_array())),
    headers := jsonb_build_object('Content-Type', 'application/json')
  );
  return true;
exception when others then
  raise warning 'servicio.avisar_uso: % (%)', sqlerrm, sqlstate;
  return false;
end;
$$;

comment on function servicio.avisar_uso(text, text) is
  'Queues one Discord message about the use of one app — vecinos or cocina — to its own '
  'channel (vault secrets discord_uso_vecinos_webhook, discord_uso_cocina_webhook). False, '
  'and nothing sent, without the secret; never raises. 0153.';


-- ----------------------------------------------------------------------------
-- 2. Whose kitchen: Wera's own, a tester's, or any other
-- ----------------------------------------------------------------------------
create function servicio.clase_de_cocina(p_workspace uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select case when w.display_name = 'Cocina Demo'  then 'demo'
              when w.display_name ~* '\mprueba'    then 'prueba'
              else 'otra' end
    from public.workspace w
   where w.id = p_workspace
$$;

comment on function servicio.clase_de_cocina(uuid) is
  'demo (Cocina Demo, Wera''s own), prueba (a word of its name starts with Prueba, as the '
  'testers are asked) or otra. By name, so only as good as the name. 0153.';


-- ----------------------------------------------------------------------------
-- 2b. Whoever asked not to be counted
-- ----------------------------------------------------------------------------
create table servicio.fuera_de_uso (
  user_id uuid primary key references auth.users (id) on delete cascade,
  since   timestamptz not null default now()
);
revoke all on table servicio.fuera_de_uso from public, anon, authenticated;

comment on table servicio.fuera_de_uso is
  'Accounts that asked not to be counted in what the apps are used for (the siblings'' aviso): '
  'no line and no count of what they do, nor of the kitchens they own. Written by '
  'no_contar_uso; goes with the account. 0153.';

create function servicio.no_contar_uso(p_correo text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select u.id into v_id from auth.users u where lower(u.email) = lower(btrim(p_correo));
  if v_id is null then
    return 'NADA CAMBIÓ: ninguna cuenta tiene ese correo.';
  end if;
  insert into servicio.fuera_de_uso (user_id) values (v_id) on conflict do nothing;
  return 'Listo: esa cuenta ya no se cuenta, ni sus cocinas.';
end;
$$;

comment on function servicio.no_contar_uso(text) is
  'Run by the owner when somebody writes to privacidad@ to say no: that account is left out '
  'of the use notices and their counts. Granted to nobody. 0153.';

create function servicio.cocina_fuera_de_uso(p_workspace uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.workspace_member m
                   join servicio.fuera_de_uso f on f.user_id = m.user_id
                  where m.workspace_id = p_workspace and m.role = 'owner' and m.is_active)
$$;

comment on function servicio.cocina_fuera_de_uso(uuid) is
  'Whether an owner of a kitchen asked not to be counted (fuera_de_uso). 0153.';


-- ----------------------------------------------------------------------------
-- 3. A line for each thing done
-- ----------------------------------------------------------------------------
create function servicio.aviso_de_uso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cocina uuid;
  v_vecino uuid;
  v_clase  text;
  v_donde  text;
begin
  if tg_table_name = 'kitchen_rating' then
    select r.workspace_id, r.buyer_id into v_cocina, v_vecino
      from public.reservation r where r.id = new.reservation_id;
  else
    v_cocina := new.workspace_id;
    if tg_table_name = 'reservation' then
      v_vecino := new.buyer_id;
    elsif tg_table_name = 'follow' then
      v_vecino := new.user_id;
    end if;
  end if;

  -- The kitchen's half of a reservation is told whoever the neighbour is, and hers
  -- whoever the kitchen is: each is asked about itself.
  if tg_table_name = 'reservation' and tg_op = 'UPDATE' then
    if old.handed_over_at is null and new.handed_over_at is not null
       and not servicio.cocina_fuera_de_uso(v_cocina) then
      v_clase := servicio.clase_de_cocina(v_cocina);
      perform servicio.avisar_uso('cocina', '🤝 ' || case v_clase when 'demo' then 'Cocina Demo'
        when 'prueba' then 'Una cocina de prueba' else 'Una cocina' end || ' entregó un apartado.');
    end if;
  end if;
  if tg_table_name in ('reservation', 'follow', 'kitchen_rating') then
    if exists (select 1 from servicio.fuera_de_uso f where f.user_id = v_vecino) then
      return null;
    end if;
  elsif servicio.cocina_fuera_de_uso(v_cocina) then
    return null;
  end if;

  v_clase := servicio.clase_de_cocina(v_cocina);
  v_donde := case v_clase when 'demo'   then 'Cocina Demo'
                          when 'prueba' then 'una cocina de prueba'
                          else 'una cocina' end;

  if tg_table_name = 'reservation' then
    if tg_op = 'INSERT' then
      perform servicio.avisar_uso('vecinos', '🛍️ Un vecino apartó en ' || v_donde || '.');
      return null;
    end if;
    if old.cancelled_at is null and new.cancelled_at is not null and new.cancelled_by is null then
      perform servicio.avisar_uso('vecinos', '↩️ Un vecino canceló su apartado en ' || v_donde || '.');
    end if;
    if old.picked_up_at is null and new.picked_up_at is not null then
      perform servicio.avisar_uso('vecinos', '✅ Un vecino marcó «Ya lo tengo» en ' || v_donde || '.');
    end if;

  elsif tg_table_name = 'follow' then
    if new.following and (tg_op = 'INSERT' or not old.following) then
      perform servicio.avisar_uso('vecinos', '❤️ Un vecino empezó a seguir a ' || v_donde || '.');
    end if;

  elsif tg_table_name = 'kitchen_rating' then
    perform servicio.avisar_uso('vecinos', '⭐ Un vecino calificó a ' || v_donde || '.');

  -- Wera Cocina's, without the robot's.
  elsif v_clase <> 'demo' then
    v_donde := upper(left(v_donde, 1)) || substr(v_donde, 2);
    if tg_table_name = 'listing' then
      perform servicio.avisar_uso('cocina', '📣 ' || v_donde || ' publicó una oferta.');
    elsif tg_table_name = 'card_terms' then
      if not exists (select 1 from servicio.card_terms t
                      where t.workspace_id = new.workspace_id and t.id <> new.id) then
        perform servicio.avisar_uso('cocina', '💳 ' || v_donde || ' hizo su tarjeta de lealtad.');
      end if;
    elsif tg_table_name = 'promotion' then
      if not exists (select 1 from servicio.promotion p
                      where p.workspace_id = new.workspace_id and p.id <> new.id) then
        perform servicio.avisar_uso('cocina', '🎉 ' || v_donde || ' hizo su primera promoción.');
      end if;
    elsif tg_table_name = 'kitchen_menu' then
      perform servicio.avisar_uso('cocina', '📖 ' || v_donde || ' escribió su menú.');
    end if;
  end if;
  return null;
exception when others then
  raise warning 'servicio.aviso_de_uso (%): % (%)', tg_table_name, sqlerrm, sqlstate;
  return null;
end;
$$;

comment on function servicio.aviso_de_uso() is
  'Trigger: one line on the channel of the app it was done in, naming no person and no '
  'business. 0153.';

create trigger wera_avisa_uso_apartado
  after insert or update of cancelled_at, picked_up_at, handed_over_at on public.reservation
  for each row execute function servicio.aviso_de_uso();
create trigger wera_avisa_uso_oferta
  after insert on public.listing
  for each row execute function servicio.aviso_de_uso();
create trigger wera_avisa_uso_seguir
  after insert or update of following on servicio.follow
  for each row execute function servicio.aviso_de_uso();
create trigger wera_avisa_uso_calificar
  after insert on servicio.kitchen_rating
  for each row execute function servicio.aviso_de_uso();
create trigger wera_avisa_uso_tarjeta
  after insert on servicio.card_terms
  for each row execute function servicio.aviso_de_uso();
create trigger wera_avisa_uso_promocion
  after insert on servicio.promotion
  for each row execute function servicio.aviso_de_uso();
create trigger wera_avisa_uso_menu
  after insert on servicio.kitchen_menu
  for each row execute function servicio.aviso_de_uso();


-- ----------------------------------------------------------------------------
-- 4. A new kitchen goes to Wera Cocina's channel; with none, where it always went.
--    `0098`'s body but for that.
-- ----------------------------------------------------------------------------
create or replace function servicio.aviso_tienda_nueva()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total bigint;
begin
  -- Her membership is written after this row: who is opening it is the caller.
  if exists (select 1 from servicio.fuera_de_uso f where f.user_id = auth.uid()) then
    return null;
  end if;

  select count(*) into v_total
    from public.workspace w
   where w.is_active and w.kind = new.kind;

  if new.kind = 'cocina' then
    if not servicio.avisar_uso('cocina', format(
      '🍲 Nueva cocina%s en Wera Cocina. Ya son %s cocinas.',
      case servicio.clase_de_cocina(new.id) when 'prueba' then ' de prueba' else '' end, v_total)) then
      perform servicio.avisar_a_wera(format(
        '🍲 Nueva cocina en Wera Cocina. Ya son %s cocinas.', v_total));
    end if;
  else
    perform servicio.avisar_a_wera(format(
      '🏪 Nueva tienda en Wera Tienda. Ya son %s tiendas.', v_total));
  end if;
  return null;
exception when others then
  raise warning 'servicio.aviso_tienda_nueva: % (%)', sqlerrm, sqlstate;
  return null;
end;
$$;

comment on function servicio.aviso_tienda_nueva() is
  'Trigger on public.workspace: tells the owner''s Discord that a business opened — a shop '
  '(Wera Tienda), or a kitchen (Wera Cocina) on that app''s own channel once it has one — '
  'with the count of its kind, naming nobody. 0070; the kind 0072; Wera Tienda 0098; the '
  'channel 0153.';


-- ----------------------------------------------------------------------------
-- 5. The day in counts
-- ----------------------------------------------------------------------------
-- Everything done since a moment: in which app, by whom, what, where. `quien` is a
-- neighbour's id or a kitchen's, only to count each once; it never leaves the database.
create function servicio.movimientos_de_uso(p_desde timestamptz)
returns table (app text, quien uuid, que text, cuando timestamptz, clase text)
language sql
stable
set search_path = ''
as $$
  select m.app, m.quien, m.que, m.cuando, servicio.clase_de_cocina(m.cocina)
    from (
      select 'vecinos', r.buyer_id, 'aparto', r.created_at, r.workspace_id
        from public.reservation r
      union all
      select 'vecinos', r.buyer_id, 'cancelo', r.cancelled_at, r.workspace_id
        from public.reservation r where r.cancelled_by is null
      union all
      select 'vecinos', r.buyer_id, 'recogio', r.picked_up_at, r.workspace_id
        from public.reservation r
      union all
      select 'vecinos', f.user_id, 'siguio', f.since, f.workspace_id
        from servicio.follow f where f.following
      union all
      select 'vecinos', r.buyer_id, 'califico', k.given_at, r.workspace_id
        from servicio.kitchen_rating k join public.reservation r on r.id = k.reservation_id
      union all
      select 'cocina', w.id, 'abrio', w.created_at, w.id
        from public.workspace w where w.kind = 'cocina'
      union all
      select 'cocina', l.workspace_id, 'publico', l.created_at, l.workspace_id
        from public.listing l
      union all
      select 'cocina', r.workspace_id, 'entrego', r.handed_over_at, r.workspace_id
        from public.reservation r
      union all
      select 'cocina', t.workspace_id, 'tarjeta', min(t.created_at), t.workspace_id
        from servicio.card_terms t group by t.workspace_id
      union all
      select 'cocina', p.workspace_id, 'promocion', p.created_at, p.workspace_id
        from servicio.promotion p
      union all
      select 'cocina', k.workspace_id, 'menu', k.saved_at, k.workspace_id
        from servicio.kitchen_menu k
    ) as m (app, quien, que, cuando, cocina)
   where m.cuando >= p_desde
     and not (m.app = 'vecinos' and exists (select 1 from servicio.fuera_de_uso f where f.user_id = m.quien))
     and not (m.app = 'cocina' and servicio.cocina_fuera_de_uso(m.cocina))
     and not (m.app = 'cocina' and servicio.clase_de_cocina(m.cocina) = 'demo')
$$;

comment on function servicio.movimientos_de_uso(timestamptz) is
  'What was done in Wera (vecinos) and Wera Cocina since a moment, one row each, without '
  'Cocina Demo''s own offers. quien is only to count each once. Read by resumen_de_uso; '
  'granted to nobody. 0153.';

create function servicio.resumen_de_uso(p_app text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v      record;
  v_alta bigint;
begin
  select count(distinct m.quien) filter (where m.hoy)                        as activos,
         count(distinct m.quien) filter (where m.hoy and m.clase = 'prueba') as de_prueba,
         count(distinct m.quien)                                            as en_14,
         count(distinct m.quien) - count(distinct m.quien)
           filter (where m.cuando >= now() - interval '3 days')              as callados,
         count(*) filter (where m.hoy and m.que = 'aparto')                  as aparto,
         count(*) filter (where m.hoy and m.que = 'aparto' and m.clase <> 'otra') as aparto_prueba,
         count(*) filter (where m.hoy and m.que = 'cancelo')                 as cancelo,
         count(*) filter (where m.hoy and m.que = 'recogio')                 as recogio,
         count(*) filter (where m.hoy and m.que = 'siguio')                  as siguio,
         count(*) filter (where m.hoy and m.que = 'califico')                as califico,
         count(*) filter (where m.hoy and m.que = 'abrio')                   as abrio,
         count(*) filter (where m.hoy and m.que = 'publico')                 as publico,
         count(*) filter (where m.hoy and m.que = 'entrego')                 as entrego,
         count(*) filter (where m.hoy and m.que = 'tarjeta')                 as tarjeta,
         count(*) filter (where m.hoy and m.que = 'promocion')               as promocion
    into v
    from (select u.*, u.cuando >= now() - interval '24 hours' as hoy
            from servicio.movimientos_de_uso(now() - interval '14 days') u
           where u.app = p_app) m;

  if p_app = 'vecinos' then
    select count(*) into v_alta from auth.users a
     where not a.is_anonymous and a.created_at >= now() - interval '24 hours'
       and not exists (select 1 from servicio.fuera_de_uso f where f.user_id = a.id);
    return format(E'📊 **Wera (vecinos), últimas 24 horas**\n'
                  'Vecinos que hicieron algo: **%s**\n'
                  'Apartados: %s (%s en Cocina Demo o de prueba) · cancelados: %s · «Ya lo tengo»: %s\n'
                  'Cocinas seguidas: %s · calificaciones: %s\n'
                  'Cuentas nuevas, de cualquiera de las apps: %s\n'
                  'En 14 días hicieron algo %s vecinos; sin hacer nada en los últimos 3: %s.',
                  v.activos, v.aparto, v.aparto_prueba, v.cancelo, v.recogio,
                  v.siguio, v.califico, v_alta, v.en_14, v.callados);
  elsif p_app = 'cocina' then
    return format(E'📊 **Wera Cocina, últimas 24 horas**\n'
                  'Cocinas que hicieron algo: **%s** (%s de prueba)\n'
                  'Cocinas nuevas: %s · ofertas publicadas: %s · apartados entregados: %s\n'
                  'Tarjetas de lealtad nuevas: %s · promociones: %s\n'
                  'En 14 días hicieron algo %s cocinas; sin hacer nada en los últimos 3: %s.\n'
                  '_Sin contar a Cocina Demo._',
                  v.activos, v.de_prueba, v.abrio, v.publico, v.entrego,
                  v.tarjeta, v.promocion, v.en_14, v.callados);
  end if;
  return null;
end;
$$;

comment on function servicio.resumen_de_uso(text) is
  'The last 24 hours of one app, vecinos or cocina, in counts, and how many of the last 14 '
  'days'' have done nothing for three. Names nobody. Granted to nobody. 0153.';

create function servicio.avisar_resumenes_de_uso()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.avisar_uso('vecinos', servicio.resumen_de_uso('vecinos'));
  perform servicio.avisar_uso('cocina',  servicio.resumen_de_uso('cocina'));
end;
$$;

comment on function servicio.avisar_resumenes_de_uso() is
  'Run each night by pg_cron (the job resumenes-de-uso): each app''s day to its own '
  'channel. 0153.';

-- 03:00 UTC is 21:00 in Mexico City, all year.
select cron.schedule('resumenes-de-uso', '0 3 * * *', 'select servicio.avisar_resumenes_de_uso()');

revoke all on function servicio.avisar_uso(text, text)            from public, anon, authenticated;
revoke all on function servicio.clase_de_cocina(uuid)             from public, anon, authenticated;
revoke all on function servicio.no_contar_uso(text)               from public, anon, authenticated;
revoke all on function servicio.cocina_fuera_de_uso(uuid)         from public, anon, authenticated;
revoke all on function servicio.aviso_de_uso()                    from public, anon, authenticated;
revoke all on function servicio.aviso_tienda_nueva()              from public, anon, authenticated;
revoke all on function servicio.movimientos_de_uso(timestamptz)   from public, anon, authenticated;
revoke all on function servicio.resumen_de_uso(text)              from public, anon, authenticated;
revoke all on function servicio.avisar_resumenes_de_uso()         from public, anon, authenticated;
