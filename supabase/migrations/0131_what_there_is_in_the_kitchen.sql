-- ============================================================================
-- 0131 — a kitchen's supplies: what there is, and counting it
-- ============================================================================
-- `E7-1` of Wera Cocina. ⚠️ BORN OFF, with a switch of its own: `insumos`.
--
-- WHAT IS HERE:
--   1. `servicio.supply`: the kitchen's list, once for all its places: a name, and if she wants a unit.
--      `servicio.supply_minimum`: from how much there is little, at each place.
--      `servicio.supply_mark`: what somebody said of one at a place: hay, poco or no hay; how much she counted;
--      what came in or went out. ⚠️ NEVER EDITED NOR DELETED: a mistake is corrected by counting again.
--   2. What there is now, worked out each time it is asked and written nowhere.
--   3. `kitchen_supplies`, `save_supplies`, `mark_supply`, `supply_marks`.
--   4. `insumos` among what a kitchen chooses to use (`0081`).
--
-- ⚠️ A KITCHEN THAT NEVER WANTS TO COUNT IS NEVER ASKED FOR A NUMBER: `by_quantity` is each supply's own, and off.
-- ⚠️ THE LAST THING SAID DECIDES: a count with what came in and went out after it; or, when somebody said hay, poco or no
-- hay later than that, what she said, and one kept by quantity then `needs_count`. So does one that adds up to less than nothing
-- (it reads as 0, and `real` says what it came to: usually something bought and not written), one whose quantity was
-- turned on after its last count (`before` keeps it), and one whose unit no longer measures the same thing.
--
-- ⚠️ WHEN IT WAS, BY THE DATABASE'S CLOCK AND NOT THE PHONE'S: a mark says when it was tapped (`at`) and when it was sent
-- (`sent`), both by the phone, and what is kept is this moment less the time between them. So a phone hours wrong still falls
-- in its place, and of two that counted the same with no signal the one that counted last decides, whichever arrives first.
--
-- ⚠️ ITS OWN LIST, NOT WERA TIENDA'S PRODUCTS (`product_variant`), whose stock is in batches with a quantity and a cost each and
-- cannot say *poco*. HOW PURCHASES WILL MEET IT (`E7-3`), so that nobody keeps two lists: this list is the one. What a kitchen buys names a
-- supply, its line writes an `entrada` here with that line's id, and if Wera Tienda's `purchase` is what keeps the document, the
-- product it needs is made from the supply and pointed at from it, a column here that no screen shows. Quantities are in the base
-- unit of `public.unit` (g, ml, pza), as purchases are, so they add up. Recipes (`E7-2`) name a supply too.
-- ============================================================================

insert into servicio.feature_switch (name, is_on) values ('insumos', false);


-- ----------------------------------------------------------------------------
-- 1. The three tables
-- ----------------------------------------------------------------------------
create table servicio.supply (
  workspace_id   uuid not null references public.workspace (id) on delete cascade,
  id             uuid not null,
  name           text not null,
  -- What she says it in; what is kept is in its base unit.
  unit_code      text references public.unit (code),
  by_quantity    boolean not null default false,
  -- ⚠️ Since when it is kept by quantity: a count before it is not taken for what there is.
  quantity_since timestamptz,
  put_away_at    timestamptz,
  created_at     timestamptz not null default now(),

  primary key (workspace_id, id),
  constraint supply_name check (char_length(name) between 1 and 60 and name ~ '\S'),
  constraint supply_unit check (unit_code in ('kg', 'g', 'l', 'ml', 'pza')),
  constraint supply_quantity check (not by_quantity or (unit_code is not null and quantity_since is not null))
);
create unique index supply_name_once on servicio.supply (workspace_id, public.normalize_name(name)) where put_away_at is null;

create table servicio.supply_minimum (
  workspace_id uuid not null,
  supply_id    uuid not null,
  location_id  uuid not null references public.location (id) on delete cascade,
  -- In the base unit.
  minimum      numeric(14,3) not null,

  primary key (workspace_id, supply_id, location_id),
  foreign key (workspace_id, supply_id) references servicio.supply (workspace_id, id) on delete cascade,
  constraint supply_minimum_positive check (minimum > 0)
);

