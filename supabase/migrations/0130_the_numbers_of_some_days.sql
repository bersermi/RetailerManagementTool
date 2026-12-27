-- ============================================================================
-- 0130 — what was charged by day and by hour, how many sales, and what was sold
-- ============================================================================
-- `E7-4` of Wera Cocina. `kitchen_sales` (`0126`) says by whom, from where and how; this says when, how
-- many and what. ⚠️ IT WRITES NOTHING AND STORES NOTHING: one more read over the same rows.
--
-- ⚠️ EVERY WAY OF ADDING IT UP COMES TO THE SAME AS `kitchen_sales`: the same payments, of the same days, at the
-- same places. A refund comes off the day it was given back, as it does there, and off THE HOUR OF THE SALE
-- it undoes: an hour that sold is not made strong by what was given back in another.
--
-- ⚠️ A SALE is an order or an *apartado* that was charged: paid in parts it is one, of the day and the hour it
-- was first charged those days; given back whole, it is none.
--
-- ⚠️ WHAT WAS SOLD IS COUNTED IN PIECES, NEVER IN PESOS: a line's price is before the promotion and the discount
-- of its order, so pesos by dish would not come to what was charged. It is what was asked for on those days and
-- not cancelled, charged or not, and what was collected of the *apartados*; the same name is the same dish.
-- ============================================================================

create function public.kitchen_sales_detail(p_workspace_id uuid, p_from date, p_to date, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_zone text;
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'numeros') then
    raise exception 'kitchen_sales_detail: whoever may see the numbers' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 31 then
    raise exception 'kitchen_sales_detail: from a day to another, a month at most' using errcode = '22023';
  end if;
  v_zone := servicio.kitchen_zone(p_workspace_id);
  return (
    with pagos as (
      select coalesce(y.order_id, y.reservation_id) as sale, y.day, y.taken_at, y.kind,
             extract(hour from coalesce(suyo.taken_at, y.taken_at) at time zone v_zone)::integer as hour,
             case y.kind when 'pago' then y.amount else - y.amount end as amount,
             case y.kind when 'pago' then y.tip else - y.tip end as tip
        from servicio.kitchen_payment y
        left join servicio.kitchen_payment suyo on suyo.workspace_id = y.workspace_id and suyo.id = y.refund_of
        left join servicio.kitchen_order o on o.workspace_id = y.workspace_id and o.id = y.order_id
        left join public.reservation r on r.workspace_id = y.workspace_id and r.id = y.reservation_id
       where y.workspace_id = p_workspace_id and y.day between p_from and p_to
         and coalesce(o.location_id, r.location_id) in (select public.my_locations())),
    ventas as (
      select p.sale, (array_agg(p.day order by p.taken_at, p.day))[1] as day, (array_agg(p.hour order by p.taken_at, p.day))[1] as hour
        from pagos p where p.kind = 'pago'
         and (select sum(q.amount) from pagos q where q.sale = p.sale) > 0
       group by p.sale),
    dias as (select p.day, sum(p.amount) as charged, sum(p.tip) as tips from pagos p group by 1),
    horas as (select p.hour, sum(p.amount) as charged from pagos p group by 1),
    vendido as (
      select l.dish_id, coalesce(m.name, l.name) as name, l.quantity::numeric as quantity
        from servicio.kitchen_order o
        join servicio.kitchen_order_line l on l.workspace_id = o.workspace_id and l.order_id = o.id and l.cancelled_at is null
        left join servicio.menu_item m on m.workspace_id = l.workspace_id and m.id = l.dish_id
       where o.workspace_id = p_workspace_id and o.day between p_from and p_to and o.cancelled_at is null
         and o.location_id in (select public.my_locations())
      union all
      select null, ll.name, rl.quantity
        from public.reservation r
        join public.reservation_line rl on rl.reservation_id = r.id
        join public.listing_line ll on ll.id = rl.listing_line_id
       where r.workspace_id = p_workspace_id and r.pickup_day between p_from and p_to
         and r.location_id in (select public.my_locations())
         and public.reservation_state(r.cancelled_at, r.handed_over_at, r.picked_up_at, r.held_until, r.pickup_at, r.cancelled_by) = 'recogido'),
    platillos as (
      select (array_agg(v.dish_id) filter (where v.dish_id is not null))[1] as dish_id,
             coalesce(min(v.name) filter (where v.dish_id is not null), min(v.name)) as name, sum(v.quantity) as quantity
        from vendido v group by lower(btrim(v.name)))
    select jsonb_build_object(
      'from', to_char(p_from, 'YYYY-MM-DD'), 'to', to_char(p_to, 'YYYY-MM-DD'),
      'sales', (select count(*) from ventas),
      'days', (select coalesce(jsonb_agg(jsonb_build_object('day', to_char(d.day, 'YYYY-MM-DD'), 'charged', d.charged::numeric(12,2)::text,
                        'tips', d.tips::numeric(12,2)::text, 'sales', (select count(*) from ventas v where v.day = d.day)) order by d.day), '[]'::jsonb) from dias d),
      'hours', (select coalesce(jsonb_agg(jsonb_build_object('hour', h.hour, 'charged', h.charged::numeric(12,2)::text,
                        'sales', (select count(*) from ventas v where v.hour = h.hour)) order by h.hour), '[]'::jsonb) from horas h),
      'dishes', (select coalesce(jsonb_agg(jsonb_build_object('dish_id', p.dish_id, 'name', p.name, 'quantity', trim_scale(p.quantity)::text)
                        order by p.quantity desc, p.name), '[]'::jsonb) from platillos p)));
end;
$$;
comment on function public.kitchen_sales_detail(uuid, date, date, uuid) is
  'Whoever may see the numbers: {from, to, sales: how many, days: [{day, charged, tips, sales}], hours: [{hour, charged, sales}], '
  'dishes: [{dish_id (null: not in her menu), name, quantity}], the most sold first}, between two days of the kitchen, a month at '
  'most. charged has what was given back off, and comes to what kitchen_sales says. 42501, 22023. 0130.';
revoke all on function public.kitchen_sales_detail(uuid, date, date, uuid) from public, anon;
grant execute on function public.kitchen_sales_detail(uuid, date, date, uuid) to authenticated;
