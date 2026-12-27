-- ============================================================================
-- 0144 — the places of a kitchen: opening and closing one, and who works at which
-- ============================================================================
-- `E8-1` of delivery 8 of Wera Cocina, its database, first of four.
--
-- ⚠️ BORN OFF, with Wera's switch `sucursales`: until it is on no place is added and nobody is given one, and
-- a kitchen of one place answers what it answered (`supabase/tests/0144_…` holds it, read by read).
--
-- A PLACE IS A `public.location` (ADR-035 §2.3), and what is of one already says which: orders, tables, tills, supplies,
-- purchases and waste. The menu, the recipes, the promotions and the card are the kitchen's, of every place.
--
-- WHAT IS HERE:
--   1. `servicio.place_closed`: a place no longer in use. ⚠️ A MARK AND NOT `is_active`, which `my_locations()` drops: its sales
--      stay in her numbers, and one made there with no signal is written when it arrives. It publishes nothing new (TD045).
--   2. Who works where. An account of the staff, by `member_location`, as always. One with only a name and a PIN,
--      `servicio.person_place`: none is every place, as the people there are today. And a manager of some places alone.
--   3. `kitchen_places`, `save_place`; `save_person` takes `places`.
--   4. What was done at a place before she left it is still written, for seven days. ⚠️ A SALE MADE BEFORE SHE LEFT, AND ITS CHARGE,
--      WHENEVER THEY ARRIVE: the food went out and the money came in. The rest is refused after that, and her phone says so.
--
-- ⚠️⚠️ THE RULE SHARED WITH WERA TIENDA IS NOT TOUCHED: neither `my_locations()`, `my_role()`, `has_role()` nor a policy. A manager
-- of some places alone is, for that rule, STAFF of those places, so every read and every policy already keeps her out of
-- the others; `servicio.place_lead` gives her back, inside a kitchen, what a manager does there. What forgets to ask for
-- it gives her less, never more. ⚠️ What is every place's stays with who runs them all: the menu, recipes, promotions,
-- the team, each app's commission (`de_todas`, a new power of `0121`'s list).
--
-- ⚠️ THE WALL IS THE LOGIN. A tablet with the owner's own account reaches every place whoever enters her PIN: one that
-- stays at a place needs an account of that place. A PIN of another place does not enter there, though.
--
-- THE REFUSALS: 42501, not hers to say. TD013 a shop. TD024 while it is switched off. TD045, publishing at a closed place.
-- ============================================================================

insert into servicio.feature_switch (name, is_on) values ('sucursales', false);


-- ----------------------------------------------------------------------------
-- 1. What is kept
-- ----------------------------------------------------------------------------
create table servicio.place_closed (
  workspace_id uuid not null,
  location_id  uuid not null primary key,
  closed_at    timestamptz not null default now(),
  by_user      uuid not null,
  foreign key (location_id, workspace_id) references public.location (id, workspace_id) on delete cascade
);
comment on table servicio.place_closed is 'A place of a kitchen no longer in use: what it sold stays, and nothing new is published there. Opened again, the row goes. 0144.';

create table servicio.place_lead (
  workspace_id uuid not null,
  member_id    uuid not null primary key,
  since        timestamptz not null default now(),
  foreign key (member_id, workspace_id) references public.workspace_member (id, workspace_id) on delete cascade
);
comment on table servicio.place_lead is 'A member of the staff who, at the places member_location gives her, does what a manager does there. 0144.';

create table servicio.person_place (
  workspace_id uuid not null,
  person_id    uuid not null,
  location_id  uuid not null,
  primary key (workspace_id, person_id, location_id),
  foreign key (workspace_id, person_id)   references servicio.person (workspace_id, id) on delete cascade,
  foreign key (location_id, workspace_id) references public.location (id, workspace_id) on delete cascade
);
create index person_place_location on servicio.person_place (location_id);
comment on table servicio.person_place is 'Where one with a name and a PIN and no account works; with no row, everywhere. Of one with an account it says nothing. 0144.';

create table servicio.place_left (
  workspace_id uuid not null,
  user_id      uuid not null,
  location_id  uuid not null,
  left_at      timestamptz not null default now(),
  primary key (user_id, location_id),
  foreign key (location_id, workspace_id) references public.location (id, workspace_id) on delete cascade
);
create index place_left_location on servicio.place_left (location_id);
comment on table servicio.place_left is 'When an account stopped working at a place: what it did there with no signal is still written for seven days. 0144.';

revoke all on servicio.place_closed, servicio.place_lead, servicio.person_place, servicio.place_left from public, anon, authenticated;

-- ⚠️ Her role said again (a new invitation, or taken off the team) is the last word: what was given beside it goes.
create function servicio.no_place_lead()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from servicio.place_lead d where d.member_id = new.id;
  return null;
