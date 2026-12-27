-- ============================================================================
-- 0115 — a neighbour chooses her guisado when she reserves, and each runs out by itself
-- ============================================================================
-- The card is `E1-7` of delivery 1 (the menu) of Wera Cocina.
--
-- ⚠️ BORN OFF: Wera's switch `guisados` is written here, off, apart from `platillos`: her
-- menu can be in use while no offer asks anybody to choose. Off, no offer is published
-- with a choice and no neighbour is asked for one.
--
-- WHAT IS HERE:
--   1. Two tables in `servicio`: what may be chosen of an offer's dish, each with its own
--      count or none, and what each reservation chose.
--   2. `publish_listing_choosing` — `publish_listing` and its choices, both or neither.
--   3. `reserve_plate_choosing` — `reserve_plate` and the choice, both or neither.
--   4. `offer_choices` — a neighbour reads what is left of one offer, as its page opens.
--   5. `kitchen_choices` and `my_choices` — what was chosen, for the kitchen and for her.
--
-- ⚠️ THE TWO DOORS IN USE ARE NOT RE-MADE: each new function CALLS the one every build
-- already calls, inside one transaction, so every rule, lock and message stays in one place.
-- ⚠️ SO A BUILD THAT KNOWS NOTHING OF THIS STILL RESERVES, with no choice, and both sides
-- read *Elige al recoger*. That plate counts against the dish and against no choice.
--
-- ⚠️ WHAT IS LEFT OF A CHOICE IS NEVER MORE THAN WHAT IS LEFT OF THE DISH (`choice_left`):
-- the least of the two. A choice with no count of its own is as many as the dish has.
-- ⚠️ TWO NEIGHBOURS, THE LAST MOLE: `reserve_plate` holds its kitchen's lock until the end
-- of the transaction, and the count is read after it. The second is told `TD035`, and
-- keeps nothing: her reservation is undone whole and she chooses again.
-- ⚠️ *HOY YA NO HAY* REACHES HERE: a choice made from an option of her menu has none left
-- while that option is out on the day of the pickup.
--
-- THE REFUSALS, besides those of the two functions called:
--   42501  nobody signed in; not a member (`kitchen_choices`)
--   22023  the choices are not an offer's, or that choice is not of that dish
--   TD024  publishing with choices while Wera has them switched off
--   TD035  nothing is left of that choice
--
-- ⚠️ THE DELETIONS: every row hangs off the offer or the reservation with `on delete
-- cascade`, names no person and blocks nothing.
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): only tables no client
-- reaches and functions added.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. The tables
-- ----------------------------------------------------------------------------
create table servicio.offer_choice (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspace (id) on delete cascade,
  listing_line_id uuid not null references public.listing_line (id) on delete cascade,
  asks            text not null,
  name            text not null,
  quantity        integer,
  menu_option_id  uuid,
  position        integer not null,
  constraint offer_choice_asks check (char_length(asks) between 1 and 60 and asks ~ '\S'),
  constraint offer_choice_name check (char_length(name) between 1 and 80 and name ~ '\S'),
  constraint offer_choice_quantity check (quantity between 1 and 999),
  constraint offer_choice_once unique (listing_line_id, name),
  -- Taken off her menu, the offer of that day still has it.
  foreign key (workspace_id, menu_option_id) references servicio.menu_option (workspace_id, id)
    on delete set null (menu_option_id)
);
create index offer_choice_option on servicio.offer_choice (workspace_id, menu_option_id) where menu_option_id is not null;

comment on table servicio.offer_choice is
  'What a neighbour may choose of one dish of an offer (asks: Guisado; name: Mole), with how many of it '
  'there are, or NULL: as many as the dish. The name is copied, so changing her menu never changes an '
  'offer. No client role reaches it. 0115.';

create table servicio.reservation_choice (
  reservation_id uuid primary key references public.reservation (id) on delete cascade,
  choice_id      uuid not null references servicio.offer_choice (id) on delete cascade,
  asks           text not null,
  name           text not null
);
create index reservation_choice_choice on servicio.reservation_choice (choice_id);

comment on table servicio.reservation_choice is
  'What a reservation chose, by its name then. None: a build that does not ask, and she chooses at '
  'pickup. No client role reaches it. 0115.';

alter table servicio.offer_choice       enable row level security;
alter table servicio.reservation_choice enable row level security;
revoke all on servicio.offer_choice       from public, anon, authenticated;
revoke all on servicio.reservation_choice from public, anon, authenticated;

insert into servicio.feature_switch (name, is_on) values ('guisados', false);


