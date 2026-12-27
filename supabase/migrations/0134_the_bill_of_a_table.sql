-- ============================================================================
-- 0134 — the bill of a table: its orders, what it owes, and who paid what
-- ============================================================================
-- The second card of `E5-1` of delivery 5 (the dining room) of Wera Cocina. Off with the tables
-- (`mesas`, `0133`): with nobody seated nothing here is said nor asked.
--
-- WHAT IS HERE:
--   1. `kitchen_order.sitting_id`: the sitting an order hangs from. `take_order` takes it, and
--      the first order of a table seats its people; `seat_order` puts it at another, or at none.
--   2. `servicio.kitchen_payment_line`: which dishes a payment says it covers.
--   3. What an order answers, with both; what a sitting owes; `kitchen_sitting`, one whole.
--
-- ⚠️ THERE IS NO BILL BESIDE THE ORDERS. A table with separate bills has several orders; two
-- joined have each one's. One person who pays several is one `pay_order` for each, and each is
-- given back on its own: so separating two tables moves no money.
--
-- ⚠️ AN ORDER IS NEVER REFUSED FOR ITS TABLE. With a sitting not known yet it is kept and waits
-- for it; of a table that is not there, it is kept with none. One that arrives for a sitting
-- already freed is kept on it, reopens nothing, and is among what is still owed (`0118`).
--
-- ⚠️ WHAT A PAYMENT COVERS IS A NOTE, NEVER A CHECK: the amount is the truth. Two phones may
-- cover one dish, and both are kept. A dish changed for another keeps what was covered of it, and
-- a payment given back whole covers nothing. What is left to pay is `due`, never a sum of dishes:
-- so who pays last pays the last centavo.
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): the two functions re-made keep their
-- signatures and every key they answered, and what is new in what they take is optional.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. What is kept
-- ----------------------------------------------------------------------------
-- Not a reference: an order taken with no signal may arrive before the sitting it hangs from.
alter table servicio.kitchen_order
  add column sitting_id    uuid,
  add column sitting_tap_at timestamptz;
create index kitchen_order_sitting on servicio.kitchen_order (workspace_id, sitting_id) where sitting_id is not null;

create table servicio.kitchen_payment_line (
  workspace_id uuid not null,
  payment_id   uuid not null,
  line_id      uuid not null,
  quantity     integer not null,

  primary key (workspace_id, payment_id, line_id),
  foreign key (workspace_id, payment_id) references servicio.kitchen_payment (workspace_id, id) on delete cascade,
  foreign key (workspace_id, line_id) references servicio.kitchen_order_line (workspace_id, id) on delete cascade,
  constraint kitchen_payment_line_quantity check (quantity between 1 and 999)
);
create index kitchen_payment_line_line on servicio.kitchen_payment_line (workspace_id, line_id);
comment on table servicio.kitchen_payment_line is
  'Which dishes a payment says it covers: a note, never a check. Written with the payment, never edited nor deleted. 0134.';
revoke all on servicio.kitchen_payment_line from public, anon, authenticated;

create function servicio.payment_line_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.workspace w where w.id = old.workspace_id) then
    return old;
  end if;
  raise exception 'what a payment covered stays written' using errcode = '42501';
end;
$$;
comment on function servicio.payment_line_is_kept() is 'What a payment covered is not edited nor deleted. Granted to nobody. 0134.';
revoke all on function servicio.payment_line_is_kept() from public, anon, authenticated;
create trigger kitchen_payment_line_kept before update or delete on servicio.kitchen_payment_line for each row execute function servicio.payment_line_is_kept();

