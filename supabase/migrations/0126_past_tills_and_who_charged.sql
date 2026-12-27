-- ============================================================================
-- 0126 — past tills, the sheet of one, and what each person charged
-- ============================================================================
-- `E3-11` of delivery 3 (team and till) of Wera Cocina. It only reads: no table, no switch of
-- its own, and with no till ever opened there is nothing to read.
--
-- WHAT IS HERE:
--   1. `servicio.payments_of(…)`: the payments of one till, or of some days. The one place it
--      is said which are whose, so that a sheet and its people cannot disagree.
--   2. `till_history`: the tills already closed, who closed each and by how much it was off.
--   3. `till_sheet`: one of them whole, to be shared: what makes up what should be there, what
--      was charged some other way, and what each person charged.
--   4. `sales_by_person`: the same by days.
--
-- ⚠️ A SHEET SQUARES BY ITSELF: float + in − out + charged + tips − refunded = expected, which
-- is `0122`'s own `till_expected` at the closing count, and what its people charged in cash
-- adds up to the same charged, tips and refunded.
--
-- ⚠️ ONLY CASH BELONGS TO A TILL. What was charged by card, transfer or platform is what was
-- charged at that place while it was open; with another till open meanwhile it is the same for
-- both, and `shared` says so. It is never added to the drawer.
--
-- ⚠️ TWO DOORS. A till is read by who may see what should be there (`ver_esperado`); what each
-- person charged over days is the kitchen's income, so it is `numeros`, which the owner allows.
-- ============================================================================

create function servicio.payments_of(p_workspace_id uuid, p_till_id uuid, p_from date default null, p_to date default null)
returns table (id uuid, kind text, method text, amount numeric, tip numeric, by_user uuid, by_person uuid, sale uuid, location_id uuid, in_till boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select y.id, y.kind, y.method, y.amount, y.tip, y.by_user, y.by_person, coalesce(y.order_id, y.reservation_id), p.location_id,
         coalesce(y.till_id = p_till_id, false)
    from servicio.kitchen_payment y
    left join servicio.kitchen_order o on o.workspace_id = y.workspace_id and o.id = y.order_id
    left join public.reservation r on r.workspace_id = y.workspace_id and r.id = y.reservation_id,
         lateral (select coalesce(o.location_id, r.location_id) as location_id) p
   where p_till_id is null and y.workspace_id = p_workspace_id and y.day between p_from and p_to
  union all
  select y.id, y.kind, y.method, y.amount, y.tip, y.by_user, y.by_person, coalesce(y.order_id, y.reservation_id), t.location_id,
         coalesce(y.till_id = t.id, false)
    from servicio.till t
    left join servicio.till_count c on c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes
    join servicio.kitchen_payment y on y.workspace_id = t.workspace_id and y.taken_at <= coalesce(c.counted_at, now())
    left join servicio.kitchen_order o on o.workspace_id = y.workspace_id and o.id = y.order_id
    left join public.reservation r on r.workspace_id = y.workspace_id and r.id = y.reservation_id
   where p_till_id is not null and t.workspace_id = p_workspace_id and t.id = p_till_id
     and (y.till_id = t.id
          -- Not cash, or cash that went to no till: what was charged there while it was open.
          or (y.till_id is null and y.taken_at >= t.opened_at and coalesce(o.location_id, r.location_id) = t.location_id))
$$;
comment on function servicio.payments_of(uuid, uuid, date, date) is
  'The payments and refunds of a till until it was closed, with what was charged there meanwhile some other way; or, '
  'with no till, those of some days. Granted to nobody. 0126.';

-- What each one charged, of those: the most first. Who has no person is told by the account.
create function servicio.charged_by(p_workspace_id uuid, p_till_id uuid, p_from date default null, p_to date default null)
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
            from servicio.payments_of(p_workspace_id, p_till_id, p_from, p_to) y
           where y.location_id in (select public.my_locations())
             and (p_till_id is null or y.in_till or y.method <> 'efectivo')
           group by 1, 2) x
$$;
comment on function servicio.charged_by(uuid, uuid, date, date) is
  'What each person charged and gave back of servicio.payments_of, at the caller''s places. Granted to nobody. 0126.';
revoke all on function servicio.payments_of(uuid, uuid, date, date) from public, anon, authenticated;
revoke all on function servicio.charged_by(uuid, uuid, date, date)  from public, anon, authenticated;


