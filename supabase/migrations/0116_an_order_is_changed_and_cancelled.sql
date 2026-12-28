-- ============================================================================
-- 0116 — an order is changed and cancelled, and nothing of it is erased
-- ============================================================================
-- The card is `E2-2` of delivery 2 (orders) of Wera Cocina. Switched off with the orders
-- themselves (`pedidos`, `0114`): there is nothing to change until one is taken.
--
-- WHAT IS HERE:
--   1. When, by whom and why an order or a line was cancelled; the round a line came in;
--      and the wall that keeps both from being deleted.
--   2. What an order answers, with all that.
--   3. `change_order` — more lines (a round), a line cancelled, a line changed.
--   4. `cancel_order` — the whole of it, with its reason.
--
-- ⚠️ A LINE IS NEVER EDITED. Changing one cancels it and adds another in its place
-- (`replaced_by`), so what was asked for first is still read. Three that become two are a
-- line of three, cancelled, and a line of two.
--
-- ⚠️ A NEW ROUND REOPENS THE ORDER: what is new was not cooked yet, so one that was listo
-- or entregado is preparando again, whatever the hour of the tap. A changed line does
-- not: she may only be correcting a price.
--
-- ⚠️ TWO PHONES ON ONE LINE. The first to cancel or change it wins; the second is told
-- (TD034), or both changes would be added and the person charged twice.
--
-- ⚠️ A CANCELLED ORDER COMES TO 0.00, and stays cancelled: there is no way back, she
-- takes it again. Its lines keep what each came to.
--
-- NOT HERE: giving money back (the payment's card), who may cancel when people have
-- levels, and changing its label, its note or its hour.
--
-- THE REFUSALS, beside `0114`'s:
--   TD034  a line another phone already cancelled or changed: `details` is the line
--   TD036  changing an order that is cancelled
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): none reads an order yet.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. What is kept, and that it is kept
-- ----------------------------------------------------------------------------
alter table servicio.kitchen_order
  add column cancelled_at        timestamptz,
  add column cancel_reason       text,
  add column cancelled_by        uuid,
  add column cancelled_by_person uuid,
  add constraint kitchen_order_cancelled check
    (num_nonnulls(cancelled_at, cancel_reason, cancelled_by) in (0, 3)),
  add constraint kitchen_order_cancel_reason check (char_length(cancel_reason) between 1 and 200);

alter table servicio.kitchen_order_line
  add column round               integer not null default 1,
  add column cancelled_at        timestamptz,
  add column cancel_reason       text,
  add column cancelled_by        uuid,
  add column cancelled_by_person uuid,
  add column replaced_by         uuid,
  add constraint kitchen_order_line_round check (round >= 1),
  -- Cancelled with its reason, or with the line that took its place.
  add constraint kitchen_order_line_cancelled check
    (case when cancelled_at is null then num_nonnulls(cancel_reason, cancelled_by, replaced_by) = 0
          else cancelled_by is not null and num_nonnulls(cancel_reason, replaced_by) >= 1 end),
  add constraint kitchen_order_line_cancel_reason check (char_length(cancel_reason) between 1 and 200);
alter table servicio.kitchen_order_line alter column round drop default;

drop index servicio.kitchen_order_open;
create index kitchen_order_open on servicio.kitchen_order (workspace_id)
  where delivered_at is null and cancelled_at is null;

comment on column servicio.kitchen_order.cancelled_at is
  'When it was cancelled, with its reason and by which login: the order stays, struck out. 0116.';
comment on column servicio.kitchen_order_line.round is
  'The round it came in: 1 with the order, then one more each time something is added. 0116.';
comment on column servicio.kitchen_order_line.replaced_by is
  'The line that took its place when it was changed, in the same order. A plain id. 0116.';

-- ⚠️ THE WALL, for every role, the owner of the tables included: an order goes only with
-- its kitchen, a line only with its order, what was chosen only with its line.
create function servicio.order_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.workspace w where w.id = old.workspace_id) then
    raise exception 'an order is cancelled, never deleted' using errcode = '42501';
  end if;
  return old;
