-- ============================================================================
-- 0114 — a kitchen's orders: what was asked for, how far it is, and who took it
-- ============================================================================
-- The card is `E2-1` of delivery 2 (orders) of Wera Cocina.
--
-- ⚠️ BORN OFF: Wera's switch `pedidos` is written here, off. With this applied and the
-- switch off, no order is taken; one already taken is still read and moved.
--
-- WHAT IS HERE:
--   1. Three tables in `servicio`: an order, its lines, and what was chosen in each.
--   2. `take_order` — any member who works there takes one, whole.
--   3. `set_order_state` — tomado, preparando, listo, entregado, and back.
--   4. `kitchen_orders` — a day's orders, with those still open from before.
--   5. `pedidos` among what a kitchen chooses to use (`0081`), offered while the switch is on.
--
-- NOT HERE, each its own card: adding to an order, changing or cancelling it; payment,
-- tip and change; a person with a PIN; the phone and address of who asked.
--
-- ⚠️ AN ORDER COPIES THE NAMES AND THE PRICES. Its links to the menu (`dish_id`,
-- `size_id`, `option_id`) are for counting later; a dish taken off the menu leaves them
-- empty and the order as it was. A line may have no link: something not on the menu.
--
-- ⚠️ THE PRICE IS THE ONE THE PHONE SENT, which is the one the person was told: an order
-- made with no signal may arrive after her menu changed.
--
-- ⚠️ THE TOTAL IS ADDED UP, NEVER STORED, and the state is read from the moments. It
-- says nothing about whether the order was paid.
--
-- ⚠️ THE FOLIO, UNIQUE PER PLACE AND DAY. With signal the database gives the next number.
-- Without it the phone gives its own (`B12`: its letter, its count) and sends it: the
-- person already holds it. Should two phones have given the same one, the second is kept
-- as `B12-2`, never refused.
--
-- ⚠️ WHO SIGNS: `by_user` is a login's id, with no foreign key, as `0053` left every
-- signature. `by_person` is empty until a kitchen has people with a PIN; it is here from
-- the first order because a past one could never learn who took it.
--
-- THE REFUSALS (custom SQLSTATEs reach PostgREST as a 400):
--   42501  nobody signed in; not a member; not at a place where she works
--   TD013  a shop — only a kitchen takes orders
--   22023  not an order: `message` says what (the readers are `0113`'s, and say `save_dishes`)
--   TD024  taking one while Wera has orders switched off
--   TD035  something in it cannot be sold now: `details` is the line. Not asked of an
--          order that brings its folio, nor of one sent with `even_if_out`
--
-- ⚠️ THE DELETIONS: every row hangs off the kitchen with `on delete cascade` and blocks
-- nothing.
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): tables in a schema no client
-- reaches, functions added, and `0081`'s two re-made with their signatures and every key they
-- answered before.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. The tables
-- ----------------------------------------------------------------------------
-- ⚠️ THE KEY IS (workspace_id, id), as the menu's: the ids are made on the phone.
create table servicio.kitchen_order (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  location_id  uuid not null,
  day          date not null,
  folio        text not null,
  channel      text not null,
  eat          text not null,
  label        text,
  note         text,
  due_at       timestamptz,
  taken_at     timestamptz not null,
  created_at   timestamptz not null default now(),
  preparing_at timestamptz,
  ready_at     timestamptz,
  delivered_at timestamptz,
  state_tap_at timestamptz,
  by_user      uuid not null,
  by_person    uuid,

  primary key (workspace_id, id),
  foreign key (location_id, workspace_id) references public.location (id, workspace_id) on delete cascade,
  constraint kitchen_order_folio_once unique (workspace_id, location_id, day, folio),
  constraint kitchen_order_folio check (folio ~ '^([1-9][0-9]{0,5}|[A-Z]{1,2}[1-9][0-9]{0,3}(-[1-9][0-9]{0,3})?)$'),
  constraint kitchen_order_channel check (channel in
    ('mostrador', 'telefono', 'mesa', 'web', 'uber_eats', 'rappi', 'didi')),
  constraint kitchen_order_eat check (eat in ('aqui', 'llevar', 'domicilio')),
  constraint kitchen_order_label check (char_length(label) between 1 and 60),
  constraint kitchen_order_note check (char_length(note) between 1 and 200)
);
create index kitchen_order_open on servicio.kitchen_order (workspace_id) where delivered_at is null;
create index kitchen_order_location on servicio.kitchen_order (location_id);

