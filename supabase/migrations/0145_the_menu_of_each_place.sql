-- ============================================================================
-- 0145 — the menu of each place: its price, and what it has run out of. Card 227 of the board (`E8-2`), on `0144`.
--
-- One menu for every place. A place may charge another price for a dish or a size, and runs out of its own things.
--
-- ⚠️ BORN OFF, with `sucursales`: with no row in `place_menu` everything answers as it did.
-- ⚠️ WITH ONE PLACE NOTHING IS WRITTEN HERE: what runs out is said of the menu itself, as before.
-- ⚠️ THE LAST TAP WINS, A PLACE'S AND THE MENU'S ALIKE: a build older than this one says it of the whole menu, and is
--    obeyed everywhere until somebody at a place says otherwise.
-- ⚠️ WHAT A NEIGHBOUR READS HAS THE MENU'S OWN PRICE, and is out only when it is out at every open place.
-- What was charged is on each order's line since `0114`: changing a price here changes no sale.
--
-- THE REFUSALS: 42501, not hers. TD013 a shop. TD024 while it is switched off. 22023, what cannot be read.
-- ============================================================================

create table servicio.place_menu (
  workspace_id uuid not null,
  location_id  uuid not null,
  item_id      uuid,
  size_id      uuid,
  option_id    uuid,
  price        numeric(12,2),
  out_on       date,
  out_tap_at   timestamptz,

  foreign key (location_id, workspace_id) references public.location (id, workspace_id) on delete cascade,
  foreign key (workspace_id, item_id)   references servicio.menu_item (workspace_id, id) on delete cascade,
  foreign key (workspace_id, size_id)   references servicio.menu_item_size (workspace_id, id) on delete cascade,
  foreign key (workspace_id, option_id) references servicio.menu_option (workspace_id, id) on delete cascade,
  constraint place_menu_one_thing check (num_nonnulls(item_id, size_id, option_id) = 1),
  constraint place_menu_price check (price is null or (option_id is null and price > 0 and price <= 99999.99)),
  constraint place_menu_once unique nulls not distinct (workspace_id, location_id, item_id, size_id, option_id)
);
create index place_menu_location on servicio.place_menu (location_id);
create index place_menu_item     on servicio.place_menu (workspace_id, item_id);
create index place_menu_size     on servicio.place_menu (workspace_id, size_id);
create index place_menu_option   on servicio.place_menu (workspace_id, option_id);
alter table servicio.place_menu enable row level security;
create trigger announced after insert or delete or update on servicio.place_menu
  for each row execute function servicio.announce_change('menu');
revoke all on servicio.place_menu from public, anon, authenticated;
comment on table servicio.place_menu is
  'What one place says of a dish, a size or an option: its own price (null, the menu''s) and what it ran out of. Granted to nobody. 0145.';


-- ----------------------------------------------------------------------------
-- 1. What there is, at one place and at all of them
-- ----------------------------------------------------------------------------
create function servicio.out_at(p_workspace_id uuid, p_what text, p_id uuid, p_location_id uuid)
returns date
language sql
stable
set search_path = ''
as $$
  select case when p.out_tap_at is not null and p.out_tap_at >= coalesce(g.tap, '-infinity') then p.out_on else g.out_on end
    from (select i.out_on, i.out_tap_at as tap from servicio.menu_item i where p_what = 'platillo' and i.workspace_id = p_workspace_id and i.id = p_id
          union all
          select s.out_on, s.out_tap_at from servicio.menu_item_size s where p_what = 'tamano' and s.workspace_id = p_workspace_id and s.id = p_id
          union all
          select o.out_on, o.out_tap_at from servicio.menu_option o where p_what = 'opcion' and o.workspace_id = p_workspace_id and o.id = p_id) g
    left join servicio.place_menu p
      on p.workspace_id = p_workspace_id and p.location_id = p_location_id
     and case p_what when 'platillo' then p.item_id when 'tamano' then p.size_id else p.option_id end = p_id
$$;
comment on function servicio.out_at(uuid, text, uuid, uuid) is
  'The day that thing ran out at that place, as the last tap said it, there or of the whole menu. Granted to nobody. 0145.';

create function servicio.open_places(p_workspace_id uuid)
returns setof uuid
language sql
stable
set search_path = ''
as $$
  select l.id from public.location l
   where l.workspace_id = p_workspace_id and not exists (select 1 from servicio.place_closed c where c.location_id = l.id)