end;
$$;
revoke all on function servicio.no_place_lead() from public, anon, authenticated;
create trigger a_role_is_the_last_word after update of role, is_active on public.workspace_member
  for each row execute function servicio.no_place_lead();

-- ⚠️ WRITTEN BY WHAT HAPPENS AND NOT BY WHO DOES IT: an invitation and a request (`0036`, `0055`) change where she works too, and
-- know nothing of this. A shop's rows are left alone.
create function servicio.a_place_is_left()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    delete from servicio.place_left x using public.workspace_member m
     where m.id = new.member_id and x.user_id = m.user_id and x.location_id = new.location_id;
  elsif tg_op = 'DELETE' then
    -- Her account or the place itself gone, there is nobody or nowhere; and who runs every one has left none.
    insert into servicio.place_left (workspace_id, user_id, location_id)
    select old.workspace_id, m.user_id, l.id
      from public.workspace_member m
      join public.location l on l.id = old.location_id and l.workspace_id = m.workspace_id
      join public.workspace w on w.id = m.workspace_id and w.kind = 'cocina'
     where m.id = old.member_id and m.is_active and m.role = 'staff'
    on conflict (user_id, location_id) do update set left_at = now();
  elsif new.role = 'staff' then
    -- She ran every one, and helps at some: those are written right after, and are not left.
    insert into servicio.place_left (workspace_id, user_id, location_id)
    select new.workspace_id, new.user_id, l.id
      from public.location l join public.workspace w on w.id = l.workspace_id and w.kind = 'cocina'
     where l.workspace_id = new.workspace_id and not exists (select 1 from public.member_location ml where ml.member_id = new.id and ml.location_id = l.id)
    on conflict (user_id, location_id) do update set left_at = now();
  else
    delete from servicio.place_left x where x.user_id = new.user_id and x.workspace_id = new.workspace_id;
  end if;
  return null;
end;
$$;
revoke all on function servicio.a_place_is_left() from public, anon, authenticated;
create trigger a_place_is_left after insert or delete on public.member_location
  for each row execute function servicio.a_place_is_left();
create trigger every_place_is_left after update of role on public.workspace_member
  for each row when (old.role is distinct from new.role and old.is_active and (old.role = 'staff' or new.role = 'staff'))
  execute function servicio.a_place_is_left();


-- ----------------------------------------------------------------------------
-- 2. Who works where
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION servicio.person_level(p_person servicio.person)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(p_person.level::text, (select case when m.role = 'staff' and exists (select 1 from servicio.place_lead d where d.workspace_id = m.workspace_id and d.member_id = m.id)
                                              then 'manager' else m.role::text end
                                     from public.workspace_member m
                                    where m.workspace_id = p_person.workspace_id and m.user_id = p_person.user_id))
$function$;

create function servicio.person_places(p_person servicio.person)
returns uuid[]
language sql
stable
set search_path = ''
as $$
  select case when p_person.user_id is null
    then (select array_agg(x.location_id) from servicio.person_place x where x.workspace_id = p_person.workspace_id and x.person_id = p_person.id)
    else (select case when m.role = 'staff' then coalesce((select array_agg(ml.location_id) from public.member_location ml where ml.member_id = m.id), '{}') end
            from public.workspace_member m where m.workspace_id = p_person.workspace_id and m.user_id = p_person.user_id) end
$$;
comment on function servicio.person_places(servicio.person) is 'Where she works; null is every place. Granted to nobody. 0144.';

create function servicio.person_here(p_person servicio.person)
returns boolean
language sql
stable
set search_path = ''
as $$
  select servicio.person_places(p_person) is null
      or exists (select 1 from unnest(servicio.person_places(p_person)) x where x in (select public.my_locations()))
$$;
comment on function servicio.person_here(servicio.person) is 'Whether she works at a place this login works at. Granted to nobody. 0144.';

create function servicio.person_seen(p_person servicio.person)
returns boolean
language sql
stable
set search_path = ''
as $$
  select servicio.person_here(p_person) or (select count(*) from public.location l where l.workspace_id = p_person.workspace_id) < 2
$$;
comment on function servicio.person_seen(servicio.person) is
  'Whether this login is told of her: she works where it does, or there is one place. ⚠️ Who works at another is not its to know. Granted to nobody. 0144.';

create function servicio.places_to_write()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select public.my_locations()
  union
  select x.location_id from servicio.place_left x
   where x.user_id = auth.uid() and x.left_at > now() - interval '7 days' and x.workspace_id in (select public.my_workspaces())
$$;
comment on function servicio.places_to_write() is
  'Where this login works, and where it worked until less than seven days ago: what a phone did there with no signal is '
  'written when it arrives. ⚠️ For writing alone: what is read asks my_locations(). Granted to nobody. 0144.';

