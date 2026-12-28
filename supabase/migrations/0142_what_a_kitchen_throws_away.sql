-- ============================================================================
-- 0142 — what a kitchen throws away
-- ============================================================================
-- `E7-3` of Wera Cocina, its third card. ⚠️ NO SWITCH OF ITS OWN: it is part of *Insumos* (`0131`), which is off.
--
-- WHAT IS HERE:
--   1. `servicio.waste`: a supply, or a dish of hers already made, that nobody ate: how much of it, and why.
--   2. `kitchen_waste`, `save_waste`, `cancel_waste`.
--
-- ⚠️ IT TAKES OFF WHAT THERE IS as `0131` says it: a supply with its quantity says *salió* of it, and a dish says *salió* of each
-- supply it takes by its recipe of now (`0137`). Taken back, it says *entró* of each at that same moment, so a count made since stands.
-- ⚠️ AN ORDER CANCELLED ONCE IT WAS MADE IS NOT WRITTEN HERE: `0137` already takes it off by itself (`wasted`).
-- ⚠️ HOW MUCH OF A SUPPLY IS NEVER COMPULSORY, and nothing said here changes whether there is any: she says that apart.
-- ⚠️ NO AMOUNT OF MONEY, and why is one of four: no words of hers, so nobody is named in them.
--
-- WHO READS IT: whoever runs the kitchen, all of it; anybody else, what she wrote that day. As *Lo que se anotó* (`supply_marks`).
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. The table
-- ----------------------------------------------------------------------------
create table servicio.waste (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  location_id  uuid not null references public.location (id) on delete cascade,
  supply_id    uuid,
  -- The dish and its size. ⚠️ Not references: it was thrown away though it leaves the menu.
  dish_id      uuid,
  size_id      uuid,
  -- As it was called then, with its size.
  name         text not null,
  -- Of a supply, in the base unit, and null when she did not say; of a dish, how many.
  quantity     numeric(14,3),
  base_code    text references public.unit (code),
  unit_code    text references public.unit (code),
  reason       text not null,
  wasted_at    timestamptz not null,
  -- What it said of each supply (`supply_mark`), to be said back if it is cancelled.
  marks        uuid[] not null default '{}',
  payload      text not null,
  created_at   timestamptz not null default now(),
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,
  cancelled_at        timestamptz,
  cancelled_by        uuid,
  cancelled_by_turn   uuid,
  cancelled_by_person uuid,

  primary key (workspace_id, id),
  foreign key (workspace_id, supply_id) references servicio.supply (workspace_id, id) on delete cascade,
  constraint waste_of check ((supply_id is null) <> (dish_id is null) and (size_id is null or dish_id is not null)),
  constraint waste_name check (char_length(name) between 1 and 150 and name ~ '\S'),
  constraint waste_quantity check (quantity > 0),
  constraint waste_unit check (case when dish_id is null then (quantity is null) = (base_code is null) and (quantity is null) = (unit_code is null)
                                    else quantity is not null and base_code is null and unit_code is null end),
  constraint waste_reason check (reason in ('echado_a_perder', 'sobro', 'accidente', 'otro')),
  constraint waste_cancelled check ((cancelled_at is null) = (cancelled_by is null))
);
create index waste_last on servicio.waste (workspace_id, location_id, wasted_at desc);
create index waste_supply on servicio.waste (workspace_id, supply_id);
comment on table servicio.waste is
  'A supply or a dish that was thrown away: how much, and why. Cancelled, never edited nor deleted. 0142.';
revoke all on servicio.waste from public, anon, authenticated;

create function servicio.waste_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Who did it is completed when her turn arrives (`0120`).
  v_signs text[] := array['by_person', 'cancelled_by_person'];
  v_cancels text[] := array['by_person', 'cancelled_by_person', 'cancelled_at', 'cancelled_by', 'cancelled_by_turn'];
begin
  if tg_op = 'DELETE' then
    if not exists (select 1 from public.workspace w where w.id = old.workspace_id) then
      return old;
    end if;
  elsif to_jsonb(new) - v_signs = to_jsonb(old) - v_signs
        or (old.cancelled_at is null and new.cancelled_at is not null and to_jsonb(new) - v_cancels = to_jsonb(old) - v_cancels) then
    return new;
  end if;
  raise exception 'what was thrown away stays as it was written: cancel it and write it again' using errcode = '42501';
end;
$$;
comment on function servicio.waste_is_kept() is 'What was thrown away is cancelled once, and never edited nor deleted. Granted to nobody. 0142.';
revoke all on function servicio.waste_is_kept() from public, anon, authenticated;
create trigger waste_kept before update or delete on servicio.waste for each row execute function servicio.waste_is_kept();
create trigger waste_signed before insert or update on servicio.waste for each row execute function servicio.sign_row();
create trigger announced after insert or update or delete on servicio.waste for each row execute function servicio.announce_change('insumos');