create table servicio.supply_mark (
  workspace_id uuid not null,
  id           uuid not null,
  supply_id    uuid not null,
  location_id  uuid not null,
  kind         text not null,
  state        text,
  -- In the base unit, never below nothing: a `salida` takes it off.
  quantity     numeric(14,3),
  base_code    text references public.unit (code),
  reason       text,
  marked_at    timestamptz not null,
  -- By the phone's own clock: only to know which of one login's was tapped first.
  tapped_at    timestamptz,
  created_at   timestamptz not null default clock_timestamp(),
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,

  primary key (workspace_id, id),
  foreign key (workspace_id, supply_id) references servicio.supply (workspace_id, id) on delete cascade,
  constraint supply_mark_kind check (kind in ('estado', 'conteo', 'entrada', 'salida')),
  constraint supply_mark_says check (case kind when 'estado' then state in ('hay', 'poco', 'no_hay') and quantity is null and base_code is null
                                              else state is null and quantity is not null and base_code in ('g', 'ml', 'pza')
                                                   and (quantity > 0 or (kind = 'conteo' and quantity = 0)) end),
  constraint supply_mark_reason check (char_length(reason) between 1 and 200)
);
create index supply_mark_last on servicio.supply_mark (workspace_id, supply_id, location_id, marked_at desc);

comment on table servicio.supply is
  'What a kitchen has to have, once for all its places. Put away, never deleted. 0131.';
comment on table servicio.supply_minimum is
  'From how much of a supply there is little, at a place, in the base unit. No row, no minimum. 0131.';
comment on table servicio.supply_mark is
  'What somebody said of a supply at a place: its state, a count, or what came in or went out, in the base unit. What there is is '
  'worked out from them (servicio.supply_now) and is not here. Never edited nor deleted. 0131.';
revoke all on servicio.supply, servicio.supply_minimum, servicio.supply_mark from public, anon, authenticated;

create function servicio.supply_mark_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if not exists (select 1 from public.workspace w where w.id = old.workspace_id) then
      return old;
    end if;
  elsif new.by_person is not null and new.by_person is distinct from old.by_person
        and to_jsonb(new) - 'by_person' = to_jsonb(old) - 'by_person' then
    return new;
  end if;
  raise exception 'what was said of a supply stays: count it again' using errcode = '42501';
end;
$$;
comment on function servicio.supply_mark_is_kept() is 'Nothing said of a supply is edited nor deleted. Granted to nobody. 0131.';
revoke all on function servicio.supply_mark_is_kept() from public, anon, authenticated;
create trigger supply_mark_kept before update or delete on servicio.supply_mark for each row execute function servicio.supply_mark_is_kept();
create trigger supply_mark_signed before insert on servicio.supply_mark for each row execute function servicio.sign_row();

-- Every signature there is, with this one: its suite holds this list to every table that is signed.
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
         ('supply_mark', 'by', 'by_user')
$$;


-- ----------------------------------------------------------------------------
-- 2. What there is
-- ----------------------------------------------------------------------------
-- A quantity in the unit she says it in, as text and without idle zeros.
create function servicio.supply_said(p_quantity numeric, p_unit text)
returns text
language sql
stable
set search_path = ''
as $$
  select trim_scale(round(p_quantity / u.factor_to_base, 6))::text from public.unit u where u.code = p_unit
$$;

-- As text, "1.250": how much of a unit, in the base unit.
create function servicio.supply_quantity(p_from jsonb, p_key text, p_unit text)
returns numeric
language plpgsql
stable
set search_path = ''
as $$
begin
  if coalesce(jsonb_typeof(p_from -> p_key), 'null') = 'null' then
    return null;
  end if;
  if jsonb_typeof(p_from -> p_key) <> 'string' or (p_from ->> p_key) !~ '^[0-9]{1,6}(\.[0-9]{1,3})?$' or p_unit not in ('kg', 'g', 'l', 'ml', 'pza') then
    raise exception 'supplies: % is a quantity, as text, with its unit', p_key using errcode = '22023';
  end if;
  return (select ((p_from ->> p_key)::numeric * u.factor_to_base)::numeric(14,3) from public.unit u where u.code = p_unit);
end;
$$;

