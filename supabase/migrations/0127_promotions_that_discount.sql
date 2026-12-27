-- ============================================================================
-- 0127 — a promotion that takes money off, and what a delivery's app keeps
-- ============================================================================
-- `E3-12` of delivery 3 (team and till) of Wera Cocina, and the commission `E2-12` left for later.
--
-- ⚠️ NOT `servicio.promotion` (`0087`): that one is announced to the neighbours and takes nothing
-- off. This one is the kitchen's alone: nobody without her team ever reads it.
--
--   1. `servicio.order_promo`: 2×1, 3×2, so much per cent or so many pesos off, on her whole menu or
--      some dishes, always or some days and hours. Never edited: ended, and another is made.
--   2. ⚠️ WHAT IT TAKES OFF IS WORKED OUT, never written: an order holds its promotion, each of its
--      lines whether it counts, and `servicio.promo_off` adds it up from what is left in the order.
--      A line taken off a 2×1 takes its gift with it, and what is owed is right by itself.
--   3. ⚠️ TWO NEVER ADD UP: an order holds one. A discount by hand on top is still a discount, with
--      the permission `0121` asks for it.
--   4. ⚠️ WHETHER A LINE COUNTS IS SETTLED WHEN IT IS ADDED, by its dish, its day and its hour in the
--      kitchen's zone, and stays so: a dish deleted later changes nothing that was charged.
--   5. An app's commission: one percentage per app, optional, copied to each order when it is taken.
--      It is an estimate, is corrected on an order, and is never taken off what was sold.
--
-- ⚠️ A PROMOTION ENDED WHILE A PHONE HAD NO SIGNAL still counts in what that phone sold: the price
-- was said, and paid. Its days and hours always bind.
--
-- WHO: any member reads the promotions, since they charge with them; the owner makes and ends them,
-- and her manager if she lets her (`promociones`). The commission is `numeros`.
--
-- ⚠️ THE FIELD RULE (ADR-035 §2.2): two tables no client reaches, columns that are empty or
-- defaulted, functions added, and four re-made with their signatures and every key kept.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. The promotions
-- ----------------------------------------------------------------------------
create table servicio.order_promo (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  name         text not null,
  kind         text not null,
  value        numeric(12,2),
  dish_ids     uuid[],
  days         smallint[],
  from_minute  smallint,
  to_minute    smallint,
  ends_on      date,
  created_at   timestamptz not null default now(),
  by_user      uuid not null,
  ended_at     timestamptz,
  ended_by     uuid,

  primary key (workspace_id, id),
  constraint order_promo_name check (char_length(name) between 1 and 40 and name ~ '\S'),
  constraint order_promo_kind check (
    (kind in ('2x1', '3x2') and value is null)
    or (kind = 'porciento' and value is not null and value between 1 and 100 and value = trunc(value))
    or (kind = 'pesos' and value is not null and value > 0)),
  constraint order_promo_dishes check (cardinality(dish_ids) between 1 and 200),
  constraint order_promo_days check (cardinality(days) between 1 and 7 and days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  constraint order_promo_hours check (
    (from_minute is null and to_minute is null)
    or (from_minute is not null and to_minute is not null
        and from_minute >= 0 and from_minute < to_minute and to_minute <= 1440)),
  constraint order_promo_ended check ((ended_at is null) = (ended_by is null))
);
comment on table servicio.order_promo is
  'A promotion that takes money off an order: its kind (2x1, 3x2, porciento, pesos), its dishes (null, all '
  'of the menu), its days and hours (null, always) and its last day. Never announced to a neighbour, never '
  'edited: ended, and another is made. 0127.';
revoke all on servicio.order_promo from public, anon, authenticated;

alter table servicio.kitchen_order add column promo_id uuid;
alter table servicio.kitchen_order add constraint kitchen_order_promo
  foreign key (workspace_id, promo_id) references servicio.order_promo (workspace_id, id);
create index kitchen_order_promo on servicio.kitchen_order (workspace_id, promo_id) where promo_id is not null;
alter table servicio.kitchen_order_line add column in_promo boolean not null default false;
alter table servicio.kitchen_order_line add column asked_at timestamptz;
comment on column servicio.kitchen_order_line.asked_at is
  'When the first of the lines this one takes the place of was asked for; null, it takes no place. 0127.';
comment on column servicio.kitchen_order.promo_id is
  'The one promotion of the order, or none. 0127.';
comment on column servicio.kitchen_order_line.in_promo is
  'Whether the line counts for its order''s promotion: settled when it was added, or the promotion put. 0127.';

create function servicio.order_promo_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.workspace w where w.id = old.workspace_id) then
      raise exception 'a promotion is ended, never deleted' using errcode = '42501';
    end if;
    return old;
  end if;
  if old.ended_at is not null or to_jsonb(new) - 'ended_at' - 'ended_by' is distinct from to_jsonb(old) - 'ended_at' - 'ended_by' then
    raise exception 'a promotion is ended, never edited' using errcode = '42501';
  end if;
  return new;
