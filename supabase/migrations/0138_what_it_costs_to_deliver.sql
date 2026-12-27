-- ============================================================================
-- 0138 — what it costs to deliver
-- ============================================================================
-- The first card of `E6-1` of delivery 6 (a domicilio) of Wera Cocina.
--
-- ⚠️ BORN OFF, with its own switch: `domicilio`. Off, no kitchen says how it charges.
--
-- WHAT IS HERE:
--   1. `servicio.delivery_setting` and `servicio.delivery_area`: how each PLACE charges — free, one
--      amount, by neighbourhood, by distance or to be quoted —, its least order and from how much it is free.
--   2. `servicio.order_delivery`: what an order was charged for it, apart from its dishes.
--   3. `kitchen_delivery`, `save_delivery`, `set_order_delivery`; `take_order` with a `delivery`.
--      `kitchen_sales_detail` says what was asked for delivering, apart.
--      An order's answer says the names of its table, which are not lost when it is freed.
--   4. `domicilio` among what a kitchen chooses to use (`0081`); it needs `pedidos`.
--
-- ⚠️ NOBODY'S ADDRESS IS HERE, nor a point on a map: that is another card's. By distance, whoever takes the
-- order picks the step.
--
-- ⚠️ THE FEE IS PART OF WHAT AN ORDER COMES TO AND NEVER OF ITS DISHES: a promotion and a discount take
-- nothing off it, and free from so much is counted on the dishes once both are off.
--
-- ⚠️ AN ORDER KEEPS THE FEE IT WAS GIVEN. Neither her new prices nor more dishes move it; whoever takes orders
-- may, and each time is a row more. The latest said counts.
--
-- ⚠️ NO FEE YET (`null`) IS NOT FREE (`0`): it is still to be quoted, and what is owed goes without it.
--
-- ⚠️ THE LEAST ORDER IS TOLD, NEVER ENFORCED: it is her own order, and hers to take.
--
-- THE REFUSALS (custom SQLSTATEs reach PostgREST as a 400):
--   42501  nobody signed in; not at a place where she works; how it charges, of who does not run the kitchen
--   TD013  a shop — only a kitchen delivers here
--   TD024  while Wera has it switched off (how it charges; an order's fee is never lost for that)
--   TD036  the fee of an order that is cancelled
--   TD039, TD040  her turn has not arrived; her post does not take orders (`0121`)
--   22023  not a way to charge or not a fee: `message` says what
-- Saved over what somebody else changed is ANSWERED, never raised: cambio.
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): tables in a schema no client reaches, functions
-- added, `delivery` one key more in an order's answer, and `0081`'s two with every key they answered before.
-- ============================================================================

insert into servicio.feature_switch (name, is_on) values ('domicilio', false);


-- ----------------------------------------------------------------------------
-- 1. What is kept
-- ----------------------------------------------------------------------------
create table servicio.delivery_setting (
  location_id  uuid primary key,
  workspace_id uuid not null,
  how          text not null,
  fee          numeric(12,2),
  least_order  numeric(12,2),
  free_from    numeric(12,2),
  updated_at   timestamptz not null default now(),

  foreign key (location_id, workspace_id) references public.location (id, workspace_id) on delete cascade,
  constraint delivery_setting_how check (how in ('gratis', 'fijo', 'colonia', 'distancia', 'cotizar')),
  constraint delivery_setting_money check (fee >= 0 and least_order > 0 and free_from > 0),
  constraint delivery_setting_fixed check (how <> 'fijo' or fee is not null)
);

create table servicio.delivery_area (
  location_id uuid not null references servicio.delivery_setting (location_id) on delete cascade,
  id          uuid not null,
  -- One of the two: a neighbourhood by its name, or a step of distance, up to so many kilometres.
  name        text,
  up_to_km    numeric(4,1),
  -- Empty: to be quoted.
  fee         numeric(12,2),
  position    integer not null,

  primary key (location_id, id),
  constraint delivery_area_one check ((name is null) <> (up_to_km is null)),
  constraint delivery_area_name check (char_length(name) between 1 and 60),
  constraint delivery_area_km check (up_to_km > 0),
  constraint delivery_area_fee check (fee >= 0)
);

create table servicio.order_delivery (
  workspace_id uuid not null,
  id           uuid not null,
  order_id     uuid not null,
  -- Empty: still to be quoted.
  fee          numeric(12,2),
  -- The neighbourhood or the step it was charged by, as she read it. ⚠️ Nothing else reads it: the fee stands without it.
  area         text,
  set_at       timestamptz not null,
  created_at   timestamptz not null default now(),
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,

  primary key (workspace_id, id),
  foreign key (workspace_id, order_id) references servicio.kitchen_order (workspace_id, id) on delete cascade,
  constraint order_delivery_fee check (fee >= 0),
  constraint order_delivery_area check (char_length(area) between 1 and 60)
);
create index order_delivery_order on servicio.order_delivery (workspace_id, order_id, set_at desc, created_at desc, id desc);

comment on table servicio.delivery_setting is 'How a place charges for delivering, its least order and from how much it is free. 0138.';
comment on table servicio.delivery_area is
  'What a neighbourhood or a step of distance costs; no fee, to be quoted. Replaced whole when it is saved: no order names one. 0138.';
comment on table servicio.order_delivery is
  'What an order was charged for delivering it, each time it was said: the latest counts. No fee, still to be quoted. No '
  'address. Never edited nor deleted. 0138.';
revoke all on servicio.delivery_setting, servicio.delivery_area, servicio.order_delivery from public, anon, authenticated;