create table servicio.kitchen_order_line (
  workspace_id uuid not null,
  id           uuid not null,
  order_id     uuid not null,
  position     integer not null,
  dish_id      uuid,
  size_id      uuid,
  name         text not null,
  size_name    text,
  unit_price   numeric(12,2) not null,
  quantity     integer not null,
  note         text,
  added_at     timestamptz not null,
  by_user      uuid not null,
  by_person    uuid,

  primary key (workspace_id, id),
  foreign key (workspace_id, order_id) references servicio.kitchen_order (workspace_id, id) on delete cascade,
  foreign key (workspace_id, dish_id) references servicio.menu_item (workspace_id, id)
    on delete set null (dish_id),
  foreign key (workspace_id, size_id) references servicio.menu_item_size (workspace_id, id)
    on delete set null (size_id),
  constraint kitchen_order_line_name check (char_length(name) between 1 and 80 and name ~ '\S'),
  constraint kitchen_order_line_size check (char_length(size_name) between 1 and 40),
  constraint kitchen_order_line_price check (unit_price between 0 and 99999.99),
  constraint kitchen_order_line_quantity check (quantity between 1 and 999),
  constraint kitchen_order_line_note check (char_length(note) between 1 and 200)
);
create index kitchen_order_line_order on servicio.kitchen_order_line (workspace_id, order_id);
create index kitchen_order_line_dish on servicio.kitchen_order_line (workspace_id, dish_id) where dish_id is not null;
create index kitchen_order_line_size_id on servicio.kitchen_order_line (workspace_id, size_id) where size_id is not null;

-- ⚠️ THE SAME OPTION MAY BE THERE TWICE (two guisados, both mole), so its place is the key.
create table servicio.kitchen_order_choice (
  workspace_id uuid not null,
  line_id      uuid not null,
  position     integer not null,
  option_id    uuid,
  group_name   text not null,
  name         text not null,
  extra_price  numeric(12,2) not null default 0,

  primary key (workspace_id, line_id, position),
  foreign key (workspace_id, line_id) references servicio.kitchen_order_line (workspace_id, id) on delete cascade,
  foreign key (workspace_id, option_id) references servicio.menu_option (workspace_id, id)
    on delete set null (option_id),
  constraint kitchen_order_choice_group check (char_length(group_name) between 1 and 60),
  constraint kitchen_order_choice_name check (char_length(name) between 1 and 80 and name ~ '\S'),
  constraint kitchen_order_choice_extra check (extra_price between 0 and 99999.99)
);
create index kitchen_order_choice_option on servicio.kitchen_order_choice (workspace_id, option_id) where option_id is not null;

comment on table servicio.kitchen_order is
  'An order a kitchen took: where, its day in her zone, its folio (unique per place and day), how it '
  'came (channel) and how it is eaten (eat), what she calls it (label), when it is wanted (due_at), '
  'and a moment per state. Never a phone nor an address. Its total is added up from its lines, and '
  'whether it was paid is not here. An apartado is a reservation, never copied here. 0114.';
comment on column servicio.kitchen_order.taken_at is
  'When it was taken, on the phone; created_at is when it arrived. Its day is this moment''s. 0114.';
comment on column servicio.kitchen_order.state_tap_at is
  'When the last change of its state was made on the phone: an older one arriving later changes nothing. 0114.';
comment on column servicio.kitchen_order.by_user is
  'The login that took it: a plain id, with no foreign key (0053). 0114.';
comment on column servicio.kitchen_order.by_person is
  'Who took it on a shared device; empty until kitchens have people with a PIN. 0114.';