create function servicio.supply_now(p_supply servicio.supply, p_location_id uuid, p_before timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_c     servicio.supply_mark%rowtype;
  v_e     servicio.supply_mark%rowtype;
  v_last  servicio.supply_mark%rowtype;
  v_real  numeric;
  v_min   numeric := (select m.minimum from servicio.supply_minimum m
                       where m.workspace_id = p_supply.workspace_id and m.supply_id = p_supply.id and m.location_id = p_location_id);
  v_base  text := (select u.base_code from public.unit u where u.code = p_supply.unit_code);
  -- Whether the count says what there is: the last thing said, since it is kept so, in the same measure.
  v_told  boolean := true;
  v_state text;
begin
  select k.* into v_c from servicio.supply_mark k
   where k.workspace_id = p_supply.workspace_id and k.supply_id = p_supply.id and k.location_id = p_location_id and k.kind = 'conteo'
     and (p_before is null or k.marked_at < p_before)
   order by k.marked_at desc, k.created_at desc, k.id desc limit 1;
  select k.* into v_e from servicio.supply_mark k
   where k.workspace_id = p_supply.workspace_id and k.supply_id = p_supply.id and k.location_id = p_location_id and k.kind = 'estado'
     and (p_before is null or k.marked_at < p_before)
   order by k.marked_at desc, k.created_at desc, k.id desc limit 1;
  select k.* into v_last from servicio.supply_mark k
   where k.workspace_id = p_supply.workspace_id and k.supply_id = p_supply.id and k.location_id = p_location_id
     and (p_before is null or k.marked_at < p_before)
   order by k.marked_at desc, k.created_at desc, k.id desc limit 1;

  if v_c.id is not null then
    select v_c.quantity + coalesce(sum(case k.kind when 'entrada' then k.quantity else - k.quantity end), 0) into v_real
      from servicio.supply_mark k
     where k.workspace_id = p_supply.workspace_id and k.supply_id = p_supply.id and k.location_id = p_location_id
       and k.kind in ('entrada', 'salida') and k.base_code = v_c.base_code
       and (k.marked_at, k.created_at, k.id) > (v_c.marked_at, v_c.created_at, v_c.id)
       and (p_before is null or k.marked_at < p_before);
    v_state := case when v_real <= 0 then 'no_hay'
                    when v_base = v_c.base_code and v_real <= v_min then 'poco' else 'hay' end;
  end if;
  -- Hay, poco or no hay said after the count is newer than what it adds up to.
  if v_e.id is not null and (v_c.id is null or (v_e.marked_at, v_e.created_at, v_e.id) > (v_c.marked_at, v_c.created_at, v_c.id)) then
    v_state := v_e.state;
    v_told  := false;
  end if;
  v_told := coalesce(v_told and v_c.base_code = v_base and v_c.marked_at >= p_supply.quantity_since, false);

  return jsonb_build_object('location_id', p_location_id, 'state', v_state,
      'at', v_last.marked_at, 'by', case when v_last.id is not null then servicio.signed(v_last.workspace_id, v_last.by_user, v_last.by_person) end)
    || case when not p_supply.by_quantity then '{}'::jsonb else jsonb_build_object(
      'minimum', servicio.supply_said(v_min, p_supply.unit_code),
      -- ⚠️ Below nothing, it reads 0 and `real` says what it came to.
      'needs_count', not v_told or v_real < 0,
      'quantity', case when v_told then servicio.supply_said(greatest(v_real, 0), p_supply.unit_code) end,
      'real', case when v_told then servicio.supply_said(v_real, p_supply.unit_code) end,
      'counted_at', v_c.marked_at,
      -- What there was by the last count, when that no longer says what there is.
      'before', case when not v_told and v_c.base_code = v_base then servicio.supply_said(greatest(v_real, 0), p_supply.unit_code) end) end;
end;
$$;

create function servicio.supply_answer(p_supply servicio.supply)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', p_supply.id, 'name', p_supply.name, 'unit', p_supply.unit_code, 'by_quantity', p_supply.by_quantity,
    'away', p_supply.put_away_at is not null,
    'places', (select coalesce(jsonb_agg(servicio.supply_now(p_supply, l.id) order by l.name, l.id), '[]'::jsonb)
                 from public.location l where l.workspace_id = p_supply.workspace_id and l.is_active and l.id in (select public.my_locations())))
$$;

comment on function servicio.supply_said(numeric, text) is 'A quantity of the base unit in another, as text. Granted to nobody. 0131.';
comment on function servicio.supply_quantity(jsonb, text, text) is 'Reads a quantity in its unit, in the base unit. Granted to nobody. 0131.';
comment on function servicio.supply_now(servicio.supply, uuid, timestamptz) is
  'What there is of a supply at a place, now or just before a moment, worked out from what was said of it. Granted to nobody. 0131.';