-- How many of a line are paid for, as the payments say; with what was covered of those it took
-- the place of.
create function servicio.line_covered(p_workspace_id uuid, p_line_id uuid, p_quantity integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with recursive was (id) as (
    select p_line_id
    union
    select l.id from was w join servicio.kitchen_order_line l on l.workspace_id = p_workspace_id and l.replaced_by = w.id
  )
  select least(p_quantity, coalesce(sum(c.quantity), 0))::integer
    from was w
    join servicio.kitchen_payment_line c on c.workspace_id = p_workspace_id and c.line_id = w.id
    join servicio.kitchen_payment y on y.workspace_id = c.workspace_id and y.id = c.payment_id
   where y.amount + y.tip > coalesce((select sum(r.amount + r.tip) from servicio.kitchen_payment r
                                       where r.workspace_id = y.workspace_id and r.refund_of = y.id), 0)
$$;
comment on function servicio.line_covered(uuid, uuid, integer) is
  'How many of a line its payments say they cover, and those of the line it replaced. Granted to nobody. 0134.';
revoke all on function servicio.line_covered(uuid, uuid, integer) from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 2. What an order answers: `0120`'s, with its sitting and what is covered
-- ----------------------------------------------------------------------------
create or replace function servicio.order_answer(p_order servicio.kitchen_order)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_order.id, 'location_id', p_order.location_id, 'day', p_order.day, 'folio', p_order.folio,
    'sitting_id', p_order.sitting_id, 'channel', p_order.channel, 'eat', p_order.eat, 'label', p_order.label, 'note', p_order.note,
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
    'sitting_id', null, 'channel', 'wera', 'eat', r.eat, 'label', null, 'note', null,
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


-- ----------------------------------------------------------------------------
-- 3. The sitting an order hangs from
-- ----------------------------------------------------------------------------
-- What a call says of it, read: {id, table_id, opened_at}, or none.
create function servicio.seat_read(p_seat jsonb)
returns table (sitting_id uuid, table_id uuid, opened_at timestamptz)
language plpgsql
stable
set search_path = ''
as $$
begin
  if coalesce(jsonb_typeof(p_seat), 'null') = 'null' then
    return query select null::uuid, null::uuid, null::timestamptz;
    return;
  end if;
  perform servicio.menu_keys(p_seat, 'a sitting', array['id', 'table_id', 'opened_at']);
  return query select servicio.menu_id(p_seat -> 'id', 'a sitting'),
    case when coalesce(jsonb_typeof(p_seat -> 'table_id'), 'null') <> 'null' then servicio.menu_id(p_seat -> 'table_id', 'a table') end,
    servicio.order_moment(p_seat, 'opened_at');
end;
$$;

-- Hangs it, seating people at that table if nobody told us of them yet. ⚠️ It refuses nothing.
create function servicio.seat_at(p_order servicio.kitchen_order, p_seat jsonb, p_at timestamptz)
returns servicio.kitchen_order
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_to    record;
  v_s     servicio.sitting%rowtype;
  v_there servicio.sitting%rowtype;
begin
  select * into v_to from servicio.seat_read(p_seat);
  if v_to.sitting_id is not null then
    perform pg_advisory_xact_lock(hashtextextended('mesas:' || p_order.location_id::text, 0));
    select s.* into v_s from servicio.sitting s where s.workspace_id = p_order.workspace_id and s.id = v_to.sitting_id;
    if found and v_s.location_id <> p_order.location_id then
      v_to.sitting_id := null;
    elsif not found and coalesce((select w.is_on from servicio.feature_switch w where w.name = 'mesas'), false)
          and exists (select 1 from servicio.dining_table t join servicio.table_area a on a.workspace_id = t.workspace_id and a.id = t.area_id
                       where t.workspace_id = p_order.workspace_id and t.id = v_to.table_id and a.location_id = p_order.location_id) then
      v_there := servicio.sitting_at(p_order.workspace_id, p_order.location_id, array[v_to.table_id]);
      insert into servicio.sitting (workspace_id, id, location_id, tables, opened_at, joined_into, joined_alone, by_user)
      values (p_order.workspace_id, v_to.sitting_id, p_order.location_id, array[v_to.table_id], least(coalesce(v_to.opened_at, p_at), now()),
              v_there.id, v_there.id is not null, auth.uid());
    end if;
  end if;
  update servicio.kitchen_order o set sitting_id = v_to.sitting_id, sitting_tap_at = p_at
   where o.workspace_id = p_order.workspace_id and o.id = p_order.id
  returning * into p_order;
  return p_order;
end;
$$;
comment on function servicio.seat_read(jsonb) is 'The sitting a call names: {id, table_id, opened_at}. Granted to nobody. 0134.';
comment on function servicio.seat_at(servicio.kitchen_order, jsonb, timestamptz) is
  'Hangs an order from a sitting, seating people if it is the first told of them. Refuses nothing. Granted to nobody. 0134.';
revoke all on function servicio.seat_read(jsonb)                                          from public, anon, authenticated;
revoke all on function servicio.seat_at(servicio.kitchen_order, jsonb, timestamptz)       from public, anon, authenticated;

-- `0121`'s, which hangs a new one from its sitting.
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
  v_answer := servicio.take_order(p_workspace_id, case when jsonb_typeof(p_order) = 'object' then p_order - 'promo_id' - 'sitting' else p_order end);
  if v_new and coalesce(jsonb_typeof(p_order -> 'promo_id'), 'null') <> 'null' then
    v_answer := servicio.put_promo(p_workspace_id, (v_answer ->> 'id')::uuid, servicio.menu_id(p_order -> 'promo_id', 'its promotion'));
  end if;
  if v_new and coalesce(jsonb_typeof(p_order -> 'sitting'), 'null') <> 'null' then
    select o.* into v_o from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = (v_answer ->> 'id')::uuid;
    v_answer := servicio.order_answer(servicio.seat_at(v_o, p_order -> 'sitting', v_o.taken_at));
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
  'As 0127 left it, and the order may say its table: sitting {id, table_id, opened_at}, optional. What else it answers and '
  'refuses is on servicio.take_order. 0134.';

create function public.seat_order(p_workspace_id uuid, p_order_id uuid, p_seat jsonb, p_at timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o  servicio.kitchen_order%rowtype := servicio.order_mine(p_workspace_id, p_order_id);
  v_at timestamptz := greatest(least(coalesce(p_at, now()), now()), v_o.taken_at);
begin
  perform servicio.sign_as(p_turn);
  perform servicio.must(p_workspace_id, p_turn, 'pedir');
  perform servicio.seat_read(p_seat);
  -- The later tap stays.
  if v_o.sitting_tap_at is null or v_o.sitting_tap_at <= v_at then
    v_o := servicio.seat_at(v_o, p_seat, v_at);
  end if;
  return servicio.order_answer(v_o);
end;
$$;


-- ----------------------------------------------------------------------------
-- 4. What a payment covers: `0124`'s `pay_order`, which keeps it
-- ----------------------------------------------------------------------------
create or replace function public.pay_order(p_workspace_id uuid, p_order_id uuid, p_payments jsonb, p_at timestamptz default null, p_turn uuid default null, p_till uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new    text[];
  v_mark   boolean := false;
  v_answer jsonb;
  v_plain  jsonb := p_payments;
begin
  perform servicio.sign_as(p_turn);
  perform set_config('wera.till', coalesce(p_till::text, ''), true);
  if jsonb_typeof(p_payments) = 'array' then
    -- What each covers is read here: `servicio.pay_order` is told only of money.
    if exists (select 1 from jsonb_array_elements(p_payments) e where jsonb_typeof(e) = 'object' and coalesce(jsonb_typeof(e -> 'lines'), 'null') <> 'null'
                and case when jsonb_typeof(e -> 'lines') <> 'array' or jsonb_array_length(e -> 'lines') > 100 then true
                         else exists (select 1 from jsonb_array_elements(e -> 'lines') l
                                       where jsonb_typeof(l) <> 'object' or servicio.menu_id(l -> 'id', 'a line') is null
                                          or jsonb_typeof(l -> 'quantity') is distinct from 'number' or (l ->> 'quantity') !~ '^[1-9][0-9]{0,2}$') end) then
      raise exception 'pay_order: the lines it covers, each with how many' using errcode = '22023';
    end if;
    select jsonb_agg(case when jsonb_typeof(e) = 'object' then e - 'lines' else e end order by n) into v_plain
      from jsonb_array_elements(p_payments) with ordinality u (e, n);
    select array_agg(lower(e ->> 'id')) into v_new from jsonb_array_elements(p_payments) e
     where jsonb_typeof(e) = 'object' and not exists (select 1 from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.id::text = lower(e ->> 'id'));
  end if;
  if v_new is not null then
    -- Who delivers charges what is delivered.
    v_mark := servicio.sale_to_mark(p_workspace_id, p_turn, 'cobrar', p_at is not null,
      exists (select 1 from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = p_order_id and o.eat = 'domicilio'));
  end if;
  v_answer := servicio.pay_order(p_workspace_id, p_order_id, coalesce(v_plain, p_payments), p_at);
  -- Of the ones written now, and of this order: another's is no reason to lose the payment.
  insert into servicio.kitchen_payment_line (workspace_id, payment_id, line_id, quantity)
  select l.workspace_id, (e ->> 'id')::uuid, l.id, sum((c ->> 'quantity')::integer)
    from jsonb_array_elements(p_payments) e
   cross join lateral jsonb_array_elements(case when jsonb_typeof(e -> 'lines') = 'array' then e -> 'lines' else '[]'::jsonb end) c
    join servicio.kitchen_order_line l on l.workspace_id = p_workspace_id and l.order_id = p_order_id and l.id = (c ->> 'id')::uuid
   where lower(e ->> 'id') = any (v_new)
   group by 1, 2, 3;
  if found then
    select servicio.order_answer(o) into v_answer from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = p_order_id;
  end if;
  if v_mark then
    insert into servicio.against_post (workspace_id, what, target_id, order_id, by_user, by_turn, happened_at)
    select y.workspace_id, 'pago', y.id, y.order_id, auth.uid(), p_turn, y.taken_at
      from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.id::text = any (v_new)
    on conflict do nothing;
  end if;
  return v_answer;
end;
$$;
comment on function public.pay_order(uuid, uuid, jsonb, timestamptz, uuid, uuid) is
  'As 0124 left it, and each payment may say what it covers: lines [{id, quantity}], optional, a note. What else it answers '
  'and refuses is on servicio.pay_order. 0134.';


-- ----------------------------------------------------------------------------
-- 5. What a sitting owes
-- ----------------------------------------------------------------------------
-- `0133`'s, now that orders hang from it: with those joined to it by that moment and still there. What one
-- order is to be given back does not pay another's.
create or replace function servicio.sitting_owes(p_workspace_id uuid, p_sitting_id uuid, p_at timestamptz)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(greatest(servicio.order_total(o) - servicio.order_paid(o), 0)), 0)::numeric(12,2)
    from servicio.sitting s
    join servicio.kitchen_order o on o.workspace_id = s.workspace_id and o.sitting_id = s.id
   where s.workspace_id = p_workspace_id and (s.id = p_sitting_id or (s.joined_into = p_sitting_id and s.freed_at is null and s.opened_at <= p_at))
$$;

-- `0133`'s, with what its own orders come to: those joined to it say theirs.
create or replace function servicio.sitting_said(p_sitting servicio.sitting)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', p_sitting.id, 'location_id', p_sitting.location_id, 'tables', to_jsonb(p_sitting.tables), 'people', p_sitting.people,
           'opened_at', p_sitting.opened_at, 'by', servicio.signed(p_sitting.workspace_id, p_sitting.by_user, p_sitting.by_person),
           'joined_into', p_sitting.joined_into, 'joined_alone', p_sitting.joined_alone, 'freed_at', p_sitting.freed_at)
      || (select jsonb_build_object('orders', count(*) filter (where x.cancelled_at is null),
                   'total', coalesce(sum(x.total), 0)::numeric(12,2)::text, 'paid', coalesce(sum(x.paid), 0)::numeric(12,2)::text,
                   'due', coalesce(sum(greatest(x.total - x.paid, 0)), 0)::numeric(12,2)::text,
                   'to_return', coalesce(sum(greatest(x.paid - x.total, 0)), 0)::numeric(12,2)::text,
                   -- The last time they asked for something, and whether some of it is still being made.
                   'asked_at', max(x.asked_at), 'waiting', count(*) filter (where x.cancelled_at is null and x.delivered_at is null))
            from (select o.cancelled_at, o.delivered_at, servicio.order_total(o) as total, servicio.order_paid(o) as paid,
                         (select max(l.added_at) from servicio.kitchen_order_line l where l.workspace_id = o.workspace_id and l.order_id = o.id) as asked_at
                    from servicio.kitchen_order o where o.workspace_id = p_sitting.workspace_id and o.sitting_id = p_sitting.id) x)
$$;

-- `0121`'s: ⚠️ whoever may hand an order over may take that back, to the state it had and no other. A table freed by
-- mistake is put back by whoever freed it, and the kitchen goes on with what it was making.
create or replace function public.set_order_state(p_workspace_id uuid, p_order_id uuid, p_state text, p_at timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  -- Handing it over, or back to the list, is anybody's.
  if p_state in ('preparando', 'listo')
     and not exists (select 1 from servicio.kitchen_order o
                      where o.workspace_id = p_workspace_id and o.id = p_order_id and o.delivered_at is not null
                        and p_state = case when o.ready_at is not null then 'listo' when o.preparing_at is not null then 'preparando' end) then
    perform servicio.must(p_workspace_id, p_turn, 'comandas');
  end if;
  return servicio.set_order_state(p_workspace_id, p_order_id, p_state, p_at);
end;
$$;

create function public.kitchen_sitting(p_workspace_id uuid, p_sitting_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s   servicio.sitting%rowtype;
  v_ids uuid[];
begin
  select s.* into v_s from servicio.sitting s
   where auth.uid() is not null and s.workspace_id = p_workspace_id and s.id = p_sitting_id
     and s.workspace_id in (select public.my_workspaces()) and s.location_id in (select public.my_locations());
  if not found then
    raise exception 'kitchen_sitting: that sitting is not at one of your kitchens' using errcode = '42501';
  end if;
  -- Those joined to it: now, or when it was freed.
  select array_agg(s.id) into v_ids from servicio.sitting s
   where s.workspace_id = p_workspace_id and (s.id = v_s.id or (s.joined_into = v_s.id and s.freed_with is not distinct from v_s.freed_with));
  return jsonb_build_object(
    'sitting', servicio.sitting_said(v_s),
    'joined', (select coalesce(jsonb_agg(servicio.sitting_said(s) order by s.opened_at, s.id), '[]'::jsonb)
                 from servicio.sitting s where s.workspace_id = p_workspace_id and s.id = any (v_ids) and s.id <> v_s.id),
    'orders', (select coalesce(jsonb_agg(servicio.order_answer(o) order by o.taken_at, o.created_at, o.id), '[]'::jsonb)
                 from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.sitting_id = any (v_ids)),
    'done', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'sitting_id', e.sitting_id, 'kind', e.kind, 'tables', to_jsonb(e.tables), 'with', e.other_id,
                       'people', e.people, 'owed', e.owed::text, 'at', e.happened_at, 'by', servicio.signed(e.workspace_id, e.by_user, e.by_person),
                       'how', servicio.signed_how(e.workspace_id, e.by_user, e.by_turn)) order by e.happened_at, e.created_at, e.id), '[]'::jsonb)
               from servicio.sitting_event e where e.workspace_id = p_workspace_id and e.sitting_id = any (v_ids)));
