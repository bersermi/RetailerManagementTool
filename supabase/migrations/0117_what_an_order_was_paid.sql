-- ============================================================================
-- 0117 — what an order was paid: how much, with what, the tip, a discount, money back
-- ============================================================================
-- The card is `E2-8` of delivery 2 (orders and payment) of Wera Cocina. Off with the
-- orders themselves (`pedidos`, `0114`): with none taken there is none to charge.
--
-- WHAT IS HERE:
--   1. `servicio.kitchen_payment` and `servicio.kitchen_order_discount`, and their wall.
--   2. What an order answers, with its discounts, its payments and what is still owed.
--   3. `pay_order` — one payment or several at once, each with its method.
--   4. `refund_payment` — money given back, naming the payment it returns.
--   5. `discount_order` — an amount off, with its reason; and taking it back.
--
-- ⚠️ THIS KEEPS AMOUNTS, AND NEVER an account, a card number, a proof of transfer, nor a
-- claim that a transfer arrived. A reason holding a number as long as a card's is refused.
--
-- ⚠️ A PAYMENT IS NEVER EDITED NOR DELETED, by any role: a trigger refuses both. A mistake is
-- a second row that gives the money back.
--
-- ⚠️ MONEY THAT CHANGED HANDS IS NEVER REFUSED. Two phones may charge one order, or one
-- cancelled meanwhile; both payments are kept, and `due` says what is to be given back.
--
-- ⚠️ `due` IS THE ONE ANSWER to whether an order is paid: its total less what was paid and
-- not returned. 0.00 paid; above, still owed; below, to be given back. Never stored.
--
-- ⚠️ THE TIP IS APART: it is in no total, and does not pay for food. The change is not
-- kept: it is what was handed over, less the amount, less the tip.
--
-- NOT HERE: an apartado's payment (it goes with the one list of orders and apartados), a
-- till and its count, who may discount or refund when people have levels.
--
-- THE REFUSALS, beside `0114`'s:
--   TD037  giving back more than is left of that payment: `details` is what is left
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): none reads an order yet.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. The tables
-- ----------------------------------------------------------------------------
create table servicio.kitchen_payment (
  workspace_id uuid not null,
  id           uuid not null,
  order_id     uuid not null,
  kind         text not null,
  method       text not null,
  amount       numeric(12,2) not null,
  tip          numeric(12,2) not null default 0,
  tendered     numeric(12,2),
  refund_of    uuid,
  reason       text,
  day          date not null,
  taken_at     timestamptz not null,
  created_at   timestamptz not null default now(),
  by_user      uuid not null,
  by_person    uuid,

  primary key (workspace_id, id),
  foreign key (workspace_id, order_id) references servicio.kitchen_order (workspace_id, id) on delete cascade,
  foreign key (workspace_id, refund_of) references servicio.kitchen_payment (workspace_id, id) on delete cascade,
  constraint kitchen_payment_kind check (kind in ('pago', 'devolucion')),
  constraint kitchen_payment_method check (method in ('efectivo', 'tarjeta', 'transferencia', 'plataforma')),
  constraint kitchen_payment_amounts check (amount >= 0 and tip >= 0 and amount + tip > 0),
  constraint kitchen_payment_tendered check
    (tendered is null or (kind = 'pago' and method = 'efectivo' and tendered >= amount + tip)),
  constraint kitchen_payment_refund check
    ((kind = 'devolucion') = (refund_of is not null) and (kind = 'devolucion') = (reason is not null)),
  constraint kitchen_payment_reason check
    (char_length(reason) between 1 and 200 and regexp_replace(reason, '[^0-9[:alpha:]]', '', 'g') !~ '[0-9]{13}')
);
create index kitchen_payment_order on servicio.kitchen_payment (workspace_id, order_id);
create index kitchen_payment_refund_of on servicio.kitchen_payment (workspace_id, refund_of) where refund_of is not null;
create index kitchen_payment_day on servicio.kitchen_payment (workspace_id, day);

create table servicio.kitchen_order_discount (
  workspace_id        uuid not null,
  id                  uuid not null,
  order_id            uuid not null,
  amount              numeric(12,2) not null,
  reason              text not null,
  given_at            timestamptz not null,
  created_at          timestamptz not null default now(),
  by_user             uuid not null,
  by_person           uuid,
  cancelled_at        timestamptz,
  cancelled_by        uuid,
  cancelled_by_person uuid,

  primary key (workspace_id, id),
  foreign key (workspace_id, order_id) references servicio.kitchen_order (workspace_id, id) on delete cascade,
  constraint kitchen_order_discount_amount check (amount > 0),
  constraint kitchen_order_discount_reason check
    (char_length(reason) between 1 and 200 and regexp_replace(reason, '[^0-9[:alpha:]]', '', 'g') !~ '[0-9]{13}'),
  constraint kitchen_order_discount_cancelled check ((cancelled_at is null) = (cancelled_by is null))
);
create index kitchen_order_discount_order on servicio.kitchen_order_discount (workspace_id, order_id);