end;
$$;
comment on function servicio.order_is_kept() is
  'Refuses deleting an order, a line or a choice while its kitchen exists. Granted to nobody. 0116.';
revoke all on function servicio.order_is_kept() from public, anon, authenticated;
create trigger kitchen_order_kept before delete on servicio.kitchen_order
  for each row execute function servicio.order_is_kept();
create trigger kitchen_order_line_kept before delete on servicio.kitchen_order_line
  for each row execute function servicio.order_is_kept();
create trigger kitchen_order_choice_kept before delete on servicio.kitchen_order_choice
  for each row execute function servicio.order_is_kept();


-- ----------------------------------------------------------------------------
-- 2. What an order answers: `0114`'s, with what was cancelled
-- ----------------------------------------------------------------------------
create or replace function servicio.order_state(p_order servicio.kitchen_order)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
           when p_order.cancelled_at is not null then 'cancelado'
           when p_order.delivered_at is not null then 'entregado'
           when p_order.ready_at     is not null then 'listo'
           when p_order.preparing_at is not null then 'preparando'
           else 'tomado'
         end
$$;

-- ⚠️ THE ONE ANSWER TO WHAT IS OWED: nothing of a cancelled line, nothing of a cancelled order.
create function servicio.order_total(p_order servicio.kitchen_order)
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
comment on function servicio.order_total(servicio.kitchen_order) is
  'What an order comes to: its lines that are not cancelled; 0 when it is. Granted to nobody. 0116.';
revoke all on function servicio.order_total(servicio.kitchen_order) from public, anon, authenticated;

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
    'total', servicio.order_total(p_order)::text,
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

comment on function servicio.order_state(servicio.kitchen_order) is
  'How far an order is, from its moments: tomado, preparando, listo, entregado; or cancelado. Granted to nobody. 0114, 0116.';

create or replace function servicio.order_add_lines(p_order servicio.kitchen_order, p_lines jsonb, p_check boolean, p_at timestamptz)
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
  v_round   integer;
begin
  if exists (select 1 from servicio.kitchen_order_line l
              where l.workspace_id = p_order.workspace_id and l.id = any (servicio.order_line_ids(p_lines))) then
    raise exception 'take_order: a line belongs to another order' using errcode = '22023';
  end if;
  select coalesce(max(l.position), 0), coalesce(max(l.round), 0) + 1 into v_n, v_round from servicio.kitchen_order_line l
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
                                             unit_price, quantity, note, added_at, by_user, round)
    values (p_order.workspace_id, v_id, p_order.id, v_n,
            (select i.id from servicio.menu_item i where i.workspace_id = p_order.workspace_id and i.id = v_dish),
            (select s.id from servicio.menu_item_size s
              where s.workspace_id = p_order.workspace_id and s.id = v_size and s.item_id = v_dish),
            servicio.menu_words(v_line, 'name', 80, true), servicio.menu_words(v_line, 'size', 40, false),
            v_price, servicio.menu_number(v_line, 'quantity', 1, 999, 1), servicio.menu_words(v_line, 'note', 200, false),
            p_at, auth.uid(), v_round);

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

create or replace function public.set_order_state(p_workspace_id uuid, p_order_id uuid, p_state text, p_at timestamptz default null)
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

  -- ⚠️ A cancelled one stays cancelled: the tap changes nothing, and the answer says so.
  v_at := greatest(v_at, v_o.taken_at);
  if v_o.cancelled_at is not null then
    return servicio.order_answer(v_o);
  end if;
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

create or replace function public.kitchen_orders(p_workspace_id uuid, p_day date default null)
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
                  and (o.day = coalesce(p_day, v_today) or (p_day is null and o.delivered_at is null and o.cancelled_at is null))));
end;
$$;