comment on function servicio.supply_answer(servicio.supply) is
  'What the app is told of a supply, at the caller''s places. Granted to nobody. 0131.';
revoke all on function servicio.supply_said(numeric, text)                            from public, anon, authenticated;
revoke all on function servicio.supply_quantity(jsonb, text, text)                    from public, anon, authenticated;
revoke all on function servicio.supply_now(servicio.supply, uuid, timestamptz)        from public, anon, authenticated;
revoke all on function servicio.supply_answer(servicio.supply)                        from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 3. Reading, saving, marking
-- ----------------------------------------------------------------------------
create function public.kitchen_supplies(p_workspace_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_supplies: that kitchen is not one of yours' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'insumos'), false),
    'changes', servicio.may_read(p_workspace_id, p_turn, 'menu'),
    'supplies', (select coalesce(jsonb_agg(servicio.supply_answer(i) order by public.normalize_name(i.name), i.id), '[]'::jsonb)
                   from servicio.supply i where i.workspace_id = p_workspace_id));
end;
$$;

-- ⚠️ EACH SUPPLY IN A SAVE IS WHOLE; those not in it stay as they were.
create function public.save_supplies(p_workspace_id uuid, p_changes jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_e     jsonb;
  v_i     servicio.supply%rowtype;
  v_place uuid;
  v_min   numeric;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces())
     or not servicio.may_read(p_workspace_id, p_turn, 'menu') then
    raise exception 'save_supplies: whoever runs the kitchen' using errcode = '42501';
  end if;
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'save_supplies: only a kitchen has supplies here' using errcode = 'TD013';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'insumos'), false) then
    raise exception 'save_supplies: supplies are not offered now' using errcode = 'TD024';
  end if;
  perform servicio.menu_keys(p_changes, 'a save', array['supplies', 'minimums']);
  perform pg_advisory_xact_lock(hashtextextended('supplies:' || p_workspace_id::text, 0));

  for v_e in select e from jsonb_array_elements(servicio.menu_list(p_changes, 'supplies', 300)) e loop
    perform servicio.menu_keys(v_e, 'a supply', array['id', 'name', 'unit', 'by_quantity', 'away']);
    v_i := null;
    v_i.workspace_id := p_workspace_id;
    v_i.id           := servicio.menu_id(v_e -> 'id', 'a supply');
    v_i.name         := servicio.menu_words(v_e, 'name', 60, true);
    v_i.unit_code    := servicio.menu_words(v_e, 'unit', 5, false);
    if jsonb_typeof(v_e -> 'by_quantity') is distinct from 'boolean' or jsonb_typeof(v_e -> 'away') is distinct from 'boolean' then
      raise exception 'save_supplies: whether it is counted, and whether it is put away' using errcode = '22023';
    end if;
    v_i.by_quantity  := (v_e ->> 'by_quantity')::boolean;
    if v_i.unit_code not in ('kg', 'g', 'l', 'ml', 'pza') or (v_i.by_quantity and v_i.unit_code is null) then
      raise exception 'save_supplies: kg, g, l, ml or pza' using errcode = '22023';
    end if;
    -- In another measure (from kilos to pieces) the minimum said of it means nothing.
    delete from servicio.supply_minimum m using servicio.supply i, public.unit u
     where m.workspace_id = p_workspace_id and m.supply_id = v_i.id and i.workspace_id = m.workspace_id and i.id = m.supply_id and u.code = i.unit_code
       and u.base_code is distinct from (select n.base_code from public.unit n where n.code = v_i.unit_code);
    begin
      insert into servicio.supply as i (workspace_id, id, name, unit_code, by_quantity, quantity_since, put_away_at)
      values (v_i.workspace_id, v_i.id, v_i.name, v_i.unit_code, v_i.by_quantity,
              case when v_i.by_quantity then now() end, case when (v_e ->> 'away')::boolean then now() end)
      on conflict (workspace_id, id) do update
         set name = excluded.name, unit_code = excluded.unit_code, by_quantity = excluded.by_quantity,
             -- ⚠️ Turned on again, it asks for a count; turned off, it still says from when it was.
             quantity_since = case when excluded.by_quantity and not i.by_quantity then now() else i.quantity_since end,
             put_away_at = case when excluded.put_away_at is null then null else coalesce(i.put_away_at, excluded.put_away_at) end;
    exception when unique_violation then
      raise exception 'save_supplies: there is already one with that name' using errcode = 'TD042', detail = v_i.name;
    end;
  end loop;
  if (select count(*) from servicio.supply i where i.workspace_id = p_workspace_id and i.put_away_at is null) > 300 then
    raise exception 'save_supplies: 300 at most' using errcode = '22023';
  end if;

  for v_e in select e from jsonb_array_elements(servicio.menu_list(p_changes, 'minimums', 600)) e loop
    perform servicio.menu_keys(v_e, 'a minimum', array['supply_id', 'location_id', 'minimum']);
    select i.* into v_i from servicio.supply i where i.workspace_id = p_workspace_id and i.id = servicio.menu_id(v_e -> 'supply_id', 'a supply');
    v_place := servicio.menu_id(v_e -> 'location_id', 'its place');
    if v_i.id is null or v_i.unit_code is null or not exists (select 1 from public.location l where l.id = v_place and l.workspace_id = p_workspace_id)
       or v_place not in (select public.my_locations()) then
      raise exception 'save_supplies: a supply with its unit, at a place of hers' using errcode = '22023';
    end if;
    v_min := servicio.supply_quantity(v_e, 'minimum', v_i.unit_code);
    if coalesce(v_min, 0) = 0 then
      delete from servicio.supply_minimum m where m.workspace_id = p_workspace_id and m.supply_id = v_i.id and m.location_id = v_place;
    else
      insert into servicio.supply_minimum (workspace_id, supply_id, location_id, minimum) values (p_workspace_id, v_i.id, v_place, v_min)
      on conflict (workspace_id, supply_id, location_id) do update set minimum = excluded.minimum;
    end if;
  end loop;
  return public.kitchen_supplies(p_workspace_id, p_turn);