create function servicio.order_delivery_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if not exists (select 1 from servicio.kitchen_order o where o.workspace_id = old.workspace_id and o.id = old.order_id) then
      return old;
    end if;
  elsif new.by_person is not null and new.by_person is distinct from old.by_person
        and to_jsonb(new) - 'by_person' = to_jsonb(old) - 'by_person' then
    return new;
  end if;
  raise exception 'what a delivery was charged stays written' using errcode = '42501';
end;
$$;
comment on function servicio.order_delivery_is_kept() is 'No fee of an order is edited nor deleted. Granted to nobody. 0138.';
revoke all on function servicio.order_delivery_is_kept() from public, anon, authenticated;
create trigger order_delivery_kept before update or delete on servicio.order_delivery for each row execute function servicio.order_delivery_is_kept();
create trigger order_delivery_signed before insert on servicio.order_delivery for each row execute function servicio.sign_row();
create trigger announced after insert on servicio.order_delivery for each row execute function servicio.announce_change('pedidos');
create trigger announced after insert or update on servicio.delivery_setting for each row execute function servicio.announce_change('menu');

-- `0133`'s, with the one of here.
create or replace function servicio.signatures()
returns table (signed text, slot text, login text)
language sql
immutable
set search_path = ''
as $$
  values ('kitchen_order', 'by', 'by_user'), ('kitchen_order', 'cancelled_by', 'cancelled_by'),
         ('kitchen_order', 'state_by', 'state_by_user'),
         ('kitchen_order_line', 'by', 'by_user'), ('kitchen_order_line', 'cancelled_by', 'cancelled_by'),
         ('kitchen_order_discount', 'by', 'by_user'), ('kitchen_order_discount', 'cancelled_by', 'cancelled_by'),
         ('kitchen_payment', 'by', 'by_user'), ('apartado_handover', 'by', 'by_user'),
         ('till', 'by', 'by_user'), ('till_movement', 'by', 'by_user'), ('till_count', 'by', 'by_user'),
         ('supply_mark', 'by', 'by_user'),
         ('sitting', 'by', 'by_user'), ('sitting_event', 'by', 'by_user'),
         ('order_delivery', 'by', 'by_user')
$$;


-- ----------------------------------------------------------------------------
-- 2. What an order comes to, with it
-- ----------------------------------------------------------------------------
-- The one that counts; none, of an order that is not delivered.
create function servicio.order_delivery_now(p_order servicio.kitchen_order)
returns setof servicio.order_delivery
language sql
stable
set search_path = ''
as $$
  select d.* from servicio.order_delivery d
   where d.workspace_id = p_order.workspace_id and d.order_id = p_order.id and p_order.eat = 'domicilio'
   order by d.set_at desc, d.created_at desc, d.id desc limit 1
$$;
comment on function servicio.order_delivery_now(servicio.kitchen_order) is
  'The delivery of an order as it was last said; no row, none was. Granted to nobody. 0138.';
revoke all on function servicio.order_delivery_now(servicio.kitchen_order) from public, anon, authenticated;

-- What its dishes come to, with the promotion and the discounts off: `0127`'s total, as it was.
create function servicio.order_dishes(p_order servicio.kitchen_order)
returns numeric
language sql
stable
set search_path = ''
as $$
  select greatest(0, servicio.order_subtotal(p_order) - servicio.promo_off(p_order) - coalesce((
           select sum(d.amount) from servicio.kitchen_order_discount d
            where d.workspace_id = p_order.workspace_id and d.order_id = p_order.id and d.cancelled_at is null), 0)
         )::numeric(12,2)
$$;
comment on function servicio.order_dishes(servicio.kitchen_order) is
  'What the dishes of an order come to, its promotion and its discounts off. Granted to nobody. 0138.';
revoke all on function servicio.order_dishes(servicio.kitchen_order) from public, anon, authenticated;

create or replace function servicio.order_total(p_order servicio.kitchen_order)
returns numeric
language sql
stable
set search_path = ''
as $$
  select (servicio.order_dishes(p_order) + case when p_order.cancelled_at is null
            then coalesce((select d.fee from servicio.order_delivery_now(p_order) d), 0) else 0 end)::numeric(12,2)
$$;
comment on function servicio.order_total(servicio.kitchen_order) is
  'What an order comes to: servicio.order_dishes and what it was charged for delivering it; 0 cancelled. Granted to nobody. 0117, 0127, 0138.';

