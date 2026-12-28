-- ============================================================================
-- 0126 — what was charged between two days, by whom and how; and the tills closed
-- ============================================================================
-- `E3-11` of delivery 3 (team and till) of Wera Cocina, and what `E2-12` asks to tell apart: what
-- came by a delivery's app is never cash.
--
-- ⚠️ IT READS WHAT HAPPENED, and writes nothing: each amount is added up from the payments
-- (`servicio.kitchen_payment`), what was given back beside what was charged and never taken off
-- in silence. A till is answered as `my_tills` answers it (`servicio.till_said`).
--
--   1. `kitchen_sales`: what was charged in some days by person, channel and way of paying, and the
--      tills closed in them.
--   2. `till_sheet`: one till whole, to be shared: what makes up what should be there, what was
--      charged some other way while it was open, and what each person charged.
--
-- ⚠️ A SHEET SQUARES BY ITSELF: float + in − out + charged + tips − refunded = expected, which is
-- `0124`'s own `till_expected` at the closing count, and what its people charged in cash adds up to
-- the same charged, tips and refunded.
--
-- ⚠️ ONLY CASH BELONGS TO A TILL. What was charged by card, transfer or an app is what was charged
-- at that place while it was open; with another till open meanwhile it is the same for both, and
-- `shared` says so. It is never added to the drawer.
--
-- ⚠️ TWO DOORS, each at the places where she works. A till is read by who may see what should be in
-- it (`ver_esperado`); what was charged over days is the kitchen's income, so it is `numeros`, which
-- the owner allows her manager or not: to who may not, `sales` is null and the tills are answered.
-- ============================================================================