comment on table servicio.kitchen_payment is
  'What was charged for an order, or given back (kind devolucion, naming the payment in refund_of, with '
  'its reason): the method, the amount, the tip apart, and for cash what was handed over. Never edited '
  'nor deleted. ⚠️ Never an account, a card number nor a proof of transfer. 0117.';
comment on column servicio.kitchen_payment.day is
  'The day it was charged in its place''s zone, which may be later than the order''s. 0117.';
comment on table servicio.kitchen_order_discount is
  'An amount off an order, with its reason. Taken back it is cancelled, not deleted. 0117.';

revoke all on servicio.kitchen_payment        from public, anon, authenticated;
revoke all on servicio.kitchen_order_discount from public, anon, authenticated;

create trigger kitchen_order_discount_kept before delete on servicio.kitchen_order_discount
  for each row execute function servicio.order_is_kept();
create trigger kitchen_payment_kept before delete on servicio.kitchen_payment
  for each row execute function servicio.order_is_kept();
create function servicio.order_payment_is_not_edited()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'a payment is given back, never edited' using errcode = '42501';
end;
$$;
comment on function servicio.order_payment_is_not_edited() is
  'Refuses any change to a payment, for every role. Granted to nobody. 0117.';
revoke all on function servicio.order_payment_is_not_edited() from public, anon, authenticated;
create trigger kitchen_payment_not_edited before update on servicio.kitchen_payment
  for each row execute function servicio.order_payment_is_not_edited();


-- ----------------------------------------------------------------------------
-- 2. What an order answers: `0116`'s, with its money
-- ----------------------------------------------------------------------------
create function servicio.order_who(p_workspace_id uuid, p_user uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select m.display_name from public.workspace_member m
   where m.workspace_id = p_workspace_id and m.user_id = p_user limit 1
$$;

create function servicio.order_subtotal(p_order servicio.kitchen_order)
returns numeric
language sql
stable
set search_path = ''
as $$
  select case when p_order.cancelled_at is not null then 0 else
           (select coalesce(sum(servicio.order_line_total(l)), 0) from servicio.kitchen_order_line l
             where l.workspace_id = p_order.workspace_id and l.order_id = p_order.id and l.cancelled_at is null)
         end::numeric(12,2)
$$;

-- ⚠️ THE ONE ANSWER TO WHAT IS OWED, never under zero: a line cancelled after a discount
-- may leave the discount above what is left.
create or replace function servicio.order_total(p_order servicio.kitchen_order)
returns numeric
language sql
stable
set search_path = ''
as $$
  select greatest(0, servicio.order_subtotal(p_order) - coalesce((
           select sum(d.amount) from servicio.kitchen_order_discount d
            where d.workspace_id = p_order.workspace_id and d.order_id = p_order.id and d.cancelled_at is null), 0)
         )::numeric(12,2)
$$;

create function servicio.order_paid(p_order servicio.kitchen_order)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(case when y.kind = 'devolucion' then - y.amount else y.amount end), 0)::numeric(12,2)
    from servicio.kitchen_payment y
   where y.workspace_id = p_order.workspace_id and y.order_id = p_order.id
