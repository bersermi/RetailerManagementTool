-- ============================================================================
-- 0143 — what a dish costs, and what it leaves
-- ============================================================================
-- `E7-3` of Wera Cocina, its fourth card. ⚠️ OFF WITH `compras` (`0141`): with no price of what she buys there is nothing to say.
--
-- ⚠️ IT WRITES NOTHING AND STORES NOTHING: worked out when somebody asks, from the recipes (`0137`), the purchases (`0141`), the
-- orders and what was thrown away (`0142`). So a purchase written late, or taken back, puts right what the past days say.
--
-- WHAT A SUPPLY COSTS is what was last paid for it, tax in: that purchase's amount between its quantity. ⚠️ A SALE COSTS WHAT ITS DAY
-- COST: the last purchase up to the end of that day (she shops in the morning and writes it at night), by the recipe there was when
-- it was sold. A price of today never changes last week.
--
-- ⚠️ A COST THAT IS NOT WHOLE IS NEVER ANSWERED AS IF IT WERE: with something of its recipe that has no price, a dish has no cost, and
-- the answer says what is missing (`lacks`). A dish with no recipe has none either. What its recipe only names, with no quantity (the
-- salt), she chose not to count: it has a cost, and the answer always says what is not in it (`apart`).
-- ⚠️ WHAT IT SOLD FOR IS WHAT WAS CHARGED FOR IT: its share of its order's total, with the promotion and the discounts off. An
-- *apartado* is not in it: its lines do not say which dish they are. Nor is what a delivery's app keeps.
--
-- WHO READS IT: whoever may see the numbers (`numeros`), as every amount of what she buys.
-- ============================================================================

-- In pesos by its base unit; null, nobody wrote it before that moment, or not in that measure. ⚠️ A gift says nothing of its price.
create function servicio.supply_price(p_workspace_id uuid, p_supply_id uuid, p_base_code text, p_until timestamptz)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select l.paid / l.quantity
    from servicio.supply_purchase_line l
    join servicio.supply_purchase b on b.workspace_id = l.workspace_id and b.id = l.purchase_id
   where l.workspace_id = p_workspace_id and l.supply_id = p_supply_id and l.base_code = p_base_code and l.paid > 0
     and b.cancelled_at is null and b.bought_at < p_until
   order by b.bought_at desc, b.id desc, l.position desc
   limit 1
$$;
comment on function servicio.supply_price(uuid, uuid, text, timestamptz) is
  'What was last paid for a supply before a moment, by its base unit; null, not known. Granted to nobody. 0143.';
revoke all on function servicio.supply_price(uuid, uuid, text, timestamptz) from public, anon, authenticated;

create function servicio.supply_names(p_workspace_id uuid, p_ids uuid[])
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(i.name order by i.name), '[]'::jsonb) from servicio.supply i where i.workspace_id = p_workspace_id and i.id = any (p_ids)
$$;
comment on function servicio.supply_names(uuid, uuid[]) is 'What some supplies are called. Granted to nobody. 0143.';
revoke all on function servicio.supply_names(uuid, uuid[]) from public, anon, authenticated;

create function public.supply_prices(p_workspace_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not servicio.may_run(p_workspace_id, p_turn, 'numeros') then
    raise exception 'supply_prices: whoever may see the numbers' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', (select count(*) = 2 from servicio.feature_switch s where s.name in ('insumos', 'compras') and s.is_on),
    -- ⚠️ As it was bought, and not divided: the app says it by the kilo or by the gram.
    'prices', (select coalesce(jsonb_agg(jsonb_build_object('supply_id', i.id, 'paid', x.paid::text, 'quantity', servicio.supply_said(x.quantity, x.unit_code),
                                 'unit', x.unit_code, 'at', x.bought_at) order by i.id), '[]'::jsonb)
                 from servicio.supply i
                 join public.unit u on u.code = i.unit_code
                 join lateral (select l.paid, l.quantity, l.unit_code, b.bought_at
                                 from servicio.supply_purchase_line l
                                 join servicio.supply_purchase b on b.workspace_id = l.workspace_id and b.id = l.purchase_id
                                where l.workspace_id = i.workspace_id and l.supply_id = i.id and l.base_code = u.base_code and l.paid > 0 and b.cancelled_at is null
                                order by b.bought_at desc, b.id desc, l.position desc limit 1) x on true
                where i.workspace_id = p_workspace_id));
end;
$$;
comment on function public.supply_prices(uuid, uuid) is
  'Whoever may see the numbers: {offered, prices: [{supply_id, paid, quantity, unit, at}]}, the last purchase of each supply that says how much '
  'and for how much, in the measure she keeps it by. 42501. 0143.';