-- `0134`'s, with its delivery.
create or replace function servicio.order_answer(p_order servicio.kitchen_order)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_order.id, 'location_id', p_order.location_id, 'day', p_order.day, 'folio', p_order.folio,
    'sitting_id', p_order.sitting_id,
    'sitting_tables', (select jsonb_agg(d.name order by d.position, d.name) from servicio.sitting s
                         join servicio.dining_table d on d.workspace_id = s.workspace_id and d.id = any (s.tables)
                        where s.workspace_id = p_order.workspace_id and s.id = p_order.sitting_id),
    'channel', p_order.channel, 'eat', p_order.eat, 'label', p_order.label, 'note', p_order.note,
    'state', servicio.order_state(p_order),
    'due_at', p_order.due_at, 'taken_at', p_order.taken_at, 'preparing_at', p_order.preparing_at,
    'ready_at', p_order.ready_at, 'delivered_at', p_order.delivered_at,
    -- A name while she is on the team or was; never the login's id.
    'taken_by', servicio.signed(p_order.workspace_id, p_order.by_user, p_order.by_person),
    'taken_how', servicio.signed_how(p_order.workspace_id, p_order.by_user, p_order.by_turn),
    'state_by', servicio.signed(p_order.workspace_id, p_order.state_by_user, p_order.state_by_person),
    'state_how', servicio.signed_how(p_order.workspace_id, p_order.state_by_user, p_order.state_by_turn),
    'cancelled_at', p_order.cancelled_at, 'cancel_reason', p_order.cancel_reason,
    'cancelled_by', servicio.signed(p_order.workspace_id, p_order.cancelled_by, p_order.cancelled_by_person),
    'cancelled_how', servicio.signed_how(p_order.workspace_id, p_order.cancelled_by, p_order.cancelled_by_turn),
    'subtotal', servicio.order_subtotal(p_order)::text,
    'promo', (select jsonb_build_object('id', m.id, 'name', m.name, 'kind', m.kind, 'value', m.value::text,
                                        'off', servicio.promo_off(p_order)::text)
                from servicio.order_promo m where m.workspace_id = p_order.workspace_id and m.id = p_order.promo_id),
    'delivery', (select jsonb_build_object('fee', d.fee::text, 'area', d.area, 'at', d.set_at,
                                           'by', servicio.signed(d.workspace_id, d.by_user, d.by_person),
                                           'how', servicio.signed_how(d.workspace_id, d.by_user, d.by_turn))
                   from servicio.order_delivery_now(p_order) d),
    'total', servicio.order_total(p_order)::text,
    'paid', servicio.order_paid(p_order)::text,
    'due', (servicio.order_total(p_order) - servicio.order_paid(p_order))::numeric(12,2)::text,
    'discounts', (select coalesce(jsonb_agg(jsonb_build_object(
                           'id', d.id, 'amount', d.amount::text, 'reason', d.reason, 'at', d.given_at,
                           'by', servicio.signed(d.workspace_id, d.by_user, d.by_person),
                           'how', servicio.signed_how(d.workspace_id, d.by_user, d.by_turn),
                           'cancelled_at', d.cancelled_at, 'cancelled_by', servicio.signed(d.workspace_id, d.cancelled_by, d.cancelled_by_person),
                           'cancelled_how', servicio.signed_how(d.workspace_id, d.cancelled_by, d.cancelled_by_turn))
                         order by d.given_at, d.created_at, d.id), '[]'::jsonb)
                    from servicio.kitchen_order_discount d
                   where d.workspace_id = p_order.workspace_id and d.order_id = p_order.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                          'id', y.id, 'kind', y.kind, 'method', y.method, 'amount', y.amount::text, 'tip', y.tip::text,
                          'tendered', y.tendered::text, 'change', (y.tendered - y.amount - y.tip)::text,
                          'lines', (select coalesce(jsonb_agg(jsonb_build_object('id', c.line_id, 'quantity', c.quantity) order by c.line_id), '[]'::jsonb)
                                      from servicio.kitchen_payment_line c where c.workspace_id = y.workspace_id and c.payment_id = y.id),
                          'refund_of', y.refund_of, 'reason', y.reason, 'day', y.day, 'at', y.taken_at,
                          'by', servicio.signed(y.workspace_id, y.by_user, y.by_person), 'how', servicio.signed_how(y.workspace_id, y.by_user, y.by_turn))
                        order by y.taken_at, y.created_at, y.kind desc, y.id), '[]'::jsonb)
                   from servicio.kitchen_payment y
                  where y.workspace_id = p_order.workspace_id and y.order_id = p_order.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', l.id, 'dish_id', l.dish_id, 'size_id', l.size_id, 'name', l.name, 'size', l.size_name,
                       'price', l.unit_price::text, 'quantity', l.quantity, 'note', l.note,
                       'total', servicio.order_line_total(l)::text,
                       'covered', case when l.cancelled_at is null then servicio.line_covered(l.workspace_id, l.id, l.quantity) else 0 end,
                       'round', l.round, 'in_promo', l.in_promo, 'added_at', l.added_at,
                       'added_by', servicio.signed(l.workspace_id, l.by_user, l.by_person),
                       'added_how', servicio.signed_how(l.workspace_id, l.by_user, l.by_turn),
                       'cancelled_at', l.cancelled_at, 'cancel_reason', l.cancel_reason, 'replaced_by', l.replaced_by,
                       'cancelled_by', servicio.signed(l.workspace_id, l.cancelled_by, l.cancelled_by_person),
                       'cancelled_how', servicio.signed_how(l.workspace_id, l.cancelled_by, l.cancelled_by_turn),
                       'choices', (select coalesce(jsonb_agg(jsonb_build_object(
                                            'option_id', c.option_id, 'group', c.group_name, 'name', c.name,
                                            'extra_price', c.extra_price::text)
                                          order by c.position), '[]'::jsonb)
                                     from servicio.kitchen_order_choice c
                                    where c.workspace_id = l.workspace_id and c.line_id = l.id))
                     order by l.position), '[]'::jsonb)
                from servicio.kitchen_order_line l
               where l.workspace_id = p_order.workspace_id and l.order_id = p_order.id))
$$;