-- `0141`'s, with this one.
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
         ('supply_purchase', 'by', 'by_user'), ('supply_purchase', 'cancelled_by', 'cancelled_by'),
         ('waste', 'by', 'by_user'), ('waste', 'cancelled_by', 'cancelled_by')
$$;


-- ----------------------------------------------------------------------------
-- 2. Reading, writing, cancelling
-- ----------------------------------------------------------------------------
-- She wrote it today: by a person who entered with her PIN, or by a login that is one person's (`0141`'s rule for a purchase).
create function servicio.waste_is_hers(p_waste servicio.waste, p_turn uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_waste.by_user = auth.uid()
     and (p_waste.created_at at time zone z.zone)::date = (now() at time zone z.zone)::date
     and case when not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false) then true
              when exists (select 1 from servicio.person_turn t where t.workspace_id = p_waste.workspace_id and t.id = p_turn and t.by_user = auth.uid())
              then exists (select 1 from servicio.person_turn t join servicio.person p on p.workspace_id = t.workspace_id and p.id = t.person_id
                            where t.workspace_id = p_waste.workspace_id and t.id = p_turn and t.by_user = auth.uid() and t.person_id = p_waste.by_person
                              and t.checked = 'pin' and t.closed_at is null and t.created_at > now() - interval '16 hours' and servicio.person_works(p))
              else not servicio.is_device(auth.uid())
                   and p_waste.by_person = (select p.id from servicio.person p where p.workspace_id = p_waste.workspace_id and p.user_id = auth.uid()) end
    from (select servicio.kitchen_zone(p_waste.workspace_id) as zone) z
$$;

create function servicio.waste_answer(p_waste servicio.waste, p_may_cancel boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', p_waste.id, 'location_id', p_waste.location_id, 'at', p_waste.wasted_at,
      'supply_id', p_waste.supply_id, 'dish_id', p_waste.dish_id, 'size_id', p_waste.size_id, 'name', p_waste.name,
      'quantity', case when p_waste.dish_id is null then servicio.supply_said(p_waste.quantity, p_waste.unit_code) else trim_scale(p_waste.quantity)::text end,
      'unit', p_waste.unit_code, 'reason', p_waste.reason,
      -- Whether it took anything off what there is.
      'took', cardinality(p_waste.marks) > 0,
      'by', servicio.signed(p_waste.workspace_id, p_waste.by_user, p_waste.by_person),
      'cancelled_at', p_waste.cancelled_at,
      'cancelled_by', case when p_waste.cancelled_at is not null then servicio.signed(p_waste.workspace_id, p_waste.cancelled_by, p_waste.cancelled_by_person) end,
      'may_cancel', p_waste.cancelled_at is null and p_may_cancel)
$$;
comment on function servicio.waste_is_hers(servicio.waste, uuid) is 'Whether who signs wrote this today. Granted to nobody. 0142.';
comment on function servicio.waste_answer(servicio.waste, boolean) is 'What the app is told of something thrown away. Granted to nobody. 0142.';
revoke all on function servicio.waste_is_hers(servicio.waste, uuid)   from public, anon, authenticated;
revoke all on function servicio.waste_answer(servicio.waste, boolean) from public, anon, authenticated;

create function public.kitchen_waste(p_workspace_id uuid, p_before timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_all boolean;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_waste: that kitchen is not one of yours' using errcode = '42501';
  end if;
  v_all := servicio.may_read(p_workspace_id, p_turn, 'menu');
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'insumos'), false),
    'all', v_all,
    -- ⚠️ Thirty at a time, the latest first.
    'waste', (select coalesce(jsonb_agg(servicio.waste_answer(m, true) order by m.wasted_at desc, m.id desc), '[]'::jsonb)
                from (select x.* from servicio.waste x
                       where x.workspace_id = p_workspace_id and x.location_id in (select public.my_locations()) and (p_before is null or x.wasted_at < p_before)
                         -- Two days hold any today: her login's own are looked at one by one.
                         and (v_all or (x.by_user = auth.uid() and x.created_at > now() - interval '2 days' and servicio.waste_is_hers(x, p_turn)))
                       order by x.wasted_at desc, x.id desc limit 30) m));
end;
$$;