create function public.kitchen_margin(p_workspace_id uuid, p_from date, p_to date, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_zone text;
begin
  if not servicio.may_run(p_workspace_id, p_turn, 'numeros') then
    raise exception 'kitchen_margin: whoever may see the numbers' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 31 then
    raise exception 'kitchen_margin: from a day to another, a month at most' using errcode = '22023';
  end if;
  v_zone := servicio.kitchen_zone(p_workspace_id);
  return (
    with pedidos as materialized (
      select o.id, o.day, o.cancelled_at, least(o.preparing_at, o.ready_at, o.delivered_at) as made_at,
             case when o.cancelled_at is null then case when o.promo_id is null then 0 else servicio.promo_off(o) end + coalesce((select sum(d.amount) from servicio.kitchen_order_discount d
                                                            where d.workspace_id = o.workspace_id and d.order_id = o.id and d.cancelled_at is null), 0) end as off
        from servicio.kitchen_order o
       where o.workspace_id = p_workspace_id and o.day between p_from and p_to and o.location_id in (select public.my_locations())
    ), extras as (
      select c.line_id, sum(c.extra_price) as each from servicio.kitchen_order_choice c where c.workspace_id = p_workspace_id group by c.line_id
    ), renglones as (
      -- `0137`'s own words for what was sold and what was made for nothing.
      select l.id, l.sold_dish as dish, l.sold_size as size, l.name, l.size_name, l.sold_at, l.quantity, p.day, l.replaced_by, p.off,
             l.quantity * (l.unit_price + coalesce(x.each, 0)) as amount,
             -- ⚠️ `order_total`'s own sum, for all of them at once: one order at a time, a month of a restaurant took four seconds.
             sum(l.quantity * (l.unit_price + coalesce(x.each, 0))) filter (where l.cancelled_at is null) over (partition by p.id) as subtotal,
             l.cancelled_at is null and p.cancelled_at is null as is_sold,
             case when l.cancelled_at is null then p.cancelled_at is not null and p.made_at is not null
                  else l.was_made or coalesce(p.made_at <= l.cancelled_at, false) end as is_wasted
        from pedidos p join servicio.kitchen_order_line l on l.workspace_id = p_workspace_id and l.order_id = p.id left join extras x on x.line_id = l.id
    ), cosas as materialized (
      select 'pedido' as de, r.id, r.dish, r.size, r.name, r.size_name, r.sold_at as at, r.day, r.is_sold,
             case when r.is_sold then r.quantity::numeric
                  -- How many of one taken off go on in the line that took its place.
                  else greatest(r.quantity - coalesce((select z.quantity from servicio.kitchen_order_line z
                         where z.workspace_id = p_workspace_id and z.id = r.replaced_by and z.sold_dish = r.dish), 0), 0) end as quantity,
             case when r.is_sold then r.amount * coalesce(greatest(0, r.subtotal - r.off) / nullif(r.subtotal, 0), 0) end as sold,
             null::uuid as supply, null::text as base_code
        from renglones r where r.is_sold or r.is_wasted
      union all
      select 'tirado', w.id, w.dish_id, w.size_id, w.name, null, w.wasted_at, (w.wasted_at at time zone v_zone)::date, false, w.quantity, null, w.supply_id, w.base_code
        from servicio.waste w
       where w.workspace_id = p_workspace_id and w.cancelled_at is null and w.location_id in (select public.my_locations())
         and w.wasted_at >= p_from::timestamp at time zone v_zone and w.wasted_at < (p_to + 1)::timestamp at time zone v_zone
    ), lleva as materialized (
      -- What one of each takes; of a supply thrown away, itself.
      select c.id, c.day, r.supply_id, r.quantity as each, r.base_code
        from (select k.id, k.day, k.at, k.dish as target from cosas k where k.dish is not null
              union all select k.id, k.day, k.at, k.size from cosas k where k.size is not null
              union all select k.id, k.day, k.at, h.sold_option from cosas k
                          join servicio.kitchen_order_choice h on k.de = 'pedido' and h.workspace_id = p_workspace_id and h.line_id = k.id where h.sold_option is not null) c
        join servicio.recipe_line r on r.workspace_id = p_workspace_id and r.target_id = c.target and r.from_at <= c.at and (r.to_at is null or r.to_at > c.at)
      union all
      select k.id, k.day, k.supply, 1, k.base_code from cosas k where k.supply is not null
    ), precios as materialized (
      -- Once for each supply and day, not once for each plate.
      select x.supply_id, x.base_code, x.day, servicio.supply_price(p_workspace_id, x.supply_id, x.base_code, (x.day + 1)::timestamp at time zone v_zone) as price
        from (select distinct l.supply_id, l.base_code, l.day from lleva l where l.base_code is not null) x
    ), cuestan as materialized (
      select l.id, sum(l.each * p.price) as each, bool_and(l.each is null or p.price is not null) and bool_or(p.price is not null) as whole,
             array_agg(distinct l.supply_id) filter (where l.each is not null and p.price is null) as lacks,
             array_agg(distinct l.supply_id) filter (where l.each is null) as apart, bool_and(l.each is null) as unwritten
        from lleva l left join precios p on p.supply_id = l.supply_id and p.base_code = l.base_code and p.day = l.day
       group by l.id
    ), todo as materialized (
      select c.*, coalesce(u.whole, false) as whole, u.each * c.quantity as cost, u.lacks, u.apart, coalesce(u.unwritten, true) as unwritten
        from cosas c left join cuestan u on u.id = c.id
    ), platillos as (
      select t.dish, t.size, coalesce(min(m.name), min(t.name)) as name, coalesce(min(z.name), min(t.size_name)) as size_name,
             sum(t.quantity) as quantity, sum(t.sold) as sold, bool_and(t.whole) as whole, sum(t.cost) as cost, bool_or(t.unwritten) as unwritten,
             (select array_agg(distinct f.id) from todo x cross join unnest(x.lacks) f (id) where x.is_sold and x.dish = t.dish and x.size is not distinct from t.size) as lacks,
             (select array_agg(distinct f.id) from todo x cross join unnest(x.apart) f (id) where x.is_sold and x.dish = t.dish and x.size is not distinct from t.size) as apart
        from todo t
        left join servicio.menu_item m on m.workspace_id = p_workspace_id and m.id = t.dish
        left join servicio.menu_item_size z on z.workspace_id = p_workspace_id and z.id = t.size
       where t.is_sold group by t.dish, t.size, case when t.dish is null then lower(btrim(t.name)) end
    )
    select jsonb_build_object(
      'offered', (select count(*) = 2 from servicio.feature_switch s where s.name in ('insumos', 'compras') and s.is_on),
      'from', to_char(p_from, 'YYYY-MM-DD'), 'to', to_char(p_to, 'YYYY-MM-DD'),
      'sold', (select coalesce(sum(t.sold), 0)::numeric(12,2)::text from todo t where t.is_sold),
      -- Of what has its whole cost: for how much it was sold, and what it cost.
      'known', (select jsonb_build_object('sold', coalesce(sum(t.sold), 0)::numeric(12,2)::text, 'cost', coalesce(sum(t.cost), 0)::numeric(12,2)::text) from todo t where t.is_sold and t.whole),
      'dishes', (select coalesce(jsonb_agg(jsonb_build_object('dish_id', p.dish, 'size_id', p.size, 'name', p.name, 'size', p.size_name,
                        'quantity', trim_scale(p.quantity)::text, 'sold', p.sold::numeric(12,2)::text, 'cost', case when p.whole then p.cost::numeric(12,2)::text end,
                        'unwritten', p.unwritten,
                        'lacks', servicio.supply_names(p_workspace_id, p.lacks), 'apart', servicio.supply_names(p_workspace_id, p.apart)) order by p.sold desc, p.name, p.size_name), '[]'::jsonb) from platillos p),
      -- ⚠️ `whole` false: it cost that at least.
      'cancelled', (select jsonb_build_object('cost', coalesce(sum(t.cost), 0)::numeric(12,2)::text, 'whole', coalesce(bool_and(t.whole), true))
                      from todo t where t.de = 'pedido' and not t.is_sold and t.quantity > 0),
      'thrown', (select jsonb_build_object('cost', coalesce(sum(t.cost), 0)::numeric(12,2)::text, 'whole', coalesce(bool_and(t.whole), true)) from todo t where t.de = 'tirado')));
end;
$$;
comment on function public.kitchen_margin(uuid, date, date, uuid) is
  'Whoever may see the numbers, between two days of the kitchen, a month at most: {offered, from, to, sold: what the orders came to, known: {sold, cost} of '
  'what has its whole cost, dishes: [{dish_id, size_id, name, size, quantity, sold, cost (null: not whole), unwritten: some had no recipe, lacks: the supplies with no '
  'price, apart: those its recipe only names, not in the cost}], cancelled and thrown: {cost, whole: false when it is that at least}}. Each at what its day cost. 42501, 22023. 0143.';
revoke all on function public.supply_prices(uuid, uuid)              from public, anon;
revoke all on function public.kitchen_margin(uuid, date, date, uuid) from public, anon;
grant execute on function public.supply_prices(uuid, uuid)              to authenticated;
grant execute on function public.kitchen_margin(uuid, date, date, uuid) to authenticated;
