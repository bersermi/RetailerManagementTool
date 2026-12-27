-- ============================================================================
-- 0136 — the kitchen's screen: what is still to be made, line by line, and at which station
-- ============================================================================
-- `E5-3` of delivery 5 (the dining room) of Wera Cocina, its database.
--
-- ⚠️ BORN OFF, with its own switch: `comandas`. It needs `pedidos`.
--
-- WHAT IS HERE:
--   1. `kitchen_order_line.ready_at`: that line is made. `servicio.kitchen_station` and
--      `station_category`: Cocina, Barra, Plancha, and which parts of the menu each makes.
--   2. `kitchen_tickets`, what the screen draws; `mark_lines`; `save_stations`.
--   3. An order follows its lines: with the last one made, or the last one to make cancelled, it is
--      *listo*. What is added after puts it back (`change_order` already did), for that alone.
--   4. `comandas` among what a kitchen chooses to use (`0081`).
--
-- ⚠️ THE KITCHEN IS TOLD NO PRICE AND NO TOTAL: whoever cooks needs none (`0121`'s posts).
--
-- ⚠️ NOTHING IS LOST FOR WANT OF A STATION: a dish of a category nobody makes, or that is not on
-- the menu, says no station, and the app draws it at every one.
--
-- ⚠️ *LISTO* SAID FROM THE LIST OF ORDERS (`set_order_state`) COUNTS FOR EVERY LINE the order had
-- then, without writing on them: a kitchen with no screen changes nothing of how it works.
--
-- ⚠️ THE LATER TAP WINS, LINE BY LINE; and two stations with no signal that make the last two
-- lines leave the order *listo* whichever arrives first.
--
-- THE REFUSALS: 42501, not at a place where she works; the stations, of who does not run it.
-- TD013 a shop. TD024 while it is switched off. TD040, TD039 her post (`0121`).
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. What is kept
-- ----------------------------------------------------------------------------
alter table servicio.kitchen_order_line
  add column ready_at     timestamptz,
  add column ready_tap_at timestamptz;
comment on column servicio.kitchen_order_line.ready_at is 'When the kitchen made it, by its own screen. An order that is ready without it was said so whole. 0136.';
comment on column servicio.kitchen_order_line.ready_tap_at is 'When the last change of ready_at was made on the device: an older one arriving later changes nothing. 0136.';

create table servicio.kitchen_station (
  workspace_id uuid not null references public.workspace(id) on delete cascade,
  id           uuid not null,
  name         text not null check (char_length(name) between 1 and 30 and name ~ '\S'),
  position     integer not null,
  primary key (workspace_id, id)
);
create table servicio.station_category (
  workspace_id uuid not null,
  category_id  uuid not null,
  station_id   uuid not null,
  -- Made at one place.
  primary key (workspace_id, category_id),
  foreign key (workspace_id, category_id) references servicio.menu_category (workspace_id, id) on delete cascade,
  foreign key (workspace_id, station_id)  references servicio.kitchen_station (workspace_id, id) on delete cascade
);
create index station_category_station on servicio.station_category (workspace_id, station_id);
comment on table servicio.kitchen_station is 'Where a kitchen makes what it sells: Cocina, Barra. None is one screen for everything. 0136.';
comment on table servicio.station_category is 'Which parts of the menu each station makes; one of none is drawn at every one. 0136.';
revoke all on servicio.kitchen_station, servicio.station_category from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 2. The stations
-- ----------------------------------------------------------------------------
create function servicio.stations_said(p_workspace_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'categories',
           (select coalesce(jsonb_agg(c.category_id order by c.category_id), '[]'::jsonb) from servicio.station_category c
             where c.workspace_id = s.workspace_id and c.station_id = s.id)) order by s.position, s.id), '[]'::jsonb)
    from servicio.kitchen_station s where s.workspace_id = p_workspace_id
$$;

