-- ============================================================================
-- 0148 — what the apartados take of the kitchen's supplies. Card 208 of the board, on `0137`.
--
-- A dish of an offer may say which one of her menu it is; then each apartado of it takes what that dish takes, as an order does.
--
-- ⚠️ NO SWITCH OF ITS OWN: it needs her dishes and `insumos` (`0131`), which is off.
-- ⚠️⚠️ NOTHING A NEIGHBOUR READS OR CALLS CHANGES: which dish it is, only who works there is told. And IT NEVER STOPS A PUBLICATION: what
--    is not of her menu any more, or cannot be read, is not kept, and the offer is published the same.
-- ⚠️ RESERVING WRITES NOTHING ABOUT SUPPLIES, as selling does not: it is worked out when somebody asks what there is, by the recipe there
--    was when it was set aside.
--
-- WHAT GOES OUT: what is set aside, and what was handed over. Given back, cancelled, or not collected in time, it can be sold to somebody
-- else and is not taken; what is thrown away is said by hand. A surprise bag takes nothing: nobody says what is in it.
-- What a neighbour chose (`0123`) takes what that option takes, though its dish says nothing.
-- ============================================================================

create table servicio.offer_dish (
  workspace_id    uuid not null,
  listing_line_id uuid not null references public.listing_line (id) on delete cascade,
  -- ⚠️ Not references: what was offered took what it took once it leaves the menu.
  -- Null: she said it is none of them, and publishing it again does not guess.
  dish_id         uuid,
  size_id         uuid,

  primary key (listing_line_id)
);
create index offer_dish_of on servicio.offer_dish (workspace_id);
comment on table servicio.offer_dish is
  'Which dish of the kitchen''s menu, and which size, a line of an offer is. No dish: she said it is none. Not here: nobody said. Written when it is published, never after. 0148.';
revoke all on servicio.offer_dish from public, anon, authenticated;

-- What was offered to choose from, kept though it leaves the menu, as `0137` keeps what was sold.
alter table servicio.offer_choice add column sold_option uuid;
update servicio.offer_choice set sold_option = menu_option_id where menu_option_id is not null;
comment on column servicio.offer_choice.sold_option is 'The option it was, though it left the menu since. 0148.';
create function servicio.choice_as_offered()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.sold_option := new.menu_option_id;
  return new;
end;
$$;
create trigger offer_choice_as_offered before insert on servicio.offer_choice for each row execute function servicio.choice_as_offered();
comment on function servicio.choice_as_offered() is 'Keeps which option of the menu was offered. Granted to nobody. 0148.';
revoke all on function servicio.choice_as_offered() from public, anon, authenticated;

create index reservation_set_aside on public.reservation (workspace_id, location_id, created_at);

-- Which dish each line is, of those a publication said (`dish_id`, `size_id`, beside what `publish_listing` reads).
create function servicio.offer_dishes_said(p_workspace_id uuid, p_listing_id uuid, p_lines jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into servicio.offer_dish (workspace_id, listing_line_id, dish_id, size_id)
  select p_workspace_id, l.id, i.id, (select s.id from servicio.menu_item_size s where s.workspace_id = i.workspace_id and s.item_id = i.id and s.id::text = lower(e.line ->> 'size_id'))
    from jsonb_array_elements(p_lines) with ordinality as e (line, n)
    join public.listing_line l on l.listing_id = p_listing_id and l.line_no = e.n and not l.surprise
    left join servicio.menu_item i on i.workspace_id = p_workspace_id and i.id::text = lower(e.line ->> 'dish_id')
   where i.id is not null or e.line -> 'dish_id' = 'null'::jsonb
$$;
comment on function servicio.offer_dishes_said(uuid, uuid, jsonb) is
  'Keeps which dish of the menu each line of an offer just published is. What is not in it is left out, never refused. Granted to nobody. 0148.';
revoke all on function servicio.offer_dishes_said(uuid, uuid, jsonb) from public, anon, authenticated;

-- Said again as the database holds it, with what is named here added and nothing else.
do $$
declare
  v_def    text;
  v_before text := E'v_photo, v_llevar, v_aqui);\n  end loop;\n';
  v_after  text := v_before || E'\n  -- New in 0148: which dish of her menu each one is, when it says.\n  perform servicio.offer_dishes_said(v_loc.workspace_id, p_id, p_lines);\n';
begin
  select pg_get_functiondef(p.oid) into strict v_def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'publish_listing';
  if (length(v_def) - length(replace(v_def, v_before, ''))) is distinct from length(v_before) then
    raise exception '0148: publish_listing does not say once where its lines are written';
  end if;
  execute replace(v_def, v_before, v_after);
end;
$$;

-- So an offer published again is the same dish.
create function public.offer_dishes(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'offer_dishes: only who works at that kitchen' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('listing_id', li.id, 'line_no', l.line_no, 'dish_id', d.dish_id, 'size_id', d.size_id) order by li.created_at desc, l.line_no), '[]'::jsonb)
      from servicio.offer_dish d
      join public.listing_line l on l.id = d.listing_line_id
      join public.listing li on li.id = l.listing_id
     where d.workspace_id = p_workspace_id and li.pickup_end > now() - interval '31 days' and li.location_id in (select public.my_locations()));