end;
$$;

create function public.mark_supply(p_workspace_id uuid, p_mark jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_i    servicio.supply%rowtype;
  v_k    servicio.supply_mark%rowtype;
  v_old  servicio.supply_mark%rowtype;
  v_unit text;
  v_at   timestamptz;
  v_sent timestamptz;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'mark_supply: that kitchen is not one of yours' using errcode = '42501';
  end if;
  perform servicio.sign_as(p_turn);
  perform servicio.menu_keys(p_mark, 'a mark', array['id', 'supply_id', 'location_id', 'kind', 'state', 'quantity', 'unit', 'reason', 'at', 'sent']);
  v_k.id          := servicio.menu_id(p_mark -> 'id', 'a mark');
  v_k.supply_id   := servicio.menu_id(p_mark -> 'supply_id', 'its supply');
  v_k.location_id := servicio.menu_id(p_mark -> 'location_id', 'its place');
  v_k.kind        := servicio.menu_words(p_mark, 'kind', 20, true);
  v_k.state       := servicio.menu_words(p_mark, 'state', 20, false);
  v_unit          := servicio.menu_words(p_mark, 'unit', 5, false);
  v_k.quantity    := servicio.supply_quantity(p_mark, 'quantity', v_unit);
  v_k.base_code   := (select u.base_code from public.unit u where u.code = v_unit);
  v_k.reason      := case when coalesce(jsonb_typeof(p_mark -> 'reason'), 'null') <> 'null' then servicio.order_reason(p_mark) end;
  v_at            := servicio.order_moment(p_mark, 'at');
  v_sent          := servicio.order_moment(p_mark, 'sent');
  if (v_at is null) is distinct from (v_sent is null)
     or v_k.kind not in ('estado', 'conteo', 'entrada', 'salida')
     or (v_k.kind = 'estado') is distinct from (v_k.state is not null)
     or v_k.state not in ('hay', 'poco', 'no_hay')
     or (v_k.kind = 'estado') is distinct from (v_k.quantity is null) or (v_unit is null) is distinct from (v_k.quantity is null)
     or (v_k.kind in ('entrada', 'salida') and v_k.quantity = 0) then
    raise exception 'mark_supply: a state, or how much and in what; and when it was tapped with when it was sent' using errcode = '22023';
  end if;
  if v_k.location_id not in (select public.my_locations())
     or not exists (select 1 from public.location l where l.id = v_k.location_id and l.workspace_id = p_workspace_id) then
    raise exception 'mark_supply: you do not work at that place' using errcode = '42501';
  end if;
  -- ⚠️ With the switch off, or the supply put away, what was already said of it is still kept.
  select i.* into v_i from servicio.supply i where i.workspace_id = p_workspace_id and i.id = v_k.supply_id for share;
  if not found then
    raise exception 'mark_supply: there is no such supply' using errcode = '42501';
  end if;
  if v_k.quantity is not null and v_k.base_code is distinct from (select u.base_code from public.unit u where u.code = v_i.unit_code) then
    raise exception 'mark_supply: % is not measured in that', v_i.name using errcode = '22023';
  end if;

  select k.* into v_old from servicio.supply_mark k where k.workspace_id = p_workspace_id and k.id = v_k.id;
  if found then
    if (v_old.supply_id, v_old.location_id, v_old.kind, v_old.state, v_old.quantity)
         is distinct from (v_k.supply_id, v_k.location_id, v_k.kind, v_k.state, v_k.quantity) then
      raise exception 'mark_supply: another mark has that id' using errcode = '22023';
    end if;
    return servicio.supply_answer(v_i);
  end if;
  -- ⚠️ The time between the tap and the sending is right though the phone's clock is not. Never later than now, nor older than a month:
  -- a clock put right in between.
  v_k.marked_at := now() - least(greatest(coalesce(v_sent - v_at, interval '0'), interval '0'), interval '30 days');
  -- ⚠️ THE ROAD IS NOT IN THAT WAIT: a slow send lands dated later than its tap, and the one she tapped after it would be dated
  -- before it and be lost. The same phone's go in the order she tapped them: the same login's, by clocks less than a minute apart.
  v_k.marked_at := greatest(v_k.marked_at, (
    select least(now(), max(k.marked_at) + interval '1 microsecond') from servicio.supply_mark k
     where k.workspace_id = p_workspace_id and k.supply_id = v_k.supply_id and k.location_id = v_k.location_id and k.by_user = auth.uid()
       and k.tapped_at < v_at and k.marked_at >= v_k.marked_at
       and (k.marked_at - k.tapped_at) - (v_k.marked_at - v_at) < interval '1 minute'
    having count(*) > 0));
  insert into servicio.supply_mark (workspace_id, id, supply_id, location_id, kind, state, quantity, base_code, reason, marked_at, tapped_at, by_user)
  values (p_workspace_id, v_k.id, v_k.supply_id, v_k.location_id, v_k.kind, v_k.state, v_k.quantity, v_k.base_code, v_k.reason, v_k.marked_at, v_at, auth.uid());
  return servicio.supply_answer(v_i);
end;
$$;

create function public.supply_marks(p_workspace_id uuid, p_supply_id uuid, p_location_id uuid, p_before timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_i servicio.supply%rowtype;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces())
     or p_location_id not in (select public.my_locations()) or not servicio.may_read(p_workspace_id, p_turn, 'menu') then
    raise exception 'supply_marks: whoever runs the kitchen' using errcode = '42501';
  end if;
  select i.* into v_i from servicio.supply i where i.workspace_id = p_workspace_id and i.id = p_supply_id;
  if not found then
    raise exception 'supply_marks: there is no such supply' using errcode = '42501';
  end if;
  -- ⚠️ Thirty at a time, the latest first. What is measured otherwise now says it in its own base unit.
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', k.id, 'kind', k.kind, 'state', k.state, 'at', k.marked_at, 'reason', k.reason,
      'by', servicio.signed(k.workspace_id, k.by_user, k.by_person),
      'unit', case when k.base_code = u.base_code then v_i.unit_code else k.base_code end,
      'quantity', servicio.supply_said(k.quantity, case when k.base_code = u.base_code then v_i.unit_code else k.base_code end),
      -- What there should have been when it was counted.
      'expected', case when k.kind = 'conteo' and k.base_code = u.base_code then servicio.supply_now(v_i, p_location_id, k.marked_at) ->> 'real' end)
      order by k.marked_at desc, k.created_at desc, k.id desc), '[]'::jsonb)
    from (select x.* from servicio.supply_mark x
           where x.workspace_id = p_workspace_id and x.supply_id = p_supply_id and x.location_id = p_location_id
             and (p_before is null or x.marked_at < p_before)
           order by x.marked_at desc, x.created_at desc, x.id desc limit 30) k
    left join public.unit u on u.code = v_i.unit_code);