create function servicio.sold_there(p_location_id uuid, p_at text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_location_id in (select servicio.places_to_write())
      or exists (select 1 from servicio.place_left x
                  where x.user_id = auth.uid() and x.location_id = p_location_id and x.workspace_id in (select public.my_workspaces())
                    and x.left_at >= case when pg_input_is_valid(p_at, 'timestamptz') then p_at::timestamptz end)
$$;
comment on function servicio.sold_there(uuid, text) is
  'Whether this login may write a sale, or its charge, of that place and moment: where it writes, or where it worked then. '
  '⚠️ With no end: a sale is never lost for arriving late. Granted to nobody. 0144.';

create function servicio.order_to_charge(p_workspace_id uuid, p_order_id uuid, p_at timestamptz)
returns servicio.kitchen_order
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o servicio.kitchen_order%rowtype;
begin
  select o.* into v_o from servicio.kitchen_order o
   where o.workspace_id = p_workspace_id and o.id = p_order_id and o.workspace_id in (select public.my_workspaces())
     and servicio.sold_there(o.location_id, p_at::text)
   for update;
  -- Not hers: said by the one that says it for every other thing done to an order.
  return case when found then v_o else servicio.order_mine(p_workspace_id, p_order_id) end;
end;
$$;
comment on function servicio.order_to_charge(uuid, uuid, timestamptz) is
  'An order this login may charge at that moment (sold_there), held until the end; 42501 otherwise. Granted to nobody. 0144.';

create function servicio.set_person_places(p_workspace_id uuid, p_person_id uuid, p_places jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_p      servicio.person%rowtype;
  v_m      public.workspace_member%rowtype;
  v_places uuid[];
begin
  if not coalesce(public.has_role(p_workspace_id, 'owner'), false) then
    raise exception 'save_person: only the owner says where somebody works' using errcode = '42501';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'sucursales'), false) then
    raise exception 'save_person: places are not offered now' using errcode = 'TD024';
  end if;
  if jsonb_typeof(p_places) = 'array' then
    select array_agg(distinct servicio.menu_id(e, 'a place')) into v_places from jsonb_array_elements(p_places) e;
    if v_places is null or exists (select 1 from unnest(v_places) x
                                    where not exists (select 1 from public.location l where l.id = x and l.workspace_id = p_workspace_id and l.is_active)) then
      raise exception 'save_person: at least one place, and of this kitchen' using errcode = '22023';
    end if;
  elsif jsonb_typeof(p_places) is distinct from 'null' then
    raise exception 'save_person: her places, or null for every one' using errcode = '22023';
  end if;

  select p.* into v_p from servicio.person p where p.workspace_id = p_workspace_id and p.id = p_person_id;
  if v_p.user_id is null then
    delete from servicio.person_place x where x.workspace_id = p_workspace_id and x.person_id = p_person_id;
    insert into servicio.person_place (workspace_id, person_id, location_id) select p_workspace_id, p_person_id, x from unnest(v_places) x;
    return;
  end if;

  select m.* into v_m from public.workspace_member m where m.workspace_id = p_workspace_id and m.user_id = v_p.user_id for update;
  if v_m.role = 'owner' then
    raise exception 'save_person: the owner works at every place' using errcode = '22023';
  end if;
  if v_places is null and servicio.person_level(v_p) = 'staff' then
    raise exception 'save_person: who helps with an account works at the places she is given' using errcode = '22023';
  end if;
  -- What reaches a place this login leaves today is still written for a while: `a_place_is_left` says which.
  if servicio.person_level(v_p) = 'manager' then
    -- ⚠️ The role first: the trigger takes the lead off, and it is given after.
    update public.workspace_member m set role = case when v_places is null then 'manager' else 'staff' end::public.workspace_role
     where m.id = v_m.id;
    if v_places is not null then
      insert into servicio.place_lead (workspace_id, member_id) values (p_workspace_id, v_m.id);
    end if;
  end if;
  delete from public.member_location ml where ml.member_id = v_m.id and (v_places is null or ml.location_id <> all (v_places));
  insert into public.member_location (workspace_id, member_id, location_id)
  select p_workspace_id, v_m.id, x from unnest(v_places) x on conflict do nothing;
end;
$$;
comment on function servicio.set_person_places(uuid, uuid, jsonb) is
  'save_person''s `places`. A manager with an account given some is one of those alone: staff for the shared rule, and `place_lead`. Granted to nobody. 0144.';