end;
$$;
comment on function servicio.order_promo_is_kept() is
  'Refuses changing a promotion but to end it, and deleting one while its kitchen exists. Granted to nobody. 0127.';
revoke all on function servicio.order_promo_is_kept() from public, anon, authenticated;
create trigger order_promo_kept before update or delete on servicio.order_promo
  for each row execute function servicio.order_promo_is_kept();


-- ----------------------------------------------------------------------------
-- 2. What one takes off
-- ----------------------------------------------------------------------------
create function servicio.promo_counts(p_promo servicio.order_promo, p_dish uuid, p_at timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (p_promo.dish_ids is null or coalesce(p_dish = any (p_promo.dish_ids), false))
     and (p_promo.days is null or extract(isodow from h.at)::smallint = any (p_promo.days))
     and (p_promo.from_minute is null
          or (extract(hour from h.at) * 60 + extract(minute from h.at) >= p_promo.from_minute
              and extract(hour from h.at) * 60 + extract(minute from h.at) < p_promo.to_minute))
     and (p_promo.ends_on is null or h.at::date <= p_promo.ends_on)
    from (select p_at at time zone servicio.kitchen_zone(p_promo.workspace_id) as at) h
$$;

-- ⚠️ THE DEAREST IS PAID: the units in a row by price, every second (or third) is the gift, and what
-- was chosen on it (an extra) is always paid. A part is rounded to whole pesos, as the phone does.
create function servicio.promo_off(p_order servicio.kitchen_order)
returns numeric
language sql
stable
set search_path = ''
as $$
  with p as (select x.* from servicio.order_promo x where x.workspace_id = p_order.workspace_id and x.id = p_order.promo_id),
  l as (select n.id, n.unit_price, n.quantity, servicio.order_line_total(n) as total,
               sum(n.quantity) over (order by n.unit_price desc, n.id) as upto
          from servicio.kitchen_order_line n
         where n.workspace_id = p_order.workspace_id and n.order_id = p_order.id and n.cancelled_at is null and n.in_promo)
  select coalesce((select case p.kind
           when '2x1' then (select sum(l.unit_price * (l.upto / 2 - (l.upto - l.quantity) / 2)) from l)
           when '3x2' then (select sum(l.unit_price * (l.upto / 3 - (l.upto - l.quantity) / 3)) from l)
           when 'porciento' then case when p.value = 100 then (select sum(l.total) from l)
                                      else least((select sum(l.total) from l), round((select sum(l.total) from l) * p.value / 100)) end
           else least((select sum(l.total) from l), p.value)
         end from p where p_order.cancelled_at is null), 0)::numeric(12,2)
$$;
comment on function servicio.promo_counts(servicio.order_promo, uuid, timestamptz) is
  'Whether a dish asked for at a moment counts for a promotion: its dishes, days, hours and last day. Granted to nobody. 0127.';
comment on function servicio.promo_off(servicio.kitchen_order) is
  'What an order''s promotion takes off, from its lines that count and are not cancelled; 0 with none. Granted to nobody. 0127.';
revoke all on function servicio.promo_counts(servicio.order_promo, uuid, timestamptz) from public, anon, authenticated;
revoke all on function servicio.promo_off(servicio.kitchen_order)                     from public, anon, authenticated;

-- A line added to an order that has one.
create function servicio.line_in_promo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.in_promo := coalesce((select servicio.promo_counts(p, new.dish_id, new.added_at)
                              from servicio.kitchen_order o
                              join servicio.order_promo p on p.workspace_id = o.workspace_id and p.id = o.promo_id
                             where o.workspace_id = new.workspace_id and o.id = new.order_id), false);
  return new;
end;
$$;
comment on function servicio.line_in_promo() is
  'Settles whether a line being added counts for its order''s promotion. Granted to nobody. 0127.';
revoke all on function servicio.line_in_promo() from public, anon, authenticated;

-- ⚠️ SOME OF A LINE TAKEN OFF leaves another in its place, added now: it counts as the first did, by
-- when the first of them was asked for, or happy hour would be lost by taking one beer back, or a second.
create function servicio.line_in_its_place()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update servicio.kitchen_order_line n
     set asked_at = coalesce(new.asked_at, new.added_at),
         -- The same dish counts as it did, though it has left the menu since.
         in_promo = case when n.dish_id is not distinct from new.dish_id then new.in_promo
                         else coalesce((select servicio.promo_counts(p, n.dish_id, coalesce(new.asked_at, new.added_at))
                                          from servicio.kitchen_order o
                                          join servicio.order_promo p on p.workspace_id = o.workspace_id and p.id = o.promo_id
                                         where o.workspace_id = new.workspace_id and o.id = new.order_id), false) end
   where n.workspace_id = new.workspace_id and n.id = new.replaced_by and n.order_id = new.order_id;
  return null;
end;
$$;
comment on function servicio.line_in_its_place() is
  'What takes a line''s place counts for the promotion by when that line was asked for. Granted to nobody. 0127.';
revoke all on function servicio.line_in_its_place() from public, anon, authenticated;
create trigger kitchen_order_line_in_its_place after update of replaced_by on servicio.kitchen_order_line
  for each row when (new.replaced_by is not null and old.replaced_by is null) execute function servicio.line_in_its_place();

create trigger kitchen_order_line_in_promo before insert on servicio.kitchen_order_line
  for each row execute function servicio.line_in_promo();

-- ⚠️ STILL THE ONE ANSWER TO WHAT IS OWED.
create or replace function servicio.order_total(p_order servicio.kitchen_order)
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
comment on function servicio.order_total(servicio.kitchen_order) is
  'What an order comes to: its lines less its promotion and its discounts, never under 0. Granted to nobody. 0116, 0117, 0127.';

-- ⚠️ `0118` adds each order up by itself, so it is told of the promotion too.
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
    ), owed as (
      select o.id, o.taken_at,
             case when o.cancelled_at is not null then 0
                  else greatest(0, coalesce(a.amount, 0) - case when o.promo_id is null then 0 else servicio.promo_off(o) end - coalesce(f.amount, 0)) end - coalesce(p.amount, 0) as due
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

-- `0120`'s, with its promotion and what it takes off.
create or replace function servicio.order_answer(p_order servicio.kitchen_order)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_order.id, 'location_id', p_order.location_id, 'day', p_order.day, 'folio', p_order.folio,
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
                          'refund_of', y.refund_of, 'reason', y.reason, 'day', y.day, 'at', y.taken_at,
                          'by', servicio.signed(y.workspace_id, y.by_user, y.by_person), 'how', servicio.signed_how(y.workspace_id, y.by_user, y.by_turn))
                        order by y.taken_at, y.created_at, y.kind desc, y.id), '[]'::jsonb)
                   from servicio.kitchen_payment y
                  where y.workspace_id = p_order.workspace_id and y.order_id = p_order.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', l.id, 'dish_id', l.dish_id, 'size_id', l.size_id, 'name', l.name, 'size', l.size_name,
                       'price', l.unit_price::text, 'quantity', l.quantity, 'note', l.note,
                       'total', servicio.order_line_total(l)::text,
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