$$;

create function servicio.out_everywhere(p_workspace_id uuid, p_what text, p_id uuid, p_day date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select bool_and(servicio.out_at(p_workspace_id, p_what, p_id, l) is not distinct from p_day) from servicio.open_places(p_workspace_id) l),
                  servicio.out_at(p_workspace_id, p_what, p_id, null) is not distinct from p_day)
$$;
comment on function servicio.out_everywhere(uuid, text, uuid, date) is 'Whether that thing is out that day at every open place. Granted to nobody. 0145.';

create function servicio.dish_out_at(p_workspace_id uuid, p_item_id uuid, p_day date, p_location_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(servicio.out_at(p_workspace_id, 'platillo', p_item_id, p_location_id) = p_day, false)
      or coalesce((select bool_and(servicio.out_at(p_workspace_id, 'tamano', s.id, p_location_id) is not distinct from p_day) from servicio.menu_item_size s
                    where s.workspace_id = p_workspace_id and s.item_id = p_item_id), false)
      or exists (select 1
                   from servicio.menu_item_group ig
                   join servicio.menu_group g on g.workspace_id = ig.workspace_id and g.id = ig.group_id
                  where ig.workspace_id = p_workspace_id and ig.item_id = p_item_id
                    and g.min_choices > 0
                    and not exists (select 1 from servicio.menu_option o
                                     where o.workspace_id = g.workspace_id and o.group_id = g.id
                                       and servicio.out_at(p_workspace_id, 'opcion', o.id, p_location_id) is distinct from p_day))
$$;
comment on function servicio.dish_out_at(uuid, uuid, date, uuid) is '`dish_out`, at one place. Granted to nobody. 0145.';

create or replace function servicio.dish_out(p_workspace_id uuid, p_item_id uuid, p_day date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select bool_and(servicio.dish_out_at(p_workspace_id, p_item_id, p_day, l)) from servicio.open_places(p_workspace_id) l),
                  servicio.dish_out_at(p_workspace_id, p_item_id, p_day, null))
$$;

create function servicio.place_menu_said(p_workspace_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('location_id', x.location_id, 'what', x.what, 'id', x.id, 'price', x.price::text,
                                               'out_on', servicio.out_at(p_workspace_id, x.what, x.id, x.location_id))
                            order by x.location_id, x.what, x.id), '[]'::jsonb)
    from (select p.location_id, p.price, coalesce(p.item_id, p.size_id, p.option_id) as id,
                 case when p.item_id is not null then 'platillo' when p.size_id is not null then 'tamano' else 'opcion' end as what
            from servicio.place_menu p where p.workspace_id = p_workspace_id and p.location_id in (select public.my_locations())) x
$$;
comment on function servicio.place_menu_said(uuid) is
  'What each place where this login works says of the menu: [{location_id, what, id, price, out_on}]. `out_on` is the last word there, the menu''s own if it came later. Granted to nobody. 0145.';

-- ⚠️ Each is said again as the database holds it, with that alone changed; one that does not say it stops the migration.
do $$
declare
  v_one record;
  v_def text;
