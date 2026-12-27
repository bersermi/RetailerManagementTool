-- ============================================================================
-- 0133 — the tables: the plan, and who is sitting at each
-- ============================================================================
-- The first card of `E5-1` of delivery 5 (the dining room) of Wera Cocina.
--
-- ⚠️ BORN OFF, with its own switch: `mesas`. Off, no plan is saved and nobody is seated.
--
-- WHAT IS HERE:
--   1. `servicio.table_area` and `servicio.dining_table`: the plan of each place.
--   2. `servicio.sitting`: some people at one table or several, from when they sit down until
--      the table is freed. `servicio.sitting_event`: each thing done to it, who and when.
--   3. `save_tables`, `kitchen_tables`, `open_sitting`, `change_sitting`.
--   4. `mesas` among what a kitchen chooses to use (`0081`); it needs `pedidos`.
--
-- ⚠️ A TABLE HOLDS NEITHER FOOD NOR MONEY. What they ask for are orders (`0114`) that hang from
-- the sitting, which is the next card's; moving, joining and freeing touch none of them.
--
-- ⚠️ TWO PHONES WITH NO SIGNAL SEAT PEOPLE AT ONE TABLE: both are kept, and the second to
-- arrive is joined to the first (`joined_alone`). It may be two different groups and a wrong
-- tap, so separating them is one call, and each keeps what was its own.
--
-- ⚠️ JOINED IS A POINTER, one level deep: `joined_into` is always one that is not joined
-- itself. Freeing the one they are joined to frees them all; freeing a joined one frees it alone,
-- or a phone that comes back with an old sitting would empty the table of who is there now.
--
-- ⚠️ A TABLE TAKEN OFF THE PLAN IS HIDDEN, NEVER DELETED: past sittings name it.
--
-- THE REFUSALS (custom SQLSTATEs reach PostgREST as a 400):
--   42501  nobody signed in; not at a place where she works; the plan, of who does not run it
--   TD013  a shop — only a kitchen has tables
--   TD024  while Wera has the tables switched off
--   TD040, TD039  her post does not take orders; her turn has not arrived (`0121`)
--   22023  not a plan, a sitting or a change: `message` says what
-- What is only no longer so is ANSWERED, never raised: ocupada, libre, sola, cambio.
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): tables in a schema no client
-- reaches, functions added, and `0081`'s two re-made with every key they answered before.
-- ============================================================================

insert into servicio.feature_switch (name, is_on) values ('mesas', false);


-- ----------------------------------------------------------------------------
-- 1. What is kept
-- ----------------------------------------------------------------------------
create table servicio.table_area (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  location_id  uuid not null,
  name         text not null,
  position     integer not null,
  created_at   timestamptz not null default now(),
  removed_at   timestamptz,

  primary key (workspace_id, id),
  foreign key (location_id, workspace_id) references public.location (id, workspace_id) on delete cascade,
  constraint table_area_name check (char_length(name) between 1 and 30)
);
create index table_area_place on servicio.table_area (location_id);

create table servicio.dining_table (
  workspace_id uuid not null,
  id           uuid not null,
  area_id      uuid not null,
  name         text not null,
  seats        integer,
  -- Where it is drawn, in squares from the left and the top; empty, in its order.
  x            integer,
  y            integer,
  position     integer not null,
  created_at   timestamptz not null default now(),
  removed_at   timestamptz,

  primary key (workspace_id, id),
  foreign key (workspace_id, area_id) references servicio.table_area (workspace_id, id) on delete cascade,
  constraint dining_table_name check (char_length(name) between 1 and 20),
  constraint dining_table_seats check (seats between 1 and 99),
  constraint dining_table_square check ((x is null) = (y is null) and x between 0 and 99 and y between 0 and 99)
);
create index dining_table_area on servicio.dining_table (workspace_id, area_id);

create table servicio.sitting (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  location_id  uuid not null,
  tables       uuid[] not null,
  people       integer,
  opened_at    timestamptz not null,
  created_at   timestamptz not null default now(),
  joined_into  uuid,
  joined_alone boolean not null default false,
  freed_at     timestamptz,
  freed_with   uuid,
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,

  primary key (workspace_id, id),
  foreign key (location_id, workspace_id) references public.location (id, workspace_id) on delete cascade,
  foreign key (workspace_id, joined_into) references servicio.sitting (workspace_id, id) on delete cascade,
  constraint sitting_people check (people between 1 and 999),
  constraint sitting_joined check (joined_into <> id),
  constraint sitting_freed check ((freed_at is null) = (freed_with is null))
);
create index sitting_open on servicio.sitting (location_id) where freed_at is null;
create index sitting_joined on servicio.sitting (workspace_id, joined_into) where joined_into is not null;