end;
$$;

comment on function public.kitchen_supplies(uuid, uuid) is
  'Any member: {offered, changes: whether she changes the list, supplies: [{id, name, unit, by_quantity, away, places: [{location_id, state: hay, poco, '
  'no_hay or null, at, by; kept by quantity: minimum, quantity, real (below nothing, something was not written), needs_count, counted_at, before}]}]}. '
  'Quantities as text, in the supply''s unit. 42501. 0131.';
comment on function public.save_supplies(uuid, jsonb, uuid) is
  'Whoever runs the kitchen: p_changes is {supplies: [{id, name, unit: kg, g, l, ml, pza or null, by_quantity, away}], minimums: [{supply_id, location_id, '
  'minimum: as text in its unit, null or 0 for none}]}. Answers kitchen_supplies. 42501, TD013, TD024, TD042 (a name already there, in the detail), 22023. 0131.';
comment on function public.mark_supply(uuid, jsonb, uuid) is
  'Any member, at a place of hers: p_mark is {id, supply_id, location_id, kind: estado (with state: hay, poco, no_hay), conteo, entrada or salida (with '
  'quantity, as text, and unit), reason, at: when it was tapped, sent: when it is sent, both by the phone''s clock}. Answers the supply. The same id again '
  'answers the same. 42501, 22023. 0131.';