-- ----------------------------------------------------------------------------
-- 2. What is left of a choice: one rule
-- ----------------------------------------------------------------------------
create function servicio.choice_taken(p_choice_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer
    from servicio.reservation_choice rc
    join public.reservation r on r.id = rc.reservation_id
   where rc.choice_id = p_choice_id
     -- `listing_line_taken`'s own words.
     and (r.cancelled_at is null or r.handed_over_at is not null or r.picked_up_at is not null)
$$;

comment on function servicio.choice_taken(uuid) is
  'How many reservations hold a choice, counted as listing_line_taken counts a dish''s. Granted to nobody. 0115.';

create function servicio.choice_out(p_choice_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1
                   from servicio.offer_choice c
                   join public.listing_line ll on ll.id = c.listing_line_id
                   join public.listing li on li.id = ll.listing_id
                   join servicio.menu_option o on o.workspace_id = c.workspace_id and o.id = c.menu_option_id
                  where c.id = p_choice_id
                    and o.out_on = (li.pickup_start at time zone servicio.kitchen_zone(c.workspace_id))::date)
$$;

comment on function servicio.choice_out(uuid) is
  'Whether a choice''s option of her menu is Hoy ya no hay on the day of the pickup. Granted to nobody. 0115.';

create function servicio.choice_left(p_choice_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select case when servicio.choice_out(c.id) then 0
              else greatest(0, floor(least(ll.quantity - public.listing_line_taken(ll.id),
                                           c.quantity - servicio.choice_taken(c.id))))::integer end
    from servicio.offer_choice c
    join public.listing_line ll on ll.id = c.listing_line_id
   where c.id = p_choice_id
$$;

comment on function servicio.choice_left(uuid) is
  'How many of a choice can still be reserved: the least of what is left of its dish and of its own '
  'count, none while its option is Hoy ya no hay on the day of the pickup. The one definition. '
  'Granted to nobody. 0115.';


-- ----------------------------------------------------------------------------
-- 3. Publishing with something to choose
-- ----------------------------------------------------------------------------
create function public.publish_listing_choosing(
  p_id uuid, p_location_id uuid, p_pickup_start timestamptz, p_pickup_end timestamptz, p_lines jsonb,
  p_promotion_id uuid default null, p_choices jsonb default '[]'::jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_again   boolean;
  v_id      uuid;
  v_ws      uuid;
  v_one     jsonb;
  v_option  jsonb;
  v_line    public.listing_line%rowtype;
  v_asks    text;
  v_name    text;
  v_menu    uuid;
  v_seen    integer[] := '{}';
  v_n       integer;
begin
  -- A send repeated after a lost reply is the publication it made, choices and all.
  v_again := exists (select 1 from public.listing x where x.id = p_id);
  v_id := public.publish_listing(p_id, p_location_id, p_pickup_start, p_pickup_end, p_lines, p_promotion_id);
  if v_again then
    return v_id;
  end if;

  if p_choices is null or jsonb_typeof(p_choices) <> 'array' or jsonb_array_length(p_choices) > 10 then
    raise exception 'publish_listing_choosing: the choices are a list, one of each dish' using errcode = '22023';
  end if;
  if jsonb_array_length(p_choices) = 0 then
    return v_id;
  end if;
  if not exists (select 1 from servicio.feature_switch s where s.name = 'guisados' and s.is_on) then
    raise exception 'publish_listing_choosing: choosing is not offered now' using errcode = 'TD024';
  end if;
  select li.workspace_id into v_ws from public.listing li where li.id = v_id;

  for v_one in select e from jsonb_array_elements(p_choices) e loop
    perform servicio.menu_keys(v_one, 'a choice', array['line_no', 'asks', 'options']);
    v_n    := servicio.menu_number(v_one, 'line_no', 1, 10, null);
    v_asks := servicio.menu_words(v_one, 'asks', 60, true);
    select * into v_line from public.listing_line ll where ll.listing_id = v_id and ll.line_no = v_n;
    if not found or v_line.surprise or v_n = any (v_seen) then
      raise exception 'publish_listing_choosing: a dish of the offer, not a surprise, asks once' using errcode = '22023';
    end if;
    v_seen := v_seen || v_n;
    if jsonb_array_length(servicio.menu_list(v_one, 'options', 60)) = 0 then
      raise exception 'publish_listing_choosing: there is something to choose from' using errcode = '22023';
    end if;

    v_n := 0;
    for v_option in select e from jsonb_array_elements(v_one -> 'options') e loop
      perform servicio.menu_keys(v_option, 'an option', array['name', 'quantity', 'menu_option_id']);
      v_n    := v_n + 1;
      v_name := servicio.menu_words(v_option, 'name', 80, true);
      if exists (select 1 from servicio.offer_choice c where c.listing_line_id = v_line.id and c.name = v_name) then
        raise exception 'publish_listing_choosing: % is there twice', v_name using errcode = '22023';
      end if;
      -- One another phone took off the menu meanwhile is offered all the same, by its name.
      v_menu := null;
      if coalesce(jsonb_typeof(v_option -> 'menu_option_id'), 'null') <> 'null' then
        select o.id into v_menu from servicio.menu_option o
         where o.workspace_id = v_ws and o.id = servicio.menu_id(v_option -> 'menu_option_id', 'an option');
      end if;
      insert into servicio.offer_choice (workspace_id, listing_line_id, asks, name, quantity, menu_option_id, position)
      values (v_ws, v_line.id, v_asks, v_name, servicio.menu_number(v_option, 'quantity', 1, 999, null), v_menu, v_n);
    end loop;
  end loop;

  return v_id;
end;
$$;

comment on function public.publish_listing_choosing(uuid, uuid, timestamptz, timestamptz, jsonb, uuid, jsonb) is
  'publish_listing, and what a neighbour may choose of its dishes, both or neither. p_choices is '
  '[{line_no, asks, options: [{name, quantity, menu_option_id}]}], one entry a dish at most and none of a '
  'surprise; quantity null is as many as the dish. The same id again answers the publication it made. '
  'Refuses what publish_listing refuses, 22023, and TD024 while switched off. 0115.';


-- ----------------------------------------------------------------------------
-- 4. Reserving with a choice
-- ----------------------------------------------------------------------------
create function public.reserve_plate_choosing(
  p_id uuid, p_listing_id uuid, p_line_no integer, p_pickup_at timestamptz, p_payment text,
  p_eat text default null, p_choice_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_again  boolean;
  v_answer jsonb;
  v_choice servicio.offer_choice%rowtype;
begin
  v_again := exists (select 1 from public.reservation r where r.id = p_id);
  -- ⚠️ FIRST: it takes the kitchen's lock, which every count below is read under.
  v_answer := public.reserve_plate(p_id, p_listing_id, p_line_no, p_pickup_at, p_payment, p_eat);

  if not v_again and p_choice_id is not null then
    select c.* into v_choice
      from servicio.offer_choice c
      join public.listing_line ll on ll.id = c.listing_line_id
     where c.id = p_choice_id and ll.listing_id = p_listing_id and ll.line_no = p_line_no;
    if not found then
      raise exception 'reserve_plate_choosing: that is not a choice of that dish' using errcode = '22023';
    end if;
    insert into servicio.reservation_choice (reservation_id, choice_id, asks, name)
    values (p_id, v_choice.id, v_choice.asks, v_choice.name);
    -- Hers is counted by now, so one too many is more than there were.
    if servicio.choice_out(v_choice.id) or servicio.choice_taken(v_choice.id) > v_choice.quantity then
      raise exception 'reserve_plate_choosing: nothing is left of that choice' using errcode = 'TD035';
    end if;
  end if;

  return v_answer || jsonb_build_object('choice',
    (select rc.name from servicio.reservation_choice rc where rc.reservation_id = p_id));
end;
$$;

comment on function public.reserve_plate_choosing(uuid, uuid, integer, timestamptz, text, text, uuid) is
  'reserve_plate, and what she chose of that dish (offer_choices'' id), both or neither. With no choice it '
  'is reserve_plate, and she chooses at pickup. Answers reserve_plate''s answer and choice, its name or '
  'null; the same id again answers the reservation it made. Refuses what reserve_plate refuses, 22023 for '
  'a choice that is not of that dish, and TD035 when nothing is left of it. 0115.';


-- ----------------------------------------------------------------------------
-- 5. What there is to choose, and what was chosen
-- ----------------------------------------------------------------------------
-- ⚠️ NEVER A REFUSAL, as `dishes_of`: an offer gone, a shop, a business switched off and
-- Wera's switch off answer the same empty list, and she reserves as today.
create function public.offer_choices(p_listing_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'offer_choices requires an authenticated caller' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('line_no', x.line_no, 'asks', x.asks, 'options', x.options)
                              order by x.line_no), '[]'::jsonb)
      from (select ll.line_no, min(c.asks) as asks,
                   jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'left', servicio.choice_left(c.id))
                             order by c.position) as options
              from public.listing li
              join public.workspace w on w.id = li.workspace_id and w.kind = 'cocina' and w.is_active
              join public.listing_line ll on ll.listing_id = li.id
              join servicio.offer_choice c on c.listing_line_id = ll.id
             where li.id = p_listing_id and li.withdrawn_at is null and li.pickup_end > now()
               and exists (select 1 from servicio.feature_switch s where s.name = 'guisados' and s.is_on)
             group by ll.line_no) x);
