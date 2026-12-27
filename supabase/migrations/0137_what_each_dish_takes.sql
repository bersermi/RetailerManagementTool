-- ============================================================================
-- 0137 — what each dish takes of the kitchen's supplies
-- ============================================================================
-- `E7-2` of Wera Cocina. ⚠️ NO SWITCH OF ITS OWN: it needs her dishes and `insumos` (`0131`), which is off.
--
-- WHAT IS HERE:
--   1. `servicio.recipe_line`: what a dish, a size or something chosen with one takes of a supply. A sale adds up the three.
--   2. What an order's line was when it was sold, kept though the dish leaves the menu.
--   3. What the orders took of a supply between two moments, and `0131`'s answers with it taken off.
--   4. `kitchen_recipes`, `save_recipes`.
--   5. A discount given from two phones at once is one, and a charge sent twice at once is no error. Nothing to do with recipes: it was found after `0121` closed.
--
-- ⚠️ SELLING WRITES NOTHING ABOUT SUPPLIES, so no recipe can stop, slow or undo a sale: what went out is worked out when somebody
-- asks what there is, from the orders and from the recipe there was at the moment of each. So a recipe changed counts from then
-- on, and what was already sold stays as it was.
--
-- WHAT GOES OUT: what was sold. What was cancelled or taken off before anybody began it comes back; once the order was being
-- prepared (or ready, or delivered, though nobody said it was being prepared) it was made, and is told apart as `wasted`. Money
-- given back brings nothing back.
--
-- ⚠️ WHAT IT DOES NOT REACH: an apartado, whose lines do not say which dish they are.
-- An ingredient with no quantity is only named, and selling never changes what somebody said of a supply (hay, poco, no hay).
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. What each one takes
-- ----------------------------------------------------------------------------
create table servicio.recipe_line (
  workspace_id uuid not null,
  id           uuid not null default gen_random_uuid(),
  kind         text not null,
  -- The dish, the size or the option. ⚠️ Not a reference: what was sold still took what it took once it leaves the menu.
  target_id    uuid not null,
  supply_id    uuid not null,
  -- In the base unit; null, it is only named.
  quantity     numeric(14,3),
  base_code    text references public.unit (code),
  -- The unit she wrote it in.
  unit_code    text references public.unit (code),
  position     integer not null default 0,
  from_at      timestamptz not null default now(),
  to_at        timestamptz,

  primary key (workspace_id, id),
  foreign key (workspace_id, supply_id) references servicio.supply (workspace_id, id) on delete cascade,
  constraint recipe_line_kind check (kind in ('platillo', 'tamano', 'opcion')),
  constraint recipe_line_quantity check (quantity > 0),
  constraint recipe_line_unit check ((quantity is null) = (base_code is null) and (quantity is null) = (unit_code is null)),
  constraint recipe_line_ends check (to_at >= from_at)
);
create unique index recipe_line_now on servicio.recipe_line (workspace_id, target_id, supply_id) where to_at is null;
create index recipe_line_supply on servicio.recipe_line (workspace_id, supply_id);
comment on table servicio.recipe_line is
  'What a dish, a size or an option takes of a supply, in the base unit (null, only named), from a moment to another. '
  'Never overwritten: a change ends one and begins another. 0137.';
revoke all on servicio.recipe_line from public, anon, authenticated;