$$;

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
    'taken_by', (select m.display_name from public.workspace_member m
                  where m.workspace_id = p_order.workspace_id and m.user_id = p_order.by_user limit 1),
    'cancelled_at', p_order.cancelled_at, 'cancel_reason', p_order.cancel_reason,
    'cancelled_by', (select m.display_name from public.workspace_member m
                      where m.workspace_id = p_order.workspace_id and m.user_id = p_order.cancelled_by limit 1),
    'subtotal', servicio.order_subtotal(p_order)::text,
    'total', servicio.order_total(p_order)::text,
    'paid', servicio.order_paid(p_order)::text,
    'due', (servicio.order_total(p_order) - servicio.order_paid(p_order))::numeric(12,2)::text,
    'discounts', (select coalesce(jsonb_agg(jsonb_build_object(
                           'id', d.id, 'amount', d.amount::text, 'reason', d.reason, 'at', d.given_at,
                           'by', servicio.order_who(d.workspace_id, d.by_user),
                           'cancelled_at', d.cancelled_at, 'cancelled_by', servicio.order_who(d.workspace_id, d.cancelled_by))
                         order by d.given_at, d.created_at, d.id), '[]'::jsonb)
                    from servicio.kitchen_order_discount d
                   where d.workspace_id = p_order.workspace_id and d.order_id = p_order.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                          'id', y.id, 'kind', y.kind, 'method', y.method, 'amount', y.amount::text, 'tip', y.tip::text,
                          'tendered', y.tendered::text, 'change', (y.tendered - y.amount - y.tip)::text,
                          'refund_of', y.refund_of, 'reason', y.reason, 'day', y.day, 'at', y.taken_at,
                          'by', servicio.order_who(y.workspace_id, y.by_user))
                        order by y.taken_at, y.created_at, y.kind desc, y.id), '[]'::jsonb)
                   from servicio.kitchen_payment y
                  where y.workspace_id = p_order.workspace_id and y.order_id = p_order.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', l.id, 'dish_id', l.dish_id, 'size_id', l.size_id, 'name', l.name, 'size', l.size_name,
                       'price', l.unit_price::text, 'quantity', l.quantity, 'note', l.note,
                       'total', servicio.order_line_total(l)::text,
                       'round', l.round, 'added_at', l.added_at,
                       'added_by', (select m.display_name from public.workspace_member m
                                     where m.workspace_id = l.workspace_id and m.user_id = l.by_user limit 1),
                       'cancelled_at', l.cancelled_at, 'cancel_reason', l.cancel_reason, 'replaced_by', l.replaced_by,
                       'cancelled_by', (select m.display_name from public.workspace_member m
                                         where m.workspace_id = l.workspace_id and m.user_id = l.cancelled_by limit 1),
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

comment on function servicio.order_who(uuid, uuid) is
  'The name of who did something, from her login. Granted to nobody. 0117.';
comment on function servicio.order_subtotal(servicio.kitchen_order) is
  'What an order''s lines come to, those cancelled apart; 0 when it is. Granted to nobody. 0117.';
comment on function servicio.order_total(servicio.kitchen_order) is
  'What an order comes to: its lines less its discounts, never under 0. Granted to nobody. 0116, 0117.';
comment on function servicio.order_paid(servicio.kitchen_order) is
  'What was paid of an order and not given back, tips apart. Granted to nobody. 0117.';
revoke all on function servicio.order_who(uuid, uuid)                    from public, anon, authenticated;
revoke all on function servicio.order_subtotal(servicio.kitchen_order)   from public, anon, authenticated;
revoke all on function servicio.order_paid(servicio.kitchen_order)       from public, anon, authenticated;

-- The order to be charged, held while it is; and the reason for money moved.
create function servicio.order_mine(p_workspace_id uuid, p_order_id uuid)
returns servicio.kitchen_order
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o servicio.kitchen_order%rowtype;
begin
  if auth.uid() is null then
    raise exception 'an order requires an authenticated caller' using errcode = '42501';
  end if;
  select o.* into v_o from servicio.kitchen_order o
   where o.workspace_id = p_workspace_id and o.id = p_order_id
     and o.workspace_id in (select public.my_workspaces())
     and o.location_id  in (select public.my_locations())
   for update;
  if not found then
    raise exception 'that order is not at one of your kitchens' using errcode = '42501';
  end if;
  return v_o;
end;
$$;

create function servicio.order_reason(p_from jsonb)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_reason text := servicio.menu_words(p_from, 'reason', 200, true);
begin
  if regexp_replace(v_reason, '[^0-9[:alpha:]]', '', 'g') ~ '[0-9]{13}' then
    raise exception 'a reason holds no card nor account number' using errcode = '22023';
  end if;
  return v_reason;
end;
$$;
comment on function servicio.order_mine(uuid, uuid) is
  'An order at one of the caller''s places, held until the end; 42501 otherwise. Granted to nobody. 0117.';
comment on function servicio.order_reason(jsonb) is
  'Reads why money was moved, refusing a number as long as a card''s. Granted to nobody. 0117.';
