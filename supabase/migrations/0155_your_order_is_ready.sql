-- ============================================================================
-- 0155 — «Tu pedido está listo»: the kitchen marks an apartado, and who reserved it is told once
-- ============================================================================
-- Card wera-mx/pendientes#145, on `0092` and `0094`. ⚠️ BORN OFF, with one switch: its kind's `is_on` in
-- `servicio.notification_kind`. Off, no kitchen may mark one, no app draws the button and nothing is sent.
--
--   servicio.apartado_ready          when it was marked, and who marked it (as `apartado_handover`)
--   public.mark_reservation_ready    the kitchen marks it, or takes it back within the minute
--   public.reservations_ready        what is marked at her places, and whether it is offered
--   my_reservations                  with `ready_at`, for her ticket
--
-- ⚠️ ONE MESSAGE FOR EACH APARTADO, AND NEVER A SECOND: `notice_once`. It waits a minute (`ready_wait`), so a mark made by
-- mistake is taken back and nobody was told; once the minute passes the mark stays. Until then her ticket says nothing either.
-- ⚠️ IT GOES THROUGH `0094`'S GATE LIKE ANY OTHER: her switch, a phone that would show it, and still true (handed over, cancelled or
-- past its hour, it is not sent). The kitchen is not told whether it arrived.
-- ⚠️ THE MESSAGE NAMES NOBODY: the kitchen, the dish and until when it is kept.
-- ⚠️ Only an apartado still to be handed over, on its day: marking tomorrow's would tell her to come today.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. The kind, off
-- ----------------------------------------------------------------------------
-- ⚠️ The channel is the one her phone already makes for her reminders (Wera (vecinos)' `@/lib/avisos`), with its name.
insert into servicio.notification_kind
  (kind, app, class, channel, channel_name, importance, label, detail, default_on, is_on, opens, position)
values
  ('listo', 'itacate', 'servicio', 'apartados', 'Tus apartados', 'alta',
   'Tu pedido está listo', 'Cuando la cocina marca que ya puedes pasar.', true, false, 'apartados', 1);


-- ----------------------------------------------------------------------------
-- 2. When, and who
-- ----------------------------------------------------------------------------
create table servicio.apartado_ready (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null references public.reservation (id) on delete cascade,
  ready_at     timestamptz not null default now(),
  by_user      uuid not null,
  by_person    uuid,
  by_turn      uuid,
  primary key (workspace_id, id)
);
create index apartado_ready_reservation on servicio.apartado_ready (id);
comment on table servicio.apartado_ready is
  'An apartado (id) its kitchen marked ready: when, and who marked it. Nothing of the neighbour. Goes with the reservation. 0155.';
revoke all on servicio.apartado_ready from public, anon, authenticated;

create trigger apartado_ready_signed before insert on servicio.apartado_ready
  for each row execute function servicio.sign_row();

create function servicio.ready_offered()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select k.is_on from servicio.notification_kind k where k.kind = 'listo'), false)
$$;
comment on function servicio.ready_offered() is
  'Whether Wera has «Tu pedido está listo» on. Granted to nobody. 0155.';

-- How long a mark may be taken back, and how long the message waits: one number for both.
create function servicio.ready_wait()
returns interval
language sql
immutable
set search_path = ''
as $$
  select interval '1 minute'
$$;
comment on function servicio.ready_wait() is
  'How long an apartado marked ready may be taken back, before who reserved it is told. Granted to nobody. 0155.';