end;
$$;

comment on function public.offer_choices(uuid) is
  'A neighbour signed in reads what may be chosen of one offer on sale, as she opens it: [{line_no, asks, '
  'options: [{id, name, left}]}]. Empty when it asks for nothing, is not on sale, or Wera has choosing '
  'switched off. No person. 0115.';

create function public.kitchen_choices(p_workspace_id uuid, p_since timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  -- Read every minute while she has reservations, so she asks for no more than today's.
  v_since timestamptz := greatest(coalesce(p_since, '-infinity'), now() - interval '31 days');
begin
  if auth.uid() is null then
    raise exception 'kitchen_choices requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_choices: that kitchen is not one of yours' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', exists (select 1 from servicio.feature_switch s where s.name = 'guisados' and s.is_on),
    'offers', (select coalesce(jsonb_agg(jsonb_build_object(
                        'listing_id', x.listing_id, 'line_no', x.line_no, 'asks', x.asks, 'options', x.options)
                      order by x.listing_id, x.line_no), '[]'::jsonb)
                 from (select ll.listing_id, ll.line_no, min(c.asks) as asks,
                              jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'quantity', c.quantity,
                                                           'left', servicio.choice_left(c.id), 'menu_option_id', c.menu_option_id)
                                        order by c.position) as options
                         from servicio.offer_choice c
                         join public.listing_line ll on ll.id = c.listing_line_id
                         join public.listing li on li.id = ll.listing_id
                        where c.workspace_id = p_workspace_id and li.location_id in (select public.my_locations())
                          and li.pickup_end >= v_since
                        group by ll.listing_id, ll.line_no) x),
    'chosen', (select coalesce(jsonb_agg(jsonb_build_object(
                        'reservation_id', r.id, 'asks', rc.asks, 'name', rc.name) order by r.id), '[]'::jsonb)
                 from servicio.reservation_choice rc
                 join public.reservation r on r.id = rc.reservation_id
                where r.workspace_id = p_workspace_id and r.location_id in (select public.my_locations())
                  and r.held_until >= v_since));