create function public.save_waste(p_workspace_id uuid, p_waste jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m    servicio.waste%rowtype;
  v_old  servicio.waste%rowtype;
  v_said timestamptz;
  v_sent timestamptz;
  v_took record;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'save_waste: that kitchen is not one of yours' using errcode = '42501';
  end if;
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'save_waste: only a kitchen, here' using errcode = 'TD013';
  end if;
  perform servicio.sign_as(p_turn);
  perform servicio.menu_keys(p_waste, 'what was thrown away', array['id', 'location_id', 'supply_id', 'dish_id', 'size_id', 'name', 'quantity', 'unit', 'reason', 'at', 'sent']);
  v_m.id          := servicio.menu_id(p_waste -> 'id', 'it');
  v_m.location_id := servicio.menu_id(p_waste -> 'location_id', 'its place');
  v_m.supply_id   := case when coalesce(jsonb_typeof(p_waste -> 'supply_id'), 'null') <> 'null' then servicio.menu_id(p_waste -> 'supply_id', 'its supply') end;
  v_m.dish_id     := case when coalesce(jsonb_typeof(p_waste -> 'dish_id'), 'null') <> 'null' then servicio.menu_id(p_waste -> 'dish_id', 'its dish') end;
  v_m.size_id     := case when coalesce(jsonb_typeof(p_waste -> 'size_id'), 'null') <> 'null' then servicio.menu_id(p_waste -> 'size_id', 'its size') end;
  v_m.name        := servicio.menu_words(p_waste, 'name', 150, true);
  v_m.unit_code   := servicio.menu_words(p_waste, 'unit', 5, false);
  v_m.reason      := servicio.menu_words(p_waste, 'reason', 20, true);
  v_m.payload     := md5((p_waste - 'sent')::text);
  v_said          := servicio.order_moment(p_waste, 'at');
  v_sent          := servicio.order_moment(p_waste, 'sent');
  if v_said is null or v_sent is null or v_m.reason not in ('echado_a_perder', 'sobro', 'accidente', 'otro')
     or (v_m.supply_id is null) = (v_m.dish_id is null) or (v_m.size_id is not null and v_m.dish_id is null) then
    raise exception 'save_waste: a supply or a dish, why, when, and when it was sent' using errcode = '22023';
  end if;
  if v_m.dish_id is not null then
    if coalesce(p_waste ->> 'quantity', '') !~ '^[1-9][0-9]{0,2}$' or v_m.unit_code is not null then
      raise exception 'save_waste: how many of the dish' using errcode = '22023';
    end if;
    v_m.quantity := (p_waste ->> 'quantity')::numeric;
  else
    v_m.quantity  := servicio.supply_quantity(p_waste, 'quantity', v_m.unit_code);
    v_m.base_code := (select u.base_code from public.unit u where u.code = v_m.unit_code);
    if (coalesce(jsonb_typeof(p_waste -> 'quantity'), 'null') = 'null') is distinct from (v_m.unit_code is null) or v_m.quantity = 0 then
      raise exception 'save_waste: how much and in what go together, or neither' using errcode = '22023';
    end if;
  end if;
  if v_m.location_id not in (select public.my_locations())
     or not exists (select 1 from public.location l where l.id = v_m.location_id and l.workspace_id = p_workspace_id) then
    raise exception 'save_waste: you do not work at that place' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('supplies:' || p_workspace_id::text, 0));

  -- ⚠️ Sent twice, it is one; what was already written is answered though the switch went off since.
  select m.* into v_old from servicio.waste m where m.workspace_id = p_workspace_id and m.id = v_m.id;
  if found then
    if v_old.payload <> v_m.payload then
      raise exception 'save_waste: something else has that id' using errcode = '22023';
    end if;
    return servicio.waste_answer(v_old, servicio.may_read(p_workspace_id, p_turn, 'menu') or servicio.waste_is_hers(v_old, p_turn));
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'insumos'), false) then
    raise exception 'save_waste: supplies are not offered now' using errcode = 'TD024';
  end if;
  if v_m.supply_id is not null and not exists (select 1 from servicio.supply i where i.workspace_id = p_workspace_id and i.id = v_m.supply_id) then
    raise exception 'save_waste: there is no such supply' using errcode = '42501';
  end if;

  v_m.marks := '{}';
  for v_took in
    -- ⚠️ What is measured otherwise now (kilos then, pieces today) says nothing of how much there is.
    select x.supply_id, x.base_code, sum(x.quantity)::numeric(14,3) as quantity, gen_random_uuid() as id
      from (select v_m.supply_id as supply_id, v_m.base_code as base_code, v_m.quantity as quantity where v_m.supply_id is not null and v_m.quantity is not null
            union all
            select r.supply_id, r.base_code, r.quantity * v_m.quantity from servicio.recipe_line r
             where v_m.dish_id is not null and r.workspace_id = p_workspace_id and r.to_at is null and r.quantity is not null
               and ((r.kind = 'platillo' and r.target_id = v_m.dish_id) or (r.kind = 'tamano' and r.target_id = v_m.size_id))) x
      join servicio.supply i on i.workspace_id = p_workspace_id and i.id = x.supply_id
      join public.unit u on u.code = i.unit_code and u.base_code = x.base_code
     group by x.supply_id, x.base_code order by x.supply_id
  loop
    perform public.mark_supply(p_workspace_id, jsonb_build_object('id', v_took.id, 'supply_id', v_took.supply_id, 'location_id', v_m.location_id, 'kind', 'salida',
      'quantity', least(v_took.quantity, 999999.999)::text, 'unit', v_took.base_code, 'reason', 'Se tiró', 'at', p_waste -> 'at', 'sent', p_waste -> 'sent'), p_turn);
    v_m.marks := v_m.marks || v_took.id;
  end loop;
  -- The wait between the tap and the sending is right though the phone's clock is not (`0131`).
  insert into servicio.waste (workspace_id, id, location_id, supply_id, dish_id, size_id, name, quantity, base_code, unit_code, reason, wasted_at, marks, payload, by_user)
  values (p_workspace_id, v_m.id, v_m.location_id, v_m.supply_id, v_m.dish_id, v_m.size_id, v_m.name, v_m.quantity, v_m.base_code, v_m.unit_code, v_m.reason,
          now() - least(greatest(v_sent - v_said, interval '0'), interval '30 days'), v_m.marks, v_m.payload, auth.uid())
  returning * into v_m;
  return servicio.waste_answer(v_m, true);