revoke all on function servicio.order_mine(uuid, uuid)   from public, anon, authenticated;
revoke all on function servicio.order_reason(jsonb)      from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 3. Charging one
-- ----------------------------------------------------------------------------
create function public.pay_order(p_workspace_id uuid, p_order_id uuid, p_payments jsonb, p_at timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o    servicio.kitchen_order%rowtype := servicio.order_mine(p_workspace_id, p_order_id);
  v_at   timestamptz := greatest(least(coalesce(p_at, now()), now()), v_o.taken_at);
  v_day  date;
  v_one  jsonb;
  v_y    servicio.kitchen_payment%rowtype;
  v_old  servicio.kitchen_payment%rowtype;
begin
  if jsonb_typeof(p_payments) is distinct from 'array' or jsonb_array_length(p_payments) not between 1 and 20 then
    raise exception 'pay_order: a list of one to twenty payments' using errcode = '22023';
  end if;
  select (v_at at time zone l.timezone)::date into v_day from public.location l where l.id = v_o.location_id;

  for v_one in select e from jsonb_array_elements(p_payments) e loop
    perform servicio.menu_keys(v_one, 'a payment', array['id', 'method', 'amount', 'tip', 'tendered']);
    v_y          := null;
    v_y.id       := servicio.menu_id(v_one -> 'id', 'a payment');
    v_y.method   := servicio.menu_words(v_one, 'method', 20, true);
    v_y.amount   := servicio.menu_money(v_one, 'amount', 0);
    v_y.tip      := coalesce(servicio.menu_money(v_one, 'tip', 0), 0);
    v_y.tendered := servicio.menu_money(v_one, 'tendered', 0);
    if v_y.method not in ('efectivo', 'tarjeta', 'transferencia', 'plataforma') then
      raise exception 'pay_order: % is not a way to pay', v_y.method using errcode = '22023';
    end if;
    if v_y.amount is null or v_y.amount + v_y.tip = 0 then
      raise exception 'pay_order: a payment needs its amount' using errcode = '22023';
    end if;
    if v_y.tendered is not null and (v_y.method <> 'efectivo' or v_y.tendered < v_y.amount + v_y.tip) then
      raise exception 'pay_order: what was handed over is for cash, and covers it' using errcode = '22023';
    end if;

    -- ⚠️ A SEND REPEATED after a lost reply charges nothing again. The same id saying
    -- another thing is another payment, and saying nothing would lose it.
    select y.* into v_old from servicio.kitchen_payment y where y.workspace_id = v_o.workspace_id and y.id = v_y.id;
    if found then
      if (v_old.order_id, v_old.kind, v_old.method, v_old.amount, v_old.tip, v_old.tendered)
         is distinct from (v_o.id, 'pago'::text, v_y.method, v_y.amount, v_y.tip, v_y.tendered) then
        raise exception 'pay_order: another payment has that id' using errcode = '22023';
      end if;
      continue;
    end if;
    insert into servicio.kitchen_payment (workspace_id, id, order_id, kind, method, amount, tip, tendered, day, taken_at, by_user)
    values (v_o.workspace_id, v_y.id, v_o.id, 'pago', v_y.method, v_y.amount, v_y.tip, v_y.tendered, v_day, v_at, auth.uid());
  end loop;
  return servicio.order_answer(v_o);
end;
$$;

comment on function public.pay_order(uuid, uuid, jsonb, timestamptz) is
  'Any member who works at its place charges an order: p_payments is [{id, method (efectivo, tarjeta, '
  'transferencia, plataforma), amount, tip, tendered (cash alone)}], one to twenty, all or nothing; p_at is '
  'when. Never refused for being more than is owed, nor on a cancelled order: due says what to give '
  'back. The same ids again charge nothing. Answers the order as take_order does. 42501 when it is '
  'not at one of her kitchens, 22023. 0117.';


-- ----------------------------------------------------------------------------
-- 4. Giving it back
-- ----------------------------------------------------------------------------
create function public.refund_payment(p_workspace_id uuid, p_payment_id uuid, p_refund jsonb)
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
begin
  select y.* into v_pay from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.id = p_payment_id;
  -- No such payment and not hers are one answer.
  v_o := servicio.order_mine(p_workspace_id, v_pay.order_id);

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

  select y.* into v_old from servicio.kitchen_payment y where y.workspace_id = v_o.workspace_id and y.id = v_id;
  if found then
    if (v_old.refund_of, v_old.method, v_old.amount, v_old.tip) is distinct from (v_pay.id, v_method, v_amount, v_tip) then
      raise exception 'refund_payment: another payment has that id' using errcode = '22023';
    end if;
    return servicio.order_answer(v_o);
  end if;

  select v_pay.amount - coalesce(sum(y.amount), 0), v_pay.tip - coalesce(sum(y.tip), 0) into v_left, v_tips
    from servicio.kitchen_payment y where y.workspace_id = v_o.workspace_id and y.refund_of = v_pay.id;
  if v_amount > v_left or v_tip > v_tips then
    raise exception 'refund_payment: more than is left of that payment' using errcode = 'TD037',
      detail = v_left::text || ' ' || v_tips::text;
  end if;
  v_at := greatest(least(coalesce(servicio.order_moment(p_refund, 'at'), now()), now()), v_pay.taken_at);
  insert into servicio.kitchen_payment (workspace_id, id, order_id, kind, method, amount, tip, refund_of, reason, day, taken_at, by_user)
  select v_o.workspace_id, v_id, v_o.id, 'devolucion', v_method, v_amount, v_tip, v_pay.id, v_reason,
         (v_at at time zone l.timezone)::date, v_at, auth.uid()
    from public.location l where l.id = v_o.location_id;
  return servicio.order_answer(v_o);
end;
$$;

comment on function public.refund_payment(uuid, uuid, jsonb) is
  'Any member who works at its place gives back a payment, whole or in part: p_refund is {id, amount, tip, '
  'method (the payment''s by default), reason, at}. The same id again gives back nothing more. Answers the '
  'order as take_order does. 42501 when it is not at one of her kitchens, 22023, TD037 more than is '
  'left of that payment (details: the amount left, the tip left). 0117.';


-- ----------------------------------------------------------------------------
-- 5. A discount
-- ----------------------------------------------------------------------------
create function public.discount_order(p_workspace_id uuid, p_order_id uuid, p_discount jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o      servicio.kitchen_order%rowtype := servicio.order_mine(p_workspace_id, p_order_id);
  v_old    servicio.kitchen_order_discount%rowtype;
  v_id     uuid;
  v_amount numeric;
  v_at     timestamptz;
begin
  perform servicio.menu_keys(p_discount, 'a discount', array['id', 'amount', 'reason', 'cancel', 'at']);
  v_id := servicio.menu_id(p_discount -> 'id', 'a discount');
  v_at := greatest(least(coalesce(servicio.order_moment(p_discount, 'at'), now()), now()), v_o.taken_at);
  if coalesce(jsonb_typeof(p_discount -> 'cancel'), 'null') not in ('boolean', 'null') then
    raise exception 'discount_order: cancel is yes or no' using errcode = '22023';
  end if;
  select d.* into v_old from servicio.kitchen_order_discount d where d.workspace_id = v_o.workspace_id and d.id = v_id;
  if found and v_old.order_id <> v_o.id then
    raise exception 'discount_order: another order has that discount' using errcode = '22023';
  end if;

  if coalesce((p_discount ->> 'cancel')::boolean, false) then
    if v_old.id is null then
      raise exception 'discount_order: that discount is not in the order' using errcode = '22023';
    end if;
    update servicio.kitchen_order_discount d set cancelled_at = greatest(v_at, d.given_at), cancelled_by = auth.uid()
     where d.workspace_id = v_o.workspace_id and d.id = v_id and d.cancelled_at is null;
    return servicio.order_answer(v_o);
  end if;

  v_amount := servicio.menu_money(p_discount, 'amount', 0.01);
  if v_amount is null then
    raise exception 'discount_order: a discount needs its amount' using errcode = '22023';
  end if;
  if v_old.id is not null then
    -- ⚠️ A send repeated neither discounts twice nor revives one taken back.
    if v_old.amount <> v_amount then
      raise exception 'discount_order: another discount has that id' using errcode = '22023';
    end if;
    return servicio.order_answer(v_o);
  end if;
  if v_o.cancelled_at is not null then
    raise exception 'discount_order: that order is cancelled' using errcode = 'TD036';
  end if;
  insert into servicio.kitchen_order_discount (workspace_id, id, order_id, amount, reason, given_at, by_user)
  values (v_o.workspace_id, v_id, v_o.id, v_amount, servicio.order_reason(p_discount), v_at, auth.uid());
  return servicio.order_answer(v_o);
end;
$$;

comment on function public.discount_order(uuid, uuid, jsonb) is
  'Any member who works at its place takes an amount off an order: p_discount is {id, amount, reason, at}, or '
  '{id, cancel: true} to take the discount back. The total never goes under 0. The same id again '
  'changes nothing. Answers the order as take_order does. 42501 when it is not at one of her '
  'kitchens, 22023, TD036 it is cancelled. 0117.';

revoke all on function public.pay_order(uuid, uuid, jsonb, timestamptz)   from public, anon;
revoke all on function public.refund_payment(uuid, uuid, jsonb)           from public, anon;
revoke all on function public.discount_order(uuid, uuid, jsonb)           from public, anon;
grant execute on function public.pay_order(uuid, uuid, jsonb, timestamptz)   to authenticated;
grant execute on function public.refund_payment(uuid, uuid, jsonb)           to authenticated;
grant execute on function public.discount_order(uuid, uuid, jsonb)           to authenticated;