-- Whether it is still in the kitchen's menu.
create function servicio.recipe_of(p_workspace_id uuid, p_kind text, p_target_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'platillo' then exists (select 1 from servicio.menu_item i where i.workspace_id = p_workspace_id and i.id = p_target_id)
    when 'tamano'   then exists (select 1 from servicio.menu_item_size s where s.workspace_id = p_workspace_id and s.id = p_target_id)
    when 'opcion'   then exists (select 1 from servicio.menu_option o where o.workspace_id = p_workspace_id and o.id = p_target_id)
    else false end
$$;
comment on function servicio.recipe_of(uuid, text, uuid) is
  'Whether a dish, a size or an option is in this kitchen''s menu. Granted to nobody. 0137.';
revoke all on function servicio.recipe_of(uuid, text, uuid) from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 2. What a line was when it was sold
-- ----------------------------------------------------------------------------
-- `dish_id`, `size_id` and `option_id` are emptied when what they name leaves the menu; these are not.
alter table servicio.kitchen_order_line add column sold_dish uuid;
alter table servicio.kitchen_order_line add column sold_size uuid;
-- When its food was asked for: what is left of a line is of when the line was, not of when some of it was taken off.
alter table servicio.kitchen_order_line add column sold_at   timestamptz;
-- Taken off once it was being prepared, though the order goes back to being taken.
alter table servicio.kitchen_order_line add column was_made  boolean not null default false;
alter table servicio.kitchen_order_choice add column sold_option uuid;

update servicio.kitchen_order_line l set sold_dish = l.dish_id, sold_size = l.size_id, sold_at = coalesce(l.asked_at, l.added_at);
update servicio.kitchen_order_choice c set sold_option = c.option_id where c.option_id is not null;
alter table servicio.kitchen_order_line alter column sold_at set not null;

create index kitchen_order_line_sold_when on servicio.kitchen_order_line (workspace_id, sold_at);
comment on column servicio.kitchen_order_line.sold_dish is 'The dish it was, though it left the menu since. 0137.';
comment on column servicio.kitchen_order_line.sold_size is 'The size it was, though it left the menu since. 0137.';
comment on column servicio.kitchen_order_line.sold_at is 'When its food was asked for: of what is left of a line, when that line was. 0137.';
comment on column servicio.kitchen_order_line.was_made is 'It was taken off when its order was already being prepared. 0137.';
comment on column servicio.kitchen_order_choice.sold_option is 'The option it was, though it left the menu since. 0137.';

create function servicio.line_as_sold()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'kitchen_order_choice' then
    new.sold_option := new.option_id;
    return new;
  end if;
  new.sold_dish := new.dish_id;
  new.sold_size := new.size_id;
  new.sold_at   := new.added_at;
  return new;
end;
$$;
create trigger kitchen_order_line_as_sold before insert on servicio.kitchen_order_line
  for each row execute function servicio.line_as_sold();
create trigger kitchen_order_choice_as_sold before insert on servicio.kitchen_order_choice
  for each row execute function servicio.line_as_sold();

create function servicio.line_taken_off()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.was_made := exists (select 1 from servicio.kitchen_order o
                           where o.workspace_id = new.workspace_id and o.id = new.order_id
                             and least(o.preparing_at, o.ready_at, o.delivered_at) is not null);
  update servicio.kitchen_order_line n set sold_at = new.sold_at
   where n.workspace_id = new.workspace_id and n.id = new.replaced_by and n.sold_dish = new.sold_dish;
  return new;
end;
$$;
create trigger kitchen_order_line_was_made before update of cancelled_at on servicio.kitchen_order_line
  for each row when (old.cancelled_at is null and new.cancelled_at is not null) execute function servicio.line_taken_off();
comment on function servicio.line_as_sold()   is 'Keeps what a line and what was chosen on it were when sold. Granted to nobody. 0137.';
comment on function servicio.line_taken_off() is 'Keeps whether a line taken off had been made, and when the one in its place was asked for. Granted to nobody. 0137.';
revoke all on function servicio.line_as_sold()   from public, anon, authenticated;
revoke all on function servicio.line_taken_off() from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 3. What the orders took
-- ----------------------------------------------------------------------------
-- Of each supply after its own moment (its last count) and before another, at a place, in its base unit; `n`, which of those asked. ⚠️ A quantity written in another
-- measure (grams once, pieces now) takes nothing.
-- ⚠️ ONE PASS OVER THE ORDERS FOR ALL OF THEM: the sales are first added up between the moments where something changes (a count, a
-- recipe), and only then taken times what each needs. Asked one supply at a time, a year of a restaurant took seconds.
create function servicio.supplies_used(p_workspace_id uuid, p_location_id uuid, p_supplies uuid[], p_after timestamptz[], p_before timestamptz[] default null)
returns table (n bigint, sold numeric, wasted numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with r as materialized (
    select a.n, x.kind, x.target_id, x.quantity as each, greatest(x.from_at, a.after + interval '1 microsecond') as since, least(x.to_at, a.before) as until
      from unnest(p_supplies, p_after, p_before) with ordinality as a (id, after, before, n)
      join servicio.supply i on i.workspace_id = p_workspace_id and i.id = a.id
      join public.unit u on u.code = i.unit_code
      join servicio.recipe_line x on x.workspace_id = i.workspace_id and x.supply_id = i.id and x.base_code = u.base_code
     where (x.to_at is null or x.to_at > a.after) and (a.before is null or greatest(x.from_at, a.after + interval '1 microsecond') < a.before)
  ), m as materialized (
    select array_agg(distinct y.at order by y.at) as marks from (select r.since as at from r union all select r.until from r where r.until is not null) y
  ), n as materialized (
    select l.id, l.sold_dish, l.sold_size, l.quantity, l.replaced_by, width_bucket(l.sold_at, m.marks) as part,
           l.cancelled_at is null and o.cancelled_at is null as is_sold,
           case when l.cancelled_at is null then o.cancelled_at is not null and least(o.preparing_at, o.ready_at, o.delivered_at) is not null
                else l.was_made or coalesce(least(o.preparing_at, o.ready_at, o.delivered_at) <= l.cancelled_at, false) end as is_wasted
      from m join servicio.kitchen_order_line l on l.workspace_id = p_workspace_id and l.sold_at >= m.marks[1]
                                               and (exists (select 1 from r where r.until is null) or l.sold_at < m.marks[cardinality(m.marks)])
             join servicio.kitchen_order o on o.workspace_id = l.workspace_id and o.id = l.order_id and o.location_id = p_location_id
  ), units as (
    -- `stays`: how many of one taken off go on in the line that took its place.
    select w.target_id, w.part, sum(w.quantity) filter (where w.is_sold) as sold, sum(greatest(w.quantity - w.stays, 0)) filter (where w.is_wasted) as wasted
      from (select n.sold_dish as target_id, n.part, n.quantity, n.is_sold, n.is_wasted,
                   case when n.replaced_by is null then 0 else coalesce((select z.quantity from servicio.kitchen_order_line z
                     where z.workspace_id = p_workspace_id and z.id = n.replaced_by and z.sold_dish = n.sold_dish), 0) end as stays
              from n where n.sold_dish is not null
            union all
            select n.sold_size, n.part, n.quantity, n.is_sold, n.is_wasted,
                   case when n.replaced_by is null then 0 else coalesce((select z.quantity from servicio.kitchen_order_line z
                     where z.workspace_id = p_workspace_id and z.id = n.replaced_by and z.sold_size = n.sold_size), 0) end
              from n where n.sold_size is not null
            union all
            select c.sold_option, n.part, n.quantity, n.is_sold, n.is_wasted,
                   case when n.replaced_by is null then 0 else coalesce((select z.quantity from servicio.kitchen_order_line z
                     where z.workspace_id = p_workspace_id and z.id = n.replaced_by
                       and exists (select 1 from servicio.kitchen_order_choice d where d.workspace_id = p_workspace_id and d.line_id = z.id and d.sold_option = c.sold_option)), 0) end
              from n join servicio.kitchen_order_choice c on c.workspace_id = p_workspace_id and c.line_id = n.id
             where c.sold_option is not null and exists (select 1 from r where r.kind = 'opcion')) w
     group by 1, 2
  )
  select r.n, coalesce(sum(r.each * k.sold), 0), coalesce(sum(r.each * k.wasted), 0)
    from r cross join m join units k on k.target_id = r.target_id and m.marks[k.part] >= r.since and (r.until is null or m.marks[k.part] < r.until)
   group by r.n
$$;
comment on function servicio.supplies_used(uuid, uuid, uuid[], timestamptz[], timestamptz[]) is
  'What the orders of a place took of some supplies, each after a moment and before another, by the recipe there was when each '
  'was sold: sold, and wasted (made and cancelled). One not answered, nothing. Granted to nobody. 0137.';
revoke all on function servicio.supplies_used(uuid, uuid, uuid[], timestamptz[], timestamptz[]) from public, anon, authenticated;

-- Of all that a kitchen keeps by quantity, since the last count of each: {supply: {sold, wasted}}.
create function servicio.supplies_used_now(p_workspace_id uuid, p_location_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(a.ids[x.n], jsonb_build_object('sold', x.sold, 'wasted', x.wasted)), '{}'::jsonb)
    from (select array_agg(i.id order by i.id) as ids, array_agg(c.marked_at order by i.id) as after
            from servicio.supply i
            join lateral (select k.marked_at from servicio.supply_mark k
                           where k.workspace_id = i.workspace_id and k.supply_id = i.id and k.location_id = p_location_id and k.kind = 'conteo'
                           order by k.marked_at desc limit 1) c on true
           where i.workspace_id = p_workspace_id and i.by_quantity) a,
         lateral servicio.supplies_used(p_workspace_id, p_location_id, a.ids, a.after) x
$$;
comment on function servicio.supplies_used_now(uuid, uuid) is
  'What the orders of a place took of each supply kept by quantity since its last count. Granted to nobody. 0137.';
revoke all on function servicio.supplies_used_now(uuid, uuid) from public, anon, authenticated;

-- `0131`'s, less what the orders took since the last count: `p_used`, `supplies_used_now`'s when it is already known.
drop function servicio.supply_answer(servicio.supply);
drop function servicio.supply_now(servicio.supply, uuid, timestamptz);
create function servicio.supply_now(p_supply servicio.supply, p_location_id uuid, p_before timestamptz default null, p_used jsonb default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_c     servicio.supply_mark%rowtype;
  v_e     servicio.supply_mark%rowtype;
  v_last  servicio.supply_mark%rowtype;
  v_real  numeric;
  -- What the orders took since that count: what was sold, and what was made and cancelled.
  v_sold   numeric := 0;
  v_wasted numeric := 0;
  v_min   numeric := (select m.minimum from servicio.supply_minimum m
                       where m.workspace_id = p_supply.workspace_id and m.supply_id = p_supply.id and m.location_id = p_location_id);
  v_base  text := (select u.base_code from public.unit u where u.code = p_supply.unit_code);
  -- Whether the count says what there is: the last thing said, since it is kept so, in the same measure.
  v_told  boolean := true;
  v_state text;
begin
  select k.* into v_c from servicio.supply_mark k
   where k.workspace_id = p_supply.workspace_id and k.supply_id = p_supply.id and k.location_id = p_location_id and k.kind = 'conteo'
     and (p_before is null or k.marked_at < p_before)
   order by k.marked_at desc, k.created_at desc, k.id desc limit 1;
  select k.* into v_e from servicio.supply_mark k
   where k.workspace_id = p_supply.workspace_id and k.supply_id = p_supply.id and k.location_id = p_location_id and k.kind = 'estado'
     and (p_before is null or k.marked_at < p_before)
   order by k.marked_at desc, k.created_at desc, k.id desc limit 1;
  select k.* into v_last from servicio.supply_mark k
   where k.workspace_id = p_supply.workspace_id and k.supply_id = p_supply.id and k.location_id = p_location_id
     and (p_before is null or k.marked_at < p_before)
   order by k.marked_at desc, k.created_at desc, k.id desc limit 1;

  if v_c.id is not null then
    select v_c.quantity + coalesce(sum(case k.kind when 'entrada' then k.quantity else - k.quantity end), 0) into v_real
      from servicio.supply_mark k
     where k.workspace_id = p_supply.workspace_id and k.supply_id = p_supply.id and k.location_id = p_location_id
       and k.kind in ('entrada', 'salida') and k.base_code = v_c.base_code
       and (k.marked_at, k.created_at, k.id) > (v_c.marked_at, v_c.created_at, v_c.id)
       and (p_before is null or k.marked_at < p_before);
    if p_supply.by_quantity and v_base = v_c.base_code then
      if p_used is null then
        select jsonb_build_object(p_supply.id, jsonb_build_object('sold', x.sold, 'wasted', x.wasted)) into p_used
          from servicio.supplies_used(p_supply.workspace_id, p_location_id, array[p_supply.id], array[v_c.marked_at], array[p_before]) x;
      end if;
      v_sold   := coalesce((p_used #>> array[p_supply.id::text, 'sold'])::numeric, 0);
      v_wasted := coalesce((p_used #>> array[p_supply.id::text, 'wasted'])::numeric, 0);
      v_real := v_real - v_sold - v_wasted;
    end if;
    v_state := case when v_real <= 0 then 'no_hay'
                    when v_base = v_c.base_code and v_real <= v_min then 'poco' else 'hay' end;
  end if;
  -- Hay, poco or no hay said after the count is newer than what it adds up to.
  if v_e.id is not null and (v_c.id is null or (v_e.marked_at, v_e.created_at, v_e.id) > (v_c.marked_at, v_c.created_at, v_c.id)) then
    v_state := v_e.state;
    v_told  := false;
  end if;
  v_told := coalesce(v_told and v_c.base_code = v_base and v_c.marked_at >= p_supply.quantity_since, false);

  return jsonb_build_object('location_id', p_location_id, 'state', v_state,
      'at', v_last.marked_at, 'by', case when v_last.id is not null then servicio.signed(v_last.workspace_id, v_last.by_user, v_last.by_person) end)
    || case when not p_supply.by_quantity then '{}'::jsonb else jsonb_build_object(
      'minimum', servicio.supply_said(v_min, p_supply.unit_code),
      -- ⚠️ Below nothing, it reads 0 and `real` says what it came to.
      'needs_count', not v_told or v_real < 0,
      'quantity', case when v_told then servicio.supply_said(greatest(v_real, 0), p_supply.unit_code) end,
      'real', case when v_told then servicio.supply_said(v_real, p_supply.unit_code) end,
      'counted_at', v_c.marked_at,
      'sold', case when v_told then servicio.supply_said(v_sold, p_supply.unit_code) end,
      'wasted', case when v_told then servicio.supply_said(v_wasted, p_supply.unit_code) end,
      -- What there was by the last count, when that no longer says what there is.
      'before', case when not v_told and v_c.base_code = v_base then servicio.supply_said(greatest(v_real, 0), p_supply.unit_code) end) end;
end;
$$;

create function servicio.supply_answer(p_supply servicio.supply, p_used jsonb default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', p_supply.id, 'name', p_supply.name, 'unit', p_supply.unit_code, 'by_quantity', p_supply.by_quantity,
    'away', p_supply.put_away_at is not null,
    -- What is made with it now: a dish, a size or something chosen with one.
    'used_in', (select coalesce(jsonb_agg(jsonb_build_object('kind', r.kind, 'of', r.target_id) order by r.kind, r.target_id), '[]'::jsonb)
                  from servicio.recipe_line r where r.workspace_id = p_supply.workspace_id and r.supply_id = p_supply.id and r.to_at is null
                   and servicio.recipe_of(r.workspace_id, r.kind, r.target_id)),
    'places', (select coalesce(jsonb_agg(servicio.supply_now(p_supply, l.id, null, p_used -> l.id::text) order by l.name, l.id), '[]'::jsonb)
                 from public.location l where l.workspace_id = p_supply.workspace_id and l.is_active and l.id in (select public.my_locations())))
$$;

create or replace function public.kitchen_supplies(p_workspace_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_used jsonb;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_supplies: that kitchen is not one of yours' using errcode = '42501';
  end if;
  select coalesce(jsonb_object_agg(l.id, servicio.supplies_used_now(p_workspace_id, l.id)), '{}'::jsonb) into v_used
    from public.location l where l.workspace_id = p_workspace_id and l.is_active and l.id in (select public.my_locations());
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'insumos'), false),
    'changes', servicio.may_read(p_workspace_id, p_turn, 'menu'),
    'supplies', (select coalesce(jsonb_agg(servicio.supply_answer(i, v_used) order by public.normalize_name(i.name), i.id), '[]'::jsonb)
                   from servicio.supply i where i.workspace_id = p_workspace_id));
end;
$$;

create or replace function public.supply_marks(p_workspace_id uuid, p_supply_id uuid, p_location_id uuid, p_before timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_used jsonb;
  v_i servicio.supply%rowtype;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces())
     or p_location_id not in (select public.my_locations()) or not servicio.may_read(p_workspace_id, p_turn, 'menu') then
    raise exception 'supply_marks: whoever runs the kitchen' using errcode = '42501';
  end if;
  select i.* into v_i from servicio.supply i where i.workspace_id = p_workspace_id and i.id = p_supply_id;
  if not found then
    raise exception 'supply_marks: there is no such supply' using errcode = '42501';
  end if;
  -- What the orders took before each of those counts, since the one before it: all of them in one pass.
  select jsonb_object_agg(a.marks[x.n], jsonb_build_object(p_supply_id, jsonb_build_object('sold', x.sold, 'wasted', x.wasted))) into v_used
    from (select array_agg(k.id order by k.marked_at, k.id) as marks, array_agg(c.marked_at order by k.marked_at, k.id) as after, array_agg(k.marked_at order by k.marked_at, k.id) as before
            from (select y.* from servicio.supply_mark y
                   where y.workspace_id = p_workspace_id and y.supply_id = p_supply_id and y.location_id = p_location_id and (p_before is null or y.marked_at < p_before)
                   order by y.marked_at desc, y.created_at desc, y.id desc limit 30) k
            join lateral (select y.marked_at from servicio.supply_mark y
                           where y.workspace_id = p_workspace_id and y.supply_id = p_supply_id and y.location_id = p_location_id and y.kind = 'conteo' and y.marked_at < k.marked_at
                           order by y.marked_at desc limit 1) c on true
           where k.kind = 'conteo') a,
         lateral servicio.supplies_used(p_workspace_id, p_location_id, array_fill(p_supply_id, array[cardinality(a.marks)]), a.after, a.before) x;
  -- ⚠️ Thirty at a time, the latest first. What is measured otherwise now says it in its own base unit.
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', k.id, 'kind', k.kind, 'state', k.state, 'at', k.marked_at, 'reason', k.reason,
      'by', servicio.signed(k.workspace_id, k.by_user, k.by_person),
      'unit', case when k.base_code = u.base_code then v_i.unit_code else k.base_code end,
      'quantity', servicio.supply_said(k.quantity, case when k.base_code = u.base_code then v_i.unit_code else k.base_code end),
      -- What there should have been when it was counted, and what the orders had taken since the count before.
      'expected', x.was ->> 'real', 'sold', x.was ->> 'sold', 'wasted', x.was ->> 'wasted')
      order by k.marked_at desc, k.created_at desc, k.id desc), '[]'::jsonb)
    from (select x.* from servicio.supply_mark x
           where x.workspace_id = p_workspace_id and x.supply_id = p_supply_id and x.location_id = p_location_id
             and (p_before is null or x.marked_at < p_before)
           order by x.marked_at desc, x.created_at desc, x.id desc limit 30) k
    left join public.unit u on u.code = v_i.unit_code
    left join lateral (select servicio.supply_now(v_i, p_location_id, k.marked_at, coalesce(v_used -> k.id::text, '{}'::jsonb)) as was
                        where k.kind = 'conteo' and k.base_code = u.base_code) x on true);
end;
$$;

comment on function servicio.supply_now(servicio.supply, uuid, timestamptz, jsonb) is
  'What there is of a supply at a place, now or just before a moment, worked out from what was said of it and what the orders took. Granted to nobody. 0131, 0137.';
comment on function servicio.supply_answer(servicio.supply, jsonb) is
  'What the app is told of a supply, at the caller''s places. Granted to nobody. 0131, 0137.';
comment on function public.kitchen_supplies(uuid, uuid) is
  'Any member: {offered, changes: whether she changes the list, supplies: [{id, name, unit, by_quantity, away, used_in: [{kind: platillo, tamano or opcion, of}], '
  'places: [{location_id, state: hay, poco, no_hay or null, at, by; kept by quantity: minimum, quantity, real (below nothing, something was not written), '
  'needs_count, counted_at, before, sold and wasted (what the orders took since it was counted, wasted what was made and cancelled)}]}]}. '
  'Quantities as text, in the supply''s unit. 42501. 0131, 0137.';
comment on function public.supply_marks(uuid, uuid, uuid, timestamptz, uuid) is
  'Whoever runs the kitchen: what was said of a supply at a place, the latest first, thirty before p_before: [{id, kind, state, quantity, unit, reason, at, by; '
  'of a count, expected: what there should have been, and sold and wasted: what the orders had taken since the one before}]. 42501. 0131, 0137.';
revoke all on function servicio.supply_now(servicio.supply, uuid, timestamptz, jsonb) from public, anon, authenticated;
revoke all on function servicio.supply_answer(servicio.supply, jsonb)                 from public, anon, authenticated;


-- ⚠️ On her other devices a moment later, as `0135` does with her orders: that something changed, never what.
do $$
declare
  v_t record;
begin
  for v_t in
    select * from (values
      ('servicio.supply',         'insumos'),
      ('servicio.supply_minimum', 'insumos'),
      ('servicio.supply_mark',    'insumos'),
      ('servicio.recipe_line',    'insumos')
    ) as t (de, que)
  loop
    execute format('create trigger announced after insert or update or delete on %s for each row execute function servicio.announce_change(%L)', v_t.de, v_t.que);
  end loop;
end;
$$;


-- ----------------------------------------------------------------------------
-- 4. Reading and writing them
-- ----------------------------------------------------------------------------
create function public.kitchen_recipes(p_workspace_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces())
     or not servicio.may_read(p_workspace_id, p_turn, 'menu') then
    raise exception 'kitchen_recipes: whoever runs the kitchen' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'insumos'), false),
    'recipes', (select coalesce(jsonb_agg(jsonb_build_object('kind', x.kind, 'of', x.target_id, 'supplies', x.supplies) order by x.kind, x.target_id), '[]'::jsonb)
                  from (select r.kind, r.target_id, jsonb_agg(jsonb_build_object(
                                 'supply_id', r.supply_id, 'quantity', servicio.supply_said(r.quantity, r.unit_code), 'unit', r.unit_code,
                                 -- ⚠️ She measures it otherwise now: it takes nothing until it is written again.
                                 'other_measure', r.quantity is not null and r.base_code is distinct from u.base_code)
                               order by r.position, r.id) as supplies
                          from servicio.recipe_line r
                          join servicio.supply i on i.workspace_id = r.workspace_id and i.id = r.supply_id
                          left join public.unit u on u.code = i.unit_code
                         where r.workspace_id = p_workspace_id and r.to_at is null and servicio.recipe_of(r.workspace_id, r.kind, r.target_id)
                         group by r.kind, r.target_id) x));