end;
$$;

create function public.cancel_waste(p_workspace_id uuid, p_waste_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m servicio.waste%rowtype;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'cancel_waste: that kitchen is not one of yours' using errcode = '42501';
  end if;
  perform servicio.sign_as(p_turn);
  perform pg_advisory_xact_lock(hashtextextended('supplies:' || p_workspace_id::text, 0));
  select m.* into v_m from servicio.waste m
   where m.workspace_id = p_workspace_id and m.id = p_waste_id and m.location_id in (select public.my_locations()) for update;
  -- ⚠️ Said apart, as a purchase.
  if v_m.id is null then
    raise exception 'cancel_waste: there is no such waste at your places' using errcode = '42501';
  end if;
  if not (servicio.may_read(p_workspace_id, p_turn, 'menu') or servicio.waste_is_hers(v_m, p_turn)) then
    raise exception 'cancel_waste: whoever runs the kitchen, or who wrote it that day' using errcode = '42501';
  end if;
  if v_m.cancelled_at is null then
    update servicio.waste m set cancelled_at = now(), cancelled_by = auth.uid() where m.workspace_id = p_workspace_id and m.id = p_waste_id returning m.* into v_m;
    -- ⚠️ At the moment it went out, not now: whoever counted since counted without it.
    insert into servicio.supply_mark (workspace_id, id, supply_id, location_id, kind, quantity, base_code, reason, marked_at, by_user)
    select k.workspace_id, gen_random_uuid(), k.supply_id, k.location_id, 'entrada', k.quantity, k.base_code, 'Al final no se tiró', k.marked_at, auth.uid()
      from servicio.supply_mark k where k.workspace_id = p_workspace_id and k.id = any (v_m.marks);
  end if;
  return servicio.waste_answer(v_m, true);
end;
$$;

comment on function public.kitchen_waste(uuid, timestamptz, uuid) is
  'Any member, at the places where she works: {offered, all: whether she reads everybody''s and not only her own of today, waste, the latest first, thirty before p_before: '
  '[{id, location_id, at, supply_id or dish_id and size_id, name, quantity, unit, reason: echado_a_perder, sobro, accidente or otro, took: whether it took off what there is, '
  'by, cancelled_at, cancelled_by, may_cancel}]}. 42501. 0142.';
comment on function public.save_waste(uuid, jsonb, uuid) is
  'Any member, at a place of hers: {id, location_id, supply_id or dish_id and size_id, name, quantity, unit, reason, at, sent}; how much of a supply may be left out, of a dish '
  'it is how many. Sent twice it is one. Answers it. 42501, TD013, TD024, 22023. 0142.';
comment on function public.cancel_waste(uuid, uuid, uuid) is
  'Whoever runs the kitchen, or who wrote it that day: takes it back, and what it had taken off. Twice changes nothing. Answers it. 42501. 0142.';
revoke all on function public.kitchen_waste(uuid, timestamptz, uuid) from public, anon;
revoke all on function public.save_waste(uuid, jsonb, uuid)          from public, anon;
revoke all on function public.cancel_waste(uuid, uuid, uuid)         from public, anon;
grant execute on function public.kitchen_waste(uuid, timestamptz, uuid) to authenticated;
grant execute on function public.save_waste(uuid, jsonb, uuid)          to authenticated;
grant execute on function public.cancel_waste(uuid, uuid, uuid)         to authenticated;