comment on table servicio.kitchen_order_line is
  'What was asked for: the name, the size and the price copied as they were, how many, a note, and '
  'who added it. dish_id and size_id point at the menu while it has them. 0114.';
comment on table servicio.kitchen_order_choice is
  'What was chosen in a line (a guisado, an extra): the names and what it added to the price of '
  'each unit, copied as they were. 0114.';

revoke all on servicio.kitchen_order        from public, anon, authenticated;
revoke all on servicio.kitchen_order_line   from public, anon, authenticated;
revoke all on servicio.kitchen_order_choice from public, anon, authenticated;

insert into servicio.feature_switch (name, is_on) values ('pedidos', false);


-- ----------------------------------------------------------------------------
-- 2. What an order answers
-- ----------------------------------------------------------------------------
create function servicio.order_state(p_order servicio.kitchen_order)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
           when p_order.delivered_at is not null then 'entregado'
           when p_order.ready_at     is not null then 'listo'
           when p_order.preparing_at is not null then 'preparando'
           else 'tomado'
         end
$$;

-- ⚠️ THE ONE PLACE A LINE IS MULTIPLIED: an extra is added to each unit.
create function servicio.order_line_total(p_line servicio.kitchen_order_line)
returns numeric
language sql
stable
set search_path = ''
as $$
  select (p_line.quantity * (p_line.unit_price + coalesce((
            select sum(c.extra_price) from servicio.kitchen_order_choice c
             where c.workspace_id = p_line.workspace_id and c.line_id = p_line.id), 0)))::numeric(12,2)
$$;

create function servicio.order_answer(p_order servicio.kitchen_order)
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
    'total', (select coalesce(sum(servicio.order_line_total(l)), 0)::numeric(12,2)::text
                from servicio.kitchen_order_line l
               where l.workspace_id = p_order.workspace_id and l.order_id = p_order.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', l.id, 'dish_id', l.dish_id, 'size_id', l.size_id, 'name', l.name, 'size', l.size_name,
                       'price', l.unit_price::text, 'quantity', l.quantity, 'note', l.note,
                       'total', servicio.order_line_total(l)::text,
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

comment on function servicio.order_state(servicio.kitchen_order) is
  'How far an order is, from its moments: tomado, preparando, listo, entregado. Granted to nobody. 0114.';
comment on function servicio.order_line_total(servicio.kitchen_order_line) is
  'What a line comes to: how many, times its price and its extras. Granted to nobody. 0114.';
comment on function servicio.order_answer(servicio.kitchen_order) is
  'An order as every function answers it: money as text, its total added up. Granted to nobody. 0114.';


-- ----------------------------------------------------------------------------
-- 3. Taking one
-- ----------------------------------------------------------------------------
create function servicio.order_moment(p_from jsonb, p_key text)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
begin
  if coalesce(jsonb_typeof(p_from -> p_key), 'null') = 'null' then
    return null;
  end if;
  if jsonb_typeof(p_from -> p_key) <> 'string'
     or (p_from ->> p_key) !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9:.]{5,15}(Z|[+-][0-9]{2}:?[0-9]{2})$' then
    raise exception 'take_order: % is a moment with its zone', p_key using errcode = '22023';
  end if;
  return (p_from ->> p_key)::timestamptz;
exception when datetime_field_overflow or invalid_datetime_format then
  raise exception 'take_order: % is not a moment', p_key using errcode = '22023';
end;
$$;

comment on function servicio.order_moment(jsonb, text) is
  'take_order reads a moment. Granted to nobody. 0114.';