end;
$$;

-- ⚠️ EACH RECIPE IN A SAVE IS WHOLE, and empty it takes nothing; those not in it stay as they were. What did not change is not
-- written again, so saving twice changes nothing.
create function public.save_recipes(p_workspace_id uuid, p_changes jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_e      jsonb;
  v_s      jsonb;
  v_n      bigint;
  v_kind   text;
  v_of     uuid;
  v_supply servicio.supply%rowtype;
  v_unit   text;
  v_base   text;
  v_much   numeric;
  v_kept   uuid[];
  v_seen   uuid[] := '{}';
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces())
     or not servicio.may_read(p_workspace_id, p_turn, 'menu') then
    raise exception 'save_recipes: whoever runs the kitchen' using errcode = '42501';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'insumos'), false) then
    raise exception 'save_recipes: supplies are not offered now' using errcode = 'TD024';
  end if;
  perform servicio.menu_keys(p_changes, 'a save', array['recipes']);
  perform pg_advisory_xact_lock(hashtextextended('supplies:' || p_workspace_id::text, 0));

  for v_e in select e from jsonb_array_elements(servicio.menu_list(p_changes, 'recipes', 200)) e loop
    perform servicio.menu_keys(v_e, 'a recipe', array['kind', 'of', 'supplies']);
    v_kind := servicio.menu_words(v_e, 'kind', 20, true);
    v_of   := servicio.menu_id(v_e -> 'of', 'what it is of');
    if v_kind not in ('platillo', 'tamano', 'opcion') or v_of = any (v_seen) then
      raise exception 'save_recipes: of a platillo, a tamano or an opcion, each once' using errcode = '22023';
    end if;
    v_seen := v_seen || v_of;
    if not servicio.recipe_of(p_workspace_id, v_kind, v_of) then
      raise exception 'save_recipes: that is not in the menu' using errcode = 'TD043', detail = v_of::text;
    end if;

    v_kept := '{}';
    for v_s, v_n in select e, n from jsonb_array_elements(servicio.menu_list(v_e, 'supplies', 40)) with ordinality u (e, n) loop
      perform servicio.menu_keys(v_s, 'what it takes', array['supply_id', 'quantity', 'unit']);
      select i.* into v_supply from servicio.supply i where i.workspace_id = p_workspace_id and i.id = servicio.menu_id(v_s -> 'supply_id', 'a supply');
      if not found or v_supply.id = any (v_kept) then
        raise exception 'save_recipes: a supply of hers, once' using errcode = '22023';
      end if;
      v_unit := servicio.menu_words(v_s, 'unit', 5, false);
      v_much := servicio.supply_quantity(v_s, 'quantity', v_unit);
      v_base := (select u.base_code from public.unit u where u.code = v_unit);
      if (v_unit is null) is distinct from (coalesce(jsonb_typeof(v_s -> 'quantity'), 'null') = 'null') or v_much = 0
         or (v_much is not null and v_base is distinct from (select u.base_code from public.unit u where u.code = v_supply.unit_code)) then
        raise exception 'save_recipes: how much of % and in what, measured as she keeps it; or neither', v_supply.name using errcode = '22023';
      end if;
      v_kept := v_kept || v_supply.id;
      -- The same quantity said in another unit is the same recipe.
      update servicio.recipe_line r set position = v_n, unit_code = v_unit
       where r.workspace_id = p_workspace_id and r.target_id = v_of and r.supply_id = v_supply.id and r.to_at is null
         and r.quantity is not distinct from v_much and r.base_code is not distinct from v_base;
      if not found then
        update servicio.recipe_line r set to_at = now()
         where r.workspace_id = p_workspace_id and r.target_id = v_of and r.supply_id = v_supply.id and r.to_at is null;
        insert into servicio.recipe_line (workspace_id, kind, target_id, supply_id, quantity, base_code, unit_code, position)
        values (p_workspace_id, v_kind, v_of, v_supply.id, v_much, v_base, v_unit, v_n);
      end if;
    end loop;
    update servicio.recipe_line r set to_at = now()
     where r.workspace_id = p_workspace_id and r.target_id = v_of and r.to_at is null and r.supply_id <> all (v_kept);
  end loop;
  return public.kitchen_recipes(p_workspace_id, p_turn);