create table servicio.sitting_event (
  workspace_id uuid not null,
  id           uuid not null,
  sitting_id   uuid not null,
  kind         text not null,
  tables       uuid[],
  other_id     uuid,
  people       integer,
  owed         numeric(12,2),
  happened_at  timestamptz not null,
  created_at   timestamptz not null default now(),
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,

  primary key (workspace_id, id),
  foreign key (workspace_id, sitting_id) references servicio.sitting (workspace_id, id) on delete cascade,
  constraint sitting_event_kind check (kind in ('mover', 'juntar', 'separar', 'personas', 'liberar', 'reabrir'))
);
create index sitting_event_sitting on servicio.sitting_event (workspace_id, sitting_id);

comment on table servicio.table_area is 'A part of a place with tables: Terraza, Salón. Taken off it is hidden. 0133.';
comment on table servicio.dining_table is 'A table of the plan. Taken off it is hidden, never deleted: past sittings name it. 0133.';
comment on table servicio.sitting is
  'Some people at one table or several, until it is freed. It holds neither food nor money. joined_into is one that is '
  'not joined itself. 0133.';
comment on table servicio.sitting_event is
  'Each thing done to a sitting, its id made on the device: who, when and, freed, what was owed. Never edited nor deleted. 0133.';
revoke all on servicio.table_area, servicio.dining_table, servicio.sitting, servicio.sitting_event from public, anon, authenticated;

create function servicio.sitting_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if not exists (select 1 from public.workspace w where w.id = old.workspace_id)
       or not exists (select 1 from servicio.sitting s join public.location l on l.id = s.location_id
                       where s.workspace_id = old.workspace_id and s.id = coalesce((to_jsonb(old) ->> 'sitting_id')::uuid, old.id)) then
      return old;
    end if;
  elsif new.by_person is not null and new.by_person is distinct from old.by_person
        and to_jsonb(new) - 'by_person' = to_jsonb(old) - 'by_person' then
    return new;
  end if;
  raise exception 'who sat where stays written' using errcode = '42501';
end;
$$;
comment on function servicio.sitting_is_kept() is 'No sitting is deleted, nor what was done to one edited. Granted to nobody. 0133.';
revoke all on function servicio.sitting_is_kept() from public, anon, authenticated;
create trigger sitting_kept before delete on servicio.sitting for each row execute function servicio.sitting_is_kept();
create trigger sitting_event_kept before update or delete on servicio.sitting_event for each row execute function servicio.sitting_is_kept();
create trigger sitting_signed before insert on servicio.sitting for each row execute function servicio.sign_row();
create trigger sitting_event_signed before insert on servicio.sitting_event for each row execute function servicio.sign_row();

-- `0124`'s, with the two of here.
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
         ('sitting', 'by', 'by_user'), ('sitting_event', 'by', 'by_user')
$$;


-- ----------------------------------------------------------------------------
-- 2. The plan
-- ----------------------------------------------------------------------------
create function servicio.table_plan(p_workspace_id uuid, p_location_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'tables',
           (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'seats', t.seats, 'x', t.x, 'y', t.y) order by t.position, t.id), '[]'::jsonb)
              from servicio.dining_table t where t.workspace_id = a.workspace_id and t.area_id = a.id and t.removed_at is null))
         order by a.position, a.id), '[]'::jsonb)
    from servicio.table_area a where a.workspace_id = p_workspace_id and a.location_id = p_location_id and a.removed_at is null