-- The ids of the lines sent, each once and each line with keys it knows.
create function servicio.order_line_ids(p_lines jsonb)
returns uuid[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_line jsonb;
  v_ids  uuid[] := '{}';
  v_id   uuid;
begin
  if jsonb_array_length(p_lines) = 0 then
    raise exception 'take_order: an order has at least one line' using errcode = '22023';
  end if;
  for v_line in select e from jsonb_array_elements(p_lines) e loop
    perform servicio.menu_keys(v_line, 'a line', array['id', 'dish_id', 'size_id', 'name', 'size', 'price',
      'quantity', 'note', 'choices']);
    v_id := servicio.menu_id(v_line -> 'id', 'a line');
    if v_id = any (v_ids) then
      raise exception 'take_order: a line is there twice' using errcode = '22023';
    end if;
    v_ids := v_ids || v_id;
  end loop;
  return v_ids;
end;
$$;

-- ⚠️ THE ONE WRITER OF A LINE. `p_check` asks whether each thing can be sold now.
create function servicio.order_add_lines(p_order servicio.kitchen_order, p_lines jsonb, p_check boolean, p_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_line    jsonb;
  v_choices jsonb;
  v_choice  jsonb;
  v_id      uuid;
  v_dish    uuid;
  v_size    uuid;
  v_option  uuid;
  v_n       integer;
  v_m       integer;
  v_price   numeric;
begin
  if exists (select 1 from servicio.kitchen_order_line l
              where l.workspace_id = p_order.workspace_id and l.id = any (servicio.order_line_ids(p_lines))) then
    raise exception 'take_order: a line belongs to another order' using errcode = '22023';
  end if;
  select coalesce(max(l.position), 0) into v_n from servicio.kitchen_order_line l
   where l.workspace_id = p_order.workspace_id and l.order_id = p_order.id;

  for v_line in select e from jsonb_array_elements(p_lines) e loop
    v_n    := v_n + 1;
    v_id   := servicio.menu_id(v_line -> 'id', 'a line');
    v_dish := null;
    v_size := null;
    if coalesce(jsonb_typeof(v_line -> 'dish_id'), 'null') <> 'null' then
      v_dish := servicio.menu_id(v_line -> 'dish_id', 'a line''s dish');
      if p_check and not servicio.dish_sellable(p_order.workspace_id, v_dish, now()) then
        raise exception 'take_order: that dish cannot be sold now' using errcode = 'TD035', detail = v_id::text;
      end if;
    end if;
    if coalesce(jsonb_typeof(v_line -> 'size_id'), 'null') <> 'null' then
      v_size := servicio.menu_id(v_line -> 'size_id', 'a line''s size');
      if p_check and not exists (select 1 from servicio.menu_item_size s
                                  where s.workspace_id = p_order.workspace_id and s.id = v_size and s.item_id = v_dish
                                    and s.out_on is distinct from
                                        (now() at time zone servicio.kitchen_zone(p_order.workspace_id))::date) then
        raise exception 'take_order: that size cannot be sold now' using errcode = 'TD035', detail = v_id::text;
      end if;
    end if;
    v_price := servicio.menu_money(v_line, 'price', 0);
    if v_price is null then
      raise exception 'take_order: a line needs its price' using errcode = '22023';
    end if;

    -- A link to what is no longer on the menu, or was never this kitchen's, is left empty.
    insert into servicio.kitchen_order_line (workspace_id, id, order_id, position, dish_id, size_id, name, size_name,
                                             unit_price, quantity, note, added_at, by_user)
    values (p_order.workspace_id, v_id, p_order.id, v_n,
            (select i.id from servicio.menu_item i where i.workspace_id = p_order.workspace_id and i.id = v_dish),
            (select s.id from servicio.menu_item_size s
              where s.workspace_id = p_order.workspace_id and s.id = v_size and s.item_id = v_dish),
            servicio.menu_words(v_line, 'name', 80, true), servicio.menu_words(v_line, 'size', 40, false),
            v_price, servicio.menu_number(v_line, 'quantity', 1, 999, 1), servicio.menu_words(v_line, 'note', 200, false),
            p_at, auth.uid());

    v_m       := 0;
    v_choices := servicio.menu_list(v_line, 'choices', 60);
    for v_choice in select e from jsonb_array_elements(v_choices) e loop
      perform servicio.menu_keys(v_choice, 'a choice', array['option_id', 'group', 'name', 'extra_price']);
      v_m      := v_m + 1;
      v_option := null;
      if coalesce(jsonb_typeof(v_choice -> 'option_id'), 'null') <> 'null' then
        v_option := servicio.menu_id(v_choice -> 'option_id', 'a choice''s option');
        if p_check and not exists (select 1 from servicio.menu_option p
                                    where p.workspace_id = p_order.workspace_id and p.id = v_option
                                      and p.out_on is distinct from
                                          (now() at time zone servicio.kitchen_zone(p_order.workspace_id))::date) then
          raise exception 'take_order: that option cannot be sold now' using errcode = 'TD035', detail = v_id::text;
        end if;
      end if;
      insert into servicio.kitchen_order_choice (workspace_id, line_id, position, option_id, group_name, name, extra_price)
      values (p_order.workspace_id, v_id, v_m,
              (select p.id from servicio.menu_option p where p.workspace_id = p_order.workspace_id and p.id = v_option),
              servicio.menu_words(v_choice, 'group', 60, true), servicio.menu_words(v_choice, 'name', 80, true),
              coalesce(servicio.menu_money(v_choice, 'extra_price', 0), 0));
    end loop;
  end loop;
end;
$$;

comment on function servicio.order_line_ids(jsonb) is
  'The ids of an order''s lines as sent, refusing none, one twice, or a key it does not know. Granted to nobody. 0114.';
comment on function servicio.order_add_lines(servicio.kitchen_order, jsonb, boolean, timestamptz) is
  'Writes lines after an order''s last, copying names and prices as sent and signing with the caller''s '
  'login; asked to, refuses what cannot be sold now (TD035). Granted to nobody. 0114.';

create function public.take_order(p_workspace_id uuid, p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_kind  text;
  v_o     servicio.kitchen_order%rowtype;
  v_lines jsonb;
  v_ids   uuid[];
  v_check boolean;
  v_sent  text;
begin
  if v_user is null then
    raise exception 'take_order requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'take_order: that kitchen is not one of yours' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'take_order: only a kitchen takes orders' using errcode = 'TD013';
  end if;

  perform servicio.menu_keys(p_order, 'an order', array['id', 'location_id', 'folio', 'channel', 'eat', 'label',
    'note', 'due_at', 'taken_at', 'even_if_out', 'lines']);
  v_o.workspace_id := p_workspace_id;
  v_o.id           := servicio.menu_id(p_order -> 'id', 'an order');

  -- Its place: the one it names, or her kitchen's first, and only one she works at.
  if coalesce(jsonb_typeof(p_order -> 'location_id'), 'null') <> 'null' then
    v_o.location_id := servicio.menu_id(p_order -> 'location_id', 'its place');
  else
    select l.id into v_o.location_id from public.location l
     where l.workspace_id = p_workspace_id and l.id in (select public.my_locations())
     order by l.created_at, l.id limit 1;
  end if;
  if v_o.location_id is null or v_o.location_id not in (select public.my_locations())
     or not exists (select 1 from public.location l where l.id = v_o.location_id and l.workspace_id = p_workspace_id) then
    raise exception 'take_order: you do not work at that place' using errcode = '42501';
  end if;

  v_lines := servicio.menu_list(p_order, 'lines', 100);
  v_ids   := servicio.order_line_ids(v_lines);

  -- One order at a time per kitchen: the folio is counted, and a send can be repeated.
  perform pg_advisory_xact_lock(hashtextextended('orders:' || p_workspace_id::text, 0));

  -- ⚠️ A SEND REPEATED after a lost reply finds its order and answers it as it stands,
  -- even switched off and whatever became of it since. The same id with other lines is
  -- another order, and saying nothing would lose it.
  if exists (select 1 from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = v_o.id) then
    if exists (select 1 from unnest(v_ids) i
                where not exists (select 1 from servicio.kitchen_order_line l
                                   where l.workspace_id = p_workspace_id and l.id = i and l.order_id = v_o.id)) then
      raise exception 'take_order: another order has that id' using errcode = '22023';
    end if;
    select o.* into v_o from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = v_o.id;
    if v_o.location_id not in (select public.my_locations()) then
      raise exception 'take_order: you do not work at that place' using errcode = '42501';
    end if;
    return servicio.order_answer(v_o);
  end if;

  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'pedidos'), false) then
    raise exception 'take_order: orders are not offered now' using errcode = 'TD024';
  end if;

  v_o.channel := servicio.menu_words(p_order, 'channel', 20, true);
  v_o.eat     := servicio.menu_words(p_order, 'eat', 20, true);
  if v_o.channel not in ('mostrador', 'telefono', 'mesa', 'web', 'uber_eats', 'rappi', 'didi') then
    raise exception 'take_order: % is not how an order comes', v_o.channel using errcode = '22023';
  end if;
  if v_o.eat not in ('aqui', 'llevar', 'domicilio') then
    raise exception 'take_order: % is not aqui, llevar or domicilio', v_o.eat using errcode = '22023';
  end if;
  v_o.label  := servicio.menu_words(p_order, 'label', 60, false);
  v_o.note   := servicio.menu_words(p_order, 'note', 200, false);
  v_o.due_at := servicio.order_moment(p_order, 'due_at');
  -- ⚠️ A phone's clock ahead of ours is now; one a month behind is a wrong clock, and is
  -- now too, or the order would be filed under a day nobody looks at.
  v_o.taken_at := least(coalesce(servicio.order_moment(p_order, 'taken_at'), now()), now());
  if v_o.taken_at < now() - interval '30 days' then
    v_o.taken_at := now();
  end if;
  select (v_o.taken_at at time zone l.timezone)::date into v_o.day from public.location l where l.id = v_o.location_id;
  if coalesce(jsonb_typeof(p_order -> 'even_if_out'), 'null') not in ('boolean', 'null') then
    raise exception 'take_order: even_if_out is yes or no' using errcode = '22023';
  end if;

  -- The folio.
  v_sent := servicio.menu_words(p_order, 'folio', 6, false);
  if v_sent is null then
    select (coalesce(max(o.folio::integer), 0) + 1)::text into v_o.folio
      from servicio.kitchen_order o
     where o.workspace_id = p_workspace_id and o.location_id = v_o.location_id and o.day = v_o.day
       and o.folio ~ '^[0-9]+$';
  else
    if v_sent !~ '^[A-Z]{1,2}[1-9][0-9]{0,3}$' then
      raise exception 'take_order: a phone''s folio is its letter and its count' using errcode = '22023';
    end if;
    select case when n = 1 then v_sent else v_sent || '-' || n end into v_o.folio
      from generate_series(1, 9999) n
     where not exists (select 1 from servicio.kitchen_order o
                        where o.workspace_id = p_workspace_id and o.location_id = v_o.location_id and o.day = v_o.day
                          and o.folio = case when n = 1 then v_sent else v_sent || '-' || n end)
     order by n limit 1;
  end if;
  v_check := v_sent is null and not coalesce((p_order ->> 'even_if_out')::boolean, false);

  insert into servicio.kitchen_order (workspace_id, id, location_id, day, folio, channel, eat, label, note,
                                      due_at, taken_at, by_user)
  values (p_workspace_id, v_o.id, v_o.location_id, v_o.day, v_o.folio, v_o.channel, v_o.eat, v_o.label, v_o.note,
          v_o.due_at, v_o.taken_at, v_user)
  returning * into v_o;

  perform servicio.order_add_lines(v_o, v_lines, v_check, v_o.taken_at);

  return servicio.order_answer(v_o);
end;
$$;

comment on function public.take_order(uuid, jsonb) is
  'Any member who works at that place takes an order, all of it or none: p_order is {id, location_id '
  '(her first by default), folio (only one made with no signal: a letter or two and a count), channel '
  '(mostrador, telefono, mesa, web, uber_eats, rappi, didi), eat (aqui, llevar, domicilio), label, '
  'note, due_at, taken_at, even_if_out, lines: [{id, dish_id, size_id, name, size, price, quantity, '
  'note, choices: [{option_id, group, name, extra_price}]}]}; ids made on the phone, money as text, '
  'the names and prices kept as sent. The same id again answers the order as it stands. Answers '
  '{id, location_id, day, folio, channel, eat, label, note, state, the moments, taken_by, total, '
  'lines with their total}. 42501, TD013 a shop, 22023 not an order, TD024 switched off, TD035 '
  'something cannot be sold now, its line in details (not asked with a folio or even_if_out). 0114.';


-- ----------------------------------------------------------------------------
-- 4. How far it is
-- ----------------------------------------------------------------------------
-- ⚠️ A TAP KEPT WITH NO SIGNAL IS NEVER REFUSED for being late: the later tap wins,
-- whichever arrives last. Going back is a tap too: *listo* on one delivered by mistake
-- takes the delivery away. A state may be skipped, and its moment stays empty.
create function public.set_order_state(p_workspace_id uuid, p_order_id uuid, p_state text, p_at timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o  servicio.kitchen_order%rowtype;
  v_at timestamptz := least(coalesce(p_at, now()), now());
begin
  if auth.uid() is null then
    raise exception 'set_order_state requires an authenticated caller' using errcode = '42501';
  end if;
  if p_state is null or p_state not in ('tomado', 'preparando', 'listo', 'entregado') then
    raise exception 'set_order_state: tomado, preparando, listo or entregado' using errcode = '22023';
  end if;
  select o.* into v_o from servicio.kitchen_order o
   where o.workspace_id = p_workspace_id and o.id = p_order_id
     and o.workspace_id in (select public.my_workspaces())
     and o.location_id  in (select public.my_locations())
   for update;
  if not found then
    raise exception 'set_order_state: that order is not at one of your kitchens' using errcode = '42501';
  end if;

  v_at := greatest(v_at, v_o.taken_at);
  if v_o.state_tap_at is null or v_o.state_tap_at <= v_at then
    update servicio.kitchen_order o set
      preparing_at = case when p_state = 'tomado' then null
                          when p_state = 'preparando' then coalesce(o.preparing_at, v_at) else o.preparing_at end,
      ready_at     = case when p_state in ('tomado', 'preparando') then null
                          when p_state = 'listo' then coalesce(o.ready_at, v_at) else o.ready_at end,
      delivered_at = case when p_state = 'entregado' then coalesce(o.delivered_at, v_at) end,
      state_tap_at = v_at
     where o.workspace_id = v_o.workspace_id and o.id = v_o.id
    returning * into v_o;
  end if;
  return servicio.order_answer(v_o);
end;
$$;

comment on function public.set_order_state(uuid, uuid, text, timestamptz) is
  'Any member who works at its place says how far an order is: tomado, preparando, listo or '
  'entregado, forward or back; p_at is when the tap was made (now by default, never later than now), '
  'and the later tap wins. A state said twice keeps its first moment. Answers the order as '
  'take_order does. 42501 when it is not at one of her kitchens, 22023. 0114.';


-- ----------------------------------------------------------------------------
-- 5. A day's
-- ----------------------------------------------------------------------------
create function public.kitchen_orders(p_workspace_id uuid, p_day date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date;
begin
  if auth.uid() is null then
    raise exception 'kitchen_orders requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_orders: that kitchen is not one of yours' using errcode = '42501';
  end if;
  v_today := (now() at time zone servicio.kitchen_zone(p_workspace_id))::date;

  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'pedidos'), false),
    'today', to_char(v_today, 'YYYY-MM-DD'),
    'day', to_char(coalesce(p_day, v_today), 'YYYY-MM-DD'),
    'orders', (select coalesce(jsonb_agg(servicio.order_answer(o) order by o.taken_at, o.created_at, o.id), '[]'::jsonb)
                 from servicio.kitchen_order o
                where o.workspace_id = p_workspace_id
                  and o.location_id in (select public.my_locations())
                  and (o.day = coalesce(p_day, v_today) or (p_day is null and o.delivered_at is null))));