-- `0120`'s: an apartado has the same keys, and never a promotion.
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
    'channel', 'wera', 'eat', r.eat, 'label', null, 'note', null,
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
    'promo', null, 'subtotal', t.total::text, 'total', t.total::text, 'paid', p.paid::text,
    'due', (case when s.state = 'apartado' or (s.state = 'recogido' and r.handed_over_at is null)
                 then t.total else 0 end)::numeric(12,2)::text,
    'discounts', '[]'::jsonb,
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                          'id', y.id, 'kind', y.kind, 'method', y.method, 'amount', y.amount::text, 'tip', y.tip::text,
                          'tendered', y.tendered::text, 'change', null, 'refund_of', y.refund_of, 'reason', y.reason,
                          'day', y.day, 'at', y.taken_at, 'by', servicio.signed(y.workspace_id, y.by_user, y.by_person), 'how', servicio.signed_how(y.workspace_id, y.by_user, y.by_turn))
                        order by y.taken_at, y.created_at, y.kind desc, y.id), '[]'::jsonb)
                   from servicio.kitchen_payment y where y.workspace_id = r.workspace_id and y.reservation_id = r.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', rl.listing_line_id, 'dish_id', null, 'size_id', null, 'name', ll.name, 'size', null,
                       'price', rl.unit_price::text, 'container_price', rl.container_price::text,
                       'quantity', trim_scale(rl.quantity), 'note', null,
                       'total', (rl.quantity * (rl.unit_price + coalesce(rl.container_price, 0)))::numeric(12,2)::text,
                       'round', 1, 'in_promo', false, 'added_at', r.created_at, 'added_by', null, 'added_how', null, 'cancelled_at', null,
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