$$;
-- With what it is known whether somebody else changed it meanwhile.
create function servicio.table_plan_said(p_workspace_id uuid, p_location_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('location_id', p_location_id, 'areas', p.plan, 'version', md5(p.plan::text))
    from (select servicio.table_plan(p_workspace_id, p_location_id) as plan) p
$$;
comment on function servicio.table_plan(uuid, uuid) is 'The areas of a place with their tables, as drawn. Granted to nobody. 0133.';
comment on function servicio.table_plan_said(uuid, uuid) is 'servicio.table_plan as the app is told it. Granted to nobody. 0133.';
revoke all on function servicio.table_plan(uuid, uuid)      from public, anon, authenticated;
revoke all on function servicio.table_plan_said(uuid, uuid) from public, anon, authenticated;

create function public.save_tables(p_workspace_id uuid, p_plan jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_place  uuid;
  v_seen   text;
  v_area   jsonb;
  v_table  jsonb;
  v_n      bigint;
  v_m      bigint;
  v_id     uuid;
  v_t      servicio.dining_table%rowtype;
  v_areas  uuid[] := '{}';
  v_tables uuid[] := '{}';
  v_names  text[] := '{}';
  v_taken  uuid[];
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'menu') then
    raise exception 'save_tables: whoever runs the kitchen' using errcode = '42501';
  end if;
  perform servicio.menu_keys(p_plan, 'a plan', array['location_id', 'version', 'areas']);
  v_place := servicio.menu_id(p_plan -> 'location_id', 'its place');
  v_seen  := servicio.menu_words(p_plan, 'version', 40, false);
  if v_place not in (select public.my_locations())
     or not exists (select 1 from public.location l where l.id = v_place and l.workspace_id = p_workspace_id) then
    raise exception 'save_tables: you do not work at that place' using errcode = '42501';
  end if;
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'save_tables: only a kitchen has tables here' using errcode = 'TD013';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'mesas'), false) then
    raise exception 'save_tables: the tables are not offered now' using errcode = 'TD024';
  end if;
  if jsonb_typeof(p_plan -> 'areas') is distinct from 'array' or jsonb_array_length(p_plan -> 'areas') > 20 then
    raise exception 'save_tables: its areas, twenty at most' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('mesas:' || v_place::text, 0));
  -- Drawn over one that somebody else changed: hers would take off what the other added.
  if v_seen is not null and v_seen <> servicio.table_plan_said(p_workspace_id, v_place) ->> 'version' then
    return jsonb_build_object('saved', false, 'why', 'cambio', 'plan', servicio.table_plan_said(p_workspace_id, v_place));
  end if;

  for v_area, v_n in select e, n from jsonb_array_elements(p_plan -> 'areas') with ordinality u (e, n) loop
    perform servicio.menu_keys(v_area, 'an area', array['id', 'name', 'tables']);
    v_id := servicio.menu_id(v_area -> 'id', 'an area');
    if v_id = any (v_areas) or jsonb_typeof(v_area -> 'tables') is distinct from 'array' then
      raise exception 'save_tables: each area once, with its tables' using errcode = '22023';
    end if;
    v_areas := v_areas || v_id;
    insert into servicio.table_area as a (workspace_id, id, location_id, name, position)
    values (p_workspace_id, v_id, v_place, servicio.menu_words(v_area, 'name', 30, true), v_n)
    on conflict (workspace_id, id) do update set name = excluded.name, position = excluded.position, removed_at = null
     where a.location_id = excluded.location_id;
    if not found then
      raise exception 'save_tables: an area of another place has that id' using errcode = '22023';
    end if;
    for v_table, v_m in select e, n from jsonb_array_elements(v_area -> 'tables') with ordinality u (e, n) loop
      perform servicio.menu_keys(v_table, 'a table', array['id', 'name', 'seats', 'x', 'y']);
      v_t.id    := servicio.menu_id(v_table -> 'id', 'a table');
      v_t.name  := servicio.menu_words(v_table, 'name', 20, true);
      if exists (select 1 from unnest(array['seats', 'x', 'y']) k where coalesce(jsonb_typeof(v_table -> k), 'null') <> 'null'
                    and (jsonb_typeof(v_table -> k) <> 'number' or (v_table ->> k) !~ '^[0-9]{1,2}$')) then
        raise exception 'save_tables: its seats and its square are whole numbers, 99 at most' using errcode = '22023';
      end if;
      v_t.seats := (v_table ->> 'seats')::integer;
      v_t.x     := (v_table ->> 'x')::integer;
      v_t.y     := (v_table ->> 'y')::integer;
      if v_t.seats = 0 or (v_t.x is null) <> (v_t.y is null) then
        raise exception 'save_tables: a seat at least, and a square whole' using errcode = '22023';
      end if;
      -- Two with one name in one area cannot be told apart by who carries the plate.
      if v_t.id = any (v_tables) or (v_id::text || lower(v_t.name)) = any (v_names) then
        raise exception 'save_tables: each table once, and its name once in its area' using errcode = '22023';
      end if;
      v_tables := v_tables || v_t.id;
      v_names  := v_names || (v_id::text || lower(v_t.name));
      insert into servicio.dining_table as t (workspace_id, id, area_id, name, seats, x, y, position)
      values (p_workspace_id, v_t.id, v_id, v_t.name, v_t.seats, v_t.x, v_t.y, v_m)
      on conflict (workspace_id, id) do update
         set area_id = excluded.area_id, name = excluded.name, seats = excluded.seats, x = excluded.x, y = excluded.y, position = excluded.position, removed_at = null
       where exists (select 1 from servicio.table_area a where a.workspace_id = t.workspace_id and a.id = t.area_id and a.location_id = v_place);
      if not found then
        raise exception 'save_tables: a table of another place has that id' using errcode = '22023';
      end if;
    end loop;
  end loop;
  if cardinality(v_tables) > 200 then
    raise exception 'save_tables: two hundred tables at most' using errcode = '22023';
  end if;

  -- One with people at it is not taken off.
  select array_agg(distinct x.id) into v_taken
    from servicio.sitting s, unnest(s.tables) x (id)
   where s.workspace_id = p_workspace_id and s.location_id = v_place and s.freed_at is null and x.id <> all (v_tables)
     and exists (select 1 from servicio.dining_table t where t.workspace_id = p_workspace_id and t.id = x.id and t.removed_at is null);
  if v_taken is not null then
    raise exception 'save_tables: there are people at one of those' using errcode = 'TD041', detail = array_to_string(v_taken, ',');
  end if;
  update servicio.dining_table t set removed_at = now()
    from servicio.table_area a
   where a.workspace_id = t.workspace_id and a.id = t.area_id and a.location_id = v_place
     and t.workspace_id = p_workspace_id and t.removed_at is null and t.id <> all (v_tables);
  update servicio.table_area a set removed_at = now()
   where a.workspace_id = p_workspace_id and a.location_id = v_place and a.removed_at is null and a.id <> all (v_areas);
  return jsonb_build_object('saved', true, 'plan', servicio.table_plan_said(p_workspace_id, v_place));
