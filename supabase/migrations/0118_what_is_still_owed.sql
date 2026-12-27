-- ============================================================================
-- 0118 — what is still owed, whatever its day; and an order's name, note and hour
-- ============================================================================
-- The base under `E2-7` of delivery 2 (orders) of Wera Cocina. Off with the orders
-- themselves (`pedidos`, `0114`).
--
-- WHAT IS HERE:
--   1. `kitchen_orders_owed` — every order not squared, of any day: delivered and not
--      paid yet, or paid and to be given back.
--   2. `describe_order` — what she calls it, its note and when it is wanted.
--
-- ⚠️ NONE IS LOST: an order handed over last week and never paid is in no day's list. The
-- answer brings the newest 200 and counts and adds up all of them.
--
-- ⚠️ THE SUMS OF 1 ARE MADE IN ONE PASS, not an order at a time (`order_total`), so a
-- kitchen with years of orders opens it at once. The suite holds that both say the same.
--
-- ⚠️ WHAT IS DESCRIBED IS NOT WHAT IS CHARGED: these three may be written over, and the
-- later tap wins. A line, an amount and a payment may not (`0116`, `0117`).
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): none reads an order yet.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. What is still owed
-- ----------------------------------------------------------------------------
create function public.kitchen_orders_owed(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'kitchen_orders_owed requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_orders_owed: that kitchen is not one of yours' using errcode = '42501';
  end if;

  return (
    with extra as (
      select c.line_id, sum(c.extra_price) as each
        from servicio.kitchen_order_choice c where c.workspace_id = p_workspace_id group by c.line_id
    ), asked as (
      select l.order_id, sum(l.quantity * (l.unit_price + coalesce(x.each, 0))) as amount
        from servicio.kitchen_order_line l left join extra x on x.line_id = l.id
       where l.workspace_id = p_workspace_id and l.cancelled_at is null group by l.order_id
    ), off as (
      select d.order_id, sum(d.amount) as amount from servicio.kitchen_order_discount d
       where d.workspace_id = p_workspace_id and d.cancelled_at is null group by d.order_id
    ), paid as (
      select y.order_id, sum(case when y.kind = 'devolucion' then - y.amount else y.amount end) as amount
        from servicio.kitchen_payment y where y.workspace_id = p_workspace_id group by y.order_id
    ), owed as (
      select o.id, o.taken_at,
             case when o.cancelled_at is not null then 0
                  else greatest(0, coalesce(a.amount, 0) - coalesce(f.amount, 0)) end - coalesce(p.amount, 0) as due
        from servicio.kitchen_order o
        left join asked a on a.order_id = o.id
        left join off   f on f.order_id = o.id
        left join paid  p on p.order_id = o.id
       where o.workspace_id = p_workspace_id and o.location_id in (select public.my_locations())
    ), open as (
      select w.*, row_number() over (order by w.taken_at desc, w.id) as n from owed w where w.due <> 0
    )
    select jsonb_build_object(
             'count', count(*),
             'owed',      coalesce(sum(w.due) filter (where w.due > 0), 0)::numeric(14,2)::text,
             'to_return', coalesce(- sum(w.due) filter (where w.due < 0), 0)::numeric(14,2)::text,
             'orders', (select coalesce(jsonb_agg(servicio.order_answer(o) order by n.n), '[]'::jsonb)
                          from open n join servicio.kitchen_order o on o.workspace_id = p_workspace_id and o.id = n.id
                         where n.n <= 200))
      from open w);
end;
$$;

comment on function public.kitchen_orders_owed(uuid) is
  'Any member, at the places she works at: every order not squared, of any day: {count, owed (still to '
  'charge), to_return (charged beyond its total, or on one cancelled), orders: the newest 200, as '
  'take_order answers one}. due above zero is owed, below it is to be given back. 42501. 0118.';


-- ----------------------------------------------------------------------------
-- 2. What she calls it, its note, its hour
-- ----------------------------------------------------------------------------
alter table servicio.kitchen_order add column described_at timestamptz;
comment on column servicio.kitchen_order.described_at is
  'When its label, note or hour were last written on the phone: an older tap arriving later changes nothing. 0118.';

create function public.describe_order(p_workspace_id uuid, p_order_id uuid, p_details jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o     servicio.kitchen_order%rowtype := servicio.order_mine(p_workspace_id, p_order_id);
  v_at    timestamptz;
  v_label text;
  v_note  text;
  v_due   timestamptz;
begin
  perform servicio.menu_keys(p_details, 'the details', array['label', 'note', 'due_at', 'at']);
  if not (p_details ?| array['label', 'note', 'due_at']) then
    raise exception 'describe_order: nothing to change' using errcode = '22023';
  end if;
  v_at    := greatest(least(coalesce(servicio.order_moment(p_details, 'at'), now()), now()), v_o.taken_at);
  v_label := servicio.menu_words(p_details, 'label', 60, false);
  v_note  := servicio.menu_words(p_details, 'note', 200, false);
  v_due   := servicio.order_moment(p_details, 'due_at');

  if v_o.described_at is null or v_o.described_at <= v_at then
    update servicio.kitchen_order o set
      label        = case when p_details ? 'label'  then v_label else o.label  end,
      note         = case when p_details ? 'note'   then v_note  else o.note   end,
      due_at       = case when p_details ? 'due_at' then v_due   else o.due_at end,
      described_at = v_at
     where o.workspace_id = v_o.workspace_id and o.id = v_o.id
    returning * into v_o;
  end if;
  return servicio.order_answer(v_o);
end;
$$;

comment on function public.describe_order(uuid, uuid, jsonb) is
  'Any member who works at its place writes over what an order is called, its note or when it is wanted: '
  'p_details is {label, note, due_at, at}; a key left out stays as it was, null empties it, and the '
  'later tap wins. Answers the order as take_order does. 42501 when it is not at one of her '
  'kitchens, 22023. 0118.';

revoke all on function public.kitchen_orders_owed(uuid)            from public, anon;
revoke all on function public.describe_order(uuid, uuid, jsonb)    from public, anon;
grant execute on function public.kitchen_orders_owed(uuid)            to authenticated;
grant execute on function public.describe_order(uuid, uuid, jsonb)    to authenticated;