-- `0134`'s: an *apartado* has every key of an order.
create or replace function servicio.apartado_answer(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'source', 'apartado', 'apartado', s.state,
    'id', r.id, 'location_id', r.location_id, 'day', r.pickup_day, 'folio', r.code::text,
    'sitting_id', null, 'sitting_tables', null, 'channel', 'wera', 'eat', r.eat, 'label', null, 'note', null,
    'state', case s.state when 'apartado' then 'tomado' when 'recogido' then 'entregado' else 'cancelado' end,
    'due_at', r.pickup_at, 'taken_at', r.created_at, 'preparing_at', null, 'ready_at', null,
    'delivered_at', coalesce(r.handed_over_at, r.picked_up_at), 'taken_by', null, 'taken_how', null,
    'state_by', servicio.signed(r.workspace_id, r.handed_over_by, h.by_person),
    'state_how', servicio.signed_how(r.workspace_id, r.handed_over_by, h.by_turn),
    'cancelled_at', case when s.state = 'liberado' then r.held_until
                         when s.state <> 'recogido' then r.cancelled_at end,
    'cancel_reason', r.cancel_reason,
    'cancelled_by', servicio.order_who(r.workspace_id, r.cancelled_by),
    'cancelled_how', servicio.signed_how(r.workspace_id, r.cancelled_by, null),
    'promo', null, 'delivery', null, 'subtotal', t.total::text, 'total', t.total::text, 'paid', p.paid::text,
    'due', (case when s.state = 'apartado' or (s.state = 'recogido' and r.handed_over_at is null)
                 then t.total else 0 end)::numeric(12,2)::text,
    'discounts', '[]'::jsonb,
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                          'id', y.id, 'kind', y.kind, 'method', y.method, 'amount', y.amount::text, 'tip', y.tip::text,
                          'tendered', y.tendered::text, 'change', null, 'lines', '[]'::jsonb, 'refund_of', y.refund_of, 'reason', y.reason,
                          'day', y.day, 'at', y.taken_at, 'by', servicio.signed(y.workspace_id, y.by_user, y.by_person), 'how', servicio.signed_how(y.workspace_id, y.by_user, y.by_turn))
                        order by y.taken_at, y.created_at, y.kind desc, y.id), '[]'::jsonb)
                   from servicio.kitchen_payment y where y.workspace_id = r.workspace_id and y.reservation_id = r.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', rl.listing_line_id, 'dish_id', null, 'size_id', null, 'name', ll.name, 'size', null,
                       'price', rl.unit_price::text, 'container_price', rl.container_price::text,
                       'quantity', trim_scale(rl.quantity), 'note', null,
                       'total', (rl.quantity * (rl.unit_price + coalesce(rl.container_price, 0)))::numeric(12,2)::text,
                       'covered', 0, 'round', 1, 'in_promo', false, 'added_at', r.created_at, 'added_by', null, 'added_how', null, 'cancelled_at', null,
                       'cancel_reason', null, 'cancelled_by', null, 'cancelled_how', null, 'replaced_by', null, 'choices', '[]'::jsonb)
                     order by rl.line_no), '[]'::jsonb)
                from public.reservation_line rl join public.listing_line ll on ll.id = rl.listing_line_id
               where rl.reservation_id = r.id))
    from public.reservation r
    left join servicio.apartado_handover h on h.workspace_id = r.workspace_id and h.id = r.id
   cross join lateral (select public.reservation_state(r.cancelled_at, r.handed_over_at, r.picked_up_at,
                                                       r.held_until, r.pickup_at, r.cancelled_by) as state) s
   cross join lateral (select case when s.state in ('apartado', 'recogido') then servicio.apartado_total(r.id)
                                   else 0::numeric(12,2) end as total) t
   cross join lateral (select coalesce(sum(case when y.kind = 'devolucion' then - y.amount else y.amount end), 0)::numeric(12,2) as paid
                         from servicio.kitchen_payment y where y.workspace_id = r.workspace_id and y.reservation_id = r.id) p
   where r.id = p_id
$$;

-- `0127`'s, with its delivery. ⚠️ THE SAME SUM AS `servicio.order_total`, over all of them at once.
create or replace function public.kitchen_orders_owed(p_workspace_id uuid)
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
    ), sent as (
      select distinct on (d.order_id) d.order_id, d.fee from servicio.order_delivery d
       where d.workspace_id = p_workspace_id order by d.order_id, d.set_at desc, d.created_at desc, d.id desc
    ), owed as (
      select o.id, o.taken_at,
             case when o.cancelled_at is not null then 0
                  else greatest(0, coalesce(a.amount, 0) - case when o.promo_id is null then 0 else servicio.promo_off(o) end - coalesce(f.amount, 0))
                       + case when o.eat = 'domicilio' then coalesce(z.fee, 0) else 0 end end - coalesce(p.amount, 0) as due
        from servicio.kitchen_order o
        left join asked a on a.order_id = o.id
        left join off   f on f.order_id = o.id
        left join paid  p on p.order_id = o.id
        left join sent  z on z.order_id = o.id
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


-- ----------------------------------------------------------------------------
-- 3. How a place charges
-- ----------------------------------------------------------------------------
create function servicio.delivery_said(p_location_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('location_id', p_location_id, 'version', md5(coalesce(x.body::text, ''))) || coalesce(x.body, '{"how": null}')
    from (values (1)) one
    left join lateral (
      select jsonb_build_object('how', s.how, 'fee', s.fee::text, 'least_order', s.least_order::text, 'free_from', s.free_from::text,
               'areas', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'up_to_km', trim_scale(a.up_to_km)::text, 'fee', a.fee::text)
                                           order by a.position), '[]'::jsonb)
                           from servicio.delivery_area a where a.location_id = s.location_id)) as body
        from servicio.delivery_setting s where s.location_id = p_location_id) x on true
$$;
comment on function servicio.delivery_said(uuid) is
  'How a place charges for delivering, as the app is told it, with what it is known whether somebody else changed it. Granted to nobody. 0138.';