end;
$$;


-- ----------------------------------------------------------------------------
-- 3. Who is sitting at each
-- ----------------------------------------------------------------------------
create function servicio.sitting_said(p_sitting servicio.sitting)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', p_sitting.id, 'location_id', p_sitting.location_id, 'tables', to_jsonb(p_sitting.tables), 'people', p_sitting.people,
           'opened_at', p_sitting.opened_at, 'by', servicio.signed(p_sitting.workspace_id, p_sitting.by_user, p_sitting.by_person),
           'joined_into', p_sitting.joined_into, 'joined_alone', p_sitting.joined_alone, 'freed_at', p_sitting.freed_at)
$$;

-- Who is at one of those tables now, that is neither `p_but` nor joined with it: the first to sit down.
create function servicio.sitting_at(p_workspace_id uuid, p_location_id uuid, p_tables uuid[], p_but uuid default null)
returns servicio.sitting
language sql
stable
security definer
set search_path = ''
as $$
  select r from servicio.sitting s
    join servicio.sitting r on r.workspace_id = s.workspace_id and r.id = coalesce(s.joined_into, s.id)
   where s.workspace_id = p_workspace_id and s.location_id = p_location_id and s.freed_at is null and s.tables && p_tables
     and (p_but is null or r.id is distinct from (select coalesce(m.joined_into, m.id) from servicio.sitting m where m.workspace_id = p_workspace_id and m.id = p_but))
   order by r.opened_at, r.id limit 1
$$;