CREATE OR REPLACE FUNCTION servicio.power(p_workspace_id uuid, p_turn uuid, p_what text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_t      servicio.person_turn%rowtype;
  v_p      servicio.person%rowtype;
  v_level  text;
  v_posts  text[];
  v_sure   boolean := true;
  v_may    text;
  v_places uuid[];
begin
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false) then
    return 'si';
  end if;
  if p_turn is not null then
    select t.* into v_t from servicio.person_turn t where t.workspace_id = p_workspace_id and t.id = p_turn;
  end if;
  if v_t.by_user = auth.uid() then
    select p.* into v_p from servicio.person p where p.workspace_id = p_workspace_id and p.id = v_t.person_id;
    v_sure  := v_t.checked = 'pin' and v_t.closed_at is null and v_t.created_at > now() - interval '16 hours'
               and servicio.person_works(v_p);
    v_level := case when v_sure then servicio.person_level(v_p) else 'staff' end;
    -- With no posts, or a manager not proved to be one: any post's.
    v_posts := case when servicio.person_level(v_p) <> 'staff' or v_p.posts = '{}'
                    then array['caja', 'mesas', 'cocina', 'reparto', 'compras'] else v_p.posts end;
  else
    select p.* into v_p from servicio.person p where p.workspace_id = p_workspace_id and p.user_id = auth.uid();
    -- Her role, or a manager of some places alone (`0144`).
    v_level := coalesce(servicio.person_level(v_p), public.my_role(p_workspace_id)::text);
    -- A device with nobody entered does the ordinary of any post; what needs a PIN needs it.
    v_posts := case when servicio.is_device(auth.uid()) then array['caja', 'mesas', 'cocina', 'reparto', 'compras']
                    when v_p.posts <> '{}' then v_p.posts else array[''] end;
  end if;

  if v_level = 'owner' then
    return 'si';
  end if;
  v_places := servicio.person_places(v_p);
  if v_places is not null and v_level = 'manager' and (
    -- ⚠️ `0144`: a manager of some places leaves alone what is every place's.
    p_what in ('de_todas', 'promociones', 'equipo')
    -- And with her PIN on a login that reaches more places than hers, she reads none of what is by place.
    or (p_what in ('numeros', 'historial', 'ver_esperado') and exists (select 1 from public.location l
         where l.workspace_id = p_workspace_id and l.id in (select public.my_locations()) and l.id <> all (v_places)))
  ) then
    return 'no';
  end if;
  if exists (select 1 from servicio.level_powers() l where l.what = p_what) then
    return case when v_level <> 'manager' then 'no'
                else (select case l.manager when 'regla' then case when servicio.manager_may(p_workspace_id, p_what) then 'si' else 'no' end
                                            else l.manager end from servicio.level_powers() l where l.what = p_what) end;
  elsif v_level = 'manager' then
    return 'si';
  end if;
  select w.may into v_may from servicio.post_powers() w where w.what = p_what and w.post = any (v_posts)
   order by array_position(array['si', 'domicilio', 'pin'], w.may) limit 1;
  if v_may = 'pin' and p_turn is not null and v_t.id is null then
    return 'turno';
  end if;
  return coalesce(v_may, 'no');
end;
$function$;

CREATE OR REPLACE FUNCTION servicio.level_powers()
 RETURNS TABLE(what text, manager text)
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  values ('ver_esperado', 'si'), ('menu', 'si'), ('historial', 'si'), ('sucursales', 'no'), ('de_todas', 'si'),
         ('promociones', 'regla'), ('numeros', 'regla'), ('equipo', 'regla')
$function$;

CREATE OR REPLACE FUNCTION servicio.person_answer(p_person servicio.person)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'id', p_person.id, 'name', servicio.person_name(p_person), 'level', servicio.person_level(p_person),
    'posts', to_jsonb(p_person.posts), 'works', servicio.person_works(p_person),
    'has_account', p_person.user_id is not null, 'me', coalesce(p_person.user_id = auth.uid(), false),
    -- Whose membership it is, for the owner, who is the one that ends it. Never another owner's.
    'user_id', case when servicio.person_level(p_person) <> 'owner' and coalesce(public.has_role(p_person.workspace_id, 'owner'), false)
                    then p_person.user_id end,
    -- Where she works, of the places the caller works at; null is every one. `0144`.
    'places', case when servicio.person_places(p_person) is not null then
      (select coalesce(jsonb_agg(x order by x), '[]'::jsonb) from unnest(servicio.person_places(p_person)) x where x in (select public.my_locations())) end,
    'has_pin', n.person_id is not null,
    'pin_closed', case when n.wrong >= 20 then 'hasta_cambiarlo' when n.closed_until > now() then 'un_rato' end,
    'pin_closed_until', case when n.wrong < 20 and n.closed_until > now() then n.closed_until end)
    from (select 1) x
    left join servicio.person_pin n on n.workspace_id = p_person.workspace_id and n.person_id = p_person.id
$function$;

CREATE OR REPLACE FUNCTION public.my_team(p_workspace_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'my_team: that business is not one of yours' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false),
    'people', (select coalesce(jsonb_agg(servicio.person_answer(p) order by p.created_at, p.id), '[]'::jsonb)
                 from servicio.person p where p.workspace_id = p_workspace_id and servicio.person_works(p) and servicio.person_seen(p)));
end;
$function$;

