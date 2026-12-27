-- ============================================================================
-- 0115 — an Empleado reads what she recorded, and four answers about the shop
-- ============================================================================
-- Card wera-mx/pendientes#51, the owner's yes of 2026-12-26. Until here only the screens held it
-- (`5R-n`), and in a browser anyone can read what the server answered.
--
-- ⚠️⚠️ IT REVERSES, FOR AN EMPLEADO, three rulings he was reminded of: a cashier may see revenue
-- (ADR-035 §2.7, 2026-09-14); *"Empleada should be able to see the both the purchase records and
-- the prices"* (2026-09-25, `0040`); and `5R-n`'s *not now* for the database (2026-11-17).
-- An Encargado and the Dueño read what they read before.
--
-- WHAT SHE READS OF SALES, PURCHASES AND WRITE-OFFS: the ones she recorded, and whatever cancels
-- one of them, whoever did — without it a deleted sale would stand again on her *Lo último*.
-- WHAT HER COUNTER STILL NEEDS OF THE SHOP, and gets as an answer instead of as rows:
--   1. Vender's order, most sold first — `daily_sales`' `times_sold`, the shop's; the pesos and
--      the quantities beside it are now her own.
--   2. Comprar's remembered costs — `remembered_costs`.
--   3. The *three times the usual* warning — `usual_purchases`: two medians a product, no delivery.
--   4. The causes of a write-off she recorded — `waste_reason_line`, narrowed the same way.
--
-- THE FIELD RULE: every call a build in use makes still answers, with the same shape. A phone that
-- never updates keeps Vender's order, and prefills Comprar's costs from her own deliveries.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Two questions the policies ask
-- ---------------------------------------------------------------------------
-- A set, so a policy asks it once per read and not once per row (as `my_workspaces`).
create function public.my_managed_workspaces()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select wm.workspace_id
    from public.workspace_member wm
   where wm.user_id = auth.uid()
     and wm.is_active
     and wm.role >= 'manager'
$$;

-- The documents of one kind the caller recorded as an Empleado, and what cancels one of them.
-- ⚠️ A SET TOO, AND THAT WAS MEASURED: asked per row (`exists` over the header), the plan of
-- `product_velocity_daily`, which older builds of Números read, went from 0.6 s to 27 s on 60,874
-- lines. `security definer`, because a policy that read its own table would ask itself for ever.
-- For an Encargado it is empty: `my_managed_workspaces` already answered.
create index sale_by_author_idx     on public.sale     (created_by, workspace_id);
create index purchase_by_author_idx on public.purchase (created_by, workspace_id);
create index waste_by_author_idx    on public.waste    (created_by, workspace_id);

create function public.my_recorded(p_kind text)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_en uuid[] := array(
    select wm.workspace_id from public.workspace_member wm
     where wm.user_id = auth.uid() and wm.is_active and wm.role < 'manager');
begin
  if p_kind = 'sale' then
    return query
      with d as (select s.id from public.sale s where s.created_by = auth.uid() and s.workspace_id = any (v_en))
      select d.id from d union select r.id from public.sale r join d on d.id = r.reversal_of;
  elsif p_kind = 'purchase' then
    return query
      with d as (select p.id from public.purchase p where p.created_by = auth.uid() and p.workspace_id = any (v_en))
      select d.id from d union select r.id from public.purchase r join d on d.id = r.reversal_of;
  elsif p_kind = 'waste' then
    return query
      with d as (select w.id from public.waste w where w.created_by = auth.uid() and w.workspace_id = any (v_en))
      select d.id from d union select r.id from public.waste r join d on d.id = r.reversal_of;
  end if;
end;
$$;

