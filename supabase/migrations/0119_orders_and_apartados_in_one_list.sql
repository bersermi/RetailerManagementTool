-- ============================================================================
-- 0119 — orders and apartados in one list, each naming its source; and an apartado paid
-- ============================================================================
-- The base under `E2-4` of delivery 2 (orders) of Wera Cocina. Off with the orders
-- themselves (`pedidos`, `0114`).
--
-- WHAT IS HERE:
--   1. A payment may be of an apartado, and is written when it is handed over.
--   2. An apartado answered with an order's keys.
--   3. `hand_over_reservation` and `refund_payment`, re-made for it.
--   4. `kitchen_day` — the one list.
--
-- ⚠️ AN APARTADO IS NEVER COPIED INTO AN ORDER: it is read from `reservation` each time, so
-- it cannot be counted twice.
--
-- ⚠️ `hand_over_reservation` IS CALLED BY EVERY BUILD IN THE FIELD. Its arguments, its answer
-- and its refusals are the same, and for a kitchen that has not turned Pedidos on it
-- writes exactly what it wrote. Turned on, the first handover also writes its payment.
--
-- ⚠️ WHAT WAS HANDED OVER BEFORE SHE TURNED IT ON has no payment and owes nothing. What a
-- neighbour says she collected and the kitchen has not handed over is still owed.
--
-- ⚠️ THE NEIGHBOUR'S NAME IS NOT HERE: who may read it, and until when, is
-- `reservation_neighbours`'s alone (`0080`).
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. A payment of an apartado
-- ----------------------------------------------------------------------------
-- ⚠️ NO FOREIGN KEY to the reservation: a payment is never deleted while its kitchen
-- exists, and must not keep a reservation from going when its rules say so.
alter table servicio.kitchen_payment
  alter column order_id drop not null,
  add column reservation_id uuid,
  add constraint kitchen_payment_of_one check (num_nonnulls(order_id, reservation_id) = 1),
  add foreign key (workspace_id) references public.workspace (id) on delete cascade;
create index kitchen_payment_reservation on servicio.kitchen_payment (workspace_id, reservation_id) where reservation_id is not null;
comment on column servicio.kitchen_payment.reservation_id is
  'The apartado it paid, when it is not an order''s: a plain id. 0119.';

create function servicio.kitchen_uses(p_workspace_id uuid, p_feature text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from servicio.feature_switch s where s.name = p_feature and s.is_on)
     and exists (select 1 from servicio.kitchen_feature f
                  where f.workspace_id = p_workspace_id and f.feature = p_feature and f.state = 'on')
$$;

-- What a neighbour pays for it: each plate, and its desechable.
create function servicio.apartado_total(p_id uuid)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(rl.quantity * (rl.unit_price + coalesce(rl.container_price, 0))), 0)::numeric(12,2)
    from public.reservation_line rl where rl.reservation_id = p_id
$$;