create function public.save_stations(p_workspace_id uuid, p_stations jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_station jsonb;
  v_n       bigint;
  v_id      uuid;
  v_name    text;
  v_cat     uuid;
  v_ids     uuid[] := '{}';
  v_names   text[] := '{}';
  v_cats    uuid[] := '{}';
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'menu') then
    raise exception 'save_stations: whoever runs the kitchen' using errcode = '42501';
  end if;
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'save_stations: only a kitchen has stations' using errcode = 'TD013';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'comandas'), false) then
    raise exception 'save_stations: the kitchen screen is not offered now' using errcode = 'TD024';
  end if;
  if jsonb_typeof(p_stations) is distinct from 'array' or jsonb_array_length(p_stations) > 12 then
    raise exception 'save_stations: a list of stations, twelve at most' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('estaciones:' || p_workspace_id::text, 0));
  delete from servicio.station_category c where c.workspace_id = p_workspace_id;
  for v_station, v_n in select e, n from jsonb_array_elements(p_stations) with ordinality u (e, n) loop
    perform servicio.menu_keys(v_station, 'a station', array['id', 'name', 'categories']);
    v_id   := servicio.menu_id(v_station -> 'id', 'a station');
    v_name := servicio.menu_words(v_station, 'name', 30, true);
    if v_id = any (v_ids) or lower(v_name) = any (v_names) or jsonb_typeof(v_station -> 'categories') is distinct from 'array' then
      raise exception 'save_stations: each station and each name once, with its categories' using errcode = '22023';
    end if;
    v_ids   := v_ids || v_id;
    v_names := v_names || lower(v_name);
    insert into servicio.kitchen_station (workspace_id, id, name, position) values (p_workspace_id, v_id, v_name, v_n)
    on conflict (workspace_id, id) do update set name = excluded.name, position = excluded.position;
    for v_cat in select servicio.menu_id(e, 'a category') from jsonb_array_elements(v_station -> 'categories') e loop
      if v_cat = any (v_cats) then
        raise exception 'save_stations: a category is made at one station' using errcode = '22023';
      end if;
      v_cats := v_cats || v_cat;
      -- ⚠️ One taken off her menu meanwhile is passed over: her stations are saved all the same.
      insert into servicio.station_category (workspace_id, category_id, station_id)
      select m.workspace_id, m.id, v_id from servicio.menu_category m where m.workspace_id = p_workspace_id and m.id = v_cat;
    end loop;
  end loop;
  delete from servicio.kitchen_station s where s.workspace_id = p_workspace_id and s.id <> all (v_ids);
  return jsonb_build_object('stations', servicio.stations_said(p_workspace_id));
end;
$$;


-- ----------------------------------------------------------------------------
-- 3. What the screen draws
-- ----------------------------------------------------------------------------
-- Said whole from the list of orders, it is every line the order had by then.
create function servicio.line_made_at(p_line servicio.kitchen_order_line, p_order servicio.kitchen_order)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_line.ready_at,
                  case when p_line.added_at <= p_order.ready_at then p_order.ready_at end,
                  case when p_line.added_at <= p_order.delivered_at then p_order.delivered_at end)
$$;

create function servicio.ticket_said(p_order servicio.kitchen_order)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_order.id, 'location_id', p_order.location_id, 'folio', p_order.folio, 'channel', p_order.channel, 'eat', p_order.eat,
    'label', p_order.label, 'note', p_order.note, 'state', servicio.order_state(p_order), 'due_at', p_order.due_at, 'taken_at', p_order.taken_at,
    'ready_at', p_order.ready_at, 'delivered_at', p_order.delivered_at, 'cancelled_at', p_order.cancelled_at, 'cancel_reason', p_order.cancel_reason,
    -- The tables they are at now, for whoever carries it.
    'tables', (select coalesce(jsonb_agg(t.name order by a.position, t.position), '[]'::jsonb)
                 from servicio.sitting s
                 join servicio.dining_table t on t.workspace_id = s.workspace_id and t.id = any (s.tables)
                 join servicio.table_area a on a.workspace_id = t.workspace_id and a.id = t.area_id
                where s.workspace_id = p_order.workspace_id and s.id = p_order.sitting_id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', l.id, 'name', l.name, 'size', l.size_name, 'quantity', l.quantity, 'note', l.note,
                       'choices', (select coalesce(jsonb_agg(c.name order by c.position), '[]'::jsonb) from servicio.kitchen_order_choice c
                                    where c.workspace_id = l.workspace_id and c.line_id = l.id),
                       'station_id', (select sc.station_id from servicio.menu_item m
                                        join servicio.station_category sc on sc.workspace_id = m.workspace_id and sc.category_id = m.category_id
                                       where m.workspace_id = l.workspace_id and m.id = l.dish_id),
                       'round', l.round, 'added_at', l.added_at, 'made_at', servicio.line_made_at(l, p_order),
                       'cancelled_at', l.cancelled_at, 'cancel_reason', l.cancel_reason)
                     order by l.position), '[]'::jsonb)
                from servicio.kitchen_order_line l where l.workspace_id = p_order.workspace_id and l.order_id = p_order.id))