-- The tables a call names: at that place, though they were taken off the plan meanwhile.
create function servicio.sitting_tables(p_workspace_id uuid, p_location_id uuid, p_tables jsonb)
returns uuid[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  if jsonb_typeof(p_tables) is distinct from 'array' or jsonb_array_length(p_tables) not between 1 and 20 then
    raise exception 'a sitting has a table, and twenty at most' using errcode = '22023';
  end if;
  select array_agg(distinct servicio.menu_id(e, 'a table')) into v_ids from jsonb_array_elements(p_tables) e;
  if exists (select 1 from unnest(v_ids) i where not exists (
       select 1 from servicio.dining_table t join servicio.table_area a on a.workspace_id = t.workspace_id and a.id = t.area_id
        where t.workspace_id = p_workspace_id and t.id = i and a.location_id = p_location_id)) then
    raise exception 'that table is not at that place' using errcode = '22023';
  end if;
  return v_ids;
end;
$$;

-- What the orders of a sitting owe, and of those joined to it: nothing yet, for no order hangs
-- from one until the next card.
create function servicio.sitting_owes(p_workspace_id uuid, p_sitting_id uuid, p_at timestamptz)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$ select 0::numeric(12,2) $$;

comment on function servicio.sitting_said(servicio.sitting) is 'A sitting as the app is told it. Granted to nobody. 0133.';
comment on function servicio.sitting_at(uuid, uuid, uuid[], uuid) is
  'Who is at one of those tables now, the one they are joined to. Granted to nobody. 0133.';
comment on function servicio.sitting_tables(uuid, uuid, jsonb) is 'The tables a call names, checked. Granted to nobody. 0133.';
comment on function servicio.sitting_owes(uuid, uuid, timestamptz) is 'What a sitting owes, with those joined to it. Granted to nobody. 0133.';
revoke all on function servicio.sitting_said(servicio.sitting)               from public, anon, authenticated;
revoke all on function servicio.sitting_at(uuid, uuid, uuid[], uuid)         from public, anon, authenticated;
revoke all on function servicio.sitting_tables(uuid, uuid, jsonb)            from public, anon, authenticated;
revoke all on function servicio.sitting_owes(uuid, uuid, timestamptz)                     from public, anon, authenticated;

create function public.open_sitting(p_workspace_id uuid, p_sitting jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s     servicio.sitting%rowtype;
  v_old   servicio.sitting%rowtype;
  v_there servicio.sitting%rowtype;
  v_at    timestamptz;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'open_sitting: that kitchen is not one of yours' using errcode = '42501';
  end if;
  perform servicio.sign_as(p_turn);
  perform servicio.menu_keys(p_sitting, 'a sitting', array['id', 'location_id', 'tables', 'people', 'at']);
  v_s.id          := servicio.menu_id(p_sitting -> 'id', 'a sitting');
  v_s.location_id := servicio.menu_id(p_sitting -> 'location_id', 'its place');
  v_s.people      := servicio.sitting_people(p_sitting);
  v_at            := servicio.order_moment(p_sitting, 'at');
  if v_s.location_id not in (select public.my_locations())
     or not exists (select 1 from public.location l where l.id = v_s.location_id and l.workspace_id = p_workspace_id) then
    raise exception 'open_sitting: you do not work at that place' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('mesas:' || v_s.location_id::text, 0));

  -- Sent again after a lost reply: as it is now, wherever they moved since.
  select s.* into v_old from servicio.sitting s where s.workspace_id = p_workspace_id and s.id = v_s.id;
  if found then
    if v_old.location_id <> v_s.location_id then
      raise exception 'open_sitting: another sitting has that id' using errcode = '22023';
    end if;
    -- An order of theirs got here first and seated them, not knowing how many they are.
    if v_old.people is null and v_s.people is not null
       and not exists (select 1 from servicio.sitting_event e where e.workspace_id = p_workspace_id and e.sitting_id = v_old.id and e.kind = 'personas') then
      update servicio.sitting s set people = v_s.people where s.workspace_id = p_workspace_id and s.id = v_old.id returning * into v_old;
    end if;
    return jsonb_build_object('opened', true, 'sitting', servicio.sitting_said(v_old));
  end if;
  perform servicio.must(p_workspace_id, p_turn, 'pedir');
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'open_sitting: only a kitchen has tables here' using errcode = 'TD013';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'mesas'), false) then
    raise exception 'open_sitting: the tables are not offered now' using errcode = 'TD024';
  end if;
  v_s.tables := servicio.sitting_tables(p_workspace_id, v_s.location_id, p_sitting -> 'tables');
  v_there    := servicio.sitting_at(p_workspace_id, v_s.location_id, v_s.tables);
  -- Asked now, who is there is told. Done with no signal, it already happened: joined.
  if v_there.id is not null and v_at is null then
    return jsonb_build_object('opened', false, 'why', 'ocupada', 'sitting', servicio.sitting_said(v_there));
  end if;
  insert into servicio.sitting (workspace_id, id, location_id, tables, people, opened_at, joined_into, joined_alone, by_user)
  values (p_workspace_id, v_s.id, v_s.location_id, v_s.tables, v_s.people, least(coalesce(v_at, now()), now()), v_there.id, v_there.id is not null, auth.uid())
  returning * into v_s;
  return jsonb_build_object('opened', true, 'sitting', servicio.sitting_said(v_s));
end;
$$;

create function servicio.sitting_people(p_from jsonb)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
begin
  if coalesce(jsonb_typeof(p_from -> 'people'), 'null') = 'null' then
    return null;
  end if;
  if jsonb_typeof(p_from -> 'people') <> 'number' or (p_from ->> 'people') !~ '^[1-9][0-9]{0,2}$' then
    raise exception 'how many people: a whole number, 999 at most' using errcode = '22023';
  end if;
  return (p_from ->> 'people')::integer;
end;
$$;
comment on function servicio.sitting_people(jsonb) is 'How many people a call says, or nothing. Granted to nobody. 0133.';
revoke all on function servicio.sitting_people(jsonb) from public, anon, authenticated;