end;
$$;

comment on function public.kitchen_recipes(uuid, uuid) is
  'Whoever runs the kitchen: {offered, recipes: [{kind: platillo, tamano or opcion, of: its id, supplies: [{supply_id, quantity and unit '
  '(null, only named), other_measure: she measures it otherwise now and it takes nothing}]}]}, of what is in the menu. 42501. 0137.';
comment on function public.save_recipes(uuid, jsonb, uuid) is
  'Whoever runs the kitchen: p_changes is {recipes: [{kind, of, supplies: [{supply_id, quantity: as text, unit}]}]}, each whole. It counts '
  'for what is sold from now on. Answers kitchen_recipes. 42501, TD024, TD043 (not in the menu, its id in the detail), 22023. 0137.';
revoke all on function public.kitchen_recipes(uuid, uuid)        from public, anon;
revoke all on function public.save_recipes(uuid, jsonb, uuid)    from public, anon;
grant execute on function public.kitchen_recipes(uuid, uuid)     to authenticated;
grant execute on function public.save_recipes(uuid, jsonb, uuid) to authenticated;


-- ----------------------------------------------------------------------------
-- 5. Two phones that take money off the same order in the same second
-- ----------------------------------------------------------------------------
-- `0117`'s, with `seen`: what she saw already taken off by hand when she gave this one. With more than that there now, another phone
-- got there first and nothing is taken off: she is told, sees the order again, and may still give it. A build that does not say it is
-- not asked. ⚠️ Less than she saw is no reason to refuse. Money given back needs nothing: `refund_payment` holds the order too, and
-- never gives back more than is left of that payment. Two charges are money that is in two hands, and both are written.
create or replace function servicio.discount_order(p_workspace_id uuid, p_order_id uuid, p_discount jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o      servicio.kitchen_order%rowtype := servicio.order_mine(p_workspace_id, p_order_id);
  v_old    servicio.kitchen_order_discount%rowtype;
  v_id     uuid;
  v_amount numeric;
  v_at     timestamptz;
  v_seen   numeric;
  v_off    numeric;
begin
  perform servicio.menu_keys(p_discount, 'a discount', array['id', 'amount', 'reason', 'cancel', 'at', 'seen']);
  v_id := servicio.menu_id(p_discount -> 'id', 'a discount');
  v_at := greatest(least(coalesce(servicio.order_moment(p_discount, 'at'), now()), now()), v_o.taken_at);
  if coalesce(jsonb_typeof(p_discount -> 'cancel'), 'null') not in ('boolean', 'null') then
    raise exception 'discount_order: cancel is yes or no' using errcode = '22023';
  end if;
  select d.* into v_old from servicio.kitchen_order_discount d where d.workspace_id = v_o.workspace_id and d.id = v_id;
  if found and v_old.order_id <> v_o.id then
    raise exception 'discount_order: another order has that discount' using errcode = '22023';
  end if;

  if coalesce((p_discount ->> 'cancel')::boolean, false) then
    if v_old.id is null then
      raise exception 'discount_order: that discount is not in the order' using errcode = '22023';
    end if;
    update servicio.kitchen_order_discount d set cancelled_at = greatest(v_at, d.given_at), cancelled_by = auth.uid()
     where d.workspace_id = v_o.workspace_id and d.id = v_id and d.cancelled_at is null;
    return servicio.order_answer(v_o);
  end if;

  v_amount := servicio.menu_money(p_discount, 'amount', 0.01);
  if v_amount is null then
    raise exception 'discount_order: a discount needs its amount' using errcode = '22023';
  end if;
  if v_old.id is not null then
    -- ⚠️ A send repeated neither discounts twice nor revives one taken back.
    if v_old.amount <> v_amount then
      raise exception 'discount_order: another discount has that id' using errcode = '22023';
    end if;
    return servicio.order_answer(v_o);
  end if;
  if v_o.cancelled_at is not null then
    raise exception 'discount_order: that order is cancelled' using errcode = 'TD036';
  end if;
  -- ⚠️ `order_mine` holds the order, so what another phone gave a moment ago is already here to be read.
  v_seen := servicio.menu_money(p_discount, 'seen', 0);
  select coalesce(sum(x.amount), 0) into v_off
    from servicio.kitchen_order_discount x where x.workspace_id = v_o.workspace_id and x.order_id = v_o.id and x.cancelled_at is null;
  if v_off > v_seen then
    raise exception 'discount_order: another phone took something off meanwhile' using errcode = 'TD044', detail = v_off::text;
  end if;
  insert into servicio.kitchen_order_discount (workspace_id, id, order_id, amount, reason, given_at, by_user)
  values (v_o.workspace_id, v_id, v_o.id, v_amount, servicio.order_reason(p_discount), v_at, auth.uid());
  return servicio.order_answer(v_o);
end;
$$;
comment on function public.discount_order(uuid, uuid, jsonb, uuid) is
  'Takes an amount off an order, or takes it back: {id, amount, reason, at, seen: what was already off by hand when she gave it} or {id, cancel, at}. '
  '42501, TD036 (cancelled), TD038, TD040, TD044 (more is off than she saw; how much in the detail), 22023. 0117, 0121, 0137.';

-- `0134`'s, one clause more: ONE charge sent twice at once, its first reply lost, was answered `23505` over the lines it covers.
create or replace function public.pay_order(p_workspace_id uuid, p_order_id uuid, p_payments jsonb, p_at timestamptz default null, p_turn uuid default null, p_till uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new    text[];
  v_mark   boolean := false;
  v_answer jsonb;
  v_plain  jsonb := p_payments;
begin
  perform servicio.sign_as(p_turn);
  perform set_config('wera.till', coalesce(p_till::text, ''), true);
  if jsonb_typeof(p_payments) = 'array' then
    -- What each covers is read here: `servicio.pay_order` is told only of money.
    if exists (select 1 from jsonb_array_elements(p_payments) e where jsonb_typeof(e) = 'object' and coalesce(jsonb_typeof(e -> 'lines'), 'null') <> 'null'
                and case when jsonb_typeof(e -> 'lines') <> 'array' or jsonb_array_length(e -> 'lines') > 100 then true
                         else exists (select 1 from jsonb_array_elements(e -> 'lines') l
                                       where jsonb_typeof(l) <> 'object' or servicio.menu_id(l -> 'id', 'a line') is null
                                          or jsonb_typeof(l -> 'quantity') is distinct from 'number' or (l ->> 'quantity') !~ '^[1-9][0-9]{0,2}$') end) then
      raise exception 'pay_order: the lines it covers, each with how many' using errcode = '22023';
    end if;
    select jsonb_agg(case when jsonb_typeof(e) = 'object' then e - 'lines' else e end order by n) into v_plain
      from jsonb_array_elements(p_payments) with ordinality u (e, n);
    select array_agg(lower(e ->> 'id')) into v_new from jsonb_array_elements(p_payments) e
     where jsonb_typeof(e) = 'object' and not exists (select 1 from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.id::text = lower(e ->> 'id'));
  end if;
  if v_new is not null then
    -- Who delivers charges what is delivered.
    v_mark := servicio.sale_to_mark(p_workspace_id, p_turn, 'cobrar', p_at is not null,
      exists (select 1 from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = p_order_id and o.eat = 'domicilio'));
  end if;
  v_answer := servicio.pay_order(p_workspace_id, p_order_id, coalesce(v_plain, p_payments), p_at);
  -- Of the ones written now, and of this order: another's is no reason to lose the payment.
  insert into servicio.kitchen_payment_line (workspace_id, payment_id, line_id, quantity)
  select l.workspace_id, (e ->> 'id')::uuid, l.id, sum((c ->> 'quantity')::integer)
    from jsonb_array_elements(p_payments) e
   cross join lateral jsonb_array_elements(case when jsonb_typeof(e -> 'lines') = 'array' then e -> 'lines' else '[]'::jsonb end) c
    join servicio.kitchen_order_line l on l.workspace_id = p_workspace_id and l.order_id = p_order_id and l.id = (c ->> 'id')::uuid
   where lower(e ->> 'id') = any (v_new)
   group by 1, 2, 3
  -- ⚠️ `v_new` was read before the order was held: sent twice at once, the other already wrote them.
  on conflict do nothing;
  if found then
    select servicio.order_answer(o) into v_answer from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = p_order_id;
  end if;
  if v_mark then
    insert into servicio.against_post (workspace_id, what, target_id, order_id, by_user, by_turn, happened_at)
    select y.workspace_id, 'pago', y.id, y.order_id, auth.uid(), p_turn, y.taken_at
      from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.id::text = any (v_new)
    on conflict do nothing;
  end if;
  return v_answer;
end;
$$;