end;
$$;

comment on function public.kitchen_orders(uuid, date) is
  'Any member of a kitchen reads the orders of the places she works at: {offered (Wera''s switch), '
  'today (her zone), day, orders as take_order answers them, oldest first}. With no day, today''s and '
  'every one still not delivered from before; with one, that day''s alone. Switched off, it still '
  'reads. 42501 when it is not hers. 0114.';


-- ----------------------------------------------------------------------------
-- 6. Each kitchen's own choice: `0081`'s two functions, with one name more
-- ----------------------------------------------------------------------------
-- ⚠️ HER CHOICE HIDES, IT DELETES NOTHING, and no function above asks it: turned off, the
-- orders she took are still there to be read. Only Wera's switch stops one being taken.
-- A build in the field leaves out a name it does not know.
alter table servicio.kitchen_feature drop constraint kitchen_feature_known;
alter table servicio.kitchen_feature add constraint kitchen_feature_known
  check (feature in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos'));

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
                                  order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos'], f.feature)),
                                 '[]'::jsonb)
                   from servicio.kitchen_feature f
                  where f.workspace_id = p_workspace_id),
    -- What Wera offers now, in the same order.
    'available', (select coalesce(jsonb_agg(s.name
                                   order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos'], s.name)),
                                  '[]'::jsonb)
                    from servicio.feature_switch s
                   where s.is_on and s.name in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos')),
    'proximamente', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'proximamente'), false),
    'menu_requests', (select count(*)::integer from servicio.menu_request m where m.workspace_id = p_workspace_id)
  );