revoke all on function public.my_managed_workspaces() from public, anon;
revoke all on function public.my_recorded(text) from public, anon;
grant execute on function public.my_managed_workspaces() to authenticated;
grant execute on function public.my_recorded(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. The five policies. `waste_line` keeps its own: no Empleado reads it (`0003`).
-- ---------------------------------------------------------------------------
alter policy sale_select on public.sale using (
  workspace_id in (select public.my_workspaces())
  and location_id in (select public.my_locations())
  and (workspace_id in (select public.my_managed_workspaces())
       or id in (select public.my_recorded('sale')))
);

alter policy purchase_select on public.purchase using (
  workspace_id in (select public.my_workspaces())
  and location_id in (select public.my_locations())
  and (workspace_id in (select public.my_managed_workspaces())
       or id in (select public.my_recorded('purchase')))
);

alter policy waste_select on public.waste using (
  workspace_id in (select public.my_workspaces())
  and location_id in (select public.my_locations())
  and (workspace_id in (select public.my_managed_workspaces())
       or id in (select public.my_recorded('waste')))
);

-- A line follows its document.
alter policy sale_line_select on public.sale_line using (
  workspace_id in (select public.my_workspaces())
  and location_id in (select public.my_locations())
  and (workspace_id in (select public.my_managed_workspaces())
       or sale_id in (select public.my_recorded('sale')))
);

alter policy purchase_line_select on public.purchase_line using (
  workspace_id in (select public.my_workspaces())
  and location_id in (select public.my_locations())
  and (workspace_id in (select public.my_managed_workspaces())
       or purchase_id in (select public.my_recorded('purchase')))
);

-- ---------------------------------------------------------------------------
-- 3. The causes of a write-off — `0041`'s view, its columns unchanged
-- ---------------------------------------------------------------------------
-- It is the one view that states its own fence, so the new half is stated here too.
create or replace view public.waste_reason_line
with (security_invoker = false) as
  select wl.id,
         wl.waste_id,
         wl.workspace_id,
         wl.location_id,
         wl.variant_id,
         pv.name as variant_name,
         wl.reason,
         wl.qty_base,
         wl.qty_display,
         wl.qty_display_unit,
         w.occurred_at
    from public.waste_line wl
    join public.waste w
      on w.id = wl.waste_id and w.workspace_id = wl.workspace_id and w.location_id = wl.location_id
    join public.product_variant pv
      on pv.id = wl.variant_id and pv.workspace_id = wl.workspace_id
   where wl.workspace_id in (select public.my_workspaces())
     and wl.location_id in (select public.my_locations())
     and (wl.workspace_id in (select public.my_managed_workspaces())
          or w.id in (select public.my_recorded('waste')));

-- ---------------------------------------------------------------------------
-- 4. `daily_sales`: the shop's order, and only her own pesos
-- ---------------------------------------------------------------------------
-- `0100`'s body, with the fence stated in it: it is `security definer` now, because an Empleado's
-- policy no longer reads the sales the order is counted from. For an Encargado and the Dueño every
-- row is what it was. ⚠️ The next file that rewrites it starts from this body.
create or replace function public.daily_sales(p_workspace_id uuid, p_since date)
returns json
language plpgsql
stable
security definer
set search_path = ''
set plan_cache_mode = force_custom_plan
as $$
declare
  v_todo boolean := p_workspace_id in (select public.my_managed_workspaces());
  v_yo   uuid := auth.uid();
begin
  return (
    select coalesce(
             json_agg(json_build_object(
                 'day',            d.day,
                 'variant_id',     d.variant_id,
                 'variant_name',   v.name,
                 'family_id',      v.family_id,
                 'family_name',    f.name,
                 'base_unit_code', v.base_unit_code,
                 'qty_base_sold',  d.qty_base_sold::text,
                 'revenue_gross',  (d.revenue_net + d.tax_collected)::text,
                 'times_sold',     d.times_sold)
               order by d.day desc, d.variant_id, d.location_id),
             '[]'::json)
      from (
        select sl.workspace_id,
               sl.location_id,
               sl.variant_id,
               (coalesce(o.occurred_at, s.occurred_at) at time zone l.timezone)::date as day,
               coalesce(sum(sl.qty_base)   filter (where v_todo or coalesce(o.created_by, s.created_by) = v_yo), 0.000) as qty_base_sold,
               coalesce(sum(sl.line_net)   filter (where v_todo or coalesce(o.created_by, s.created_by) = v_yo), 0.00) as revenue_net,
               coalesce(sum(sl.tax_amount) filter (where v_todo or coalesce(o.created_by, s.created_by) = v_yo), 0.00) as tax_collected,
               count(*) filter (where s.reversal_of is null)
                 - count(*) filter (where s.reversal_of is not null) as times_sold
          from public.sale_line sl
          join public.sale s
            on  s.id           = sl.sale_id
            and s.workspace_id = sl.workspace_id
            and s.location_id  = sl.location_id
          left join public.sale o
            on  o.id           = s.reversal_of
            and o.workspace_id = s.workspace_id
          join public.location l
            on  l.id           = sl.location_id
            and l.workspace_id = sl.workspace_id
         where sl.workspace_id = p_workspace_id
           and p_workspace_id in (select public.my_workspaces())
           and sl.location_id in (select public.my_locations())
           and (coalesce(o.occurred_at, s.occurred_at) at time zone l.timezone)::date >= p_since
         group by 1, 2, 3, 4
      ) d
      join public.product_variant v
        on  v.id           = d.variant_id
        and v.workspace_id = d.workspace_id
      join public.product_family f
        on  f.id           = v.family_id
        and f.workspace_id = v.workspace_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. What one supplier last charged, per product, at the caller's own stores
-- ---------------------------------------------------------------------------
-- `provider_price_memory`'s rule (`0008`, `0010`) as an answer: the last delivery that stands, its
-- ties broken the same way. No date and no document: only what fills Comprar's price box.
create function public.remembered_costs(p_workspace_id uuid, p_provider_id uuid)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(json_agg(json_build_object(
           'provider_id',             m.provider_id,
           'variant_id',              m.variant_id,
           'unit_price_net_per_base', m.unit_price_net_per_base::text,
           'last_qty_display_unit',   m.qty_display_unit,
           'last_purchased_at',       m.occurred_at) order by m.variant_id), '[]'::json)
    from (
      select distinct on (pl.variant_id)
             p.provider_id, pl.variant_id, pl.unit_price_net_per_base, pl.qty_display_unit, p.occurred_at
        from public.purchase_line pl
        join public.purchase p
          on p.id = pl.purchase_id and p.workspace_id = pl.workspace_id and p.location_id = pl.location_id
       where p.workspace_id = p_workspace_id
         and p.provider_id = p_provider_id
         and p_workspace_id in (select public.my_workspaces())
         and p.location_id in (select public.my_locations())
         and p.reversal_of is null
         and not exists (select 1 from public.purchase r where r.reversal_of = p.id)
         and pl.qty_base > 0
       order by pl.variant_id, p.occurred_at desc, p.recorded_at desc, pl.unit_price_net_per_base desc,
                pl.tax_rate desc, pl.qty_display_unit, p.id desc, pl.id desc
    ) m
$$;

-- ---------------------------------------------------------------------------
-- 6. What a product usually arrives as: two medians and how many deliveries
-- ---------------------------------------------------------------------------
-- `app/src/api/magnitude.ts`' rule over the same window, the shop's last 400 purchase lines.
create function public.usual_purchases(p_workspace_id uuid)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(json_agg(json_build_object(
           'variant_id', u.variant_id,
           'qty_base',   u.qty_base::text,
           'unit_price_net_per_base', u.unit_price::text,
           'deliveries', u.deliveries) order by u.variant_id), '[]'::json)
    from (
      select r.variant_id,
             round((percentile_cont(0.5) within group (order by r.qty_base))::numeric, 3) as qty_base,
             round((percentile_cont(0.5) within group (order by r.unit_price_net_per_base))::numeric, 6) as unit_price,
             count(*) as deliveries
        from (
          select pl.variant_id, pl.qty_base, pl.unit_price_net_per_base, p.id, p.reversal_of
            from public.purchase_line pl
            join public.purchase p
              on p.id = pl.purchase_id and p.workspace_id = pl.workspace_id and p.location_id = pl.location_id
           where p.workspace_id = p_workspace_id
             and p_workspace_id in (select public.my_workspaces())
             and p.location_id in (select public.my_locations())
           order by p.occurred_at desc
           limit 400
        ) r
       where r.reversal_of is null
         and r.qty_base > 0
         and not exists (select 1 from public.purchase v where v.reversal_of = r.id)
       group by r.variant_id
    ) u
$$;

revoke all on function public.remembered_costs(uuid, uuid) from public, anon;
revoke all on function public.usual_purchases(uuid) from public, anon;
grant execute on function public.remembered_costs(uuid, uuid) to authenticated;
grant execute on function public.usual_purchases(uuid) to authenticated;

comment on function public.daily_sales(uuid, date) is
  'Sales per product, store and day since a date, as one json value (0095). Since 0115 an Empleado '
  'gets the shop''s times_sold, which is Vender''s order, and only her own quantities and pesos.';
comment on function public.remembered_costs(uuid, uuid) is
  'What one supplier last charged per product at the caller''s stores, for Comprar''s price box (0115).';
comment on function public.usual_purchases(uuid) is
  'The median quantity and cost of each product lately, for the three-times-the-usual warning (0115).';