create function public.till_history(p_workspace_id uuid, p_from date, p_to date, p_after jsonb default null, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_zone text;
  v_at   timestamptz;
  v_id   uuid;
  v_rows jsonb;
  c_page constant integer := 50;
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'ver_esperado') then
    raise exception 'till_history: whoever runs the kitchen' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'till_history: from a day to another, a year at most' using errcode = '22023';
  end if;
  v_zone := servicio.kitchen_zone(p_workspace_id);
  if p_after is not null then
    perform servicio.menu_keys(p_after, 'where it was left', array['at', 'id']);
    v_at := servicio.order_moment(p_after, 'at');
    v_id := servicio.menu_id(p_after -> 'id', 'where it was left');
    if v_at is null then
      raise exception 'till_history: where it was left has a moment' using errcode = '22023';
    end if;
  end if;
  select coalesce(jsonb_agg(x.one order by x.counted_at desc, x.till_id desc), '[]'::jsonb) into v_rows from (
    select c.counted_at, c.till_id, jsonb_build_object(
             'id', t.id, 'location_id', t.location_id, 'name', t.name, 'opened_at', t.opened_at, 'closed_at', c.counted_at,
             'opened_by', servicio.signed(p_workspace_id, t.by_user, t.by_person), 'closed_by', servicio.signed(p_workspace_id, c.by_user, c.by_person),
             'counted', c.counted::text, 'expected', e.expected::text, 'difference', (c.counted - e.expected)::text, 'note', c.note) as one
      from servicio.till_count c
      join servicio.till t on t.workspace_id = c.workspace_id and t.id = c.till_id,
           lateral (select servicio.till_expected(c.workspace_id, c.till_id, c.counted_at) as expected) e
     where c.workspace_id = p_workspace_id and c.closes and t.location_id in (select public.my_locations())
       and c.counted_at >= p_from::timestamp at time zone v_zone and c.counted_at < (p_to + 1)::timestamp at time zone v_zone
       and (p_after is null or (c.counted_at, c.till_id) < (v_at, v_id))
     order by c.counted_at desc, c.till_id desc
     limit c_page + 1) x;
  return jsonb_build_object(
    'tills', (select coalesce(jsonb_agg(e order by n), '[]'::jsonb) from jsonb_array_elements(v_rows) with ordinality u (e, n) where n <= c_page),
    'more', jsonb_array_length(v_rows) > c_page);
end;
$$;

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

create function public.sales_by_person(p_workspace_id uuid, p_from date, p_to date, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'numeros') then
    raise exception 'sales_by_person: the owner, and whom she lets see the numbers' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'sales_by_person: from a day to another, a year at most' using errcode = '22023';
  end if;
  return jsonb_build_object('people', servicio.charged_by(p_workspace_id, null, p_from, p_to));
end;
$$;

comment on function public.till_history(uuid, date, date, jsonb, uuid) is
  'Whoever may see what should be in a till: {tills: those closed between two days of the kitchen, the last first, fifty '
  'at most, [{id, location_id, name, opened_at, opened_by, closed_at, closed_by, counted, expected, difference, note}], '
  'more}; p_after is {at: its closed_at, id} of the last one seen. 42501, 22023. 0126.';
comment on function public.till_sheet(uuid, uuid, uuid) is
  'The same: {till: as my_tills tells it, cash: {float, in, out, charged, tips, refunded, expected} until it was closed, '
  'others: [{method, charged, tips, refunded}] charged there meanwhile, outside: cash that went to no till, shared: '
  'whether another till was open there meanwhile, people: [{person_id, name, sales, charged, tips, refunded, cash, '
  'cash_tips, cash_refunded}]}. 42501. 0126.';
comment on function public.sales_by_person(uuid, date, date, uuid) is
  'The owner, and the manager she lets see the numbers: {people: as till_sheet tells them}, between two days of the '
  'kitchen, at the caller''s places. 42501, 22023. 0126.';
revoke all on function public.till_history(uuid, date, date, jsonb, uuid)  from public, anon;
revoke all on function public.till_sheet(uuid, uuid, uuid)                 from public, anon;
revoke all on function public.sales_by_person(uuid, date, date, uuid)      from public, anon;
grant execute on function public.till_history(uuid, date, date, jsonb, uuid) to authenticated;
grant execute on function public.till_sheet(uuid, uuid, uuid)                to authenticated;
grant execute on function public.sales_by_person(uuid, date, date, uuid)     to authenticated;