-- Its payment has the apartado's own id, so there is one whoever hands it over.
create function servicio.apartado_paid(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into servicio.kitchen_payment (workspace_id, id, reservation_id, kind, method, amount, day, taken_at, by_user)
  select r.workspace_id, r.id, r.id, 'pago', r.payment, servicio.apartado_total(r.id),
         (r.handed_over_at at time zone l.timezone)::date, r.handed_over_at, r.handed_over_by
    from public.reservation r join public.location l on l.id = r.location_id
   where r.id = p_id and servicio.apartado_total(r.id) > 0
  on conflict (workspace_id, id) do nothing
$$;

create function servicio.apartado_mine(p_workspace_id uuid, p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_place uuid;
begin
  if auth.uid() is null then
    raise exception 'an apartado requires an authenticated caller' using errcode = '42501';
  end if;
  select r.location_id into v_place from public.reservation r
   where r.workspace_id = p_workspace_id and r.id = p_id
     and r.workspace_id in (select public.my_workspaces())
     and r.location_id  in (select public.my_locations())
   for update;
  if not found then
    raise exception 'that apartado is not at one of your kitchens' using errcode = '42501';
  end if;
  return v_place;
end;
$$;


-- ----------------------------------------------------------------------------
-- 2. An apartado with an order's keys
-- ----------------------------------------------------------------------------
-- `state` speaks an order's words; `apartado` is its own (`reservation_state`), which tells
-- one released or cancelled from another.
create function servicio.apartado_answer(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'source', 'apartado', 'apartado', s.state,
    'id', r.id, 'location_id', r.location_id, 'day', r.pickup_day, 'folio', r.code::text,
    'channel', 'wera', 'eat', r.eat, 'label', null, 'note', null,
    'state', case s.state when 'apartado' then 'tomado' when 'recogido' then 'entregado' else 'cancelado' end,
    'due_at', r.pickup_at, 'taken_at', r.created_at, 'preparing_at', null, 'ready_at', null,
    'delivered_at', coalesce(r.handed_over_at, r.picked_up_at), 'taken_by', null,
    'cancelled_at', case when s.state = 'liberado' then r.held_until
                         when s.state <> 'recogido' then r.cancelled_at end,
    'cancel_reason', r.cancel_reason,
    'cancelled_by', servicio.order_who(r.workspace_id, r.cancelled_by),
    'subtotal', t.total::text, 'total', t.total::text, 'paid', p.paid::text,
    'due', (case when s.state = 'apartado' or (s.state = 'recogido' and r.handed_over_at is null)
                 then t.total else 0 end)::numeric(12,2)::text,
    'discounts', '[]'::jsonb,
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                          'id', y.id, 'kind', y.kind, 'method', y.method, 'amount', y.amount::text, 'tip', y.tip::text,
                          'tendered', y.tendered::text, 'change', null, 'refund_of', y.refund_of, 'reason', y.reason,
                          'day', y.day, 'at', y.taken_at, 'by', servicio.order_who(y.workspace_id, y.by_user))
                        order by y.taken_at, y.created_at, y.kind desc, y.id), '[]'::jsonb)
                   from servicio.kitchen_payment y where y.workspace_id = r.workspace_id and y.reservation_id = r.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', rl.listing_line_id, 'dish_id', null, 'size_id', null, 'name', ll.name, 'size', null,
                       'price', rl.unit_price::text, 'container_price', rl.container_price::text,
                       'quantity', trim_scale(rl.quantity), 'note', null,
                       'total', (rl.quantity * (rl.unit_price + coalesce(rl.container_price, 0)))::numeric(12,2)::text,
                       'round', 1, 'added_at', r.created_at, 'added_by', null, 'cancelled_at', null,
                       'cancel_reason', null, 'cancelled_by', null, 'replaced_by', null, 'choices', '[]'::jsonb)
                     order by rl.line_no), '[]'::jsonb)
                from public.reservation_line rl join public.listing_line ll on ll.id = rl.listing_line_id
               where rl.reservation_id = r.id))
    from public.reservation r
   cross join lateral (select public.reservation_state(r.cancelled_at, r.handed_over_at, r.picked_up_at,
                                                       r.held_until, r.pickup_at, r.cancelled_by) as state) s
   cross join lateral (select case when s.state in ('apartado', 'recogido') then servicio.apartado_total(r.id)
                                   else 0::numeric(12,2) end as total) t
   cross join lateral (select coalesce(sum(case when y.kind = 'devolucion' then - y.amount else y.amount end), 0)::numeric(12,2) as paid
                         from servicio.kitchen_payment y where y.workspace_id = r.workspace_id and y.reservation_id = r.id) p
   where r.id = p_id
$$;

comment on function servicio.kitchen_uses(uuid, text) is
  'Whether a kitchen turned a feature on while Wera offers it. Granted to nobody. 0119.';
comment on function servicio.apartado_total(uuid) is
  'What an apartado comes to: each plate and its desechable. Granted to nobody. 0119.';
comment on function servicio.apartado_paid(uuid) is
  'Writes the payment of an apartado handed over, once, by the way the neighbour chose. Granted to nobody. 0119.';
comment on function servicio.apartado_mine(uuid, uuid) is
  'The place of an apartado at one of the caller''s kitchens, held until the end; 42501 otherwise. Granted to nobody. 0119.';
comment on function servicio.apartado_answer(uuid) is
  'An apartado with the keys of an order, its source and its own state; never the neighbour. Granted to nobody. 0119.';