revoke all on function servicio.delivery_said(uuid) from public, anon, authenticated;

-- What it costs there now. ⚠️ Nobody outside is asked. No amount: to be quoted.
create function servicio.delivery_fee(p_location_id uuid, p_area_id uuid, p_dishes numeric)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select case when f.fee is null then null when p_dishes >= f.free_from then 0 else f.fee end
    from (select s.free_from, case s.how when 'gratis' then 0 when 'fijo' then s.fee
                                when 'colonia' then (select a.fee from servicio.delivery_area a where a.location_id = s.location_id and a.id = p_area_id and a.name is not null)
                                when 'distancia' then (select a.fee from servicio.delivery_area a where a.location_id = s.location_id and a.id = p_area_id and a.up_to_km is not null)
                              end as fee
            from servicio.delivery_setting s where s.location_id = p_location_id) f
$$;
comment on function servicio.delivery_fee(uuid, uuid, numeric) is
  'What a place charges to deliver dishes that come to so much, to one of its areas; null: to be quoted. Granted to nobody. 0138.';
revoke all on function servicio.delivery_fee(uuid, uuid, numeric) from public, anon, authenticated;

create function public.save_delivery(p_workspace_id uuid, p_delivery jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s     servicio.delivery_setting%rowtype;
  v_seen  text;
  v_areas jsonb;
  v_e     jsonb;
  v_n     bigint;
  v_a     servicio.delivery_area%rowtype;
  v_ids   uuid[] := '{}';
  v_names text[] := '{}';
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'menu') then
    raise exception 'save_delivery: whoever runs the kitchen' using errcode = '42501';
  end if;
  perform servicio.menu_keys(p_delivery, 'a way to charge', array['location_id', 'version', 'how', 'fee', 'least_order', 'free_from', 'areas']);
  v_s.location_id := servicio.menu_id(p_delivery -> 'location_id', 'its place');
  if v_s.location_id not in (select public.my_locations())
     or not exists (select 1 from public.location l where l.id = v_s.location_id and l.workspace_id = p_workspace_id) then
    raise exception 'save_delivery: you do not work at that place' using errcode = '42501';
  end if;
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'save_delivery: only a kitchen delivers here' using errcode = 'TD013';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'domicilio'), false) then
    raise exception 'save_delivery: delivering is not offered now' using errcode = 'TD024';
  end if;
  v_seen          := servicio.menu_words(p_delivery, 'version', 40, false);
  v_s.how         := servicio.menu_words(p_delivery, 'how', 20, true);
  v_s.fee         := servicio.menu_money(p_delivery, 'fee', 0);
  v_s.least_order := servicio.menu_money(p_delivery, 'least_order', 0.01);
  v_s.free_from   := servicio.menu_money(p_delivery, 'free_from', 0.01);
  if v_s.how not in ('gratis', 'fijo', 'colonia', 'distancia', 'cotizar') then
    raise exception 'save_delivery: % is not gratis, fijo, colonia, distancia or cotizar', v_s.how using errcode = '22023';
  end if;
  if v_s.how = 'fijo' and v_s.fee is null then
    raise exception 'save_delivery: one amount for all, and which' using errcode = '22023';
  end if;
  v_areas := servicio.menu_list(p_delivery, 'areas', 200);

  perform pg_advisory_xact_lock(hashtextextended('domicilio:' || v_s.location_id::text, 0));
  -- Written over what somebody else changed: hers would take off what the other added.
  if v_seen is not null and v_seen <> servicio.delivery_said(v_s.location_id) ->> 'version' then
    return jsonb_build_object('saved', false, 'why', 'cambio', 'delivery', servicio.delivery_said(v_s.location_id));
  end if;

  insert into servicio.delivery_setting (location_id, workspace_id, how, fee, least_order, free_from)
  values (v_s.location_id, p_workspace_id, v_s.how, v_s.fee, v_s.least_order, v_s.free_from)
  on conflict (location_id) do update
     set how = excluded.how, fee = excluded.fee, least_order = excluded.least_order, free_from = excluded.free_from, updated_at = now();
  delete from servicio.delivery_area a where a.location_id = v_s.location_id;
  for v_e, v_n in select e, n from jsonb_array_elements(v_areas) with ordinality u (e, n) loop
    perform servicio.menu_keys(v_e, 'an area', array['id', 'name', 'up_to_km', 'fee']);
    v_a.id   := servicio.menu_id(v_e -> 'id', 'an area');
    v_a.name := servicio.menu_words(v_e, 'name', 60, false);
    v_a.fee  := servicio.menu_money(v_e, 'fee', 0);
    v_a.up_to_km := null;
    if coalesce(jsonb_typeof(v_e -> 'up_to_km'), 'null') <> 'null' then
      if jsonb_typeof(v_e -> 'up_to_km') <> 'string' or (v_e ->> 'up_to_km') !~ '^[0-9]{1,3}(\.[0-9])?$' or (v_e ->> 'up_to_km')::numeric = 0 then
        raise exception 'save_delivery: up_to_km is kilometres, as text' using errcode = '22023';
      end if;
      v_a.up_to_km := (v_e ->> 'up_to_km')::numeric;
    end if;
    if (v_a.name is null) = (v_a.up_to_km is null) then
      raise exception 'save_delivery: an area is its name or how far, one of the two' using errcode = '22023';
    end if;
    -- Two alike cannot be told apart by who takes the order.
    if v_a.id = any (v_ids) or coalesce(lower(v_a.name), trim_scale(v_a.up_to_km)::text || ' km') = any (v_names) then
      raise exception 'save_delivery: each area once' using errcode = '22023';
    end if;
    v_ids   := v_ids || v_a.id;
    v_names := v_names || coalesce(lower(v_a.name), trim_scale(v_a.up_to_km)::text || ' km');
    insert into servicio.delivery_area (location_id, id, name, up_to_km, fee, position)
    values (v_s.location_id, v_a.id, v_a.name, v_a.up_to_km, v_a.fee, v_n);
  end loop;
  if (v_s.how = 'colonia' and not exists (select 1 from servicio.delivery_area a where a.location_id = v_s.location_id and a.name is not null))
     or (v_s.how = 'distancia' and not exists (select 1 from servicio.delivery_area a where a.location_id = v_s.location_id and a.up_to_km is not null)) then
    raise exception 'save_delivery: by % and none was given', v_s.how using errcode = '22023';
  end if;
  return jsonb_build_object('saved', true, 'delivery', servicio.delivery_said(v_s.location_id));