$$;

create function public.kitchen_tickets(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_tickets: that kitchen is not one of yours' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'comandas'), false),
    'stations', servicio.stations_said(p_workspace_id),
    -- Everything not handed over, and what was made or cancelled in the last two hours: to put back one marked by
    -- mistake, and to see that what was on the fire is no longer wanted.
    'tickets', (select coalesce(jsonb_agg(servicio.ticket_said(o) order by o.taken_at, o.created_at, o.id), '[]'::jsonb)
                  from servicio.kitchen_order o
                 where o.workspace_id = p_workspace_id and o.location_id in (select public.my_locations())
                   and ((o.delivered_at is null and o.cancelled_at is null)
                        or greatest(o.ready_at, o.cancelled_at) > now() - interval '2 hours')));
end;
$$;


-- ----------------------------------------------------------------------------
-- 4. Made, and put back
-- ----------------------------------------------------------------------------
create function public.mark_lines(p_workspace_id uuid, p_order_id uuid, p_mark jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o     servicio.kitchen_order%rowtype;
  v_made  boolean;
  v_lines uuid[];
  v_at    timestamptz;
  v_left  integer;
  v_last  timestamptz;
  v_to    text;
begin
  perform servicio.sign_as(p_turn);
  perform servicio.menu_keys(p_mark, 'a mark', array['lines', 'made', 'at']);
  if jsonb_typeof(p_mark -> 'made') is distinct from 'boolean' or coalesce(jsonb_typeof(p_mark -> 'lines'), 'null') not in ('null', 'array') then
    raise exception 'mark_lines: made or not, and its lines or all of them' using errcode = '22023';
  end if;
  v_made := (p_mark ->> 'made')::boolean;
  if jsonb_typeof(p_mark -> 'lines') = 'array' then
    select coalesce(array_agg(servicio.menu_id(e, 'a line')), '{}') into v_lines from jsonb_array_elements(p_mark -> 'lines') e;
  end if;
  select o.* into v_o from servicio.kitchen_order o
   where o.workspace_id = p_workspace_id and o.id = p_order_id
     and o.workspace_id in (select public.my_workspaces()) and o.location_id in (select public.my_locations())
   for update;
  if not found then
    raise exception 'mark_lines: that order is not at one of your kitchens' using errcode = '42501';
  end if;
  perform servicio.must(p_workspace_id, p_turn, 'comandas');
  -- ⚠️ Cancelled it stays, and what was made was made: nothing changes, and the answer says so.
  if v_o.cancelled_at is not null then
    return servicio.ticket_said(v_o);
  end if;
  v_at := greatest(least(coalesce(servicio.order_moment(p_mark, 'at'), now()), now()), v_o.taken_at);

  -- What was said of the order whole is written on its lines first, or putting one back would put them all.
  update servicio.kitchen_order_line l set ready_at = servicio.line_made_at(l, v_o)
   where l.workspace_id = v_o.workspace_id and l.order_id = v_o.id and l.cancelled_at is null
     and l.ready_at is null and servicio.line_made_at(l, v_o) is not null;
  update servicio.kitchen_order_line l
     set ready_at = case when v_made then coalesce(l.ready_at, greatest(v_at, l.added_at)) end, ready_tap_at = greatest(v_at, l.added_at)
   where l.workspace_id = v_o.workspace_id and l.order_id = v_o.id and l.cancelled_at is null
     -- ⚠️ One it names was in sight when it was tapped, whatever that device's clock says; *all of them* is those there by then.
     and case when v_lines is null then l.added_at <= v_at else l.id = any (v_lines) end
     and (l.ready_tap_at is null or l.ready_tap_at <= greatest(v_at, l.added_at));

  if v_o.delivered_at is null then
    -- ⚠️ Its moment is the last tap of any of its lines, not this one's: the one that completes it may arrive late.
    select count(*) filter (where l.ready_at is null), greatest(max(l.ready_tap_at), v_at) into v_left, v_last
      from servicio.kitchen_order_line l where l.workspace_id = v_o.workspace_id and l.order_id = v_o.id and l.cancelled_at is null;
    v_to := case when v_left = 0 then 'listo' else 'preparando' end;
    -- ⚠️ With nothing left to make it is ready, whatever was tapped on the whole order since: no screen would ask for it again.
    if v_to = 'listo' then
      v_last := greatest(v_last, v_o.state_tap_at);
    end if;
    if servicio.order_state(v_o) <> v_to then
      perform servicio.set_order_state(p_workspace_id, p_order_id, v_to, v_last);
      select o.* into v_o from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = p_order_id;
    end if;
  end if;
  return servicio.ticket_said(v_o);
end;
$$;

-- What was said ready or handed over whole is written on its lines before one more comes: `change_order` puts the
-- order back in the making for it, and the kitchen would be asked for all of it again.
create function servicio.keep_what_was_made()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update servicio.kitchen_order_line l set ready_at = servicio.line_made_at(l, o)
    from servicio.kitchen_order o
   where o.workspace_id = new.workspace_id and o.id = new.order_id and coalesce(o.ready_at, o.delivered_at) is not null
     and l.workspace_id = o.workspace_id and l.order_id = o.id and l.id <> new.id and l.cancelled_at is null
     and l.ready_at is null and servicio.line_made_at(l, o) is not null;
  return null;
end;
$$;
create trigger kitchen_order_line_made_kept after insert on servicio.kitchen_order_line
  for each row execute function servicio.keep_what_was_made();

-- A line taken off, or changed for another.
create function servicio.order_follows_its_lines()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o servicio.kitchen_order%rowtype;
begin
  select o.* into v_o from servicio.kitchen_order o where o.workspace_id = new.workspace_id and o.id = new.order_id;
  -- The same food, and no more of it (a price put right, one less): made, it stays made.
  if new.replaced_by is not null and servicio.line_made_at(new, v_o) is not null then
    update servicio.kitchen_order_line l set ready_at = servicio.line_made_at(new, v_o)
     where l.workspace_id = new.workspace_id and l.id = new.replaced_by and l.name = new.name and l.quantity <= new.quantity
       and l.size_name is not distinct from new.size_name and l.note is not distinct from new.note
       and (select array_agg(c.name order by c.name) from servicio.kitchen_order_choice c where c.workspace_id = l.workspace_id and c.line_id = l.id)
           is not distinct from
           (select array_agg(c.name order by c.name) from servicio.kitchen_order_choice c where c.workspace_id = l.workspace_id and c.line_id = new.id);
  end if;
  -- ⚠️ ONLY WHERE THE KITCHEN USES ITS SCREEN: elsewhere *listo* is one tap on the whole order, and nobody would say it again.
  -- `change_order` answers the state it had; the next read says this one.
  if v_o.delivered_at is null and v_o.cancelled_at is null
     and exists (select 1 from servicio.kitchen_feature f join servicio.feature_switch s on s.name = f.feature
                  where f.workspace_id = new.workspace_id and f.feature = 'comandas' and f.state = 'on' and s.is_on) then
    update servicio.kitchen_order o
       set preparing_at = coalesce(o.preparing_at, o.ready_at, x.last), ready_at = case when x.made then x.last end
      from (select max(servicio.line_made_at(l, v_o)) as last,
                   -- ⚠️ The one in its place is never made for having been added before the tap.
                   bool_and(case when l.id = new.replaced_by then l.ready_at else servicio.line_made_at(l, v_o) end is not null) as made
              from servicio.kitchen_order_line l
             where l.workspace_id = v_o.workspace_id and l.order_id = v_o.id and l.cancelled_at is null) x
     where o.workspace_id = v_o.workspace_id and o.id = v_o.id and x.made is not null and x.made <> (o.ready_at is not null);
  end if;
  return null;
end;
$$;
create trigger kitchen_order_line_taken_off after update on servicio.kitchen_order_line
  for each row when (old.cancelled_at is null and new.cancelled_at is not null) execute function servicio.order_follows_its_lines();

comment on function servicio.stations_said(uuid) is 'The stations of a kitchen with their categories, as the app is told them. Granted to nobody. 0136.';
comment on function servicio.line_made_at(servicio.kitchen_order_line, servicio.kitchen_order) is
  'When a line was made: by the kitchen''s screen, or with its order said ready or handed over whole. Granted to nobody. 0136.';
comment on function servicio.ticket_said(servicio.kitchen_order) is 'An order as the kitchen is told it: no price and no total. Granted to nobody. 0136.';
comment on function servicio.order_follows_its_lines() is
  'A line changed for the same food stays made. Where the kitchen uses its screen, one changed for another puts a ready order back in '
  'the making, and the last one to make, cancelled, makes it ready. Granted to nobody. 0136.';
comment on function servicio.keep_what_was_made() is 'What an order said ready had is written on its lines before one more comes. Granted to nobody. 0136.';
comment on function public.kitchen_tickets(uuid) is
  'Any member: {offered, stations: [{id, name, categories}], tickets}: every order not handed over at the places where she works, and '
  'those made or cancelled in the last two hours, with no price: {id, folio, channel, eat, label, tables, note, state, the moments, '
  'lines: [{id, name, size, quantity, note, choices: [names], station_id, round, added_at, made_at, cancelled_at, cancel_reason}]}. 42501. 0136.';
comment on function public.mark_lines(uuid, uuid, jsonb, uuid) is
  'The kitchen: p_mark is {lines: [ids], or null for all; made; at}. The later tap wins, line by line; with the last one made the order '
  'is listo, and with one put back it is preparando. Answers the ticket. 42501, 22023, TD039, TD040. 0136.';
comment on function public.save_stations(uuid, jsonb, uuid) is
  'Whoever runs the kitchen: the stations whole, [{id, name, categories: [ids]}], twelve at most, a category at one of them. '
  'Answers {stations}. 42501, 22023, TD013, TD024. 0136.';

revoke all on function servicio.stations_said(uuid)                                                       from public, anon, authenticated;
revoke all on function servicio.line_made_at(servicio.kitchen_order_line, servicio.kitchen_order)          from public, anon, authenticated;
revoke all on function servicio.ticket_said(servicio.kitchen_order)                                        from public, anon, authenticated;
revoke all on function servicio.keep_what_was_made()                                                       from public, anon, authenticated;
revoke all on function servicio.order_follows_its_lines()                                                  from public, anon, authenticated;
revoke all on function public.kitchen_tickets(uuid)                                                        from public, anon;
revoke all on function public.mark_lines(uuid, uuid, jsonb, uuid)                                          from public, anon;
revoke all on function public.save_stations(uuid, jsonb, uuid)                                             from public, anon;
grant execute on function public.kitchen_tickets(uuid)                                                     to authenticated;
grant execute on function public.mark_lines(uuid, uuid, jsonb, uuid)                                       to authenticated;
grant execute on function public.save_stations(uuid, jsonb, uuid)                                          to authenticated;

insert into servicio.feature_switch (name, is_on) values ('comandas', false);


-- ----------------------------------------------------------------------------
-- 5. Each kitchen's own choice: the two functions of before, with one name more
-- ----------------------------------------------------------------------------
alter table servicio.kitchen_feature drop constraint kitchen_feature_known;
alter table servicio.kitchen_feature add constraint kitchen_feature_known
  check (feature in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas'));

create or replace function public.my_kitchen_features(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'my_kitchen_features requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'my_kitchen_features: that kitchen is not one of yours' using errcode = '42501';
  end if;

  return jsonb_build_object(
    -- Her choices, in the family-shell page's fixed order; a feature she never
    -- chose is not listed.
    'features', (select coalesce(jsonb_agg(jsonb_build_object(
                                    'feature', f.feature, 'state', f.state, 'since', f.changed_at)
                                  order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas'], f.feature)),
                                 '[]'::jsonb)
                   from servicio.kitchen_feature f
                  where f.workspace_id = p_workspace_id),
    -- What Wera offers now, in the same order.
    'available', (select coalesce(jsonb_agg(s.name
                                   order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas'], s.name)),
                                  '[]'::jsonb)
                    from servicio.feature_switch s
                   where s.is_on and s.name in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas')),
    'proximamente', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'proximamente'), false),
    'menu_requests', (select count(*)::integer from servicio.menu_request m where m.workspace_id = p_workspace_id)
  );
end;
$$;

comment on function public.my_kitchen_features(uuid) is
  'Any member of a kitchen: {features: [{feature, state, since}] — her choices, in the '
  'fixed order tarjeta, promociones, numeros, menu, pedidos, caja, insumos, mesas, comandas —, available: the features Wera '
  'offers now, proximamente: whether every Próximamente shows, menu_requests: how many times '
  'she told us about the menu}. 42501 when it is not one of hers. 0081, plan 10.9a-i; 0114, 0124, 0131, 0133, 0136.';

create or replace function public.set_kitchen_features(p_workspace_id uuid, p_choices jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_kind    text;
  v_feature text;
  v_value   jsonb;
  v_before  text;
begin
  if auth.uid() is null then
    raise exception 'set_kitchen_features requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not public.has_role(p_workspace_id, 'owner') then
    raise exception 'set_kitchen_features: only the owner of that kitchen chooses what it uses'
      using errcode = '42501';
  end if;

  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'set_kitchen_features: only a kitchen chooses what it uses' using errcode = 'TD013';
  end if;

  if p_choices is null or jsonb_typeof(p_choices) <> 'object' or p_choices = '{}'::jsonb then
    raise exception 'set_kitchen_features: the choices are an object of feature to state'
      using errcode = '22023';
  end if;

  -- Every choice checked first: a key it does not know is refused, never ignored
  -- (`set_kitchen_page` ignores one, and a misspelt feature would be a 200 that
  -- chose nothing).
  for v_feature, v_value in select e.key, e.value from jsonb_each(p_choices) e loop
    if v_feature not in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas') then
      raise exception 'set_kitchen_features: % is not a feature', v_feature using errcode = '22023';
    end if;
    if jsonb_typeof(v_value) is distinct from 'string'
       or (v_value #>> '{}') not in ('on', 'off', 'interesada') then
      raise exception 'set_kitchen_features: % is on, off or interesada', v_feature using errcode = '22023';
    end if;
    if (v_value #>> '{}') = 'on'
       and not coalesce((select s.is_on from servicio.feature_switch s where s.name = v_feature), false) then
      raise exception 'set_kitchen_features: % is not offered now', v_feature using errcode = 'TD024';
    end if;
  end loop;

  -- A table holds orders, and so does the kitchen's screen: with none taken they are nothing.
  if (p_choices ->> 'mesas' = 'on' or p_choices ->> 'comandas' = 'on') and coalesce(p_choices ->> 'pedidos', (select f.state from servicio.kitchen_feature f
       where f.workspace_id = p_workspace_id and f.feature = 'pedidos')) is distinct from 'on' then
    raise exception 'set_kitchen_features: mesas and comandas need pedidos' using errcode = '22023';
  end if;

  for v_feature, v_value in select e.key, e.value from jsonb_each(p_choices) e
                             order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas'], e.key) loop
    select f.state into v_before
      from servicio.kitchen_feature f
     where f.workspace_id = p_workspace_id and f.feature = v_feature
     for update;

    insert into servicio.kitchen_feature (workspace_id, feature, state)
    values (p_workspace_id, v_feature, v_value #>> '{}')
    on conflict (workspace_id, feature) do update
       set state = excluded.state, changed_at = now()
     where servicio.kitchen_feature.state is distinct from excluded.state;

    if (v_value #>> '{}') = 'interesada' and v_before is distinct from 'interesada' then
      perform servicio.avisar_a_wera('🍽️ Una cocina quiere: ' ||
        case v_feature
          when 'tarjeta'     then 'Tarjeta de lealtad'
          when 'promociones' then 'Promociones'
          when 'numeros'     then 'Tus números'
          when 'menu'        then 'Tu menú'
          when 'pedidos'     then 'Pedidos'
          when 'caja'        then 'Caja'
          when 'insumos'     then 'Insumos'
          when 'mesas'       then 'Mesas'
          when 'comandas'    then 'Comandas'
        end || '.');
    end if;
  end loop;

  return public.my_kitchen_features(p_workspace_id);
end;
$$;

comment on function public.set_kitchen_features(uuid, jsonb) is
  'The owner of a kitchen chooses what it uses: p_choices is {feature: state} — tarjeta, '
  'promociones, numeros, menu, pedidos, caja, insumos, mesas, comandas; on, off or interesada — one or several, all checked '
  'before any is written; a retry keeps the moment. A feature becoming interesada (Me '
  'interesa) queues a Discord line naming nobody. Answers my_kitchen_features. 42501 not the '
  'owner, TD013 a shop, 22023 an unknown feature or state, TD024 on while Wera has it '
  'switched off. 0081, plan 10.9a-i; 0114, 0124, 0131, 0133, 0136.';