comment on function public.supply_marks(uuid, uuid, uuid, timestamptz, uuid) is
  'Whoever runs the kitchen: what was said of a supply at a place, the latest first, thirty before p_before: [{id, kind, state, quantity, unit, expected (a '
  'count''s: what there should have been), reason, at, by}]. 42501. 0131.';
revoke all on function public.kitchen_supplies(uuid, uuid)                           from public, anon;
revoke all on function public.save_supplies(uuid, jsonb, uuid)                       from public, anon;
revoke all on function public.mark_supply(uuid, jsonb, uuid)                         from public, anon;
revoke all on function public.supply_marks(uuid, uuid, uuid, timestamptz, uuid)      from public, anon;
grant execute on function public.kitchen_supplies(uuid, uuid)                        to authenticated;
grant execute on function public.save_supplies(uuid, jsonb, uuid)                    to authenticated;
grant execute on function public.mark_supply(uuid, jsonb, uuid)                      to authenticated;
grant execute on function public.supply_marks(uuid, uuid, uuid, timestamptz, uuid)   to authenticated;


-- ----------------------------------------------------------------------------
-- 4. Each kitchen's own choice: `0124`'s two functions, with one name more
-- ----------------------------------------------------------------------------
alter table servicio.kitchen_feature drop constraint kitchen_feature_known;
alter table servicio.kitchen_feature add constraint kitchen_feature_known
  check (feature in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos'));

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
                                  order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos'], f.feature)),
                                 '[]'::jsonb)
                   from servicio.kitchen_feature f
                  where f.workspace_id = p_workspace_id),
    -- What Wera offers now, in the same order.
    'available', (select coalesce(jsonb_agg(s.name
                                   order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos'], s.name)),
                                  '[]'::jsonb)
                    from servicio.feature_switch s
                   where s.is_on and s.name in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos')),
    'proximamente', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'proximamente'), false),
    'menu_requests', (select count(*)::integer from servicio.menu_request m where m.workspace_id = p_workspace_id)
  );
end;
$$;

comment on function public.my_kitchen_features(uuid) is
  'Any member of a kitchen: {features: [{feature, state, since}] — her choices, in the '
  'fixed order tarjeta, promociones, numeros, menu, pedidos, caja, insumos —, available: the features Wera '
  'offers now, proximamente: whether every Próximamente shows, menu_requests: how many times '
  'she told us about the menu}. 42501 when it is not one of hers. 0081, plan 10.9a-i; 0114, 0124, 0131.';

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
    if v_feature not in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos') then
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
                             order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos'], e.key) loop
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
        end || '.');
    end if;
  end loop;

  return public.my_kitchen_features(p_workspace_id);
end;
$$;

comment on function public.set_kitchen_features(uuid, jsonb) is
  'The owner of a kitchen chooses what it uses: p_choices is {feature: state} — tarjeta, '
  'promociones, numeros, menu, pedidos, caja, insumos; on, off or interesada — one or several, all checked '
  'before any is written; a retry keeps the moment. A feature becoming interesada (Me '
  'interesa) queues a Discord line naming nobody. Answers my_kitchen_features. 42501 not the '
  'owner, TD013 a shop, 22023 an unknown feature or state, TD024 on while Wera has it '
  'switched off. 0081, plan 10.9a-i; 0114, 0124, 0131.';