end;
$$;
comment on function public.offer_dishes(uuid) is
  'Any member: which dish of her menu, and which size, each line of the kitchen''s offers of the last 31 days is: [{listing_id, line_no, dish_id, size_id}]. '
  'With no dish_id, she said it is none; not there, nobody said. 42501. 0148.';
revoke all on function public.offer_dishes(uuid) from public, anon;
grant execute on function public.offer_dishes(uuid) to authenticated;


-- ----------------------------------------------------------------------------
-- What the orders took (`0137`), and now the apartados
-- ----------------------------------------------------------------------------
-- ⚠️ The same as `0137`'s but for `a` and the three that read it.
create or replace function servicio.supplies_used(p_workspace_id uuid, p_location_id uuid, p_supplies uuid[], p_after timestamptz[], p_before timestamptz[] default null)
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
  ), a as materialized (
    -- What is set aside or was handed over, by when it was set aside.
    select v.id as reservation_id, y.listing_line_id, y.quantity, width_bucket(v.created_at, m.marks) as part
      from m join public.reservation v on v.workspace_id = p_workspace_id and v.location_id = p_location_id and v.created_at >= m.marks[1]
                                      and (exists (select 1 from r where r.until is null) or v.created_at < m.marks[cardinality(m.marks)])
             join public.reservation_line y on y.reservation_id = v.id
     where coalesce(v.handed_over_at, v.picked_up_at) is not null or (v.cancelled_at is null and v.held_until > now())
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
             where c.sold_option is not null and exists (select 1 from r where r.kind = 'opcion')
            union all
            select t.target_id, a.part, a.quantity, true, false, 0
              from a join servicio.offer_dish d on d.listing_line_id = a.listing_line_id, unnest(array[d.dish_id, d.size_id]) as t (target_id)
             where t.target_id is not null
            union all
            select c.sold_option, a.part, a.quantity, true, false, 0
              from a join servicio.reservation_choice h on h.reservation_id = a.reservation_id
                     join servicio.offer_choice c on c.id = h.choice_id and c.listing_line_id = a.listing_line_id
             where c.sold_option is not null) w
     group by 1, 2
  )
  select r.n, coalesce(sum(r.each * k.sold), 0), coalesce(sum(r.each * k.wasted), 0)
    from r cross join m join units k on k.target_id = r.target_id and m.marks[k.part] >= r.since and (r.until is null or m.marks[k.part] < r.until)
   group by r.n
$$;
comment on function servicio.supplies_used(uuid, uuid, uuid[], timestamptz[], timestamptz[]) is
  'What the orders and the apartados of a place took of some supplies, each after a moment and before another, by the recipe there was when each '
  'was sold or set aside: sold, and wasted (made and cancelled, orders only). One not answered, nothing. Granted to nobody. 0137, 0148.';


-- ----------------------------------------------------------------------------
-- What a dish costs and what it leaves (`0143`), with what was set aside and handed over in it
-- ----------------------------------------------------------------------------
-- By the recipe of when it was set aside, as above, and on the day it was handed over, which is when it was paid for. ⚠️ What it was sold for
-- is its own price: what is charged for the container is not the dish's, as no recipe says the container.
do $$
declare
  v_one  record;
  v_def  text;
  v_said text;
begin
  select pg_get_functiondef(p.oid) into strict v_def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'kitchen_margin';
  for v_one in
    select * from (values
      (E'      union all\n      select ''tirado'', w.id,', $a$      union all
      -- `0148`: what was set aside and handed over.
      select 'apartado', md5(v.id::text || y.line_no)::uuid, d.dish_id, d.size_id, l.name, null, v.created_at, (coalesce(v.handed_over_at, v.picked_up_at) at time zone v_zone)::date, true,
             y.quantity, y.quantity * y.unit_price, null, null
        from public.reservation v
        join public.reservation_line y on y.reservation_id = v.id
        join public.listing_line l on l.id = y.listing_line_id
        left join servicio.offer_dish d on d.listing_line_id = l.id
       where v.workspace_id = p_workspace_id and v.location_id in (select servicio.places_read(p_location_id))
         and coalesce(v.handed_over_at, v.picked_up_at) >= p_from::timestamp at time zone v_zone and coalesce(v.handed_over_at, v.picked_up_at) < (p_to + 1)::timestamp at time zone v_zone
      union all
      select 'tirado', w.id,$a$),
      ('where h.sold_option is not null) c', $a$where h.sold_option is not null
              union all select k.id, k.day, k.at, f.sold_option from cosas k
                          join public.reservation_line y on k.de = 'apartado' and y.workspace_id = p_workspace_id and k.id = md5(y.reservation_id::text || y.line_no)::uuid
                          join servicio.reservation_choice h on h.reservation_id = y.reservation_id
                          join servicio.offer_choice f on f.id = h.choice_id and f.listing_line_id = y.listing_line_id where f.sold_option is not null) c$a$)
    ) as x (before, after)
  loop
    v_said := replace(v_def, v_one.before, v_one.after);
    if (length(v_said) - length(v_def)) is distinct from (length(v_one.after) - length(v_one.before)) then
      raise exception '0148: kitchen_margin does not say once what is changed in it';
    end if;
    v_def := v_said;
  end loop;
  execute v_def;
end;
$$;