end;
$$;

comment on function servicio.sitting_owes(uuid, uuid, timestamptz) is
  'What a sitting owes, with those joined to it by that moment and still there. Granted to nobody. 0133, 0134.';
comment on function servicio.sitting_said(servicio.sitting) is
  'A sitting as the app is told it: with orders, total, paid, due, to_return, asked_at and waiting of its own. Granted to nobody. 0133, 0134.';
comment on function public.set_order_state(uuid, uuid, text, timestamptz, uuid) is
  'Any member who works at its place says how far an order is: tomado, preparando, listo or entregado, the later tap winning. '
  'preparando and listo are the kitchen''s to say (TD040), but for taking back that it was handed over. What else it answers '
  'and refuses is on servicio.set_order_state. 0114, 0120, 0121, 0134.';
comment on function public.seat_order(uuid, uuid, jsonb, timestamptz, uuid) is
  'Puts an order at a table: p_seat is {id: the sitting, table_id, opened_at}, or null for none. The later tap stays. '
  'Answers the order. 42501, TD039, TD040, 22023. 0134.';
comment on function public.kitchen_sitting(uuid, uuid) is
  'Any member: one sitting whole, {sitting, joined: [those joined to it], orders: [of all of them, as kitchen_orders tells '
  'them], done: [{id, sitting_id, kind, tables, with, people, owed, at, by, how}]}. 42501. 0134.';
revoke all on function public.seat_order(uuid, uuid, jsonb, timestamptz, uuid) from public, anon;
revoke all on function public.kitchen_sitting(uuid, uuid)                      from public, anon;
grant execute on function public.seat_order(uuid, uuid, jsonb, timestamptz, uuid) to authenticated;
grant execute on function public.kitchen_sitting(uuid, uuid)                      to authenticated;