revoke all on function servicio.kitchen_uses(uuid, text)    from public, anon, authenticated;
revoke all on function servicio.apartado_total(uuid)        from public, anon, authenticated;
revoke all on function servicio.apartado_paid(uuid)         from public, anon, authenticated;
revoke all on function servicio.apartado_mine(uuid, uuid)   from public, anon, authenticated;
revoke all on function servicio.apartado_answer(uuid)       from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 3. Handing over and giving back: `0080`'s and `0117`'s, with an apartado's payment
-- ----------------------------------------------------------------------------
create or replace function public.hand_over_reservation(p_id uuid, p_at timestamptz default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_r    public.reservation%rowtype;
begin
  if v_user is null then
    raise exception 'hand_over_reservation requires an authenticated caller' using errcode = '42501';
  end if;

  select * into v_r from public.reservation r
   where r.id = p_id
     and r.workspace_id in (select public.my_workspaces())
     and r.location_id  in (select public.my_locations())
   for update;
  if not found then
    raise exception 'hand_over_reservation: that reservation is not at one of your kitchens'
      using errcode = '42501';
  end if;

  if v_r.handed_over_at is null then
    update public.reservation
       set handed_over_at = greatest(least(coalesce(p_at, now()), now()), v_r.created_at),
           handed_over_by = v_user
     where id = v_r.id;
    -- New in 0080: *Sí pasó* — a handover recorded after a no-show thumb makes
    -- the thumb untrue, so it goes, and the order waits for a thumb again.
    delete from servicio.reservation_thumb t
     where t.reservation_id = v_r.id and 'no_se_presento' = any (t.labels);
    -- New in 0119: a kitchen that uses Pedidos was paid for it, as the neighbour said she
    -- would pay. Any other kitchen: nothing more is written.
    if servicio.kitchen_uses(v_r.workspace_id, 'pedidos') then
      perform servicio.apartado_paid(v_r.id);
    end if;
  end if;

  return 'recogido';
end;
$$;

comment on function public.hand_over_reservation(uuid, timestamptz) is
  'A member of the kitchen hands a reservation over (the code typed): always recorded, '
  'whatever its state; p_at is when, on her phone (kept between its making and now); a '
  'retry keeps the first. Recorded after a No se presentó thumb (Sí pasó), it clears '
  'that thumb (0080). At a kitchen that uses Pedidos the first also writes its payment (0119). '
  'Answers recogido. 42501 when it is not at one of her kitchens. '
  '0079, plan 10.5b-i; 0080, plan 10.5b-ii-b; 0119.';

create or replace function public.refund_payment(p_workspace_id uuid, p_payment_id uuid, p_refund jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o      servicio.kitchen_order%rowtype;
  v_pay    servicio.kitchen_payment%rowtype;
  v_old    servicio.kitchen_payment%rowtype;
  v_id     uuid;
  v_amount numeric;
  v_tip    numeric;
  v_method text;
  v_reason text;
  v_left   numeric;
  v_tips   numeric;
  v_at     timestamptz;
  v_place  uuid;
begin
  select y.* into v_pay from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.id = p_payment_id;
  -- No such payment and not hers are one answer.
  if v_pay.reservation_id is not null then
    v_place := servicio.apartado_mine(p_workspace_id, v_pay.reservation_id);
  else
    v_o     := servicio.order_mine(p_workspace_id, v_pay.order_id);
    v_place := v_o.location_id;
  end if;

  perform servicio.menu_keys(p_refund, 'a refund', array['id', 'amount', 'tip', 'method', 'reason', 'at']);
  v_id     := servicio.menu_id(p_refund -> 'id', 'a refund');
  v_amount := servicio.menu_money(p_refund, 'amount', 0);
  v_tip    := coalesce(servicio.menu_money(p_refund, 'tip', 0), 0);
  v_method := coalesce(servicio.menu_words(p_refund, 'method', 20, false), v_pay.method);
  v_reason := servicio.order_reason(p_refund);
  if v_pay.kind <> 'pago' then
    raise exception 'refund_payment: that is not a payment' using errcode = '22023';
  end if;
  if v_method not in ('efectivo', 'tarjeta', 'transferencia', 'plataforma') then
    raise exception 'refund_payment: % is not a way to give it back', v_method using errcode = '22023';
  end if;
  if v_amount is null or v_amount + v_tip = 0 then
    raise exception 'refund_payment: a refund needs its amount' using errcode = '22023';
  end if;

  select y.* into v_old from servicio.kitchen_payment y where y.workspace_id = v_pay.workspace_id and y.id = v_id;
  if found then
    if (v_old.refund_of, v_old.method, v_old.amount, v_old.tip) is distinct from (v_pay.id, v_method, v_amount, v_tip) then
      raise exception 'refund_payment: another payment has that id' using errcode = '22023';
    end if;
    return case when v_pay.reservation_id is not null then servicio.apartado_answer(v_pay.reservation_id) else servicio.order_answer(v_o) end;
  end if;

  select v_pay.amount - coalesce(sum(y.amount), 0), v_pay.tip - coalesce(sum(y.tip), 0) into v_left, v_tips
    from servicio.kitchen_payment y where y.workspace_id = v_pay.workspace_id and y.refund_of = v_pay.id;
  if v_amount > v_left or v_tip > v_tips then
    raise exception 'refund_payment: more than is left of that payment' using errcode = 'TD037',
      detail = v_left::text || ' ' || v_tips::text;
  end if;
  v_at := greatest(least(coalesce(servicio.order_moment(p_refund, 'at'), now()), now()), v_pay.taken_at);
  insert into servicio.kitchen_payment (workspace_id, id, order_id, reservation_id, kind, method, amount, tip, refund_of, reason, day, taken_at, by_user)
  select v_pay.workspace_id, v_id, v_pay.order_id, v_pay.reservation_id, 'devolucion', v_method, v_amount, v_tip, v_pay.id, v_reason,
         (v_at at time zone l.timezone)::date, v_at, auth.uid()
    from public.location l where l.id = v_place;
  return case when v_pay.reservation_id is not null then servicio.apartado_answer(v_pay.reservation_id) else servicio.order_answer(v_o) end;
end;
$$;

comment on function public.refund_payment(uuid, uuid, jsonb) is
  'Any member who works at its place gives back a payment, whole or in part: p_refund is {id, amount, tip, '
  'method (the payment''s by default), reason, at}. The same id again gives back nothing more. Answers the '
  'order as take_order does, or the apartado as kitchen_day does. 42501 when it is not at one of her '
  'kitchens, 22023, TD037 more than is left of that payment (details: the amount left, the tip left). 0117, 0119.';


-- ----------------------------------------------------------------------------
-- 4. The one list
-- ----------------------------------------------------------------------------
create function public.kitchen_day(p_workspace_id uuid, p_day date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_orders jsonb;
begin
  -- Who may ask, the day and the orders are `kitchen_orders`'s.
  v_orders := public.kitchen_orders(p_workspace_id, p_day);
  return (v_orders - 'orders') || jsonb_build_object('rows', (
    select coalesce(jsonb_agg(x.row order by x.at, x.row ->> 'id'), '[]'::jsonb)
      from (select e || '{"source": "pedido"}'::jsonb as row, (e ->> 'taken_at')::timestamptz as at
              from jsonb_array_elements(v_orders -> 'orders') e
            union all
            select servicio.apartado_answer(r.id), r.created_at
              from public.reservation r
             where r.workspace_id = p_workspace_id
               and r.location_id in (select public.my_locations())
               and (r.pickup_day = (v_orders ->> 'day')::date
                    or (p_day is null and r.pickup_day > (v_orders ->> 'day')::date and r.cancelled_at is null))) x));
end;
$$;

comment on function public.kitchen_day(uuid, date) is
  'Any member, at the places she works at: a day''s orders and apartados in one list, oldest first: '
  '{offered, today, day, rows}, each row with an order''s keys and source: pedido or apartado. An apartado '
  'is of the day it is collected; its folio is its code, its channel wera, and apartado is its own state. '
  'With no day: today''s, the orders still open from before and the apartados still to come. Never the '
  'neighbour (reservation_neighbours). 42501. 0119.';
revoke all on function public.kitchen_day(uuid, date) from public, anon;
grant execute on function public.kitchen_day(uuid, date) to authenticated;