end;
$$;

comment on function public.kitchen_choices(uuid, timestamptz) is
  'Any member reads, of the windows that ended since p_since and never before the last 31 days: offers, what each asks to choose with how many are left; and '
  'chosen, what each reservation chose, by its id. A reservation of a dish that asks and is not in chosen '
  'chooses at pickup. offered: whether Wera has choosing switched on. No person. 42501. 0115.';

create function public.my_choices()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'my_choices requires an authenticated caller' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('reservation_id', x.id, 'asks', x.asks, 'name', x.name) order by x.id), '[]'::jsonb)
      from (select r.id, rc.name,
                   coalesce(rc.asks, (select min(c.asks) from servicio.offer_choice c
                                        join public.reservation_line rl on rl.listing_line_id = c.listing_line_id
                                       where rl.reservation_id = r.id)) as asks
              from public.reservation r
              left join servicio.reservation_choice rc on rc.reservation_id = r.id
             where r.buyer_id = auth.uid() and r.held_until > now() - interval '31 days') x
     where x.asks is not null);
end;
$$;

comment on function public.my_choices() is
  'The caller''s own reservations of the last month whose dish asked her to choose: [{reservation_id, asks, '
  'name}], name null when she chooses at pickup. Nobody else''s. 42501. 0115.';


-- ----------------------------------------------------------------------------
-- 6. Who may call what
-- ----------------------------------------------------------------------------
revoke all on function servicio.choice_taken(uuid) from public, anon, authenticated;
revoke all on function servicio.choice_out(uuid)   from public, anon, authenticated;
revoke all on function servicio.choice_left(uuid)  from public, anon, authenticated;
revoke all on function public.publish_listing_choosing(uuid, uuid, timestamptz, timestamptz, jsonb, uuid, jsonb)      from public, anon;
revoke all on function public.reserve_plate_choosing(uuid, uuid, integer, timestamptz, text, text, uuid)              from public, anon;
revoke all on function public.offer_choices(uuid)   from public, anon;
revoke all on function public.kitchen_choices(uuid, timestamptz) from public, anon;
revoke all on function public.my_choices()          from public, anon;
grant execute on function public.publish_listing_choosing(uuid, uuid, timestamptz, timestamptz, jsonb, uuid, jsonb)    to authenticated;
grant execute on function public.reserve_plate_choosing(uuid, uuid, integer, timestamptz, text, text, uuid)            to authenticated;
grant execute on function public.offer_choices(uuid)   to authenticated;
grant execute on function public.kitchen_choices(uuid, timestamptz) to authenticated;
grant execute on function public.my_choices()          to authenticated;