end;
$$;

create function public.kitchen_delivery(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_delivery: that kitchen is not one of yours' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'domicilio'), false),
    'places', (select coalesce(jsonb_agg(servicio.delivery_said(l.id) order by l.created_at, l.id), '[]'::jsonb)
                 from public.location l where l.workspace_id = p_workspace_id and l.id in (select public.my_locations())));
end;
$$;


-- ----------------------------------------------------------------------------
-- 4. The delivery of an order
-- ----------------------------------------------------------------------------
create function servicio.put_delivery(p_order servicio.kitchen_order, p_delivery jsonb, p_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_d   servicio.order_delivery%rowtype;
  v_old servicio.order_delivery%rowtype;
begin
  perform servicio.menu_keys(p_delivery, 'a delivery', array['id', 'fee', 'area_id', 'area', 'at']);
  if p_order.eat <> 'domicilio' or p_order.channel in ('uber_eats', 'rappi', 'didi') then
    raise exception 'put_delivery: only what the kitchen itself delivers has a fee' using errcode = '22023';
  end if;
  v_d.id := servicio.menu_id(p_delivery -> 'id', 'a delivery');
  -- ⚠️ The fee she told is kept as it is, as a dish's price is; one she did not say is counted here.
  if p_delivery ? 'fee' then
    v_d.fee := servicio.menu_money(p_delivery, 'fee', 0);
  else
    v_d.fee := servicio.delivery_fee(p_order.location_id,
      case when coalesce(jsonb_typeof(p_delivery -> 'area_id'), 'null') <> 'null' then servicio.menu_id(p_delivery -> 'area_id', 'its area') end,
      servicio.order_dishes(p_order));
  end if;
  v_d.area := servicio.menu_words(p_delivery, 'area', 60, false);

  select d.* into v_old from servicio.order_delivery d where d.workspace_id = p_order.workspace_id and d.id = v_d.id;
  if found then
    -- ⚠️ A send repeated says it once, whatever was said since.
    if v_old.order_id <> p_order.id or (p_delivery ? 'fee' and v_old.fee is distinct from v_d.fee) then
      raise exception 'put_delivery: another delivery has that id' using errcode = '22023';
    end if;
    return servicio.order_answer(p_order);
  end if;
  if p_order.cancelled_at is not null then
    raise exception 'put_delivery: that order is cancelled' using errcode = 'TD036';
  end if;
  insert into servicio.order_delivery (workspace_id, id, order_id, fee, area, set_at, by_user)
  values (p_order.workspace_id, v_d.id, p_order.id, v_d.fee, v_d.area,
          greatest(least(coalesce(servicio.order_moment(p_delivery, 'at'), p_at), now()), p_order.taken_at), auth.uid());
  return servicio.order_answer(p_order);
end;
$$;
comment on function servicio.put_delivery(servicio.kitchen_order, jsonb, timestamptz) is
  'Writes what an order is charged for delivering it: {id, fee, area_id, area, at}. With no fee said it is counted by '
  'servicio.delivery_fee; fee null is to be quoted. Granted to nobody. 0138.';
revoke all on function servicio.put_delivery(servicio.kitchen_order, jsonb, timestamptz) from public, anon, authenticated;

create function public.set_order_delivery(p_workspace_id uuid, p_order_id uuid, p_delivery jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o servicio.kitchen_order%rowtype;
begin
  perform servicio.sign_as(p_turn);
  v_o := servicio.order_mine(p_workspace_id, p_order_id);
  perform servicio.must(p_workspace_id, p_turn, 'pedir');
  return servicio.put_delivery(v_o, p_delivery, now());
end;
$$;

-- `0134`'s, with its delivery.
create or replace function public.take_order(p_workspace_id uuid, p_order jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new    boolean := false;
  v_mark   boolean := false;
  v_o      servicio.kitchen_order%rowtype;
  v_answer jsonb;
begin
  perform servicio.sign_as(p_turn);
  perform servicio.seat_read(p_order -> 'sitting');
  if not exists (select 1 from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id::text = lower(p_order ->> 'id')) then
    v_new  := true;
    v_mark := servicio.sale_to_mark(p_workspace_id, p_turn, 'pedir', p_order ->> 'taken_at' is not null);
  end if;
  -- What puts it in reads every other key, and refuses one it does not know.
  v_answer := servicio.take_order(p_workspace_id, case when jsonb_typeof(p_order) = 'object' then p_order - 'promo_id' - 'sitting' - 'delivery' else p_order end);
  if v_new and coalesce(jsonb_typeof(p_order -> 'promo_id'), 'null') <> 'null' then
    v_answer := servicio.put_promo(p_workspace_id, (v_answer ->> 'id')::uuid, servicio.menu_id(p_order -> 'promo_id', 'its promotion'));
  end if;
  if v_new and coalesce(jsonb_typeof(p_order -> 'sitting'), 'null') <> 'null' then
    select o.* into v_o from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = (v_answer ->> 'id')::uuid;
    v_answer := servicio.order_answer(servicio.seat_at(v_o, p_order -> 'sitting', v_o.taken_at));
  end if;
  -- After its promotion: free from so much is counted on what the dishes come to.
  if v_new and coalesce(jsonb_typeof(p_order -> 'delivery'), 'null') <> 'null' then
    select o.* into v_o from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = (v_answer ->> 'id')::uuid;
    v_answer := servicio.put_delivery(v_o, p_order -> 'delivery', v_o.taken_at);
  end if;
  if v_mark then
    insert into servicio.against_post (workspace_id, what, target_id, order_id, by_user, by_turn, happened_at)
    select o.workspace_id, 'pedido', o.id, o.id, auth.uid(), p_turn, o.taken_at
      from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = (v_answer ->> 'id')::uuid
    on conflict do nothing;
  end if;
  return v_answer;
end;
$$;

comment on function public.kitchen_delivery(uuid) is
  'Any member: {offered, places: [{location_id, version, how: gratis, fijo, colonia, distancia, cotizar or null, never said; fee, '
  'least_order, free_from, areas: [{id, name or up_to_km, fee (null: to be quoted)}]}]}, of the places where she works. 42501. 0138.';
comment on function public.save_delivery(uuid, jsonb, uuid) is
  'Whoever runs the kitchen says how a place charges for delivering, whole: p_delivery is {location_id, version: of what she had '
  'before her, how, fee, least_order, free_from, areas}, as kitchen_delivery tells them. Answers {saved: true, delivery} or '
  '{saved: false, why: cambio, delivery} when somebody else changed it. 42501, TD013, TD024, 22023. 0138.';
comment on function public.set_order_delivery(uuid, uuid, jsonb, uuid) is
  'Any member who works at its place and may take orders says what an order is charged for delivering it: p_delivery is {id, fee '
  '(null: to be quoted; not said: counted here, by area_id), area, at}. The latest counts. Answers the order. 42501, TD036, TD039, '
  'TD040, 22023. 0138.';
comment on function public.take_order(uuid, jsonb, uuid) is
  'As 0134 left it, and an order for delivery may say its fee: delivery, as set_order_delivery takes it, optional. What else it '
  'answers and refuses is on servicio.take_order. 0138.';
revoke all on function public.kitchen_delivery(uuid)                      from public, anon;
revoke all on function public.save_delivery(uuid, jsonb, uuid)            from public, anon;
revoke all on function public.set_order_delivery(uuid, uuid, jsonb, uuid) from public, anon;
grant execute on function public.kitchen_delivery(uuid)                      to authenticated;
grant execute on function public.save_delivery(uuid, jsonb, uuid)            to authenticated;
grant execute on function public.set_order_delivery(uuid, uuid, jsonb, uuid) to authenticated;

-- `0130`'s, with what was asked for delivering, apart. ⚠️ Asked for, paid or not: it is no part of `days` nor of `hours`.
create or replace function public.kitchen_sales_detail(p_workspace_id uuid, p_from date, p_to date, p_turn uuid default null)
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
    envios as (
      select d.fee from servicio.kitchen_order o cross join lateral servicio.order_delivery_now(o) d
       where o.workspace_id = p_workspace_id and o.day between p_from and p_to and o.eat = 'domicilio' and o.cancelled_at is null and d.fee > 0
         and o.location_id in (select public.my_locations())),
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
      'delivery', (select jsonb_build_object('orders', count(*), 'fees', coalesce(sum(e.fee), 0)::numeric(12,2)::text) from envios e),
      'dishes', (select coalesce(jsonb_agg(jsonb_build_object('dish_id', p.dish_id, 'name', p.name, 'quantity', trim_scale(p.quantity)::text)
                        order by p.quantity desc, p.name), '[]'::jsonb) from platillos p)));
end;
$$;
comment on function public.kitchen_sales_detail(uuid, date, date, uuid) is
  'Whoever may see the numbers: {from, to, sales: how many, days: [{day, charged, tips, sales}], hours: [{hour, charged, sales}], '
  'delivery: {orders, fees} of the orders of those days with a fee, not cancelled, paid or not, dishes: [{dish_id (null: not in her '
  'menu), name, quantity}], the most sold first}, between two days of the kitchen, a month at most. charged has what was given back '
  'off, and comes to what kitchen_sales says. 42501, 22023. 0130, 0138.';


-- ----------------------------------------------------------------------------
-- 5. Each kitchen's own choice: `0136`'s two functions, with one name more
-- ----------------------------------------------------------------------------
alter table servicio.kitchen_feature drop constraint kitchen_feature_known;
alter table servicio.kitchen_feature add constraint kitchen_feature_known
  check (feature in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas', 'domicilio'));

create or replace function public.my_kitchen_features(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'my_kitchen_features requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'my_kitchen_features: that kitchen is not one of yours' using errcode = '42501';
  end if;

  return jsonb_build_object(
    -- Her choices, in the family-shell page's fixed order; a feature she never
    -- chose is not listed.
    'features', (select coalesce(jsonb_agg(jsonb_build_object(
                                    'feature', f.feature, 'state', f.state, 'since', f.changed_at)
                                  order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas', 'domicilio'], f.feature)),
                                 '[]'::jsonb)
                   from servicio.kitchen_feature f
                  where f.workspace_id = p_workspace_id),
    -- What Wera offers now, in the same order.
    'available', (select coalesce(jsonb_agg(s.name
                                   order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas', 'domicilio'], s.name)),
                                  '[]'::jsonb)
                    from servicio.feature_switch s
                   where s.is_on and s.name in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas', 'domicilio')),
    'proximamente', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'proximamente'), false),
    'menu_requests', (select count(*)::integer from servicio.menu_request m where m.workspace_id = p_workspace_id)
  );
end;
$$;

comment on function public.my_kitchen_features(uuid) is
  'Any member of a kitchen: {features: [{feature, state, since}] — her choices, in the '
  'fixed order tarjeta, promociones, numeros, menu, pedidos, caja, insumos, mesas, comandas, domicilio —, available: the features Wera '
  'offers now, proximamente: whether every Próximamente shows, menu_requests: how many times '
  'she told us about the menu}. 42501 when it is not one of hers. 0081, plan 10.9a-i; 0114, 0124, 0131, 0133, 0136, 0138.';

create or replace function public.set_kitchen_features(p_workspace_id uuid, p_choices jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_kind    text;
  v_feature text;
  v_value   jsonb;
  v_before  text;
begin
  if auth.uid() is null then
    raise exception 'set_kitchen_features requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not public.has_role(p_workspace_id, 'owner') then
    raise exception 'set_kitchen_features: only the owner of that kitchen chooses what it uses'
      using errcode = '42501';
  end if;

  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'set_kitchen_features: only a kitchen chooses what it uses' using errcode = 'TD013';
  end if;

  if p_choices is null or jsonb_typeof(p_choices) <> 'object' or p_choices = '{}'::jsonb then
    raise exception 'set_kitchen_features: the choices are an object of feature to state'
      using errcode = '22023';
  end if;

  -- Every choice checked first: a key it does not know is refused, never ignored
  -- (`set_kitchen_page` ignores one, and a misspelt feature would be a 200 that
  -- chose nothing).
  for v_feature, v_value in select e.key, e.value from jsonb_each(p_choices) e loop
    if v_feature not in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas', 'domicilio') then
      raise exception 'set_kitchen_features: % is not a feature', v_feature using errcode = '22023';
    end if;
    if jsonb_typeof(v_value) is distinct from 'string'
       or (v_value #>> '{}') not in ('on', 'off', 'interesada') then
      raise exception 'set_kitchen_features: % is on, off or interesada', v_feature using errcode = '22023';
    end if;
    if (v_value #>> '{}') = 'on'
       and not coalesce((select s.is_on from servicio.feature_switch s where s.name = v_feature), false) then
      raise exception 'set_kitchen_features: % is not offered now', v_feature using errcode = 'TD024';
    end if;
  end loop;

  -- A table holds orders, the kitchen's screen too, and what is delivered is one: with none taken they are nothing.
  if (p_choices ->> 'mesas' = 'on' or p_choices ->> 'comandas' = 'on' or p_choices ->> 'domicilio' = 'on') and coalesce(p_choices ->> 'pedidos', (select f.state from servicio.kitchen_feature f
       where f.workspace_id = p_workspace_id and f.feature = 'pedidos')) is distinct from 'on' then
    raise exception 'set_kitchen_features: mesas, comandas and domicilio need pedidos' using errcode = '22023';
  end if;

  for v_feature, v_value in select e.key, e.value from jsonb_each(p_choices) e
                             order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas', 'domicilio'], e.key) loop
    select f.state into v_before
      from servicio.kitchen_feature f
     where f.workspace_id = p_workspace_id and f.feature = v_feature
     for update;

    insert into servicio.kitchen_feature (workspace_id, feature, state)
    values (p_workspace_id, v_feature, v_value #>> '{}')
    on conflict (workspace_id, feature) do update
       set state = excluded.state, changed_at = now()
     where servicio.kitchen_feature.state is distinct from excluded.state;

    if (v_value #>> '{}') = 'interesada' and v_before is distinct from 'interesada' then
      perform servicio.avisar_a_wera('🍽️ Una cocina quiere: ' ||
        case v_feature
          when 'tarjeta'     then 'Tarjeta de lealtad'
          when 'promociones' then 'Promociones'
          when 'numeros'     then 'Tus números'
          when 'menu'        then 'Tu menú'
          when 'pedidos'     then 'Pedidos'
          when 'caja'        then 'Caja'
          when 'insumos'     then 'Insumos'
          when 'mesas'       then 'Mesas'
          when 'comandas'    then 'Comandas'
          when 'domicilio'   then 'A domicilio'
        end || '.');
    end if;
  end loop;

  return public.my_kitchen_features(p_workspace_id);
end;
$$;

comment on function public.set_kitchen_features(uuid, jsonb) is
  'The owner of a kitchen chooses what it uses: p_choices is {feature: state} — tarjeta, '
  'promociones, numeros, menu, pedidos, caja, insumos, mesas, comandas, domicilio; on, off or interesada — one or several, all checked '
  'before any is written; a retry keeps the moment. A feature becoming interesada (Me '
  'interesa) queues a Discord line naming nobody. Answers my_kitchen_features. 42501 not the '
  'owner, TD013 a shop, 22023 an unknown feature or state, TD024 on while Wera has it '
  'switched off. 0081, plan 10.9a-i; 0114, 0124, 0131, 0133, 0136, 0138.';