begin
  for v_one in
    select * from (values
      (1, 'servicio.dishes_answer', $a$    'today', (select$a$, $a$    'places', servicio.place_menu_said(p_workspace_id),
    'today', (select$a$),
      (2, 'public.dishes_of', $a$'out', o.out_on is not distinct from v_today$a$, $a$'out', servicio.out_everywhere(v_ws, 'opcion', o.id, v_today)$a$),
      (3, 'public.dishes_of', $a$'out', s.out_on is not distinct from v_today$a$, $a$'out', servicio.out_everywhere(v_ws, 'tamano', s.id, v_today)$a$),
      (4, 'servicio.order_add_lines', $a$not servicio.dish_sellable(p_order.workspace_id, v_dish, now())$a$,
          $a$(not servicio.dish_sellable(p_order.workspace_id, v_dish, now())
                      or servicio.dish_out_at(p_order.workspace_id, v_dish, (now() at time zone servicio.kitchen_zone(p_order.workspace_id))::date, p_order.location_id))$a$),
      (5, 'servicio.order_add_lines', $a$and s.out_on is distinct from$a$, $a$and servicio.out_at(p_order.workspace_id, 'tamano', s.id, p_order.location_id) is distinct from$a$),
      (6, 'servicio.order_add_lines', $a$and p.out_on is distinct from$a$, $a$and servicio.out_at(p_order.workspace_id, 'opcion', p.id, p_order.location_id) is distinct from$a$)
    ) as x (n, f, before, after) order by n
  loop
    select pg_get_functiondef(p.oid) into strict v_def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname || '.' || p.proname = v_one.f;
    if position(v_one.before in v_def) = 0 then
      raise exception '0145: % does not say what this changes', v_one.f;
    end if;
    execute replace(v_def, v_one.before, v_one.after);
  end loop;
end;
$$;


-- ----------------------------------------------------------------------------
-- 2. Saying it ran out, at one place
-- ----------------------------------------------------------------------------
create function servicio.set_out_at(p_workspace_id uuid, p_what text, p_id uuid, p_out boolean, p_at timestamptz, p_location_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_at timestamptz := least(coalesce(p_at, now()), now());
begin
  if auth.uid() is null then
    raise exception 'set_dish_out requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'set_dish_out: that kitchen is not one of yours' using errcode = '42501';
  end if;
  if p_what is null or p_what not in ('platillo', 'tamano', 'opcion') or p_id is null or p_out is null then
    raise exception 'set_dish_out: a platillo, tamano or opcion, its id, and whether it is out' using errcode = '22023';
  end if;
  -- As one said of what is no longer on the menu: answered, and nothing is written.
  if not exists (select 1 from public.location l where l.id = p_location_id and l.workspace_id = p_workspace_id and l.id in (select servicio.places_to_write()))
     or not exists (select 1 from servicio.menu_item i      where p_what = 'platillo' and i.workspace_id = p_workspace_id and i.id = p_id
                    union all select 1 from servicio.menu_item_size s where p_what = 'tamano' and s.workspace_id = p_workspace_id and s.id = p_id
                    union all select 1 from servicio.menu_option o    where p_what = 'opcion' and o.workspace_id = p_workspace_id and o.id = p_id) then
    return jsonb_build_object('id', p_id, 'found', false, 'out_on', null);
  end if;

  insert into servicio.place_menu as x (workspace_id, location_id, item_id, size_id, option_id, out_on, out_tap_at)
  values (p_workspace_id, p_location_id, case when p_what = 'platillo' then p_id end, case when p_what = 'tamano' then p_id end, case when p_what = 'opcion' then p_id end,
          case when p_out then (v_at at time zone servicio.kitchen_zone(p_workspace_id))::date end, v_at)
  on conflict on constraint place_menu_once do update set out_on = excluded.out_on, out_tap_at = excluded.out_tap_at
   where x.out_tap_at is null or x.out_tap_at <= excluded.out_tap_at;
  return jsonb_build_object('id', p_id, 'found', true, 'out_on', servicio.out_at(p_workspace_id, p_what, p_id, p_location_id));
end;
$$;
comment on function servicio.set_out_at(uuid, text, uuid, boolean, timestamptz, uuid) is
  '`set_dish_out`, at one place she works at, or worked at until less than seven days ago. Granted to nobody. 0145.';

drop function public.set_dish_out(uuid, text, uuid, boolean, timestamptz, uuid);
create function public.set_dish_out(p_workspace_id uuid, p_what text, p_id uuid, p_out boolean, p_at timestamptz default null, p_turn uuid default null, p_location_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  perform servicio.must(p_workspace_id, p_turn, 'agotar');
  if p_location_id is null then
    return servicio.set_dish_out(p_workspace_id, p_what, p_id, p_out, p_at);
  end if;
  return servicio.set_out_at(p_workspace_id, p_what, p_id, p_out, p_at, p_location_id);
end;
$$;
comment on function public.set_dish_out(uuid, text, uuid, boolean, timestamptz, uuid, uuid) is
  'Whoever may say it: a dish, a size or an option ran out today, or there is again, at the moment of the tap; the last tap wins. With `p_location_id`, at that place alone. '
  'Answers {id, found, out_on}. 42501, TD039, 22023. 0113, 0121, 0145.';


-- ----------------------------------------------------------------------------
-- 3. Its own price
-- ----------------------------------------------------------------------------
create function public.save_place_prices(p_workspace_id uuid, p_prices jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_one   jsonb;
  v_what  text;
  v_id    uuid;
  v_place uuid;
  v_price numeric;
begin
  if auth.uid() is null then
    raise exception 'save_place_prices requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not public.has_role(p_workspace_id, 'manager') then
    raise exception 'save_place_prices: only the owner or a manager of that kitchen changes its prices' using errcode = '42501';
  end if;
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'save_place_prices: only a kitchen has dishes' using errcode = 'TD013';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'sucursales'), false) then
    raise exception 'save_place_prices: places are not offered now' using errcode = 'TD024';
  end if;
  if jsonb_typeof(p_prices) is distinct from 'array' or jsonb_array_length(p_prices) > 2000 then
    raise exception 'save_place_prices: a list of prices, two thousand at most' using errcode = '22023';
  end if;
  -- As a save of the menu: one at a time.
  perform pg_advisory_xact_lock(hashtextextended('dishes:' || p_workspace_id::text, 0));

  for v_one in select e from jsonb_array_elements(p_prices) e loop
    perform servicio.menu_keys(v_one, 'a price', array['location_id', 'what', 'id', 'price']);
    v_place := servicio.menu_id(v_one -> 'location_id', 'a place');
    v_id    := servicio.menu_id(v_one -> 'id', 'a dish');
    v_what  := servicio.menu_words(v_one, 'what', 20, true);
    v_price := servicio.menu_money(v_one, 'price', 0.01);
    if v_what not in ('platillo', 'tamano') then
      raise exception 'save_place_prices: a platillo or a tamano' using errcode = '22023';
    end if;
    if not exists (select 1 from public.location l where l.id = v_place and l.workspace_id = p_workspace_id) then
      raise exception 'save_place_prices: that place is not of your kitchen' using errcode = '42501';
    end if;
    if v_price is null then
      update servicio.place_menu x set price = null
       where x.workspace_id = p_workspace_id and x.location_id = v_place and case v_what when 'platillo' then x.item_id else x.size_id end = v_id;
      delete from servicio.place_menu x where x.workspace_id = p_workspace_id and x.location_id = v_place and x.price is null and x.out_tap_at is null;
    -- One taken off the menu meanwhile has no price to keep.
    elsif exists (select 1 from servicio.menu_item i where v_what = 'platillo' and i.workspace_id = p_workspace_id and i.id = v_id
                  union all select 1 from servicio.menu_item_size s where v_what = 'tamano' and s.workspace_id = p_workspace_id and s.id = v_id) then
      insert into servicio.place_menu (workspace_id, location_id, item_id, size_id, price)
      values (p_workspace_id, v_place, case when v_what = 'platillo' then v_id end, case when v_what = 'tamano' then v_id end, v_price)
      on conflict on constraint place_menu_once do update set price = excluded.price;
    end if;
  end loop;
  return servicio.dishes_answer(p_workspace_id);
end;
$$;
comment on function public.save_place_prices(uuid, jsonb) is
  'The owner''s, or a manager''s of every place: [{location_id, what: platillo or tamano, id, price}]; a null price goes back to the menu''s. Only what is named changes. '
  'Answers the menu, as kitchen_dishes. 42501, TD013, TD024, 22023. 0145.';

revoke all on function servicio.out_at(uuid, text, uuid, uuid)                            from public, anon, authenticated;
revoke all on function servicio.open_places(uuid)                                         from public, anon, authenticated;
revoke all on function servicio.out_everywhere(uuid, text, uuid, date)                    from public, anon, authenticated;
revoke all on function servicio.dish_out_at(uuid, uuid, date, uuid)                       from public, anon, authenticated;
revoke all on function servicio.place_menu_said(uuid)                                     from public, anon, authenticated;
revoke all on function servicio.set_out_at(uuid, text, uuid, boolean, timestamptz, uuid)  from public, anon, authenticated;
revoke all on function public.set_dish_out(uuid, text, uuid, boolean, timestamptz, uuid, uuid) from public, anon;
revoke all on function public.save_place_prices(uuid, jsonb)                              from public, anon;
grant execute on function public.set_dish_out(uuid, text, uuid, boolean, timestamptz, uuid, uuid) to authenticated;
grant execute on function public.save_place_prices(uuid, jsonb) to authenticated;