create function public.change_sitting(p_workspace_id uuid, p_sitting_id uuid, p_change jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s     servicio.sitting%rowtype;
  v_o     servicio.sitting%rowtype;
  v_e     servicio.sitting_event%rowtype;
  v_old   servicio.sitting_event%rowtype;
  v_place uuid;
  v_late  boolean := false;
  v_why   text;
begin
  if auth.uid() is null then
    raise exception 'change_sitting requires an authenticated caller' using errcode = '42501';
  end if;
  select s.location_id into v_place from servicio.sitting s
   where s.workspace_id = p_workspace_id and s.id = p_sitting_id
     and s.workspace_id in (select public.my_workspaces()) and s.location_id in (select public.my_locations());
  if not found then
    raise exception 'change_sitting: that sitting is not at one of your kitchens' using errcode = '42501';
  end if;
  perform servicio.sign_as(p_turn);
  perform pg_advisory_xact_lock(hashtextextended('mesas:' || v_place::text, 0));
  select s.* into v_s from servicio.sitting s where s.workspace_id = p_workspace_id and s.id = p_sitting_id;

  perform servicio.menu_keys(p_change, 'a change', array['id', 'kind', 'tables', 'with', 'people', 'at']);
  v_e.id          := servicio.menu_id(p_change -> 'id', 'a change');
  v_e.kind        := servicio.menu_words(p_change, 'kind', 20, true);
  v_e.people      := servicio.sitting_people(p_change);
  v_e.happened_at := greatest(least(coalesce(servicio.order_moment(p_change, 'at'), now()), now()), v_s.opened_at);
  if v_e.kind not in ('mover', 'juntar', 'separar', 'personas', 'liberar', 'reabrir')
     or (coalesce(jsonb_typeof(p_change -> 'tables'), 'null') <> 'null' and v_e.kind not in ('mover', 'separar'))
     or (v_e.kind = 'mover' and coalesce(jsonb_typeof(p_change -> 'tables'), 'null') = 'null')
     or (v_e.kind = 'juntar') <> (coalesce(jsonb_typeof(p_change -> 'with'), 'null') <> 'null')
     or (v_e.people is not null and v_e.kind <> 'personas') then
    raise exception 'change_sitting: mover with its tables, juntar with whom, separar, personas, liberar or reabrir' using errcode = '22023';
  end if;
  select e.* into v_old from servicio.sitting_event e where e.workspace_id = p_workspace_id and e.id = v_e.id;
  if found then
    if (v_old.sitting_id, v_old.kind) is distinct from (p_sitting_id, v_e.kind) then
      raise exception 'change_sitting: another change has that id' using errcode = '22023';
    end if;
    return jsonb_build_object('changed', true, 'sitting', servicio.sitting_said(v_s));
  end if;
  perform servicio.must(p_workspace_id, p_turn, 'pedir');

  if coalesce(jsonb_typeof(p_change -> 'tables'), 'null') <> 'null' then
    v_e.tables := servicio.sitting_tables(p_workspace_id, v_place, p_change -> 'tables');
  end if;
  if v_e.kind = 'juntar' then
    v_e.other_id := servicio.menu_id(p_change -> 'with', 'whom they join');
    select r.* into v_o from servicio.sitting s join servicio.sitting r on r.workspace_id = s.workspace_id and r.id = coalesce(s.joined_into, s.id)
     where s.workspace_id = p_workspace_id and s.id = v_e.other_id and s.location_id = v_place;
    if not found or v_e.other_id = p_sitting_id then
      raise exception 'change_sitting: with another sitting of that place' using errcode = '22023';
    end if;
  end if;

  -- What is no longer so is answered, and nothing is written.
  if (v_s.freed_at is null) = (v_e.kind = 'reabrir') then
    v_why := case when v_s.freed_at is null then 'abierta' else 'libre' end;
  elsif v_e.kind = 'juntar' and v_o.freed_at is not null then
    v_why := 'libre';
  elsif v_e.kind = 'separar' and v_s.joined_into is null then
    v_why := 'sola';
  elsif v_e.kind in ('mover', 'reabrir') or (v_e.kind = 'separar' and v_e.tables is not null) then
    v_o := servicio.sitting_at(p_workspace_id, v_place,
             case when v_e.kind = 'reabrir' then (select array_agg(distinct x) from servicio.sitting s, unnest(s.tables) x
                                                   where s.workspace_id = p_workspace_id and s.freed_with = v_s.freed_with) else v_e.tables end, p_sitting_id);
    if v_o.id is not null then
      return jsonb_build_object('changed', false, 'why', 'ocupada', 'sitting', servicio.sitting_said(v_s), 'there', servicio.sitting_said(v_o));
    end if;
  end if;
  if v_why is not null then
    return jsonb_build_object('changed', false, 'why', v_why, 'sitting', servicio.sitting_said(v_s));
  end if;

  -- Two phones: the later tap stays, whichever arrives last.
  if v_e.kind in ('mover', 'personas') then
    v_late := exists (select 1 from servicio.sitting_event e where e.workspace_id = p_workspace_id and e.sitting_id = p_sitting_id
                         and (e.kind = v_e.kind or (v_e.kind = 'mover' and e.tables is not null)) and e.happened_at > v_e.happened_at);
  elsif v_e.kind = 'liberar' then
    v_e.owed := servicio.sitting_owes(p_workspace_id, p_sitting_id, v_e.happened_at);
  end if;
  insert into servicio.sitting_event (workspace_id, id, sitting_id, kind, tables, other_id, people, owed, happened_at, by_user)
  values (p_workspace_id, v_e.id, p_sitting_id, v_e.kind, v_e.tables, v_e.other_id, v_e.people, v_e.owed, v_e.happened_at, auth.uid());

  if v_e.kind = 'mover' and not v_late then
    update servicio.sitting s set tables = v_e.tables where s.workspace_id = p_workspace_id and s.id = p_sitting_id;
  elsif v_e.kind = 'personas' and not v_late then
    update servicio.sitting s set people = v_e.people where s.workspace_id = p_workspace_id and s.id = p_sitting_id;
  elsif v_e.kind = 'juntar' and v_o.id is distinct from coalesce(v_s.joined_into, v_s.id) then
    -- Those who were joined to it go along: one level, always.
    update servicio.sitting s set joined_into = v_o.id, joined_alone = false
     where s.workspace_id = p_workspace_id and (s.id = p_sitting_id or s.joined_into = p_sitting_id) and s.freed_at is null;
  elsif v_e.kind = 'separar' then
    update servicio.sitting s set joined_into = null, joined_alone = false, tables = coalesce(v_e.tables, s.tables)
     where s.workspace_id = p_workspace_id and s.id = p_sitting_id;
  elsif v_e.kind = 'liberar' then
    update servicio.sitting s set freed_at = v_e.happened_at, freed_with = v_e.id
     where s.workspace_id = p_workspace_id and s.freed_at is null
       and (s.id = p_sitting_id or (s.joined_into = p_sitting_id and s.opened_at <= v_e.happened_at));
    -- Who sat down after that moment, while it had not arrived, was never with them: they stay, on their own.
    update servicio.sitting s set joined_into = null, joined_alone = false
     where s.workspace_id = p_workspace_id and s.joined_into = p_sitting_id and s.freed_at is null;
  elsif v_e.kind = 'reabrir' then
    update servicio.sitting s set freed_at = null, freed_with = null
     where s.workspace_id = p_workspace_id and s.freed_with = v_s.freed_with;
    -- Reopened alone: on its own if whom it was joined to is gone, and with whoever they are joined to now. One level, always.
    update servicio.sitting s set joined_into = case when r.freed_at is null then coalesce(r.joined_into, r.id) end, joined_alone = s.joined_alone and r.freed_at is null
      from servicio.sitting r
     where s.workspace_id = p_workspace_id and s.id = p_sitting_id and r.workspace_id = s.workspace_id and r.id = s.joined_into;
  end if;
  select s.* into v_s from servicio.sitting s where s.workspace_id = p_workspace_id and s.id = p_sitting_id;
  return jsonb_build_object('changed', true, 'sitting', servicio.sitting_said(v_s)) || case when v_e.kind = 'liberar' then jsonb_build_object('owed', v_e.owed::text) else '{}'::jsonb end;
end;
$$;

create function public.kitchen_tables(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_tables: that kitchen is not one of yours' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'mesas'), false),
    'places', (select coalesce(jsonb_agg(servicio.table_plan_said(p_workspace_id, l.id) order by l.created_at, l.id), '[]'::jsonb)
                 from public.location l where l.workspace_id = p_workspace_id and l.id in (select public.my_locations())),
    'sittings', (select coalesce(jsonb_agg(servicio.sitting_said(s) order by s.opened_at, s.id), '[]'::jsonb)
                   from servicio.sitting s
                  where s.workspace_id = p_workspace_id and s.freed_at is null and s.location_id in (select public.my_locations())));
end;
$$;

comment on function public.save_tables(uuid, jsonb, uuid) is
  'Whoever runs the kitchen draws a place: p_plan is {location_id, version: of the plan she had before her, areas: [{id, '
  'name, tables: [{id, name, seats, x, y}]}]}, whole; what it leaves out is hidden. Answers {saved: true, plan} or {saved: '
  'false, why: cambio, plan} when somebody else changed it. 42501, TD013, TD024, 22023, TD041 (people at one it takes '
  'off: details are their tables). 0133.';
comment on function public.open_sitting(uuid, jsonb, uuid) is
  'Seats people: p_sitting is {id, location_id, tables: [ids], people, at}. Answers {opened: true, sitting: {id, location_id, '
  'tables, people, opened_at, by, joined_into, joined_alone, freed_at}} or, asked with no `at`, {opened: false, why: ocupada, '
  'sitting: who is there}; with `at` it is kept, joined to them. 42501, TD013, TD024, TD039, TD040, 22023. 0133.';
comment on function public.change_sitting(uuid, uuid, jsonb, uuid) is
  'One thing done to a sitting: p_change is {id, kind: mover (tables), juntar (with), separar (tables, if it goes to '
  'others), personas (people), liberar or reabrir, at}. Answers {changed: true, sitting; liberar, owed} or {changed: false, '
  'why: ocupada (there: who is), libre, abierta or sola, sitting}. 42501, TD039, TD040, 22023. 0133.';
comment on function public.kitchen_tables(uuid) is
  'Any member: {offered, places: [{location_id, version, areas: [{id, name, tables: [{id, name, seats, x, y}]}]}], sittings: '
  'those not freed, as open_sitting tells them}, of the places where she works. 42501. 0133.';
revoke all on function public.save_tables(uuid, jsonb, uuid)          from public, anon;
revoke all on function public.open_sitting(uuid, jsonb, uuid)         from public, anon;
revoke all on function public.change_sitting(uuid, uuid, jsonb, uuid) from public, anon;
revoke all on function public.kitchen_tables(uuid)                    from public, anon;
grant execute on function public.save_tables(uuid, jsonb, uuid)          to authenticated;
grant execute on function public.open_sitting(uuid, jsonb, uuid)         to authenticated;
grant execute on function public.change_sitting(uuid, uuid, jsonb, uuid) to authenticated;
grant execute on function public.kitchen_tables(uuid)                    to authenticated;


-- ----------------------------------------------------------------------------
-- 4. Each kitchen's own choice: `0131`'s two functions, with one name more
-- ----------------------------------------------------------------------------
alter table servicio.kitchen_feature drop constraint kitchen_feature_known;
alter table servicio.kitchen_feature add constraint kitchen_feature_known
  check (feature in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas'));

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
                                  order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas'], f.feature)),
                                 '[]'::jsonb)
                   from servicio.kitchen_feature f
                  where f.workspace_id = p_workspace_id),
    -- What Wera offers now, in the same order.
    'available', (select coalesce(jsonb_agg(s.name
                                   order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas'], s.name)),
                                  '[]'::jsonb)
                    from servicio.feature_switch s
                   where s.is_on and s.name in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas')),
    'proximamente', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'proximamente'), false),
    'menu_requests', (select count(*)::integer from servicio.menu_request m where m.workspace_id = p_workspace_id)
  );
