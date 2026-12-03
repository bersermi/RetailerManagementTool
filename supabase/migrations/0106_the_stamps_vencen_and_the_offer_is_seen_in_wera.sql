-- ============================================================================
-- 0106 — Two push messages reworded: the stamps *vencen*, the offer is seen in Wera
-- ============================================================================
-- The owner's ruling of 2026-12-02, on two messages the database writes (`0094`,
-- `10.9h-i`), both in `servicio.queue_timed_notices` — no later migration
-- re-made it, so `0094`'s is its last definition:
--   (4) the stamps' reminder to a neighbour, its body:
--         *3 de 4 sellos. Vence el … si no vienes.*
--       → *3 de 4 sellos. Vencen el … si no vienes.* — the verb agrees with
--       *sellos*; its title (*Tus sellos en …*) and the rest unchanged;
--   (7) the one nudge to a kitchen with nothing published, its body:
--         *Publícala y tus vecinos la verán.*
--       → *Publícala y la verán en Wera.* — its title, *¿Tienes alguna oferta?*,
--       unchanged.
--
-- WHAT THIS DOES: the function re-made by `create or replace` with the SAME
-- signature (`p_now timestamptz`, `returns integer`), `security definer` and the
-- empty search_path; its body `0094`'s character for character but for those two
-- literals and the two comments that quote them. `create or replace` keeps its
-- owner and its grants (none to any client role; `send_due_notices` calls it);
-- the revoke is said again so this file stands alone.
--
-- NOT REWORDED: a notice already written. Both kinds are of the `servicio` class,
-- which `notice_gate` sends or drops the minute it is queued — none waits — and
-- one already sent keeps the words it went with.
--
-- NOT HERE: Wera Cocina's own card on *Hoy* (`cocina/src/strings.ts`,
-- `invitacion`) says the nudge's words in the app, and Itacate's card says
-- *Vence el … si no vienes* of the card itself — each app's own string.
--
-- Nothing added, renamed or removed (the field rule): the job calls the same
-- function, and every build in the field reads the same keys of a push.
-- ============================================================================

-- (4) and (7): the moments the clock makes — `0094`'s, two sentences reworded.
create or replace function servicio.queue_timed_notices(p_now timestamptz)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule  servicio.notification_rule;
  v_local timestamp;
  v_k     servicio.notification_kind;
  v_n     integer := 0;
  v_m     integer;
begin
  select * into v_rule from servicio.notification_rule;
  v_local := p_now at time zone v_rule.zone;

  -- (4) Her stamps go in `days_before` days: the card's own line, *Vence el … si no
  -- vienes* — *Vencen* here, after *sellos* (the owner's ruling of 2026-12-02). Never a
  -- card that keeps them (*Nunca*), one shorter than `min_days`, one whose
  -- kitchen's card is gone, or one whose reminder would fall on the day of her last stamp.
  select * into v_k from servicio.notification_kind k where k.kind = 'sellos';
  if found and v_k.is_on and v_k.days_before is not null and v_local::time >= coalesce(v_k.send_at, '00:00') then
    insert into servicio.notice (kind, user_id, workspace_id, kitchen_name, about, about_id, title, body, data, expires_at)
    select 'sellos', c.user_id, c.workspace_id, w.display_name,
           'sellos:' || c.workspace_id || ':' || to_char(x.ends at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS'), t.id,
           'Tus sellos en ' || w.display_name,
           c.stamps || ' de ' || t.stamps || ' sellos. Vencen el ' || servicio.day_words((x.ends at time zone z.zone)::date)
             || ' si no vienes.',
           jsonb_build_object('kind', 'sellos', 'opens', 'tarjeta', 'opens_id', c.workspace_id),
           x.ends
      from servicio.loyalty_card c
      join servicio.card_terms t on t.id = c.terms_id
      join public.workspace w on w.id = c.workspace_id
      join auth.users u on u.id = c.user_id
     cross join lateral (select c.last_stamp_at + make_interval(days => t.expiry_days) as ends) x
     cross join lateral (select servicio.kitchen_zone(c.workspace_id) as zone) z
     where t.expiry_days is not null
       and t.expiry_days >= coalesce(v_k.min_days, 1)
       and x.ends > p_now
       and servicio.card_kept_until(c.workspace_id) > p_now
       and (x.ends at time zone z.zone)::date - v_k.days_before <= (p_now at time zone z.zone)::date
       and (x.ends at time zone z.zone)::date - v_k.days_before > (c.last_stamp_at at time zone z.zone)::date
    on conflict (user_id, kind, about) do nothing;
    get diagnostics v_m = row_count;
    v_n := v_n + v_m;
  end if;

  -- (7) Her kitchen's `on_day`-th day and nothing published yet: one nudge to each of its
  -- people, in his words for the day's card (G32's round: *¿Tienes alguna oferta?
  -- Publícala y tus vecinos la verán*; *y la verán en Wera* since his ruling of
  -- 2026-12-02), until that day ends.
  select * into v_k from servicio.notification_kind k where k.kind = 'primera_oferta';
  if found and v_k.is_on and v_k.on_day is not null and v_local::time >= coalesce(v_k.send_at, '00:00') then
    insert into servicio.notice (kind, user_id, workspace_id, kitchen_name, about, about_id, title, body, data, expires_at)
    select 'primera_oferta', m.user_id, w.id, w.display_name, 'empujon:' || w.id, w.id,
           '¿Tienes alguna oferta?', 'Publícala y la verán en Wera.',
           jsonb_build_object('kind', 'primera_oferta', 'opens', 'publicar', 'workspace_id', w.id),
           (v_local::date + 1)::timestamp at time zone v_rule.zone
      from public.workspace w
      join public.workspace_member m on m.workspace_id = w.id and m.is_active
      join auth.users u on u.id = m.user_id
     where w.kind = 'cocina' and w.is_active
       and (w.created_at at time zone v_rule.zone)::date + (v_k.on_day - 1) = v_local::date
       and not exists (select 1 from public.listing li where li.workspace_id = w.id)
    on conflict (user_id, kind, about) do nothing;
    get diagnostics v_m = row_count;
    v_n := v_n + v_m;
  end if;

  return v_n;
end;
$$;

-- `create or replace` keeps `0094`'s grants; said again so this file stands alone.
revoke all on function servicio.queue_timed_notices(timestamptz) from public, anon, authenticated;
