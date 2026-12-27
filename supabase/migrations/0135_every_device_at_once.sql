-- ============================================================================
-- 0135 — every device at once: what changed in a kitchen is announced to its people
-- ============================================================================
-- `E5-2` of delivery 5 of Wera Cocina: an order, a table or *Hoy ya no hay* is on every
-- device of the kitchen a moment later, instead of within the minute they read again.
--
-- ⚠️ WHAT IS ANNOUNCED IS THAT SOMETHING CHANGED, NEVER WHAT: `{"que": "pedidos"}` and no more.
-- Each device then reads what it may, with the reads it already has, so what a post sees is
-- decided in one place and no name nor amount goes through here.
--
-- ⚠️ BORN OFF: nothing is announced while Wera's switch `pedidos` is off.
--
-- WHO HEARS: a private topic for each kitchen, `cocina:<its id>`, and the policy below: whoever
-- is in it. Nobody signed in may announce anything: there is no policy to write one.
--
-- ⚠️ AN ANNOUNCEMENT NEVER STOPS A SALE. `realtime.send` keeps its own failures, and one that is
-- lost is caught by the read of each minute, and by the one made when a device comes back.
--
-- ⚠️ ONE FOR EACH KIND IN A TRANSACTION, however many rows it writes: an order of ten lines is
-- one announcement, and each one is counted once for every device that hears it.
--
-- NO TABLE, AND NOTHING THE APP CALLS.
-- ============================================================================

create function servicio.announce(p_workspace_id uuid, p_what text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_one  text := p_workspace_id::text || ':' || p_what;
  v_said text := coalesce(current_setting('wera.announced', true), '');
begin
  if p_workspace_id is null or position(v_one in v_said) > 0
     or not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'pedidos'), false) then
    return;
  end if;
  -- Of this transaction alone, and undone with it.
  perform set_config('wera.announced', v_said || ' ' || v_one, true);
  perform realtime.send(jsonb_build_object('que', p_what), 'cambio', 'cocina:' || p_workspace_id::text, true);
exception when others then
  raise warning 'announce: %', sqlerrm;
end;
$$;

comment on function servicio.announce(uuid, text) is
  'Tells the devices of a kitchen that something of it changed, once for each kind in a transaction, while the switch '
  'pedidos is on. Never fails what called it. Granted to nobody. 0135.';

create function servicio.announce_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.announce(case when tg_op = 'DELETE' then old.workspace_id else new.workspace_id end, tg_argv[0]);
  return null;
end;
$$;

comment on function servicio.announce_change() is
  'After a row of a kitchen is written: announces the kind the trigger names. Granted to nobody. 0135.';

revoke all on function servicio.announce(uuid, text) from public, anon, authenticated;
revoke all on function servicio.announce_change()    from public, anon, authenticated;

-- What is watched, and the kind each one is.
do $$
declare
  v_t record;
begin
  for v_t in
    select * from (values
      ('servicio.kitchen_order',          'pedidos'),
      ('servicio.kitchen_order_line',     'pedidos'),
      ('servicio.kitchen_order_discount', 'pedidos'),
      ('servicio.kitchen_payment',        'pedidos'),
      ('servicio.order_promo',            'pedidos'),
      ('public.reservation',              'apartados'),
      ('servicio.sitting',                'mesas'),
      ('servicio.table_area',             'mesas'),
      ('servicio.dining_table',           'mesas'),
      ('servicio.till',                   'caja'),
      ('servicio.till_movement',          'caja'),
      ('servicio.till_count',             'caja'),
      ('servicio.menu_item',              'menu'),
      ('servicio.menu_item_size',         'menu'),
      ('servicio.menu_option',            'menu')
    ) as t (de, que)
  loop
    execute format('create trigger announced after insert or update or delete on %s for each row execute function servicio.announce_change(%L)', v_t.de, v_t.que);
  end loop;
end;
$$;

-- ⚠️ `realtime` belongs to Supabase: this policy is all that is put in it. It is read when a device joins
-- the topic, and again when its session is renewed.
create policy kitchen_people_hear on realtime.messages
  for select to authenticated
  using (extension = 'broadcast' and (select realtime.topic()) in (select 'cocina:' || w::text from public.my_workspaces() as w));