-- ----------------------------------------------------------------------------
-- 3. Changing one
-- ----------------------------------------------------------------------------
create function public.change_order(p_workspace_id uuid, p_order_id uuid, p_change jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o        servicio.kitchen_order%rowtype;
  v_at       timestamptz;
  v_add      jsonb;
  v_cancel   jsonb;
  v_one      jsonb;
  v_line     servicio.kitchen_order_line%rowtype;
  v_id       uuid;
  v_by       uuid;
  v_reason   text;
  v_seen     uuid[] := '{}';
  v_places   uuid[] := '{}';
  v_new      uuid[] := '{}';
begin
  if auth.uid() is null then
    raise exception 'change_order requires an authenticated caller' using errcode = '42501';
  end if;
  select o.* into v_o from servicio.kitchen_order o
   where o.workspace_id = p_workspace_id and o.id = p_order_id
     and o.workspace_id in (select public.my_workspaces())
     and o.location_id  in (select public.my_locations())
   for update;
  if not found then
    raise exception 'change_order: that order is not at one of your kitchens' using errcode = '42501';
  end if;

  perform servicio.menu_keys(p_change, 'a change', array['add', 'cancel', 'at', 'even_if_out']);
  if coalesce(jsonb_typeof(p_change -> 'even_if_out'), 'null') not in ('boolean', 'null') then
    raise exception 'change_order: even_if_out is yes or no' using errcode = '22023';
  end if;
  v_at     := greatest(least(coalesce(servicio.order_moment(p_change, 'at'), now()), now()), v_o.taken_at);
  v_add    := servicio.menu_list(p_change, 'add', 100);
  v_cancel := servicio.menu_list(p_change, 'cancel', 100);
  if jsonb_array_length(v_add) + jsonb_array_length(v_cancel) = 0 then
    raise exception 'change_order: nothing to change' using errcode = '22023';
  end if;

  -- ⚠️ A SEND REPEATED after a lost reply: a line already in this order is not added again.
  if jsonb_array_length(v_add) > 0 then
    perform servicio.order_line_ids(v_add);
    select coalesce(jsonb_agg(e order by n), '[]'::jsonb) into v_add
      from jsonb_array_elements(v_add) with ordinality x (e, n)
     where not exists (select 1 from servicio.kitchen_order_line l
                        where l.workspace_id = v_o.workspace_id and l.order_id = v_o.id and l.id = (e ->> 'id')::uuid);
    select coalesce(array_agg((e ->> 'id')::uuid), '{}') into v_new from jsonb_array_elements(v_add) e;
  end if;
  if v_o.cancelled_at is not null and jsonb_array_length(v_add) > 0 then
    raise exception 'change_order: that order is cancelled' using errcode = 'TD036';
  end if;

  if jsonb_array_length(v_add) > 0 then
    perform servicio.order_add_lines(v_o, v_add, not coalesce((p_change ->> 'even_if_out')::boolean, false), v_at);
  end if;

  for v_one in select e from jsonb_array_elements(v_cancel) e loop
    perform servicio.menu_keys(v_one, 'a line cancelled', array['id', 'reason', 'replaced_by']);
    v_id     := servicio.menu_id(v_one -> 'id', 'a line cancelled');
    v_reason := servicio.menu_words(v_one, 'reason', 200, false);
    v_by     := null;
    if coalesce(jsonb_typeof(v_one -> 'replaced_by'), 'null') <> 'null' then
      v_by := servicio.menu_id(v_one -> 'replaced_by', 'the line in its place');
    end if;
    if v_id = any (v_seen) or v_by = any (v_places) then
      raise exception 'change_order: a line is there twice' using errcode = '22023';
    end if;
    v_seen   := v_seen || v_id;
    v_places := v_places || v_by;

    select l.* into v_line from servicio.kitchen_order_line l
     where l.workspace_id = v_o.workspace_id and l.order_id = v_o.id and l.id = v_id;
    if not found or v_id = any (v_new) then
      raise exception 'change_order: that line is not in the order' using errcode = '22023';
    end if;
    if v_line.cancelled_at is not null then
      -- The same again is answered; anything else was done on another phone first.
      if v_line.replaced_by is distinct from v_by then
        raise exception 'change_order: that line was already changed' using errcode = 'TD034', detail = v_id::text;
      end if;
      continue;
    end if;
    if v_o.cancelled_at is not null then
      raise exception 'change_order: that order is cancelled' using errcode = 'TD036';
    end if;
    if v_by is null and v_reason is null then
      raise exception 'change_order: a line is cancelled with its reason' using errcode = '22023';
    end if;
    -- ⚠️ ONLY A LINE THIS CHANGE ADDS takes a place: it comes in the round of the one it replaces.
    if v_by is not null then
      if not v_by = any (v_new) then
        raise exception 'change_order: the line in its place is one this change adds' using errcode = '22023';
      end if;
      update servicio.kitchen_order_line l set round = v_line.round
       where l.workspace_id = v_o.workspace_id and l.id = v_by;
    end if;
    update servicio.kitchen_order_line l set
      cancelled_at = greatest(v_at, l.added_at), cancel_reason = v_reason, cancelled_by = auth.uid(), replaced_by = v_by
     where l.workspace_id = v_o.workspace_id and l.id = v_id;
  end loop;

  -- What is new and takes no other's place was not cooked yet.
  if (v_o.ready_at is not null or v_o.delivered_at is not null)
     and exists (select 1 from unnest(v_new) i where i <> all (v_places)) then
    update servicio.kitchen_order o set
      preparing_at = coalesce(o.preparing_at, v_at), ready_at = null, delivered_at = null,
      state_tap_at = greatest(o.state_tap_at, v_at)
     where o.workspace_id = v_o.workspace_id and o.id = v_o.id
    returning * into v_o;
  end if;
  return servicio.order_answer(v_o);
end;
$$;

comment on function public.change_order(uuid, uuid, jsonb) is
  'Any member who works at its place changes an order: p_change is {add: [lines as take_order''s], '
  'cancel: [{id, reason, replaced_by}], at, even_if_out}, all or nothing. A line is cancelled with '
  'a reason, or with the added line that takes its place. Lines that take no place are a new round, '
  'and an order listo or entregado is preparando again. The same send again changes nothing. '
  'Answers the order as take_order does. 42501 when it is not at one of her kitchens, 22023, TD034 '
  'a line another phone already changed, TD035 something cannot be sold now, TD036 it is cancelled. 0116.';


-- ----------------------------------------------------------------------------
-- 4. Cancelling one
-- ----------------------------------------------------------------------------
create function public.cancel_order(p_workspace_id uuid, p_order_id uuid, p_reason text, p_at timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o      servicio.kitchen_order%rowtype;
  v_reason text := servicio.menu_words(jsonb_build_object('reason', p_reason), 'reason', 200, true);
begin
  if auth.uid() is null then
    raise exception 'cancel_order requires an authenticated caller' using errcode = '42501';
  end if;
  update servicio.kitchen_order o set
    cancelled_at  = coalesce(o.cancelled_at, greatest(least(coalesce(p_at, now()), now()), o.taken_at)),
    cancel_reason = coalesce(o.cancel_reason, v_reason),
    cancelled_by  = coalesce(o.cancelled_by, auth.uid())
   where o.workspace_id = p_workspace_id and o.id = p_order_id
     and o.workspace_id in (select public.my_workspaces())
     and o.location_id  in (select public.my_locations())
  returning * into v_o;
  if not found then
    raise exception 'cancel_order: that order is not at one of your kitchens' using errcode = '42501';
  end if;
  return servicio.order_answer(v_o);
end;
$$;

comment on function public.cancel_order(uuid, uuid, text, timestamptz) is
  'Any member who works at its place cancels an order, with its reason (1 to 200 characters); p_at is '
  'when the tap was made. Cancelled again, the first stands. Answers the order as take_order does: '
  'state cancelado, total 0.00, everything it had still there. 42501 when it is not at one of her '
  'kitchens, 22023 with no reason. 0116.';

revoke all on function public.change_order(uuid, uuid, jsonb)              from public, anon;
revoke all on function public.cancel_order(uuid, uuid, text, timestamptz)  from public, anon;
grant execute on function public.change_order(uuid, uuid, jsonb)              to authenticated;
grant execute on function public.cancel_order(uuid, uuid, text, timestamptz)  to authenticated;