-- ----------------------------------------------------------------------------
-- 3. An order takes one, or loses it
-- ----------------------------------------------------------------------------
-- ⚠️ One that is not this kitchen's is left empty, never refused: the sale is not lost for it.
create function servicio.put_promo(p_workspace_id uuid, p_order_id uuid, p_promo_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o servicio.kitchen_order%rowtype;
  v_p servicio.order_promo%rowtype;
begin
  select p.* into v_p from servicio.order_promo p where p.workspace_id = p_workspace_id and p.id = p_promo_id;
  update servicio.kitchen_order o set promo_id = v_p.id
   where o.workspace_id = p_workspace_id and o.id = p_order_id returning * into v_o;
  update servicio.kitchen_order_line l set in_promo = v_p.id is not null and servicio.promo_counts(v_p, l.dish_id, coalesce(l.asked_at, l.added_at))
   where l.workspace_id = p_workspace_id and l.order_id = p_order_id;
  return servicio.order_answer(v_o);
end;
$$;
comment on function servicio.put_promo(uuid, uuid, uuid) is
  'Writes an order''s promotion, or none, and which of its lines count. Granted to nobody. 0127.';
revoke all on function servicio.put_promo(uuid, uuid, uuid) from public, anon, authenticated;

-- `0121`'s, with `promo_id`.
create or replace function public.take_order(p_workspace_id uuid, p_order jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mark   boolean := false;
  v_new    boolean := false;
  v_answer jsonb;
begin
  perform servicio.sign_as(p_turn);
  if not exists (select 1 from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id::text = lower(p_order ->> 'id')) then
    v_new  := true;
    v_mark := servicio.sale_to_mark(p_workspace_id, p_turn, 'pedir', p_order ->> 'taken_at' is not null);
  end if;
  -- What puts it in reads every other key, and refuses one it does not know.
  v_answer := servicio.take_order(p_workspace_id, case when jsonb_typeof(p_order) = 'object' then p_order - 'promo_id' else p_order end);
  if v_new and coalesce(jsonb_typeof(p_order -> 'promo_id'), 'null') <> 'null' then
    v_answer := servicio.put_promo(p_workspace_id, (v_answer ->> 'id')::uuid, servicio.menu_id(p_order -> 'promo_id', 'its promotion'));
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
comment on function public.take_order(uuid, jsonb, uuid) is
  'Any member who works at its place takes an order, whole: p_order is {id, location_id, folio, channel, eat, label, note, due_at, '
  'taken_at, even_if_out, promo_id (one of kitchen_promos, 0127), lines}. p_turn is the turn of the person who does it, or none. '
  'What it answers and refuses is on servicio.take_order. 0114, 0120, 0127.';

-- ⚠️ ONLY TAKING IT OFF ASKS NOBODY: more is owed again. Put on an order already taken it is money off,
-- so it is asked as a discount is, for what it takes off.
create function public.promo_on_order(p_workspace_id uuid, p_order_id uuid, p_promo_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o      servicio.kitchen_order%rowtype := servicio.order_mine(p_workspace_id, p_order_id);
  v_answer jsonb;
begin
  perform servicio.sign_as(p_turn);
  if v_o.promo_id is not distinct from p_promo_id then
    return servicio.order_answer(v_o);
  elsif v_o.cancelled_at is not null then
    raise exception 'promo_on_order: that order is cancelled' using errcode = 'TD036';
  elsif p_promo_id is null then
    perform servicio.must(p_workspace_id, p_turn, 'cobrar');
    return servicio.put_promo(p_workspace_id, p_order_id, null);
  elsif not exists (select 1 from servicio.order_promo p where p.workspace_id = p_workspace_id and p.id = p_promo_id) then
    raise exception 'promo_on_order: that promotion is not this kitchen''s' using errcode = '22023';
  end if;
  v_answer := servicio.put_promo(p_workspace_id, p_order_id, p_promo_id);
  perform servicio.must(p_workspace_id, p_turn, 'descuento', p_order_id, (v_answer -> 'promo' ->> 'off')::numeric);
  return v_answer;
end;
$$;
comment on function public.promo_on_order(uuid, uuid, uuid, uuid) is
  'Any member who works at its place takes an order''s promotion off (p_promo_id null), or puts another, which asks what a '
  'discount asks (the permission names the order). Answers the order as take_order does. 42501, 22023, TD036 it is '
  'cancelled, TD038, TD039, TD040. 0127.';
revoke all on function public.promo_on_order(uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.promo_on_order(uuid, uuid, uuid, uuid) to authenticated;


-- ----------------------------------------------------------------------------
-- 4. Hers to make and end
-- ----------------------------------------------------------------------------
create function public.kitchen_promos(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_promos: that kitchen is not one of yours' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'pedidos'), false),
    'today', to_char(servicio.kitchen_today(p_workspace_id), 'YYYY-MM-DD'),
    'promos', (select coalesce(jsonb_agg(jsonb_build_object(
                        'id', x.id, 'name', x.name, 'kind', x.kind, 'value', x.value::text, 'dish_ids', to_jsonb(x.dish_ids),
                        'days', to_jsonb(x.days), 'from_minute', x.from_minute, 'to_minute', x.to_minute,
                        'ends_on', to_char(x.ends_on, 'YYYY-MM-DD'), 'ended', x.over)
                      order by x.over, x.created_at desc, x.id), '[]'::jsonb)
                 from (select p.*, y.over, row_number() over (partition by y.over order by p.created_at desc, p.id) as nth
                         from servicio.order_promo p,
                              lateral (select p.ended_at is not null or coalesce(p.ends_on < servicio.kitchen_today(p_workspace_id), false) as over) y
                        where p.workspace_id = p_workspace_id) x
                where not x.over or x.nth <= 10));
end;
$$;

create function public.save_promo(p_workspace_id uuid, p_promo jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_p     servicio.order_promo%rowtype;
  v_old   servicio.order_promo%rowtype;
  v_today date;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'save_promo: that kitchen is not one of yours' using errcode = '42501';
  end if;
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'save_promo: only a kitchen has them' using errcode = 'TD013';
  end if;
  if not servicio.may_run(p_workspace_id, p_turn, 'promociones') then
    raise exception 'save_promo: whoever runs the kitchen' using errcode = '42501';
  end if;
  perform servicio.menu_keys(p_promo, 'a promotion', array['id', 'name', 'kind', 'value', 'dish_ids', 'days', 'from_minute', 'to_minute', 'ends_on']);
  v_p.workspace_id := p_workspace_id;
  v_p.id           := servicio.menu_id(p_promo -> 'id', 'a promotion');
  v_p.name         := servicio.menu_words(p_promo, 'name', 40, true);
  v_p.kind         := servicio.menu_words(p_promo, 'kind', 20, true);
  v_p.value        := servicio.menu_money(p_promo, 'value', 0.01);
  v_p.from_minute  := servicio.menu_number(p_promo, 'from_minute', 0, 1439, null);
  v_p.to_minute    := servicio.menu_number(p_promo, 'to_minute', 1, 1440, null);
  v_p.by_user      := auth.uid();
  v_p.created_at   := now();
  if coalesce(jsonb_typeof(p_promo -> 'dish_ids'), 'null') <> 'null' then
    select array_agg(distinct servicio.menu_id(e, 'a dish')) into v_p.dish_ids
      from jsonb_array_elements(servicio.menu_list(p_promo, 'dish_ids', 200)) e;
    if v_p.dish_ids is null or exists (select 1 from unnest(v_p.dish_ids) d
          where not exists (select 1 from servicio.menu_item i where i.workspace_id = p_workspace_id and i.id = d)) then
      raise exception 'save_promo: its dishes are some of this kitchen''s' using errcode = '22023';
    end if;
  end if;
  if coalesce(jsonb_typeof(p_promo -> 'days'), 'null') <> 'null' then
    if exists (select 1 from jsonb_array_elements(servicio.menu_list(p_promo, 'days', 7)) e where e::text !~ '^[1-7]$') then
      raise exception 'save_promo: the days are 1 Monday to 7 Sunday' using errcode = '22023';
    end if;
    select array_agg(distinct (e::text)::smallint) into v_p.days from jsonb_array_elements(p_promo -> 'days') e;
    if v_p.days is null then
      raise exception 'save_promo: at least one day' using errcode = '22023';
    end if;
  end if;
  v_today := servicio.kitchen_today(p_workspace_id);
  if coalesce(p_promo ->> 'ends_on', '') <> '' then
    if p_promo ->> 'ends_on' !~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' then
      raise exception 'save_promo: its last day is a day' using errcode = '22023';
    end if;
    begin
      v_p.ends_on := (p_promo ->> 'ends_on')::date;
    exception when datetime_field_overflow then
      raise exception 'save_promo: its last day is a day' using errcode = '22023';
    end;
  end if;
  if (v_p.kind in ('2x1', '3x2') and v_p.value is null)
     or (v_p.kind = 'porciento' and v_p.value between 1 and 100 and v_p.value = trunc(v_p.value))
     or (v_p.kind = 'pesos' and v_p.value > 0) then
    null;
  else
    raise exception 'save_promo: 2x1, 3x2, porciento from 1 to 100, or pesos' using errcode = '22023';
  end if;
  if (v_p.from_minute is null) <> (v_p.to_minute is null) or v_p.from_minute >= v_p.to_minute then
    raise exception 'save_promo: its hours are a start and a later end in the same day, or none' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('promos:' || p_workspace_id::text, 0));
  select p.* into v_old from servicio.order_promo p where p.workspace_id = p_workspace_id and p.id = v_p.id;
  if found then
    -- A send repeated is that promotion, as it stands.
    if (v_old.name, v_old.kind, v_old.value) is distinct from (v_p.name, v_p.kind, v_p.value) then
      raise exception 'save_promo: another promotion has that id' using errcode = '22023';
    end if;
    return public.kitchen_promos(p_workspace_id);
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'pedidos'), false) then
    raise exception 'save_promo: orders are not offered now' using errcode = 'TD024';
  end if;
  if v_p.ends_on < v_today then
    raise exception 'save_promo: its last day is today or later' using errcode = '22023';
  end if;
  if (select count(*) from servicio.order_promo p where p.workspace_id = p_workspace_id and p.ended_at is null
        and (p.ends_on is null or p.ends_on >= v_today)) >= 20 then
    raise exception 'save_promo: twenty are running' using errcode = 'TD029';
  end if;
  insert into servicio.order_promo select v_p.*;
  return public.kitchen_promos(p_workspace_id);
end;
$$;

create function public.end_promo(p_workspace_id uuid, p_promo_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces())
     or not servicio.may_run(p_workspace_id, p_turn, 'promociones') then
    raise exception 'end_promo: whoever runs the kitchen' using errcode = '42501';
  end if;
  update servicio.order_promo p set ended_at = now(), ended_by = auth.uid()
   where p.workspace_id = p_workspace_id and p.id = p_promo_id and p.ended_at is null;
  return public.kitchen_promos(p_workspace_id);
end;
$$;

comment on function public.kitchen_promos(uuid) is
  'Any member reads the promotions that take money off: {offered, today, promos: [{id, name, kind (2x1, 3x2, porciento, '
  'pesos), value, dish_ids (null, all of the menu), days (1 Monday to 7 Sunday; null, all), from_minute, to_minute, ends_on, '
  'ended}]}, those running first, then the last ten that ended. 42501. 0127.';
comment on function public.save_promo(uuid, jsonb, uuid) is
  'The owner, or her manager if she lets her, makes a promotion that takes money off: p_promo as kitchen_promos tells one, '
  'its id made on the phone; the same id again is that one. Never edited. Answers kitchen_promos. 42501, TD013, 22023, '
  'TD024 orders are off, TD029 twenty running. 0127.';
comment on function public.end_promo(uuid, uuid, uuid) is
  'The owner, or her manager if she lets her, ends a promotion; the orders that had it keep it. Answers kitchen_promos. 42501. 0127.';
revoke all on function public.kitchen_promos(uuid)               from public, anon;
revoke all on function public.save_promo(uuid, jsonb, uuid)      from public, anon;
revoke all on function public.end_promo(uuid, uuid, uuid)        from public, anon;
grant execute on function public.kitchen_promos(uuid)               to authenticated;
grant execute on function public.save_promo(uuid, jsonb, uuid)      to authenticated;
grant execute on function public.end_promo(uuid, uuid, uuid)        to authenticated;


-- ----------------------------------------------------------------------------
-- 5. What an app keeps
-- ----------------------------------------------------------------------------
create table servicio.app_commission (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  app          text not null,
  percent      numeric(4,1) not null,
  changed_at   timestamptz not null default now(),
  by_user      uuid not null,

  primary key (workspace_id, app),
  constraint app_commission_app check (app in ('uber_eats', 'rappi', 'didi')),
  constraint app_commission_percent check (percent between 0 and 100)
);
comment on table servicio.app_commission is
  'What a delivery''s app keeps of each order, as the kitchen says it: no row, not said. 0127.';
revoke all on servicio.app_commission from public, anon, authenticated;

alter table servicio.kitchen_order add column app_percent numeric(4,1);
alter table servicio.kitchen_order add column app_fee numeric(12,2);
alter table servicio.kitchen_order add constraint kitchen_order_app_fee
  check ((app_percent is null and app_fee is null) or channel in ('uber_eats', 'rappi', 'didi'));
comment on column servicio.kitchen_order.app_percent is
  'What its app kept of each order when this one was taken; null, she had not said. 0127.';
comment on column servicio.kitchen_order.app_fee is
  'What the app kept of this one, when she corrected it. 0127.';

create function servicio.order_app_percent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.app_percent := (select c.percent from servicio.app_commission c where c.workspace_id = new.workspace_id and c.app = new.channel);
  return new;
end;
$$;
comment on function servicio.order_app_percent() is
  'Copies to an order what its app keeps now. Granted to nobody. 0127.';
revoke all on function servicio.order_app_percent() from public, anon, authenticated;
create trigger kitchen_order_app_percent before insert on servicio.kitchen_order
  for each row execute function servicio.order_app_percent();

create function public.app_fees(p_workspace_id uuid, p_from date, p_to date, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not servicio.may_run(p_workspace_id, p_turn, 'numeros') then
    raise exception 'app_fees: whoever may see the numbers' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 31 then
    raise exception 'app_fees: from a day to another, a month at most' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'percents', (select coalesce(jsonb_object_agg(c.app, c.percent::text), '{}'::jsonb) from servicio.app_commission c where c.workspace_id = p_workspace_id),
    'orders', (select coalesce(jsonb_agg(jsonb_build_object(
                        'id', x.id, 'app', x.channel, 'folio', x.folio, 'label', x.label, 'day', x.day, 'total', x.total::text,
                        -- Null: she had not said what that app keeps.
                        'fee', coalesce(x.app_fee, round(x.total * x.app_percent / 100, 2))::numeric(12,2)::text,
                        'corrected', x.app_fee is not null)
                      order by x.taken_at desc, x.id), '[]'::jsonb)
                 from (select o.*, servicio.order_total(o) as total from servicio.kitchen_order o
                        where o.workspace_id = p_workspace_id and o.day between p_from and p_to and o.cancelled_at is null
                          and o.channel in ('uber_eats', 'rappi', 'didi') and o.location_id in (select public.my_locations())) x));
end;
$$;

create function public.set_app_commission(p_workspace_id uuid, p_app text, p_percent numeric, p_turn uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not servicio.may_run(p_workspace_id, p_turn, 'numeros') then
    raise exception 'set_app_commission: whoever may see the numbers' using errcode = '42501';
  end if;
  if p_app is null or p_app not in ('uber_eats', 'rappi', 'didi') or p_percent < 0 or p_percent > 100 or p_percent <> round(p_percent, 1) then
    raise exception 'set_app_commission: an app, and 0 to 100 with one decimal' using errcode = '22023';
  end if;
  if p_percent is null then
    delete from servicio.app_commission c where c.workspace_id = p_workspace_id and c.app = p_app;
  else
    insert into servicio.app_commission as c (workspace_id, app, percent, by_user) values (p_workspace_id, p_app, p_percent, auth.uid())
    on conflict (workspace_id, app) do update set percent = excluded.percent, changed_at = now(), by_user = excluded.by_user;
  end if;
end;
$$;

create function public.correct_app_fee(p_workspace_id uuid, p_order_id uuid, p_fee numeric, p_turn uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not servicio.may_run(p_workspace_id, p_turn, 'numeros') then
    raise exception 'correct_app_fee: whoever may see the numbers' using errcode = '42501';
  end if;
  if p_fee < 0 or p_fee > 99999.99 or p_fee <> round(p_fee, 2) then
    raise exception 'correct_app_fee: an amount' using errcode = '22023';
  end if;
  update servicio.kitchen_order o set app_fee = p_fee
   where o.workspace_id = p_workspace_id and o.id = p_order_id and o.location_id in (select public.my_locations())
     and o.channel in ('uber_eats', 'rappi', 'didi');
  if not found then
    raise exception 'correct_app_fee: not an app''s order at one of your kitchens' using errcode = '42501';
  end if;
end;
$$;

comment on function public.app_fees(uuid, date, date, uuid) is
  'Whoever may see the numbers: {percents: {app: what it keeps}, orders: [{id, app, folio, label, day, total, fee (null, not '
  'said), corrected}]}, an estimate, between two days, a month at most. 42501, 22023. 0127.';
comment on function public.set_app_commission(uuid, text, numeric, uuid) is
  'Whoever may see the numbers says what an app keeps of each order, or null: not said. The orders already taken keep what they had. 42501, 22023. 0127.';
comment on function public.correct_app_fee(uuid, uuid, numeric, uuid) is
  'Whoever may see the numbers corrects what an app kept of one order; null, the estimate again. 42501, 22023. 0127.';
revoke all on function public.app_fees(uuid, date, date, uuid)                from public, anon;
revoke all on function public.set_app_commission(uuid, text, numeric, uuid)   from public, anon;
revoke all on function public.correct_app_fee(uuid, uuid, numeric, uuid)      from public, anon;
grant execute on function public.app_fees(uuid, date, date, uuid)                to authenticated;
grant execute on function public.set_app_commission(uuid, text, numeric, uuid)   to authenticated;
grant execute on function public.correct_app_fee(uuid, uuid, numeric, uuid)      to authenticated;