create function servicio.ready_answer(p_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('id', y.id, 'ready_at', y.ready_at, 'undo_until', y.ready_at + servicio.ready_wait(),
                            'by', servicio.signed(y.workspace_id, y.by_user, y.by_person))
    from servicio.apartado_ready y where y.id = p_id
$$;
comment on function servicio.ready_answer(uuid) is
  'An apartado marked ready: {id, ready_at, undo_until, by}; null when it is not. Granted to nobody. 0155.';

revoke all on function servicio.ready_offered()    from public, anon, authenticated;
revoke all on function servicio.ready_wait()       from public, anon, authenticated;
revoke all on function servicio.ready_answer(uuid) from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 3. The kitchen's two
-- ----------------------------------------------------------------------------
create function public.mark_reservation_ready(p_id uuid, p_ready boolean, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r      public.reservation%rowtype;
  v_state  text;
  v_zone   text;
  v_name   text;
begin
  if auth.uid() is null then
    raise exception 'mark_reservation_ready requires an authenticated caller' using errcode = '42501';
  end if;
  if p_ready is null then
    raise exception 'mark_reservation_ready: ready, or not' using errcode = '22023';
  end if;
  perform servicio.sign_as(p_turn);
  -- Hers as the handover's are.
  select * into v_r from public.reservation r
   where r.id = p_id
     and r.workspace_id in (select public.my_workspaces())
     and r.location_id  in (select servicio.places_to_write())
   for update;
  if not found then
    raise exception 'mark_reservation_ready: that reservation is not at one of your kitchens' using errcode = '42501';
  end if;

  if not p_ready then
    delete from servicio.apartado_ready y where y.id = v_r.id and now() < y.ready_at + servicio.ready_wait();
    if found then
      -- Nobody was told: marked again, it is told then.
      delete from servicio.notice n where n.kind = 'listo' and n.about = 'listo:' || v_r.id and n.sent_at is null;
    end if;
    return servicio.ready_answer(v_r.id);
  end if;

  if not servicio.ready_offered() then
    raise exception 'mark_reservation_ready: it is not offered now' using errcode = 'TD024';
  end if;
  select l.timezone into v_zone from public.location l where l.id = v_r.location_id;
  v_state := public.reservation_state(v_r.cancelled_at, v_r.handed_over_at, v_r.picked_up_at, v_r.held_until, v_r.pickup_at, v_r.cancelled_by);
  -- Handed over, given back or past its hour meanwhile: nothing to say, and what there was is answered.
  if v_state <> 'apartado' then
    return servicio.ready_answer(v_r.id);
  end if;
  if v_r.pickup_day > (now() at time zone v_zone)::date then
    raise exception 'mark_reservation_ready: that reservation is of another day' using errcode = '22023';
  end if;

  insert into servicio.apartado_ready (workspace_id, id, by_user) values (v_r.workspace_id, v_r.id, auth.uid())
  on conflict do nothing;
  if found and v_r.buyer_id is not null then
    select w.display_name into v_name from public.workspace w where w.id = v_r.workspace_id;
    insert into servicio.notice (kind, user_id, workspace_id, kitchen_name, about, about_id, title, body, data, due_at, expires_at)
    values ('listo', v_r.buyer_id, v_r.workspace_id, v_name, 'listo:' || v_r.id, v_r.id,
            'Tu pedido está listo',
            format('%s · %s · Te lo guardan hasta %s', v_name, servicio.reservation_dish(v_r.id), servicio.push_when(v_r.held_until, v_zone)),
            jsonb_build_object('kind', 'listo', 'opens', 'apartados'),
            now() + servicio.ready_wait(), v_r.held_until)
    on conflict (user_id, kind, about) do nothing;
  end if;
  return servicio.ready_answer(v_r.id);
end;
$$;
comment on function public.mark_reservation_ready(uuid, boolean, uuid) is
  'Any member who works at its place marks an apartado ready (p_ready), and who reserved it is told once, a minute later; false '
  'takes it back within that minute, and after it changes nothing. Answers {id, ready_at, undo_until, by}, or null when it is not '
  'marked: taken back, or no longer to be handed over. With p_turn, by the person of that turn. 42501 not at one of her kitchens, '
  '22023 another day''s or no answer, TD024 switched off. 0155.';

create function public.reservations_ready(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'reservations_ready: not one of your kitchens' using errcode = '42501';
  end if;
  return jsonb_build_object('offered', servicio.ready_offered(), 'ready', (
    select coalesce(jsonb_agg(servicio.ready_answer(r.id) order by y.ready_at, r.id), '[]'::jsonb)
      from servicio.apartado_ready y
      join public.reservation r on r.id = y.id
      join public.location l on l.id = r.location_id
     where y.workspace_id = p_workspace_id
       and r.location_id in (select public.my_locations())
       -- A window may cross midnight.
       and r.pickup_day >= (now() at time zone l.timezone)::date - 1));
end;
$$;
comment on function public.reservations_ready(uuid) is
  'Any member, at the places she works at: {offered, ready}, the apartados of today and yesterday marked ready, each '
  '{id, ready_at, undo_until, by}. Never the neighbour. 42501. 0155.';

revoke all on function public.mark_reservation_ready(uuid, boolean, uuid) from public, anon;
revoke all on function public.reservations_ready(uuid)                    from public, anon;
grant execute on function public.mark_reservation_ready(uuid, boolean, uuid) to authenticated;
grant execute on function public.reservations_ready(uuid)                    to authenticated;


-- ----------------------------------------------------------------------------
-- 4. Three said again, as the database holds them
-- ----------------------------------------------------------------------------
do $$
declare
  v_one  record;
  v_oid  oid;
  v_def  text;
  v_said text;
begin
  for v_one in
    select * from (values
      ('public', 'my_reservations', E'             ''cancelled_at'', r.cancelled_at,\n',
       E'             ''cancelled_at'', r.cancelled_at,\n'
       '             -- 0155: when her kitchen marked it ready, once it can no longer take it back.\n'
       '             ''ready_at'', (select y.ready_at from servicio.apartado_ready y\n'
       '                           where y.id = r.id and y.ready_at + servicio.ready_wait() <= now()),\n'),
      ('servicio', 'signatures', $a$('apartado_handover', 'by', 'by_user')$a$, $a$('apartado_handover', 'by', 'by_user'), ('apartado_ready', 'by', 'by_user')$a$),
      ('servicio', 'notice_still_true', E'    else true\n  end;',
       E'    -- still marked, and still to be handed over\n'
       '    when ''listo'' then\n'
       '      exists (select 1 from servicio.apartado_ready y join public.reservation r on r.id = y.id\n'
       '               where r.id = n.about_id and r.cancelled_at is null and r.handed_over_at is null and r.picked_up_at is null)\n'
       '    else true\n  end;')
    ) as x (s, f, before, after)
  loop
    select p.oid, pg_get_functiondef(p.oid) into strict v_oid, v_def
      from pg_proc p where p.pronamespace = v_one.s::regnamespace and p.proname = v_one.f;
    v_said := replace(v_def, v_one.before, v_one.after);
    if (length(v_said) - length(v_def)) is distinct from (length(v_one.after) - length(v_one.before)) then
      raise exception '0155: % does not say once what is changed in it', v_one.f;
    end if;
    execute v_said;
  end loop;
end;
$$;