-- As `0121`'s `may_read`, but with the team off the manager's is still what the owner lets her.
create function servicio.may_run(p_workspace_id uuid, p_turn uuid, p_what text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(case when (select s.is_on from servicio.feature_switch s where s.name = 'equipo')
                       then p_workspace_id in (select public.my_workspaces()) and servicio.power(p_workspace_id, p_turn, p_what) = 'si'
                       else servicio.runs(p_workspace_id, p_what) end, false)
$$;
comment on function servicio.may_run(uuid, uuid, text) is
  'Whether who signs may do what is the owner''s, and her manager''s if she lets her. Granted to nobody. 0126.';
revoke all on function servicio.may_run(uuid, uuid, text) from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 1. Some days
-- ----------------------------------------------------------------------------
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
    'sales', case when servicio.may_run(p_workspace_id, p_turn, 'numeros') then (select coalesce(jsonb_agg(jsonb_build_object(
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
                       group by 1, 2, 3, 4) x) end,
    -- Those closed in those days, the latest first.
    'tills', (select coalesce(jsonb_agg(servicio.till_said(t, p_turn) order by c.counted_at desc, t.id), '[]'::jsonb)
                from servicio.till t join servicio.till_count c on c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes
               where t.workspace_id = p_workspace_id and t.location_id in (select public.my_locations())
                 and c.counted_at >= p_from::timestamp at time zone v_zone and c.counted_at < (p_to + 1)::timestamp at time zone v_zone));
end;
$$;
comment on function public.kitchen_sales(uuid, date, date, uuid) is
  'Whoever may see what should be in a till: {from, to, sales (null to a manager whom the owner does not let see the numbers): [{person_id, by, channel (an order''s, or wera for an '
  'apartado), method, payments, charged, tips, refunded, refunded_tips}], tills: those closed, the latest first, as '
  'my_tills}, between two days of the kitchen, a month at most. 42501, 22023. 0126.';
revoke all on function public.kitchen_sales(uuid, date, date, uuid) from public, anon;
grant execute on function public.kitchen_sales(uuid, date, date, uuid) to authenticated;


-- ----------------------------------------------------------------------------
-- 2. One till whole
-- ----------------------------------------------------------------------------
create function servicio.payments_of(p_workspace_id uuid, p_till_id uuid)
returns table (id uuid, kind text, method text, amount numeric, tip numeric, by_user uuid, by_person uuid, sale uuid, location_id uuid, in_till boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select y.id, y.kind, y.method, y.amount, y.tip, y.by_user, y.by_person, coalesce(y.order_id, y.reservation_id), t.location_id,
         coalesce(y.till_id = t.id, false)
    from servicio.till t
    left join servicio.till_count c on c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes
    join servicio.kitchen_payment y on y.workspace_id = t.workspace_id and y.taken_at <= coalesce(c.counted_at, now())
    left join servicio.kitchen_order o on o.workspace_id = y.workspace_id and o.id = y.order_id
    left join public.reservation r on r.workspace_id = y.workspace_id and r.id = y.reservation_id
   where t.workspace_id = p_workspace_id and t.id = p_till_id
     and (y.till_id = t.id
          -- Not cash, or cash that went to no till, or to one that never arrived: what was charged there while it was open.
          or (not exists (select 1 from servicio.till x where x.workspace_id = y.workspace_id and x.id = y.till_id) and y.taken_at >= t.opened_at and coalesce(o.location_id, r.location_id) = t.location_id))
$$;
comment on function servicio.payments_of(uuid, uuid) is
  'The payments and refunds of a till until it was closed, with what was charged there meanwhile some other way. '
  'Granted to nobody. 0126.';

-- What each one charged, of those: the most first. Who has no person is told by the account.
create function servicio.charged_by(p_workspace_id uuid, p_till_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('person_id', x.by_person, 'name', x.name, 'sales', x.sales,
           'charged', x.charged::text, 'tips', x.tips::text, 'refunded', x.refunded::text,
           'cash', x.cash::text, 'cash_tips', x.cash_tips::text, 'cash_refunded', x.cash_refunded::text)
         order by x.charged desc, x.name, x.by_person, x.account), '[]'::jsonb)
    from (select y.by_person, case when y.by_person is null then y.by_user end as account,
                 min(servicio.signed(p_workspace_id, y.by_user, y.by_person)) as name,
                 count(distinct y.sale) filter (where y.kind = 'pago') as sales,
                 coalesce(sum(y.amount) filter (where y.kind = 'pago'), 0)::numeric(12,2) as charged,
                 coalesce(sum(y.tip) filter (where y.kind = 'pago'), 0)::numeric(12,2) as tips,
                 coalesce(sum(y.amount + y.tip) filter (where y.kind = 'devolucion'), 0)::numeric(12,2) as refunded,
                 coalesce(sum(y.amount) filter (where y.kind = 'pago' and y.method = 'efectivo'), 0)::numeric(12,2) as cash,
                 coalesce(sum(y.tip) filter (where y.kind = 'pago' and y.method = 'efectivo'), 0)::numeric(12,2) as cash_tips,
                 coalesce(sum(y.amount + y.tip) filter (where y.kind = 'devolucion' and y.method = 'efectivo'), 0)::numeric(12,2) as cash_refunded
            from servicio.payments_of(p_workspace_id, p_till_id) y
           where y.location_id in (select public.my_locations())
             and (y.in_till or y.method <> 'efectivo')
           group by 1, 2) x
$$;
comment on function servicio.charged_by(uuid, uuid) is
  'What each person charged and gave back of servicio.payments_of, at the caller''s places. Granted to nobody. 0126.';
revoke all on function servicio.payments_of(uuid, uuid) from public, anon, authenticated;
revoke all on function servicio.charged_by(uuid, uuid)  from public, anon, authenticated;

create function public.till_sheet(p_workspace_id uuid, p_till_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_t   servicio.till%rowtype;
  v_end timestamptz;
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'ver_esperado') then
    raise exception 'till_sheet: whoever runs the kitchen' using errcode = '42501';
  end if;
  select t.* into v_t from servicio.till t
   where t.workspace_id = p_workspace_id and t.id = p_till_id and t.location_id in (select public.my_locations());
  if not found then
    raise exception 'till_sheet: that till is not at one of your kitchens' using errcode = '42501';
  end if;
  v_end := (select c.counted_at from servicio.till_count c where c.workspace_id = p_workspace_id and c.till_id = p_till_id and c.closes);
  return (
    select jsonb_build_object(
      'till', servicio.till_answer(v_t, true, true),
      -- What makes up what should be in the drawer, until it was closed or until now.
      'cash', jsonb_build_object('float', v_t.float::text,
                'in',  (select coalesce(sum(m.amount), 0)::numeric(12,2)::text from servicio.till_movement m
                         where m.workspace_id = p_workspace_id and m.till_id = p_till_id and m.kind = 'entrada' and (v_end is null or m.moved_at <= v_end)),
                'out', (select coalesce(sum(m.amount), 0)::numeric(12,2)::text from servicio.till_movement m
                         where m.workspace_id = p_workspace_id and m.till_id = p_till_id and m.kind = 'retiro' and (v_end is null or m.moved_at <= v_end)),
                'charged',  coalesce(sum(y.amount) filter (where y.in_till and y.kind = 'pago'), 0)::numeric(12,2)::text,
                'tips',     coalesce(sum(y.tip) filter (where y.in_till and y.kind = 'pago'), 0)::numeric(12,2)::text,
                'refunded', coalesce(sum(y.amount + y.tip) filter (where y.in_till and y.kind = 'devolucion'), 0)::numeric(12,2)::text,
                'expected', servicio.till_expected(p_workspace_id, p_till_id, v_end)::text),
      'others', (select coalesce(jsonb_agg(jsonb_build_object('method', o.method, 'charged', o.charged::text, 'tips', o.tips::text, 'refunded', o.refunded::text)
                                 order by array_position(array['tarjeta', 'transferencia', 'plataforma'], o.method)), '[]'::jsonb)
                   from (select z.method, coalesce(sum(z.amount) filter (where z.kind = 'pago'), 0)::numeric(12,2) as charged,
                                coalesce(sum(z.tip) filter (where z.kind = 'pago'), 0)::numeric(12,2) as tips,
                                coalesce(sum(z.amount + z.tip) filter (where z.kind = 'devolucion'), 0)::numeric(12,2) as refunded
                           from servicio.payments_of(p_workspace_id, p_till_id) z where z.method <> 'efectivo' group by z.method) o),
      -- Cash charged there meanwhile that went to no till: in nobody's count.
      'outside', coalesce(sum(case y.kind when 'devolucion' then - (y.amount + y.tip) else y.amount + y.tip end)
                          filter (where y.method = 'efectivo' and not y.in_till), 0)::numeric(12,2)::text,
      'shared', exists (select 1 from servicio.till u
                          left join servicio.till_count c on c.workspace_id = u.workspace_id and c.till_id = u.id and c.closes
                         where u.workspace_id = p_workspace_id and u.location_id = v_t.location_id and u.id <> v_t.id
                           and u.opened_at < coalesce(v_end, now()) and coalesce(c.counted_at, 'infinity') > v_t.opened_at),
      'people', servicio.charged_by(p_workspace_id, p_till_id))
      from servicio.payments_of(p_workspace_id, p_till_id) y);
end;
$$;

comment on function public.till_sheet(uuid, uuid, uuid) is
  'Whoever may see what should be in a till: {till: as my_tills tells it, cash: {float, in, out, charged, tips, refunded, '
  'expected} until it was closed, others: [{method, charged, tips, refunded}] charged there meanwhile, outside: cash that '
  'went to no till, shared: whether another till was open there meanwhile, people: [{person_id, name, sales, charged, tips, '
  'refunded, cash, cash_tips, cash_refunded}]}. 42501. 0126.';
revoke all on function public.till_sheet(uuid, uuid, uuid) from public, anon;
grant execute on function public.till_sheet(uuid, uuid, uuid) to authenticated;