CREATE OR REPLACE FUNCTION public.open_turn(p_workspace_id uuid, p_turn jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_t      servicio.person_turn%rowtype;
  v_p      servicio.person%rowtype;
  v_no     jsonb;
  v_pin    text;
  v_person uuid;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'open_turn: that business is not one of yours' using errcode = '42501';
  end if;
  perform servicio.menu_keys(p_turn, 'a turn', array['id', 'person_id', 'pin', 'checked', 'at']);
  v_t.workspace_id := p_workspace_id;
  v_t.id           := servicio.menu_id(p_turn -> 'id', 'a turn');
  v_person         := servicio.menu_id(p_turn -> 'person_id', 'a turn''s person');
  v_pin            := servicio.menu_words(p_turn, 'pin', 20, false);
  v_t.checked      := servicio.menu_words(p_turn, 'checked', 20, false);
  if (v_pin is null) = (v_t.checked is null) or coalesce(v_t.checked, 'aparato') not in ('aparato', 'sin_revisar') then
    raise exception 'open_turn: a PIN, or how the device checked it: aparato or sin_revisar' using errcode = '22023';
  end if;
  v_t.opened_at := least(coalesce(servicio.order_moment(p_turn, 'at'), now()), now());

  perform pg_advisory_xact_lock(hashtextextended('turn:' || v_t.id::text, 0));
  select p.* into v_p from servicio.person p where p.workspace_id = p_workspace_id and p.id = v_person;
  if not found then
    raise exception 'open_turn: nobody with that id' using errcode = '22023';
  end if;

  -- ⚠️ SENT AGAIN after a lost reply, it is the same turn.
  if exists (select 1 from servicio.person_turn t where t.workspace_id = p_workspace_id and t.id = v_t.id) then
    select t.* into v_t from servicio.person_turn t where t.workspace_id = p_workspace_id and t.id = v_t.id;
    if v_t.by_user <> auth.uid() or v_t.person_id <> v_person then
      raise exception 'open_turn: another turn has that id' using errcode = '22023';
    end if;
    return jsonb_build_object('entered', true, 'turn', v_t.id, 'checked', v_t.checked, 'person', servicio.person_answer(v_p));
  end if;

  if v_pin is not null and not servicio.person_here(v_p) then
    return jsonb_build_object('entered', false, 'why', 'otra_sucursal');
  end if;
  if v_pin is not null then
    v_no := servicio.pin_refused(v_p, v_pin);
    if v_no is not null then
      return jsonb_build_object('entered', false) || v_no;
    end if;
    v_t.checked := 'pin';
  elsif v_t.checked = 'aparato'
        and not exists (select 1 from servicio.person_turn t where t.workspace_id = p_workspace_id
                           and t.person_id = v_person and t.by_user = auth.uid() and t.checked = 'pin') then
    -- ⚠️ A device cannot have checked who never entered with her PIN under its login. What was
    -- sold is kept all the same, and says so.
    v_t.checked := 'sin_revisar';
  end if;

  insert into servicio.person_turn (workspace_id, id, person_id, by_user, checked, opened_at)
  values (p_workspace_id, v_t.id, v_person, auth.uid(), v_t.checked, v_t.opened_at)
  returning * into v_t;
  perform servicio.sign_completed(v_t);
  return jsonb_build_object('entered', true, 'turn', v_t.id, 'checked', v_t.checked, 'person', servicio.person_answer(v_p));
end;
$function$;

CREATE OR REPLACE FUNCTION public.allow_once(p_workspace_id uuid, p_permit jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_p       servicio.person%rowtype;
  v_what    text;
  v_pin     text;
  v_amount  numeric;
  v_targets uuid[];
  v_no      jsonb;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'allow_once: that business is not one of yours' using errcode = '42501';
  end if;
  perform servicio.menu_keys(p_permit, 'a permission', array['person_id', 'pin', 'what', 'targets', 'amount']);
  v_what   := servicio.menu_words(p_permit, 'what', 20, true);
  v_pin    := servicio.menu_words(p_permit, 'pin', 20, true);
  v_amount := servicio.menu_money(p_permit, 'amount', 0.01);
  select array_agg(servicio.menu_id(e, 'what it is for')) into v_targets from jsonb_array_elements(servicio.menu_list(p_permit, 'targets', 100)) e;
  if v_what not in ('devolver', 'descuento', 'movimiento', 'cajon') or v_targets is null then
    raise exception 'allow_once: devolver, descuento, movimiento or cajon, and what it is for' using errcode = '22023';
  end if;
  select p.* into v_p from servicio.person p
   where p.workspace_id = p_workspace_id and p.id = servicio.menu_id(p_permit -> 'person_id', 'who allows it');
  -- Said before the PIN is tried, so that it is no way to try somebody else's.
  if v_p.id is null or coalesce(servicio.person_level(v_p), 'staff') = 'staff' then
    return jsonb_build_object('allowed', false, 'why', 'no_puede');
  end if;
  if not servicio.person_here(v_p) then
    return jsonb_build_object('allowed', false, 'why', 'otra_sucursal');
  end if;
  v_no := servicio.pin_refused(v_p, v_pin);
  if v_no is not null then
    return jsonb_build_object('allowed', false) || v_no;
  end if;
  insert into servicio.permit as m (workspace_id, what, target_id, amount, person_id, by_user)
  select p_workspace_id, v_what, x, v_amount, v_p.id, auth.uid() from (select distinct unnest(v_targets) x) y
  on conflict (workspace_id, what, target_id) do update
     set amount = excluded.amount, person_id = excluded.person_id, by_user = excluded.by_user, given_at = now()
   where m.used_at is null;
  return jsonb_build_object('allowed', true, 'by', servicio.person_name(v_p));
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_person(p_workspace_id uuid, p_person jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id    uuid := servicio.menu_id(p_person -> 'id', 'a person');
  v_p     servicio.person%rowtype := servicio.person_mine(p_workspace_id, v_id, false);
  v_name  text;
  v_level text;
  v_posts text[];
begin
  perform servicio.menu_keys(p_person, 'a person', array['id', 'name', 'level', 'posts', 'places']);
  v_name  := servicio.menu_words(p_person, 'name', 60, false);
  v_level := servicio.menu_words(p_person, 'level', 20, false);
  begin
    select coalesce(array_agg(distinct e order by e), '{}') into v_posts
      from jsonb_array_elements_text(servicio.menu_list(p_person, 'posts', 5)) e;
  end;
  if not v_posts <@ array['caja', 'mesas', 'cocina', 'reparto', 'compras'] then
    raise exception 'save_person: caja, mesas, cocina, reparto or compras' using errcode = '22023';
  end if;
  if v_p.user_id is not null then
    if v_name is not null or v_level is not null then
      raise exception 'save_person: the name and level of who has an account are her own' using errcode = '22023';
    end if;
  else
    v_level := coalesce(v_level, v_p.level::text, 'staff');
    if v_level not in ('manager', 'staff') then
      raise exception 'save_person: manager or staff' using errcode = '22023';
    end if;
    if v_level = 'manager' and not public.has_role(p_workspace_id, 'owner') then
      raise exception 'save_person: only the owner makes a manager' using errcode = '42501';
    end if;
  end if;

  if v_p.id is null then
    if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false) then
      raise exception 'save_person: the team is not offered now' using errcode = 'TD024';
    end if;
    if v_name is null then
      raise exception 'save_person: a person needs her name' using errcode = '22023';
    end if;
    if (select count(*) from servicio.person p where p.workspace_id = p_workspace_id and servicio.person_works(p)) >= 200 then
      raise exception 'save_person: two hundred people at most' using errcode = '22023';
    end if;
    insert into servicio.person (workspace_id, id, name, level, posts)
    values (p_workspace_id, v_id, v_name, v_level::public.workspace_role, v_posts)
    on conflict do nothing;
  else
    update servicio.person p set
      name       = case when p.user_id is null then coalesce(v_name, p.name) end,
      level      = case when p.user_id is null then v_level::public.workspace_role end,
      posts      = case when p_person ? 'posts' then v_posts else p.posts end,
      removed_at = null
     where p.workspace_id = p_workspace_id and p.id = v_id;
  end if;
  if p_person ? 'places' then
    perform servicio.set_person_places(p_workspace_id, v_id, p_person -> 'places');
  end if;
  return (select servicio.person_answer(p) from servicio.person p where p.workspace_id = p_workspace_id and p.id = v_id);
end;
$function$;

-- ⚠️ THE SAME FUNCTIONS WITH ONE THING CHANGED IN EACH, taken from what is there now and not copied: fifteen that write ask
-- `places_to_write()` where they asked `my_locations()`, a sale and its charge ask `sold_there()`, ten ask `de_todas` for what is every
-- place's, one tells of the people `person_seen` says, and one whether the team is offered. Each change is
-- counted, so one that no longer says it stops here.
do $$
declare
  v_one record;
  v_def text;
  v_new text;
begin
  for v_one in
    select x.f, x.what from (values
      ('servicio.take_order', 'vende'), ('servicio.pay_order', 'cobra'),
      ('servicio.change_order', 'escribe'), ('servicio.cancel_order', 'escribe'), ('servicio.set_order_state', 'escribe'),
      ('servicio.order_mine', 'escribe'), ('servicio.apartado_mine', 'escribe'), ('servicio.till_mine', 'escribe'),
      ('public.mark_lines', 'escribe'), ('public.open_till', 'escribe'), ('public.open_sitting', 'escribe'), ('public.change_sitting', 'escribe'),
      ('public.hand_over_reservation', 'escribe'), ('servicio.hand_over_reservation', 'escribe'),
      ('public.mark_supply', 'escribe'), ('public.save_purchase', 'escribe'), ('public.save_waste', 'escribe'),
      ('public.save_recipes', 'de_todas'), ('public.save_stations', 'de_todas'), ('public.save_supplier', 'de_todas'),
      ('public.save_supplies', 'de_todas'), ('public.kitchen_supplies', 'de_todas'), ('public.done_against_post', 'de_todas'),
      ('public.set_app_commission', 'numeros'), ('public.supply_prices', 'numeros'), ('public.kitchen_margin', 'numeros'),
      ('public.kitchen_history', 'gente'), ('public.my_powers', 'ofrecido'), ('public.kitchen_purchases', 'proveedores')
    ) as x (f, what)
  loop
    select pg_get_functiondef(p.oid) into strict v_def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname || '.' || p.proname = v_one.f;
    v_new := case v_one.what
      when 'escribe'  then regexp_replace(v_def, '(location_id\s+(?:not )?in) \(select public\.my_locations\(\)\)', '\1 (select servicio.places_to_write())', 'g')
      when 'vende'    then replace(v_def, 'v_o.location_id not in (select public.my_locations())', 'not servicio.sold_there(v_o.location_id, p_order ->> ''taken_at'')')
      when 'cobra'    then replace(v_def, ':= servicio.order_mine(p_workspace_id, p_order_id)', ':= servicio.order_to_charge(p_workspace_id, p_order_id, p_at)')
      when 'de_todas' then regexp_replace(v_def, 'servicio\.may_read\(p_workspace_id, p_turn, ''(?:menu|historial)''\)', 'servicio.may_read(p_workspace_id, p_turn, ''de_todas'')', 'g')
      -- ⚠️ With the team off every power says yes, which is no answer: whether it is on is said beside them.
      when 'ofrecido' then replace(v_def, '    ''powers'', (select', '    ''offered'', coalesce((select s.is_on from servicio.feature_switch s where s.name = ''equipo''), false),
    ''powers'', (select')
      -- Her suppliers are every place's; taking back what was bought at hers is not.
      when 'proveedores' then replace(v_def, '''changes'', v_changes', '''changes'', servicio.may_read(p_workspace_id, p_turn, ''de_todas'')')
      when 'gente'    then replace(v_def, 'from servicio.person p where p.workspace_id = p_workspace_id)', 'from servicio.person p where p.workspace_id = p_workspace_id and servicio.person_seen(p))')
      else replace(v_def, 'servicio.may_run(p_workspace_id, p_turn, ''numeros'')',
                          '(servicio.may_run(p_workspace_id, p_turn, ''numeros'') and servicio.may_read(p_workspace_id, p_turn, ''de_todas''))') end;
    if v_new = v_def then
      raise exception '0144: % does not say what this changes', v_one.f;
    end if;
    execute v_new;
  end loop;
end;
$$;


-- ----------------------------------------------------------------------------
-- 3. The places
-- ----------------------------------------------------------------------------
create function servicio.place_said(p_place public.location)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('id', p_place.id, 'name', p_place.name,
           'closed_at', (select c.closed_at from servicio.place_closed c where c.location_id = p_place.id),
           'street', p_place.street, 'street_number', p_place.street_number, 'colonia', p_place.colonia)
$$;

create function public.kitchen_places(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_places: that kitchen is not one of yours' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'sucursales'), false),
    'changes', coalesce(public.has_role(p_workspace_id, 'owner'), false),
    -- ⚠️ Whether there are more than hers: at one of several, what she sells and what runs out is of that one.
    'several', 1 < (select count(*) from public.location l where l.workspace_id = p_workspace_id),
    'places', (select coalesce(jsonb_agg(servicio.place_said(l) order by l.created_at, l.id), '[]'::jsonb)
                 from public.location l where l.workspace_id = p_workspace_id and l.id in (select public.my_locations())));
end;
$$;

create function public.save_place(p_workspace_id uuid, p_place jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id     uuid := servicio.menu_id(p_place -> 'id', 'a place');
  v_name   text;
  v_l      public.location%rowtype;
  v_closed boolean;
  v_why    text;
  v_day    date;
begin
  if not coalesce(public.has_role(p_workspace_id, 'owner'), false) then
    raise exception 'save_place: only the owner' using errcode = '42501';
  end if;
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'save_place: only a kitchen has places here' using errcode = 'TD013';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'sucursales'), false) then
    raise exception 'save_place: places are not offered now' using errcode = 'TD024';
  end if;
  perform servicio.menu_keys(p_place, 'a place', array['id', 'name', 'closed']);
  v_name := servicio.menu_words(p_place, 'name', 60, false);
  if p_place ? 'closed' and jsonb_typeof(p_place -> 'closed') is distinct from 'boolean' then
    raise exception 'save_place: closed is yes or no' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('places:' || p_workspace_id::text, 0));

  select l.* into v_l from public.location l where l.id = v_id for update;
  if found and (v_l.workspace_id <> p_workspace_id or not v_l.is_active) then
    raise exception 'save_place: another place has that id' using errcode = '22023';
  end if;
  if v_name is not null and exists (select 1 from public.location l
       where l.workspace_id = p_workspace_id and l.id <> v_id and lower(btrim(l.name)) = lower(btrim(v_name))) then
    return jsonb_build_object('saved', false, 'why', 'nombre');
  end if;

  if v_l.id is null then
    if v_name is null then
      raise exception 'save_place: a place needs its name' using errcode = '22023';
    end if;
    if (select count(*) from public.location l where l.workspace_id = p_workspace_id) >= 50 then
      raise exception 'save_place: fifty places at most' using errcode = '22023';
    end if;
    -- The hour of the first one: another zone is another card.
    insert into public.location (id, workspace_id, name, timezone) values (v_id, p_workspace_id, btrim(v_name), servicio.kitchen_zone(p_workspace_id))
    returning * into v_l;
  elsif v_name is not null and v_name <> v_l.name then
    update public.location l set name = btrim(v_name) where l.id = v_id returning * into v_l;
  end if;

  v_closed := (p_place ->> 'closed')::boolean;
  if v_closed is false then
    delete from servicio.place_closed c where c.location_id = v_id;
  elsif v_closed and not exists (select 1 from servicio.place_closed c where c.location_id = v_id) then
    v_day := (now() at time zone v_l.timezone)::date;
    v_why := case
      when not exists (select 1 from public.location l where l.workspace_id = p_workspace_id and l.is_active and l.id <> v_id
                          and not exists (select 1 from servicio.place_closed c where c.location_id = l.id)) then 'ultima'
      when exists (select 1 from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.location_id = v_id
                      and o.delivered_at is null and o.cancelled_at is null) then 'pedidos'
      when exists (select 1 from servicio.sitting s where s.workspace_id = p_workspace_id and s.location_id = v_id and s.freed_at is null) then 'mesas'
      when exists (select 1 from servicio.till t where t.workspace_id = p_workspace_id and t.location_id = v_id
                      and not exists (select 1 from servicio.till_count c where c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes)) then 'caja'
      when exists (select 1 from public.listing i where i.workspace_id = p_workspace_id and i.location_id = v_id and i.withdrawn_at is null and i.pickup_end > now())
        or exists (select 1 from public.reservation r where r.workspace_id = p_workspace_id and r.location_id = v_id
                      and r.cancelled_at is null and r.handed_over_at is null and r.pickup_day >= v_day) then 'apartados' end;
    if v_why is not null then
      return jsonb_build_object('saved', false, 'why', v_why, 'place', servicio.place_said(v_l));
    end if;
    insert into servicio.place_closed (workspace_id, location_id, by_user) values (p_workspace_id, v_id, auth.uid());
  end if;
  return jsonb_build_object('saved', true, 'place', servicio.place_said(v_l));
end;
$$;

-- ⚠️ An order made there with no signal is written; an offer to the neighbours is another thing: nobody would be there.
create function servicio.listing_at_an_open_place()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- After whoever may be closing it now.
  perform 1 from public.location l where l.id = new.location_id for key share;
  if exists (select 1 from servicio.place_closed c where c.location_id = new.location_id) then
    raise exception 'that place is closed' using errcode = 'TD045';
  end if;
  return new;
end;
$$;
create trigger at_an_open_place before insert on public.listing
  for each row execute function servicio.listing_at_an_open_place();

comment on function public.kitchen_places(uuid) is
  'Any member, the places where she works: {offered, changes, several: whether the kitchen has more than one, hers or not, places: [{id, name, closed_at, street, street_number, colonia}]}, the first one made first. 42501. 0144.';
comment on function public.save_place(uuid, jsonb) is
  'The owner''s: {id, name, closed}. Adds a place, names it, closes it or opens it again; sent twice it is one. Answers {saved, place} or {saved: false, why: '
  'nombre, ultima, pedidos, mesas, caja or apartados}. 42501, TD013, TD024, 22023. 0144.';

revoke all on function servicio.person_places(servicio.person)             from public, anon, authenticated;
revoke all on function servicio.person_here(servicio.person)               from public, anon, authenticated;
revoke all on function servicio.person_seen(servicio.person)               from public, anon, authenticated;
revoke all on function servicio.places_to_write()                          from public, anon, authenticated;
revoke all on function servicio.sold_there(uuid, text)                     from public, anon, authenticated;
revoke all on function servicio.order_to_charge(uuid, uuid, timestamptz)   from public, anon, authenticated;
revoke all on function servicio.set_person_places(uuid, uuid, jsonb)       from public, anon, authenticated;
revoke all on function servicio.place_said(public.location)                from public, anon, authenticated;
revoke all on function servicio.listing_at_an_open_place()                 from public, anon, authenticated;
revoke all on function public.kitchen_places(uuid)                         from public, anon;
revoke all on function public.save_place(uuid, jsonb)                      from public, anon;
grant execute on function public.kitchen_places(uuid)    to authenticated;
grant execute on function public.save_place(uuid, jsonb) to authenticated;
