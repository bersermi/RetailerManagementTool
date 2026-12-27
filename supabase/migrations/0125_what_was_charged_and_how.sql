-- ============================================================================
-- 0125 — what was charged between two days, by whom and how; and the tills closed
-- ============================================================================
-- `E3-11` of delivery 3 (team and till) of Wera Cocina, and what `E2-12` asks to tell apart: what
-- came by a delivery's app is never cash.
--
-- ⚠️ IT READS WHAT HAPPENED, and writes nothing: each amount is added up from the payments
-- (`servicio.kitchen_payment`), what was given back beside what was charged and never taken off
-- in silence. A till is answered as `my_tills` answers it (`servicio.till_said`).
--
-- WHO READS IT: whoever may see what should be in a till (`ver_esperado`): what was charged in
-- cash says it. Each at the places where she works.
-- ============================================================================

create function public.kitchen_sales(p_workspace_id uuid, p_from date, p_to date, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_zone text;
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'ver_esperado') then
    raise exception 'kitchen_sales: whoever runs the kitchen' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 31 then
    raise exception 'kitchen_sales: from a day to another, a month at most' using errcode = '22023';
  end if;
  v_zone := servicio.kitchen_zone(p_workspace_id);
  return jsonb_build_object(
    'from', to_char(p_from, 'YYYY-MM-DD'), 'to', to_char(p_to, 'YYYY-MM-DD'),
    -- One row for each person, where it came from and how it was paid.
    'sales', (select coalesce(jsonb_agg(jsonb_build_object(
                       'person_id', x.by_person, 'by', x.who, 'channel', x.channel, 'method', x.method, 'payments', x.payments,
                       'charged', x.charged::numeric(12,2)::text, 'tips', x.tips::numeric(12,2)::text,
                       'refunded', x.refunded::numeric(12,2)::text, 'refunded_tips', x.refunded_tips::numeric(12,2)::text)
                       order by x.who, x.by_person, x.channel, x.method), '[]'::jsonb)
                from (select y.by_person, servicio.signed(p_workspace_id, y.by_user, y.by_person) as who, coalesce(o.channel, 'wera') as channel, y.method,
                             count(*) filter (where y.kind = 'pago') as payments,
                             coalesce(sum(y.amount) filter (where y.kind = 'pago'), 0) as charged,
                             coalesce(sum(y.tip) filter (where y.kind = 'pago'), 0) as tips,
                             coalesce(sum(y.amount) filter (where y.kind = 'devolucion'), 0) as refunded,
                             coalesce(sum(y.tip) filter (where y.kind = 'devolucion'), 0) as refunded_tips
                        from servicio.kitchen_payment y
                        left join servicio.kitchen_order o on o.workspace_id = y.workspace_id and o.id = y.order_id
                        left join public.reservation r on r.workspace_id = y.workspace_id and r.id = y.reservation_id
                       where y.workspace_id = p_workspace_id and y.day between p_from and p_to
                         and coalesce(o.location_id, r.location_id) in (select public.my_locations())
                       group by 1, 2, 3, 4) x),
    -- Those closed in those days, the latest first.
    'tills', (select coalesce(jsonb_agg(servicio.till_said(t, p_turn) order by c.counted_at desc, t.id), '[]'::jsonb)
                from servicio.till t join servicio.till_count c on c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes
               where t.workspace_id = p_workspace_id and t.location_id in (select public.my_locations())
                 and c.counted_at >= p_from::timestamp at time zone v_zone and c.counted_at < (p_to + 1)::timestamp at time zone v_zone));
end;
$$;
comment on function public.kitchen_sales(uuid, date, date, uuid) is
  'Whoever may see what should be in a till: {from, to, sales: [{person_id, by, channel (an order''s, or wera for an '
  'apartado), method, payments, charged, tips, refunded, refunded_tips}], tills: those closed, the latest first, as '
  'my_tills}, between two days of the kitchen, a month at most. 42501, 22023. 0125.';
revoke all on function public.kitchen_sales(uuid, date, date, uuid) from public, anon;
grant execute on function public.kitchen_sales(uuid, date, date, uuid) to authenticated;
