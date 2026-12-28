-- ============================================================================
-- 0112 — a month added up: what Wera Tienda's statement prints, in one answer
-- ============================================================================
-- Card wera-mx/pendientes#90. The owner's yes of 2026-12-26 to the sample: the
-- month's PDF is a statement — a first page with the month's totals, then day by
-- day, product by product, delivery by delivery, and what was thrown away — and
-- the line-by-line record stays in the spreadsheet.
--
-- WHY A FUNCTION. The PDF was built on the phone from `transaction_export`, a row
-- per line of every document, 500 at a time: 8,822 rows and 18 requests one after
-- another for the demo shop's November, to print sums. This answers the sums, once.
--
-- WHAT COUNTS IS WHAT NÚMEROS COUNTS (`standing`, `app/src/api/month.ts`): the
-- documents that STAND — not a reversal, and not undone by one, whenever that
-- was. A sale of November voided in December leaves November's statement, as it
-- leaves *Tu mes*. ⚠️ The spreadsheet differs on purpose: it is the record, so it
-- keeps both halves of a void, flagged (`0033`).
--
-- A DAY is the store's own (`location.timezone`, `0012`), from the document's
-- `occurred_at`. The month before comes too, days only, for the comparison; which
-- of its days are fair to compare is the phone's rule (`monthSales`).
--
-- ⚠️ WASTE CARRIES NO MONEY AT ALL — quantity and cause (área 9, 2026-09-18). And
-- nothing here subtracts purchases from sales: no profit is derived (área 9, A3).
--
-- WHO: manager and above, `0033`'s fence and for its reason — a cashier's policies
-- would let half of it through, and half a statement misleads. `security invoker`,
-- so every table's own policy still holds underneath. NULL to anyone else, to an
-- unknown shop and to a NULL argument: never an empty month that looks like a slow one.
--
-- ONE json VALUE, `daily_sales`' reason (`0095`): PostgREST's `max_rows` truncates
-- a set without saying so. `plan_cache_mode = force_custom_plan` is `0096`'s lesson.
--
-- THE FIELD RULE (ADR-035 §2.2): one function added; nothing changed or removed.
-- ============================================================================

create function public.month_statement(p_workspace_id uuid, p_month date)
returns json
language plpgsql
stable
security invoker
set search_path = ''
set plan_cache_mode = force_custom_plan
as $$
declare
  v_from date := date_trunc('month', p_month)::date;
  v_to   date := (date_trunc('month', p_month) + interval '1 month')::date;
  v_prev date := (date_trunc('month', p_month) - interval '1 month')::date;