end;
$$;

comment on function public.my_kitchen_features(uuid) is
  'Any member of a kitchen: {features: [{feature, state, since}] — her choices, in the '
  'fixed order tarjeta, promociones, numeros, menu, pedidos —, available: the features Wera '
  'offers now, proximamente: whether every Próximamente shows, menu_requests: how many times '
  'she told us about the menu}. 42501 when it is not one of hers. 0081, plan 10.9a-i; 0114.';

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
    if v_feature not in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos') then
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

  for v_feature, v_value in select e.key, e.value from jsonb_each(p_choices) e
                             order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos'], e.key) loop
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
        end || '.');
    end if;
  end loop;

  return public.my_kitchen_features(p_workspace_id);
end;
$$;

comment on function public.set_kitchen_features(uuid, jsonb) is
  'The owner of a kitchen chooses what it uses: p_choices is {feature: state} — tarjeta, '
  'promociones, numeros, menu, pedidos; on, off or interesada — one or several, all checked '
  'before any is written; a retry keeps the moment. A feature becoming interesada (Me '
  'interesa) queues a Discord line naming nobody. Answers my_kitchen_features. 42501 not the '
  'owner, TD013 a shop, 22023 an unknown feature or state, TD024 on while Wera has it '
  'switched off. 0081, plan 10.9a-i; 0114.';


-- ----------------------------------------------------------------------------
-- 7. Who may call what
-- ----------------------------------------------------------------------------
revoke all on function servicio.order_state(servicio.kitchen_order)              from public, anon, authenticated;
revoke all on function servicio.order_line_total(servicio.kitchen_order_line)    from public, anon, authenticated;
revoke all on function servicio.order_answer(servicio.kitchen_order)             from public, anon, authenticated;
revoke all on function servicio.order_moment(jsonb, text)                        from public, anon, authenticated;
revoke all on function servicio.order_line_ids(jsonb)                            from public, anon, authenticated;
revoke all on function servicio.order_add_lines(servicio.kitchen_order, jsonb, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.take_order(uuid, jsonb)                            from public, anon;
revoke all on function public.set_order_state(uuid, uuid, text, timestamptz)     from public, anon;
revoke all on function public.kitchen_orders(uuid, date)                         from public, anon;
grant execute on function public.take_order(uuid, jsonb)                         to authenticated;
grant execute on function public.set_order_state(uuid, uuid, text, timestamptz)  to authenticated;
grant execute on function public.kitchen_orders(uuid, date)                      to authenticated;