end;
$$;

comment on function public.my_kitchen_features(uuid) is
  'Any member of a kitchen: {features: [{feature, state, since}] — her choices, in the '
  'fixed order tarjeta, promociones, numeros, menu, pedidos, caja, insumos, mesas —, available: the features Wera '
  'offers now, proximamente: whether every Próximamente shows, menu_requests: how many times '
  'she told us about the menu}. 42501 when it is not one of hers. 0081, plan 10.9a-i; 0114, 0124, 0131, 0133.';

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
    if v_feature not in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas') then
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

  -- A table holds orders: with none taken it is nothing.
  if p_choices ->> 'mesas' = 'on' and coalesce(p_choices ->> 'pedidos', (select f.state from servicio.kitchen_feature f
       where f.workspace_id = p_workspace_id and f.feature = 'pedidos')) is distinct from 'on' then
    raise exception 'set_kitchen_features: mesas needs pedidos' using errcode = '22023';
  end if;

  for v_feature, v_value in select e.key, e.value from jsonb_each(p_choices) e
                             order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja', 'insumos', 'mesas'], e.key) loop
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
        end || '.');
    end if;
  end loop;

  return public.my_kitchen_features(p_workspace_id);
end;
$$;

comment on function public.set_kitchen_features(uuid, jsonb) is
  'The owner of a kitchen chooses what it uses: p_choices is {feature: state} — tarjeta, '
  'promociones, numeros, menu, pedidos, caja, insumos, mesas; on, off or interesada — one or several, all checked '
  'before any is written; a retry keeps the moment. A feature becoming interesada (Me '
  'interesa) queues a Discord line naming nobody. Answers my_kitchen_features. 42501 not the '
  'owner, TD013 a shop, 22023 an unknown feature or state, TD024 on while Wera has it '
  'switched off. 0081, plan 10.9a-i; 0114, 0124, 0131, 0133.';