begin
  if p_month is null or not coalesce(public.has_role(p_workspace_id, 'manager'), false) then
    return null;
  end if;

  return (
    -- ⚠️ The bounds on `occurred_at` are a day wide of the window on each side, for
    -- the index; `day`, in the store's zone, is what decides.
    with sold as materialized (
      select s.id, x.day, s.total_net, s.total_tax
        from public.sale s
        join public.location l on l.id = s.location_id and l.workspace_id = s.workspace_id
        cross join lateral (select (s.occurred_at at time zone l.timezone)::date as day) x
       where s.workspace_id = p_workspace_id
         and s.occurred_at >= v_prev - 1 and s.occurred_at < v_to + 1
         and x.day >= v_prev and x.day < v_to
         and s.reversal_of is null
         and not exists (select 1 from public.sale r
                          where r.reversal_of = s.id and r.workspace_id = s.workspace_id)
    ),
    bought as materialized (
      select p.id, x.day, p.occurred_at, p.provider_id, p.total_net, p.total_tax
        from public.purchase p
        join public.location l on l.id = p.location_id and l.workspace_id = p.workspace_id
        cross join lateral (select (p.occurred_at at time zone l.timezone)::date as day) x
       where p.workspace_id = p_workspace_id
         and p.occurred_at >= v_prev - 1 and p.occurred_at < v_to + 1
         and x.day >= v_prev and x.day < v_to
         and p.reversal_of is null
         and not exists (select 1 from public.purchase r
                          where r.reversal_of = p.id and r.workspace_id = p.workspace_id)
    ),
    thrown as materialized (
      select w.id
        from public.waste w
        join public.location l on l.id = w.location_id and l.workspace_id = w.workspace_id
        cross join lateral (select (w.occurred_at at time zone l.timezone)::date as day) x
       where w.workspace_id = p_workspace_id
         and w.occurred_at >= v_from - 1 and w.occurred_at < v_to + 1
         and x.day >= v_from and x.day < v_to
         and w.reversal_of is null
         and not exists (select 1 from public.waste r
                          where r.reversal_of = w.id and r.workspace_id = w.workspace_id)
    ),
    days as (
      select u.day,
             sum(u.sales) as sales,           sum(u.sold_net) as sold_net,     sum(u.sold_tax) as sold_tax,
             sum(u.deliveries) as deliveries, sum(u.bought_net) as bought_net, sum(u.bought_tax) as bought_tax
        from (select day, 1 as sales, total_net as sold_net, total_tax as sold_tax,
                     0 as deliveries, 0.00 as bought_net, 0.00 as bought_tax from sold
              union all
              select day, 0, 0.00, 0.00, 1, total_net, total_tax from bought) u
       group by u.day
    ),
    products as (
      select v.name, v.base_unit_code, v.sell_unit_code,
             sum(sl.qty_base) as qty_base,
             count(distinct sl.sale_id) as sales,
             sum(sl.line_net + sl.tax_amount) as gross
        from sold d
        join public.sale_line sl on sl.sale_id = d.id and sl.workspace_id = p_workspace_id
        join public.product_variant v on v.id = sl.variant_id and v.workspace_id = sl.workspace_id
       where d.day >= v_from
       group by v.id, v.name, v.base_unit_code, v.sell_unit_code
    ),
    delivered as (
      select g.id,
             count(*) as products,
             (array_agg(g.name order by g.gross desc, g.name))[1:3] as biggest
        from (select d.id, v.name, sum(pl.line_net + pl.tax_amount) as gross
                from bought d
                join public.purchase_line pl on pl.purchase_id = d.id and pl.workspace_id = p_workspace_id
                join public.product_variant v on v.id = pl.variant_id and v.workspace_id = pl.workspace_id
               where d.day >= v_from
               group by d.id, v.id, v.name) g
       group by g.id
    ),
    binned as (
      select v.name, v.base_unit_code, v.sell_unit_code, wl.reason::text as reason,
             sum(wl.qty_base) as qty_base
        from thrown d
        join public.waste_line wl on wl.waste_id = d.id and wl.workspace_id = p_workspace_id
        join public.product_variant v on v.id = wl.variant_id and v.workspace_id = wl.workspace_id
       group by v.id, v.name, v.base_unit_code, v.sell_unit_code, wl.reason
    )
    select json_build_object(
      'stores', (
        select coalesce(json_agg(json_build_object(
                 'name', l.name, 'street', l.street, 'street_number', l.street_number,
                 'colonia', l.colonia, 'city', l.city, 'postal_code', l.postal_code)
               order by l.created_at, l.id), '[]'::json)
          from public.location l
         where l.workspace_id = p_workspace_id and l.is_active),
      'first_sale_day', (
        select min((s.occurred_at at time zone l.timezone)::date)
          from public.sale s
          join public.location l on l.id = s.location_id and l.workspace_id = s.workspace_id
         where s.workspace_id = p_workspace_id),
      'days', (
        select coalesce(json_agg(json_build_object(
                 'day', d.day,
                 'sales', d.sales, 'sold_net', d.sold_net::text, 'sold_tax', d.sold_tax::text,
                 'deliveries', d.deliveries, 'bought_net', d.bought_net::text, 'bought_tax', d.bought_tax::text)
               order by d.day), '[]'::json)
          from days d),
      'products', (
        select coalesce(json_agg(json_build_object(
                 'name', p.name, 'base_unit_code', p.base_unit_code, 'sell_unit_code', p.sell_unit_code,
                 'qty_base', p.qty_base::text, 'sales', p.sales, 'gross', p.gross::text)
               order by p.gross desc, p.name), '[]'::json)
          from products p),
      'deliveries', (
        select coalesce(json_agg(json_build_object(
                 'day', b.day, 'provider', pr.name, 'is_generic', pr.is_generic,
                 'products', d.products, 'biggest', d.biggest,
                 'gross', (b.total_net + b.total_tax)::text)
               order by b.occurred_at, b.id), '[]'::json)
          from bought b
          join delivered d on d.id = b.id
          join public.provider pr on pr.id = b.provider_id and pr.workspace_id = p_workspace_id),
      'waste', (
        select coalesce(json_agg(json_build_object(
                 'name', b.name, 'base_unit_code', b.base_unit_code, 'sell_unit_code', b.sell_unit_code,
                 'reason', b.reason, 'qty_base', b.qty_base::text)
               order by b.name, b.reason), '[]'::json)
          from binned b)
    )
  );
end;
$$;

comment on function public.month_statement(uuid, date) is
  'A shop''s month added up, as ONE json object — what Wera Tienda''s PDF statement prints '
  '(card 90, 0112). p_month is any day of the month. stores: the active stores and their '
  'addresses. first_sale_day. days: this month''s AND the month before''s, each with its sales, '
  'deliveries and their net and tax. products, deliveries and waste: this month''s only. Every '
  'figure is decimal TEXT, every count a JSON number. Only documents that STAND — not a reversal, '
  'nor undone by one at any date — as Números counts, so it is NOT the sum of transaction_export, '
  'which keeps both halves of a void on their own days. Days are the store''s own. ⚠️ waste is '
  'quantity and cause, never money (área 9), and nothing is subtracted from anything. Manager and '
  'above: NULL to a cashier, another shop, an unknown shop or a NULL argument.';

revoke all on function public.month_statement(uuid, date) from public, anon;
grant execute on function public.month_statement(uuid, date) to authenticated;
