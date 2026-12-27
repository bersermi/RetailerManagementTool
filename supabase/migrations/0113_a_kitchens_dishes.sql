-- ============================================================================
-- 0113 — a kitchen's dishes: its menu as rows, with sizes, options and what is out today
-- ============================================================================
-- The card is `E1-1` of delivery 1 (the menu) of Wera Cocina. The text of `0111`
-- stays as it is: this is the menu a kitchen can sell from, one row per dish.
--
-- ⚠️ BORN OFF: Wera's switch `platillos` is written here, off. With this applied and
-- the switch off, no dish is saved and no neighbour is shown one.
--
-- WHAT IS HERE:
--   1. Six tables in `servicio`: a category, a dish, its sizes, a group of options
--      (*Elige tu guisado*), its options, and which groups a dish uses.
--   2. `kitchen_dishes` — every member reads the whole menu, in one answer.
--   3. `save_dishes` — the owner or a manager saves what changed, all of it or none:
--      one dish, a whole menu read out of her text, or its undoing.
--   4. `set_dish_out` — any member: *Hoy ya no hay*, and back, for a dish, a size or
--      an option.
--   5. `dishes_of` — a neighbour reads ONE kitchen's, when its page opens.
--   6. A dish's photo is kept and shown as any other of her pictures.
--
-- ⚠️ A NAME AND A PRICE ARE ENOUGH. Category, words, photo, sizes, groups, days and
-- hours may all be missing: a kitchen of three dishes never meets them.
--
-- ⚠️ TWO PHONES, ONE DISH: each category, group and dish carries a `version`, and a
-- save says the one it was looking at (`seen`). Another phone having changed it since
-- is `TD034` and NOTHING of that save is written. A send repeated after a lost reply
-- finds what it asks for already there and answers it, never an error.
--
-- ⚠️ *HOY YA NO HAY* IS A DATE, `out_on`, NOT A SWITCH: it is over when her kitchen's
-- day is, and nobody has to remember. The dish she stops selling is `active = false`.
-- A tap kept with no signal carries its own moment: the later tap wins, whichever
-- arrives last, and one from yesterday says nothing about today.
-- ⚠️ IT DOES NOT MOVE THE VERSION: a helper marking the mole out never makes the
-- owner's edit of its price a conflict.
--
-- ⚠️ `servicio.dish_out` AND `servicio.dish_sellable` ARE THE ONE RULE of whether a
-- dish can be sold; everything that sells or shows one asks them.
--
-- THE REFUSALS (custom SQLSTATEs reach PostgREST as a 400):
--   42501  nobody signed in; not a member; not the owner or a manager (the save)
--   TD013  a shop — only a kitchen has dishes
--   22023  something in the save is not a menu's: `message` says what
--   TD024  saving while Wera has dishes switched off. Removing is never refused
--   TD034  somebody else changed it: `details` is the id it happened on
--
-- ⚠️ THE DELETIONS: every row hangs off the kitchen with `on delete cascade`, holds no
-- person's id and blocks nothing.
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): tables in a schema no
-- client reaches, functions added, and two re-made with their signatures and every
-- answer they gave before.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. The tables
-- ----------------------------------------------------------------------------
-- ⚠️ A FIRST VERSION IS A MOMENT, NOT 1: a dish removed and brought back by *Deshacer*
-- has its old id, and starting again at 1 would let a phone that saw the first 1 write
-- over it without a word.
create function servicio.menu_first_version()
returns integer
language sql
stable
set search_path = ''
as $$
  select extract(epoch from (now() - timestamptz '2026-01-01 00:00:00+00'))::integer
$$;

comment on function servicio.menu_first_version() is
  'The version a new category, group or dish starts at: the seconds since 2026, so one removed and '
  'made again never repeats a version a phone has seen. Granted to nobody. 0113.';
revoke all on function servicio.menu_first_version() from public, anon, authenticated;

-- ⚠️ THE KEY IS (workspace_id, id): the ids are made on her phone, and one that
-- another kitchen already uses must neither collide with it nor reach it.
create table servicio.menu_category (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  name         text not null,
  position     integer not null default 0,
  version      integer not null default servicio.menu_first_version(),

  primary key (workspace_id, id),
  constraint menu_category_name check (char_length(name) between 1 and 60 and name ~ '\S'),
  constraint menu_category_position check (position between 0 and 9999)
);

create table servicio.menu_group (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  name         text not null,
  min_choices  smallint not null default 1,
  max_choices  smallint,
  position     integer not null default 0,
  version      integer not null default servicio.menu_first_version(),

  primary key (workspace_id, id),
  constraint menu_group_name check (char_length(name) between 1 and 60 and name ~ '\S'),
  constraint menu_group_choices check (min_choices between 0 and 20
    and (max_choices is null or max_choices between greatest(min_choices, 1) and 20)),
  constraint menu_group_position check (position between 0 and 9999)
);

create table servicio.menu_option (
  workspace_id uuid not null,
  id           uuid not null,
  group_id     uuid not null,
  name         text not null,
  extra_price  numeric(12,2) not null default 0,
  position     integer not null default 0,
  out_on       date,
  out_tap_at   timestamptz,

  primary key (workspace_id, id),
  foreign key (workspace_id, group_id) references servicio.menu_group (workspace_id, id) on delete cascade,
  constraint menu_option_name check (char_length(name) between 1 and 80 and name ~ '\S'),
  constraint menu_option_extra check (extra_price between 0 and 99999.99)
);
create index menu_option_group on servicio.menu_option (workspace_id, group_id);

create table servicio.menu_item (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  category_id  uuid,
  name         text not null,
  description  text,
  photo_path   text,
  price        numeric(12,2),
  days         smallint[],
  from_minute  smallint,
  to_minute    smallint,
  active       boolean not null default true,
  position     integer not null default 0,
  version      integer not null default servicio.menu_first_version(),
  out_on       date,
  out_tap_at   timestamptz,

  primary key (workspace_id, id),
  foreign key (workspace_id, category_id) references servicio.menu_category (workspace_id, id)
    on delete set null (category_id),
  constraint menu_item_name check (char_length(name) between 1 and 80 and name ~ '\S'),
  constraint menu_item_description check (char_length(description) between 1 and 300),
  constraint menu_item_photo check (photo_path is null or public.picture_in_folder(photo_path, workspace_id)),
  constraint menu_item_price check (price > 0 and price <= 99999.99),
  constraint menu_item_days check (days is null or (cardinality(days) between 1 and 6
    and days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[])),
  constraint menu_item_hours check (
    (from_minute is null and to_minute is null)
    or (from_minute is not null and to_minute is not null
        and from_minute >= 0 and from_minute < to_minute and to_minute <= 1440)),
  constraint menu_item_position check (position between 0 and 9999)
);
create index menu_item_category on servicio.menu_item (workspace_id, category_id);
create index menu_item_photo_path on servicio.menu_item (photo_path) where photo_path is not null;

create table servicio.menu_item_size (
  workspace_id uuid not null,
  id           uuid not null,
  item_id      uuid not null,
  name         text not null,
  price        numeric(12,2) not null,
  position     integer not null default 0,
  out_on       date,
  out_tap_at   timestamptz,

  primary key (workspace_id, id),
  foreign key (workspace_id, item_id) references servicio.menu_item (workspace_id, id) on delete cascade,
  constraint menu_item_size_name check (char_length(name) between 1 and 40 and name ~ '\S'),
  constraint menu_item_size_price check (price > 0 and price <= 99999.99)
);
create index menu_item_size_item on servicio.menu_item_size (workspace_id, item_id);

create table servicio.menu_item_group (
  workspace_id uuid not null,
  item_id      uuid not null,
  group_id     uuid not null,
  position     integer not null default 0,

  primary key (workspace_id, item_id, group_id),
  foreign key (workspace_id, item_id)  references servicio.menu_item  (workspace_id, id) on delete cascade,
  foreign key (workspace_id, group_id) references servicio.menu_group (workspace_id, id) on delete cascade
);
create index menu_item_group_group on servicio.menu_item_group (workspace_id, group_id);

comment on table servicio.menu_category is
  'A part of a kitchen''s menu (Desayunos), its place in it and its version. A dish may have none. 0113.';
comment on table servicio.menu_group is
  'What is chosen with a dish (Elige tu guisado; Extras): how many at least and at most (null, as '
  'many as wanted), its place and its version, which moves with its options too. One group serves '
  'many dishes (menu_item_group). 0113.';
comment on table servicio.menu_option is
  'One choice of a group: its name, what it adds to the price (0 or more, MXN, IVA included), its '
  'place, and the day it is out. 0113.';
comment on table servicio.menu_item is
  'A dish of a kitchen''s menu: a name and a price are enough (price is null exactly when it has '
  'sizes, which save_dishes holds). Days are ISO weekdays, null every day; hours are minutes from '
  'midnight, null the whole day. active false is a dish not on sale; out_on is Hoy ya no hay, over '
  'when her day is. Holds no person''s id. Goes with the kitchen. 0113.';
comment on column servicio.menu_item.out_tap_at is
  'When the last tap of Hoy ya no hay, or of its way back, was made on the phone: an older one '
  'arriving later changes nothing. The same on a size and an option. 0113.';
comment on table servicio.menu_item_size is
  'A size of a dish (Chico, Grande) with its own price, its place, and the day it is out. 0113.';
comment on table servicio.menu_item_group is
  'Which groups of options a dish uses, in order. 0113.';

revoke all on servicio.menu_category   from public, anon, authenticated;
revoke all on servicio.menu_group      from public, anon, authenticated;
revoke all on servicio.menu_option     from public, anon, authenticated;
revoke all on servicio.menu_item       from public, anon, authenticated;
revoke all on servicio.menu_item_size  from public, anon, authenticated;
revoke all on servicio.menu_item_group from public, anon, authenticated;

insert into servicio.feature_switch (name, is_on) values ('platillos', false);


-- ----------------------------------------------------------------------------
-- 2. Whether a dish can be sold: one rule
-- ----------------------------------------------------------------------------
-- *Hoy ya no hay* on that day: she marked it; or every size is out; or a group the
-- buyer must choose from has no option left.
create function servicio.dish_out(p_workspace_id uuid, p_item_id uuid, p_day date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select i.out_on = p_day from servicio.menu_item i
                    where i.workspace_id = p_workspace_id and i.id = p_item_id), false)
      or coalesce((select bool_and(s.out_on is not distinct from p_day) from servicio.menu_item_size s
                    where s.workspace_id = p_workspace_id and s.item_id = p_item_id), false)
      or exists (select 1
                   from servicio.menu_item_group ig
                   join servicio.menu_group g on g.workspace_id = ig.workspace_id and g.id = ig.group_id
                  where ig.workspace_id = p_workspace_id and ig.item_id = p_item_id
                    and g.min_choices > 0
                    and not exists (select 1 from servicio.menu_option o
                                     where o.workspace_id = g.workspace_id and o.group_id = g.id
                                       and o.out_on is distinct from p_day))
$$;

comment on function servicio.dish_out(uuid, uuid, date) is
  'Whether a dish is out on a day of its kitchen: marked so, every size out, or a group that must '
  'be chosen from with no option left. Granted to nobody. 0113.';

create function servicio.dish_sellable(p_workspace_id uuid, p_item_id uuid, p_at timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((
    select i.active
           and (i.days is null or extract(isodow from t.here)::smallint = any (i.days))
           and (i.from_minute is null
                or (t.here >= t.here::date + make_interval(mins => i.from_minute)
                    and t.here < t.here::date + make_interval(mins => i.to_minute)))
           and not servicio.dish_out(i.workspace_id, i.id, t.here::date)
      from servicio.menu_item i,
           lateral (select p_at at time zone servicio.kitchen_zone(p_workspace_id) as here) t
     where i.workspace_id = p_workspace_id and i.id = p_item_id), false)
$$;

comment on function servicio.dish_sellable(uuid, uuid, timestamptz) is
  'Whether a dish can be sold at a moment: active, on one of its days, within its hours (her zone) '
  'and not out (dish_out). False for one that does not exist. Granted to nobody. 0113.';


-- ----------------------------------------------------------------------------
-- 3. What a row says, as a save writes it: the two are compared
-- ----------------------------------------------------------------------------
create function servicio.group_as_saved(p_workspace_id uuid, p_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
           'id', g.id, 'name', g.name, 'min_choices', g.min_choices, 'max_choices', g.max_choices,
           'position', g.position,
           'options', (select coalesce(jsonb_agg(jsonb_build_object(
                                'id', o.id, 'name', o.name, 'extra_price', o.extra_price::text)
                              order by o.position), '[]'::jsonb)
                         from servicio.menu_option o
                        where o.workspace_id = g.workspace_id and o.group_id = g.id))
    from servicio.menu_group g
   where g.workspace_id = p_workspace_id and g.id = p_id
$$;

create function servicio.dish_as_saved(p_workspace_id uuid, p_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
           'id', i.id, 'category_id', i.category_id, 'name', i.name, 'description', i.description,
           'photo_path', i.photo_path, 'price', i.price::text, 'days', to_jsonb(i.days),
           'from_minute', i.from_minute, 'to_minute', i.to_minute, 'active', i.active,
           'position', i.position,
           'sizes', (select coalesce(jsonb_agg(jsonb_build_object(
                              'id', s.id, 'name', s.name, 'price', s.price::text)
                            order by s.position), '[]'::jsonb)
                       from servicio.menu_item_size s
                      where s.workspace_id = i.workspace_id and s.item_id = i.id),
           'groups', (select coalesce(jsonb_agg(ig.group_id order by ig.position), '[]'::jsonb)
                        from servicio.menu_item_group ig
                       where ig.workspace_id = i.workspace_id and ig.item_id = i.id))
    from servicio.menu_item i
   where i.workspace_id = p_workspace_id and i.id = p_id
$$;

comment on function servicio.group_as_saved(uuid, uuid) is
  'A group and its options in the shape save_dishes writes, to tell a repeated send from a '
  'conflict. Granted to nobody. 0113.';
comment on function servicio.dish_as_saved(uuid, uuid) is
  'A dish, its sizes and its groups in the shape save_dishes writes, to tell a repeated send from '
  'a conflict. Granted to nobody. 0113.';


-- ----------------------------------------------------------------------------
-- 4. Her kitchen reads its menu
-- ----------------------------------------------------------------------------
create function servicio.dishes_answer(p_workspace_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with t as materialized (select (now() at time zone servicio.kitchen_zone(p_workspace_id))::date as today)
  select jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'platillos'), false),
    'today', (select to_char(t.today, 'YYYY-MM-DD') from t),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object(
                            'id', c.id, 'name', c.name, 'position', c.position, 'version', c.version)
                          order by c.position, c.name, c.id), '[]'::jsonb)
                     from servicio.menu_category c where c.workspace_id = p_workspace_id),
    'groups', (select coalesce(jsonb_agg(jsonb_build_object(
                        'id', g.id, 'name', g.name, 'min_choices', g.min_choices,
                        'max_choices', g.max_choices, 'position', g.position, 'version', g.version,
                        'options', (select coalesce(jsonb_agg(jsonb_build_object(
                                             'id', o.id, 'name', o.name, 'extra_price', o.extra_price::text,
                                             'out_on', o.out_on)
                                           order by o.position), '[]'::jsonb)
                                      from servicio.menu_option o
                                     where o.workspace_id = g.workspace_id and o.group_id = g.id))
                      order by g.position, g.name, g.id), '[]'::jsonb)
                 from servicio.menu_group g where g.workspace_id = p_workspace_id),
    'dishes', (select coalesce(jsonb_agg(jsonb_build_object(
                        'id', i.id, 'category_id', i.category_id, 'name', i.name,
                        'description', i.description, 'photo_path', i.photo_path,
                        'price', i.price::text, 'days', to_jsonb(i.days),
                        'from_minute', i.from_minute, 'to_minute', i.to_minute, 'active', i.active,
                        'position', i.position, 'version', i.version, 'out_on', i.out_on,
                        'out', servicio.dish_out(i.workspace_id, i.id, t.today),
                        'sizes', (select coalesce(jsonb_agg(jsonb_build_object(
                                           'id', s.id, 'name', s.name, 'price', s.price::text,
                                           'out_on', s.out_on)
                                         order by s.position), '[]'::jsonb)
                                    from servicio.menu_item_size s
                                   where s.workspace_id = i.workspace_id and s.item_id = i.id),
                        'groups', (select coalesce(jsonb_agg(ig.group_id order by ig.position), '[]'::jsonb)
                                     from servicio.menu_item_group ig
                                    where ig.workspace_id = i.workspace_id and ig.item_id = i.id))
                      order by i.position, i.name, i.id), '[]'::jsonb)
                 from servicio.menu_item i, t where i.workspace_id = p_workspace_id))
$$;

comment on function servicio.dishes_answer(uuid) is
  'What kitchen_dishes and save_dishes answer. Granted to nobody. 0113.';

create function public.kitchen_dishes(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'kitchen_dishes requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_dishes: that kitchen is not one of yours' using errcode = '42501';
  end if;
  return servicio.dishes_answer(p_workspace_id);
end;
$$;

comment on function public.kitchen_dishes(uuid) is
  'Any member of a kitchen reads its whole menu, switched on or not: {offered (Wera''s switch), '
  'today (her zone), categories, groups with their options, dishes with their sizes and the ids of '
  'their groups}; money as text, each category, group and dish with its version, out_on the day it '
  'was marked and out whether the dish is out today by any reason. 42501 when it is not hers. 0113.';


-- ----------------------------------------------------------------------------
-- 5. Saving
-- ----------------------------------------------------------------------------
-- The save's own readers: each answers the value or refuses it by name (22023).
create function servicio.menu_words(p_from jsonb, p_key text, p_max integer, p_required boolean)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_words text;
begin
  if coalesce(jsonb_typeof(p_from -> p_key), 'null') not in ('string', 'null') then
    raise exception 'save_dishes: % is words', p_key using errcode = '22023';
  end if;
  -- One line, one space between words, no control character.
  v_words := btrim(regexp_replace(coalesce(p_from ->> p_key, ''), E'[\\x01-\\x20\\x7F\u00A0]+', ' ', 'g'));
  if v_words = '' then
    if p_required then
      raise exception 'save_dishes: a % is missing', p_key using errcode = '22023';
    end if;
    return null;
  end if;
  if char_length(v_words) > p_max then
    raise exception 'save_dishes: a % is at most % characters', p_key, p_max using errcode = '22023';
  end if;
  return v_words;
end;
$$;

create function servicio.menu_id(p_value jsonb, p_what text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if jsonb_typeof(p_value) is distinct from 'string'
     or (p_value #>> '{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'save_dishes: % needs an id', p_what using errcode = '22023';
  end if;
  return (p_value #>> '{}')::uuid;
end;
$$;

-- ⚠️ MONEY TRAVELS AS TEXT, as everywhere here: "45" or "45.50", never a float.
create function servicio.menu_money(p_from jsonb, p_key text, p_lowest numeric)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_money numeric(12,2);
begin
  if coalesce(jsonb_typeof(p_from -> p_key), 'null') = 'null' then
    return null;
  end if;
  if jsonb_typeof(p_from -> p_key) <> 'string' or (p_from ->> p_key) !~ '^[0-9]{1,5}(\.[0-9]{1,2})?$' then
    raise exception 'save_dishes: % is an amount in pesos, as text', p_key using errcode = '22023';
  end if;
  v_money := (p_from ->> p_key)::numeric(12,2);
  if v_money < p_lowest then
    raise exception 'save_dishes: % is at least %', p_key, p_lowest using errcode = '22023';
  end if;
  return v_money;
end;
$$;

create function servicio.menu_number(p_from jsonb, p_key text, p_low integer, p_high integer, p_default integer)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
begin
  if coalesce(jsonb_typeof(p_from -> p_key), 'null') = 'null' then
    return p_default;
  end if;
  if jsonb_typeof(p_from -> p_key) <> 'number' or (p_from ->> p_key) !~ '^[0-9]{1,9}$'
     or (p_from ->> p_key)::integer not between p_low and p_high then
    raise exception 'save_dishes: % is a number from % to %', p_key, p_low, p_high using errcode = '22023';
  end if;
  return (p_from ->> p_key)::integer;
end;
$$;

create function servicio.menu_list(p_from jsonb, p_key text, p_most integer)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
begin
  if coalesce(jsonb_typeof(p_from -> p_key), 'null') = 'null' then
    return '[]'::jsonb;
  end if;
  if jsonb_typeof(p_from -> p_key) <> 'array' or jsonb_array_length(p_from -> p_key) > p_most then
    raise exception 'save_dishes: % is a list of at most %', p_key, p_most using errcode = '22023';
  end if;
  return p_from -> p_key;
end;
$$;

-- A key it does not know is refused, never ignored: a misspelt one would be a save
-- that answered well and lost what she typed.
create function servicio.menu_keys(p_from jsonb, p_what text, p_known text[])
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_key text;
begin
  if jsonb_typeof(p_from) is distinct from 'object' then
    raise exception 'save_dishes: % is an object', p_what using errcode = '22023';
  end if;
  select k into v_key from jsonb_object_keys(p_from) k where k <> all (p_known) limit 1;
  if v_key is not null then
    raise exception 'save_dishes: % has no %', p_what, v_key using errcode = '22023';
  end if;
end;
$$;

comment on function servicio.menu_words(jsonb, text, integer, boolean)             is 'save_dishes reads words: one line, trimmed. Granted to nobody. 0113.';
comment on function servicio.menu_id(jsonb, text)                                  is 'save_dishes reads an id. Granted to nobody. 0113.';
comment on function servicio.menu_money(jsonb, text, numeric)                      is 'save_dishes reads an amount written as text. Granted to nobody. 0113.';
comment on function servicio.menu_number(jsonb, text, integer, integer, integer)   is 'save_dishes reads a whole number in a range. Granted to nobody. 0113.';
comment on function servicio.menu_list(jsonb, text, integer)                       is 'save_dishes reads a list, none for a missing one. Granted to nobody. 0113.';
comment on function servicio.menu_keys(jsonb, text, text[])                        is 'save_dishes refuses a key it does not know. Granted to nobody. 0113.';

-- ⚠️ EACH CATEGORY, GROUP AND DISH IN A SAVE IS WHOLE: what it leaves out is what it
-- no longer has. A size or an option keeps its *Hoy ya no hay* by keeping its id.
create function public.save_dishes(p_workspace_id uuid, p_changes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind    text;
  v_remove  jsonb;
  v_saves   boolean;
  v_one     jsonb;
  v_part    jsonb;
  v_parts   jsonb;
  v_ids     uuid[];
  v_id      uuid;
  v_sub     uuid;
  v_seen    integer;
  v_version integer;
  v_name    text;
  v_pos     integer;
  v_want    jsonb;
  v_min     integer;
  v_max     integer;
  v_from    integer;
  v_to      integer;
  v_days    smallint[];
  v_price   numeric;
  v_cat     uuid;
  v_n       integer;
begin
  if auth.uid() is null then
    raise exception 'save_dishes requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not public.has_role(p_workspace_id, 'manager') then
    raise exception 'save_dishes: only the owner or a manager of that kitchen changes its dishes'
      using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'save_dishes: only a kitchen has dishes' using errcode = 'TD013';
  end if;

  perform servicio.menu_keys(p_changes, 'a save', array['categories', 'groups', 'dishes', 'remove']);
  v_remove := coalesce(nullif(p_changes -> 'remove', 'null'::jsonb), '{}'::jsonb);
  perform servicio.menu_keys(v_remove, 'remove', array['categories', 'groups', 'dishes']);
  v_saves := jsonb_array_length(servicio.menu_list(p_changes, 'categories', 60))
           + jsonb_array_length(servicio.menu_list(p_changes, 'groups', 100))
           + jsonb_array_length(servicio.menu_list(p_changes, 'dishes', 400)) > 0;
  if v_saves and not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'platillos'), false) then
    raise exception 'save_dishes: dishes are not offered now' using errcode = 'TD024';
  end if;

  -- One save at a time per kitchen, before anything is looked at.
  perform pg_advisory_xact_lock(hashtextextended('dishes:' || p_workspace_id::text, 0));

  -- ---- the categories ----
  for v_one in select e from jsonb_array_elements(servicio.menu_list(p_changes, 'categories', 60)) e loop
    perform servicio.menu_keys(v_one, 'a category', array['id', 'seen', 'name', 'position']);
    v_id   := servicio.menu_id(v_one -> 'id', 'a category');
    v_seen := servicio.menu_number(v_one, 'seen', 1, 999999999, null);
    v_name := servicio.menu_words(v_one, 'name', 60, true);
    v_pos  := servicio.menu_number(v_one, 'position', 0, 9999, 0);

    v_version := null;
    select c.version into v_version from servicio.menu_category c
     where c.workspace_id = p_workspace_id and c.id = v_id;
    if exists (select 1 from servicio.menu_category c
                where c.workspace_id = p_workspace_id and c.id = v_id and c.name = v_name and c.position = v_pos) then
      continue;
    end if;
    if v_version is distinct from v_seen then
      raise exception 'save_dishes: that category was changed on another phone' using errcode = 'TD034', detail = v_id::text;
    end if;
    insert into servicio.menu_category as c (workspace_id, id, name, position)
    values (p_workspace_id, v_id, v_name, v_pos)
    on conflict (workspace_id, id) do update
       set name = excluded.name, position = excluded.position, version = c.version + 1;
  end loop;

  -- ---- the groups, each with its options ----
  for v_one in select e from jsonb_array_elements(servicio.menu_list(p_changes, 'groups', 100)) e loop
    perform servicio.menu_keys(v_one, 'a group', array['id', 'seen', 'name', 'min_choices', 'max_choices', 'position', 'options']);
    v_id   := servicio.menu_id(v_one -> 'id', 'a group');
    v_seen := servicio.menu_number(v_one, 'seen', 1, 999999999, null);
    v_name := servicio.menu_words(v_one, 'name', 60, true);
    v_pos  := servicio.menu_number(v_one, 'position', 0, 9999, 0);
    v_min  := servicio.menu_number(v_one, 'min_choices', 0, 20, 1);
    v_max  := servicio.menu_number(v_one, 'max_choices', 1, 20, null);
    if v_max < v_min then
      raise exception 'save_dishes: a group asks for at least % and takes at most %', v_min, v_max using errcode = '22023';
    end if;

    v_parts := '[]'::jsonb;
    v_ids   := '{}';
    for v_part in select e from jsonb_array_elements(servicio.menu_list(v_one, 'options', 60)) e loop
      perform servicio.menu_keys(v_part, 'an option', array['id', 'name', 'extra_price']);
      v_sub := servicio.menu_id(v_part -> 'id', 'an option');
      if v_sub = any (v_ids) then
        raise exception 'save_dishes: an option is there twice' using errcode = '22023';
      end if;
      v_ids   := v_ids || v_sub;
      v_parts := v_parts || jsonb_build_object('id', v_sub, 'name', servicio.menu_words(v_part, 'name', 80, true),
                   'extra_price', coalesce(servicio.menu_money(v_part, 'extra_price', 0), 0)::numeric(12,2)::text);
    end loop;
    if v_ids = '{}' then
      raise exception 'save_dishes: a group has at least one option' using errcode = '22023';
    end if;

    v_want := jsonb_build_object('id', v_id, 'name', v_name, 'min_choices', v_min, 'max_choices', v_max,
                                 'position', v_pos, 'options', v_parts);
    if servicio.group_as_saved(p_workspace_id, v_id) = v_want then
      continue;
    end if;
    v_version := null;
    select g.version into v_version from servicio.menu_group g
     where g.workspace_id = p_workspace_id and g.id = v_id;
    if v_version is distinct from v_seen then
      raise exception 'save_dishes: that group was changed on another phone' using errcode = 'TD034', detail = v_id::text;
    end if;
    if exists (select 1 from servicio.menu_option o
                where o.workspace_id = p_workspace_id and o.id = any (v_ids) and o.group_id <> v_id) then
      raise exception 'save_dishes: an option belongs to another group' using errcode = '22023';
    end if;

    insert into servicio.menu_group as g (workspace_id, id, name, min_choices, max_choices, position)
    values (p_workspace_id, v_id, v_name, v_min, v_max, v_pos)
    on conflict (workspace_id, id) do update
       set name = excluded.name, min_choices = excluded.min_choices, max_choices = excluded.max_choices,
           position = excluded.position, version = g.version + 1;
    delete from servicio.menu_option o
     where o.workspace_id = p_workspace_id and o.group_id = v_id and o.id <> all (v_ids);
    insert into servicio.menu_option (workspace_id, id, group_id, name, extra_price, position)
    select p_workspace_id, (p ->> 'id')::uuid, v_id, p ->> 'name', (p ->> 'extra_price')::numeric, n
      from jsonb_array_elements(v_parts) with ordinality x (p, n)
    on conflict (workspace_id, id) do update
       set name = excluded.name, extra_price = excluded.extra_price, position = excluded.position;
  end loop;

  -- ---- the dishes, each with its sizes and its groups ----
  for v_one in select e from jsonb_array_elements(servicio.menu_list(p_changes, 'dishes', 400)) e loop
    perform servicio.menu_keys(v_one, 'a dish', array['id', 'seen', 'category_id', 'name', 'description', 'photo_path',
      'price', 'days', 'from_minute', 'to_minute', 'active', 'position', 'sizes', 'groups']);
    v_id   := servicio.menu_id(v_one -> 'id', 'a dish');
    v_seen := servicio.menu_number(v_one, 'seen', 1, 999999999, null);
    v_name := servicio.menu_words(v_one, 'name', 80, true);
    v_pos  := servicio.menu_number(v_one, 'position', 0, 9999, 0);
    v_from := servicio.menu_number(v_one, 'from_minute', 0, 1439, null);
    v_to   := servicio.menu_number(v_one, 'to_minute', 1, 1440, null);
    if (v_from is null) <> (v_to is null) or v_from >= v_to then
      raise exception 'save_dishes: the hours are a start and a later end, or neither' using errcode = '22023';
    end if;
    if coalesce(jsonb_typeof(v_one -> 'active'), 'null') not in ('boolean', 'null') then
      raise exception 'save_dishes: active is yes or no' using errcode = '22023';
    end if;

    v_days := null;
    v_parts := servicio.menu_list(v_one, 'days', 7);
    if jsonb_array_length(v_parts) > 0 then
      if exists (select 1 from jsonb_array_elements(v_parts) d where (d #>> '{}') !~ '^[1-7]$' or d = 'null'::jsonb) then
        raise exception 'save_dishes: the days are weekdays, 1 Monday to 7 Sunday' using errcode = '22023';
      end if;
      select array_agg(distinct (d #>> '{}')::smallint order by (d #>> '{}')::smallint) into v_days
        from jsonb_array_elements(v_parts) d;
      -- All seven is every day, which is written one way.
      if cardinality(v_days) = 7 then v_days := null; end if;
    end if;

    v_parts := '[]'::jsonb;
    v_ids   := '{}';
    for v_part in select e from jsonb_array_elements(servicio.menu_list(v_one, 'sizes', 12)) e loop
      perform servicio.menu_keys(v_part, 'a size', array['id', 'name', 'price']);
      v_sub := servicio.menu_id(v_part -> 'id', 'a size');
      if v_sub = any (v_ids) then
        raise exception 'save_dishes: a size is there twice' using errcode = '22023';
      end if;
      v_price := servicio.menu_money(v_part, 'price', 0.01);
      if v_price is null then
        raise exception 'save_dishes: a size needs its price' using errcode = '22023';
      end if;
      v_ids   := v_ids || v_sub;
      v_parts := v_parts || jsonb_build_object('id', v_sub, 'name', servicio.menu_words(v_part, 'name', 40, true),
                                               'price', v_price::numeric(12,2)::text);
    end loop;
    v_price := servicio.menu_money(v_one, 'price', 0.01);
    if (v_price is null) = (v_ids = '{}') then
      raise exception 'save_dishes: a dish has a price, or sizes with theirs, and not both' using errcode = '22023';
    end if;

    v_want := '[]'::jsonb;
    for v_part in select e from jsonb_array_elements(servicio.menu_list(v_one, 'groups', 12)) e loop
      v_sub := servicio.menu_id(v_part, 'a dish''s group');
      if v_want @> to_jsonb(v_sub) then
        raise exception 'save_dishes: a group is there twice' using errcode = '22023';
      end if;
      -- Removed on another phone since she looked.
      if not exists (select 1 from servicio.menu_group g where g.workspace_id = p_workspace_id and g.id = v_sub) then
        raise exception 'save_dishes: that group is no longer there' using errcode = 'TD034', detail = v_sub::text;
      end if;
      v_want := v_want || to_jsonb(v_sub);
    end loop;

    v_cat := null;
    if coalesce(jsonb_typeof(v_one -> 'category_id'), 'null') <> 'null' then
      v_cat := servicio.menu_id(v_one -> 'category_id', 'a dish''s category');
      if not exists (select 1 from servicio.menu_category c where c.workspace_id = p_workspace_id and c.id = v_cat) then
        raise exception 'save_dishes: that category is no longer there' using errcode = 'TD034', detail = v_cat::text;
      end if;
    end if;

    v_want := jsonb_build_object(
      'id', v_id, 'category_id', v_cat, 'name', v_name,
      'description', servicio.menu_words(v_one, 'description', 300, false),
      'photo_path', servicio.menu_words(v_one, 'photo_path', 200, false),
      'price', v_price::numeric(12,2)::text, 'days', to_jsonb(v_days), 'from_minute', v_from, 'to_minute', v_to,
      'active', coalesce((v_one ->> 'active')::boolean, true), 'position', v_pos,
      'sizes', v_parts, 'groups', v_want);
    if not coalesce(public.picture_in_folder(v_want ->> 'photo_path', p_workspace_id), true) then
      raise exception 'save_dishes: that photo is not in her kitchen''s folder' using errcode = '22023';
    end if;
    if servicio.dish_as_saved(p_workspace_id, v_id) = v_want then
      continue;
    end if;
    v_version := null;
    select i.version into v_version from servicio.menu_item i
     where i.workspace_id = p_workspace_id and i.id = v_id;
    if v_version is distinct from v_seen then
      raise exception 'save_dishes: that dish was changed on another phone' using errcode = 'TD034', detail = v_id::text;
    end if;
    if exists (select 1 from servicio.menu_item_size s
                where s.workspace_id = p_workspace_id and s.id = any (v_ids) and s.item_id <> v_id) then
      raise exception 'save_dishes: a size belongs to another dish' using errcode = '22023';
    end if;

    insert into servicio.menu_item as i (workspace_id, id, category_id, name, description, photo_path, price,
                                         days, from_minute, to_minute, active, position)
    values (p_workspace_id, v_id, v_cat, v_name, v_want ->> 'description', v_want ->> 'photo_path', v_price,
            v_days, v_from, v_to, (v_want ->> 'active')::boolean, v_pos)
    on conflict (workspace_id, id) do update
       set category_id = excluded.category_id, name = excluded.name, description = excluded.description,
           photo_path = excluded.photo_path, price = excluded.price, days = excluded.days,
           from_minute = excluded.from_minute, to_minute = excluded.to_minute, active = excluded.active,
           position = excluded.position, version = i.version + 1;
    delete from servicio.menu_item_size s
     where s.workspace_id = p_workspace_id and s.item_id = v_id and s.id <> all (v_ids);
    insert into servicio.menu_item_size (workspace_id, id, item_id, name, price, position)
    select p_workspace_id, (p ->> 'id')::uuid, v_id, p ->> 'name', (p ->> 'price')::numeric, n
      from jsonb_array_elements(v_parts) with ordinality x (p, n)
    on conflict (workspace_id, id) do update
       set name = excluded.name, price = excluded.price, position = excluded.position;
    delete from servicio.menu_item_group ig where ig.workspace_id = p_workspace_id and ig.item_id = v_id;
    insert into servicio.menu_item_group (workspace_id, item_id, group_id, position)
    select p_workspace_id, v_id, g::uuid, n
      from jsonb_array_elements_text(v_want -> 'groups') with ordinality x (g, n);
  end loop;

  -- ---- what is taken off: one already gone is gone ----
  -- ⚠️ AFTER THE SAVES, so one save may move her dishes to another category and take
  -- the old one off. A category's dishes stay, with none; a group leaves its dishes.
  -- Those dishes move a version, so an edit made from the older menu is told.
  select coalesce(array_agg(servicio.menu_id(e, 'a removed dish')), '{}') into v_ids
    from jsonb_array_elements(servicio.menu_list(v_remove, 'dishes', 400)) e;
  delete from servicio.menu_item i where i.workspace_id = p_workspace_id and i.id = any (v_ids);

  select coalesce(array_agg(servicio.menu_id(e, 'a removed category')), '{}') into v_ids
    from jsonb_array_elements(servicio.menu_list(v_remove, 'categories', 60)) e;
  update servicio.menu_item i set category_id = null, version = i.version + 1
   where i.workspace_id = p_workspace_id and i.category_id = any (v_ids);
  delete from servicio.menu_category c where c.workspace_id = p_workspace_id and c.id = any (v_ids);

  select coalesce(array_agg(servicio.menu_id(e, 'a removed group')), '{}') into v_ids
    from jsonb_array_elements(servicio.menu_list(v_remove, 'groups', 100)) e;
  update servicio.menu_item i set version = i.version + 1
   where i.workspace_id = p_workspace_id
     and exists (select 1 from servicio.menu_item_group ig
                  where ig.workspace_id = i.workspace_id and ig.item_id = i.id and ig.group_id = any (v_ids));
  delete from servicio.menu_group g where g.workspace_id = p_workspace_id and g.id = any (v_ids);

  select count(*) into v_n from servicio.menu_item i where i.workspace_id = p_workspace_id;
  if v_n > 400
     or (select count(*) from servicio.menu_category c where c.workspace_id = p_workspace_id) > 60
     or (select count(*) from servicio.menu_group g where g.workspace_id = p_workspace_id) > 100 then
    raise exception 'save_dishes: a menu is at most 400 dishes, 60 categories and 100 groups' using errcode = '22023';
  end if;

  -- A dish saved is the menu in use, as a promotion made is (`0087`).
  if jsonb_array_length(servicio.menu_list(p_changes, 'dishes', 400)) > 0 then
    insert into servicio.kitchen_feature as f (workspace_id, feature, state)
    values (p_workspace_id, 'menu', 'on')
    on conflict (workspace_id, feature) do update set state = 'on', changed_at = now()
     where f.state <> 'on';
  end if;

  return servicio.dishes_answer(p_workspace_id);
end;
$$;

comment on function public.save_dishes(uuid, jsonb) is
  'The owner or a manager of a kitchen saves what changed in its menu, all of it or none: p_changes '
  'is {categories: [{id, seen, name, position}], groups: [{id, seen, name, min_choices, max_choices, '
  'position, options: [{id, name, extra_price}]}], dishes: [{id, seen, category_id, name, '
  'description, photo_path, price, days, from_minute, to_minute, active, position, sizes: [{id, '
  'name, price}], groups: [id]}], remove: {categories, groups, dishes: [id]}}, every key optional '
  'but the ids and the names; ids made on the phone, money as text, seen the version looked at (none '
  'for a new one). The same again changes nothing. Answers kitchen_dishes'' menu. 42501, TD013 a '
  'shop, 22023 not a menu''s, TD024 switched off (removing is not refused), TD034 changed on '
  'another phone, its id in details. 0113.';


-- ----------------------------------------------------------------------------
-- 6. *Hoy ya no hay*
-- ----------------------------------------------------------------------------
-- ⚠️ A TAP KEPT WITH NO SIGNAL IS NEVER REFUSED for being late or for what it names
-- being gone: a refused one would stop the taps behind it. It answers how the thing
-- stands, `out_on` null and `found` false when it is no longer there.
create function public.set_dish_out(p_workspace_id uuid, p_what text, p_id uuid, p_out boolean, p_at timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- A phone's clock ahead of ours must not win over every later tap.
  v_at    timestamptz := least(coalesce(p_at, now()), now());
  v_day   date;
  v_out   date;
  v_found boolean;
begin
  if auth.uid() is null then
    raise exception 'set_dish_out requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'set_dish_out: that kitchen is not one of yours' using errcode = '42501';
  end if;
  if p_what is null or p_what not in ('platillo', 'tamano', 'opcion') or p_id is null or p_out is null then
    raise exception 'set_dish_out: a platillo, tamano or opcion, its id, and whether it is out' using errcode = '22023';
  end if;

  if p_out then
    v_day := (v_at at time zone servicio.kitchen_zone(p_workspace_id))::date;
  end if;

  if p_what = 'platillo' then
    update servicio.menu_item x set out_on = v_day, out_tap_at = v_at
     where x.workspace_id = p_workspace_id and x.id = p_id and (x.out_tap_at is null or x.out_tap_at <= v_at);
    select x.out_on into v_out from servicio.menu_item x where x.workspace_id = p_workspace_id and x.id = p_id;
    v_found := found;
  elsif p_what = 'tamano' then
    update servicio.menu_item_size x set out_on = v_day, out_tap_at = v_at
     where x.workspace_id = p_workspace_id and x.id = p_id and (x.out_tap_at is null or x.out_tap_at <= v_at);
    select x.out_on into v_out from servicio.menu_item_size x where x.workspace_id = p_workspace_id and x.id = p_id;
    v_found := found;
  else
    update servicio.menu_option x set out_on = v_day, out_tap_at = v_at
     where x.workspace_id = p_workspace_id and x.id = p_id and (x.out_tap_at is null or x.out_tap_at <= v_at);
    select x.out_on into v_out from servicio.menu_option x where x.workspace_id = p_workspace_id and x.id = p_id;
    v_found := found;
  end if;

  return jsonb_build_object('id', p_id, 'found', v_found, 'out_on', v_out);
end;
$$;

comment on function public.set_dish_out(uuid, text, uuid, boolean, timestamptz) is
  'Any member of a kitchen says Hoy ya no hay of a platillo, a tamano or an opcion, or takes it '
  'back; p_at is when the tap was made (now by default, never later than now), and the later tap '
  'wins. It lasts her kitchen''s day of that tap. Answers {id, found, out_on}: found false when it '
  'is no longer on the menu, never a refusal. 42501, 22023. 0113.';


-- ----------------------------------------------------------------------------
-- 7. A neighbour's side: one kitchen's, when its page opens
-- ----------------------------------------------------------------------------
-- ⚠️ ONLY WHAT IS ON SALE LEAVES HERE: a dish not active is not sent, nor a category or
-- a group no dish sent uses. ⚠️ NEVER A REFUSAL, as `menu_of`: no dishes, a shop, a
-- business gone or switched off, her menu turned off and Wera's switch off all answer
-- the same empty menu.
create function public.dishes_of(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ws    uuid;
  v_today date;
begin
  if auth.uid() is null then
    raise exception 'dishes_of requires an authenticated caller' using errcode = '42501';
  end if;
  select w.id into v_ws from public.workspace w
   where w.id = p_workspace_id and w.kind = 'cocina' and w.is_active
     and exists (select 1 from servicio.feature_switch s where s.name = 'platillos' and s.is_on)
     and exists (select 1 from servicio.kitchen_feature f
                  where f.workspace_id = w.id and f.feature = 'menu' and f.state = 'on');
  v_today := (now() at time zone servicio.kitchen_zone(v_ws))::date;

  return jsonb_build_object(
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name)
                                             order by c.position, c.name, c.id), '[]'::jsonb)
                     from servicio.menu_category c
                    where c.workspace_id = v_ws
                      and exists (select 1 from servicio.menu_item i
                                   where i.workspace_id = c.workspace_id and i.category_id = c.id and i.active)),
    'groups', (select coalesce(jsonb_agg(jsonb_build_object(
                        'id', g.id, 'name', g.name, 'min_choices', g.min_choices, 'max_choices', g.max_choices,
                        'options', (select jsonb_agg(jsonb_build_object(
                                             'id', o.id, 'name', o.name, 'extra_price', o.extra_price::text,
                                             'out', o.out_on is not distinct from v_today)
                                           order by o.position)
                                      from servicio.menu_option o
                                     where o.workspace_id = g.workspace_id and o.group_id = g.id))
                      order by g.position, g.name, g.id), '[]'::jsonb)
                 from servicio.menu_group g
                where g.workspace_id = v_ws
                  and exists (select 1 from servicio.menu_item_group ig
                                join servicio.menu_item i on i.workspace_id = ig.workspace_id and i.id = ig.item_id
                               where ig.workspace_id = g.workspace_id and ig.group_id = g.id and i.active)),
    'dishes', (select coalesce(jsonb_agg(jsonb_build_object(
                        'id', i.id, 'category_id', i.category_id, 'name', i.name,
                        'description', i.description, 'photo_path', i.photo_path, 'price', i.price::text,
                        'days', to_jsonb(i.days), 'from_minute', i.from_minute, 'to_minute', i.to_minute,
                        'out', servicio.dish_out(i.workspace_id, i.id, v_today),
                        'sizes', (select coalesce(jsonb_agg(jsonb_build_object(
                                           'id', s.id, 'name', s.name, 'price', s.price::text,
                                           'out', s.out_on is not distinct from v_today)
                                         order by s.position), '[]'::jsonb)
                                    from servicio.menu_item_size s
                                   where s.workspace_id = i.workspace_id and s.item_id = i.id),
                        'groups', (select coalesce(jsonb_agg(ig.group_id order by ig.position), '[]'::jsonb)
                                     from servicio.menu_item_group ig
                                    where ig.workspace_id = i.workspace_id and ig.item_id = i.id))
                      order by i.position, i.name, i.id), '[]'::jsonb)
                 from servicio.menu_item i where i.workspace_id = v_ws and i.active));
end;
$$;

comment on function public.dishes_of(uuid) is
  'A neighbour signed in reads one kitchen''s dishes as its page opens: {categories, groups with '
  'their options, dishes with their sizes and the ids of their groups}, only those on sale, each '
  'with out: whether today there is none. Empty lists when it has none, is not an active kitchen, '
  'turned its menu off, or Wera has dishes switched off. No version, no moment, no person. 0113.';


-- ----------------------------------------------------------------------------
-- 8. A dish's photo: `0090`'s two questions, with the menu asked too
-- ----------------------------------------------------------------------------
create or replace function public.kitchen_picture_shown(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ws      uuid;
  v_picture text;
begin
  if p_name is null
     or p_name !~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
                   || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$')
     or not public.kitchen_folder_ok(p_name) then
    return false;
  end if;
  v_ws      := split_part(p_name, '/', 1)::uuid;
  v_picture := split_part(p_name, '/', 1) || '/' || split_part(p_name, '/', 2);

  return exists (select 1 from public.kitchen_page kp
                  where kp.workspace_id = v_ws
                    and (kp.cover_path = v_picture or kp.logo_path = v_picture))
      or exists (select 1 from public.listing_line ll
                   join public.listing li on li.id = ll.listing_id
                  where ll.image_path = v_picture
                    and ll.workspace_id = v_ws
                    and li.withdrawn_at is null
                    and li.pickup_end > now())
      or exists (select 1 from servicio.promotion p
                  where p.workspace_id = v_ws
                    and p.image_path = v_picture
                    and servicio.promotion_shown(p))
      or exists (select 1 from servicio.menu_item i
                  where i.workspace_id = v_ws
                    and i.photo_path = v_picture
                    and i.active
                    and exists (select 1 from servicio.feature_switch s where s.name = 'platillos' and s.is_on)
                    and exists (select 1 from servicio.kitchen_feature f
                                 where f.workspace_id = v_ws and f.feature = 'menu' and f.state = 'on'));
end;
$$;

comment on function public.kitchen_picture_shown(text) is
  'True when a file of the bucket cocina is a picture a neighbour is shown now: in a picture''s '
  'folder (<kitchen>/<uuid>/<file>) of a kitchen that exists, and that picture her cover or '
  'logo, a dish of one of her offers not withdrawn whose window has not ended, one of her '
  'promotions while shown (servicio.promotion_shown), or since 0113 a dish of her menu while '
  'dishes_of sends it. The bucket''s read for anyone who does not work there. Reads its fences '
  'past their policies and answers one boolean. 0090, plan 10.9i-ii; 0113.';

create or replace function public.kitchen_picture_named(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ws      uuid;
  v_picture text;
begin
  if p_name is null
     or split_part(p_name, '/', 1)
        !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or position('/' in p_name) = 0 then
    return true;
  end if;
  v_ws      := split_part(p_name, '/', 1)::uuid;
  v_picture := regexp_replace(p_name, '/[^/]*$', '');

  return exists (select 1 from public.kitchen_page kp
                  where kp.workspace_id = v_ws
                    and (kp.cover_path = v_picture or kp.logo_path = v_picture))
      or exists (select 1 from public.listing_line ll
                  where ll.image_path = v_picture)
      or exists (select 1 from servicio.promotion p
                  where p.workspace_id = v_ws
                    and p.image_path = v_picture)
      or exists (select 1 from servicio.menu_item i
                  where i.workspace_id = v_ws
                    and i.photo_path = v_picture);
end;
$$;

comment on function public.kitchen_picture_named(text) is
  'True when anything names the picture a file of the bucket cocina belongs to (its folder): '
  'her page''s cover or logo, any line of any offer, any promotion, or since 0113 any dish of her '
  'menu — and for any name that is not a kitchen''s file. The bucket''s delete policy deletes only '
  'what this answers false. Reads its fences past their policies and answers one boolean. 0090, '
  'plan 10.9i-ii; 0113.';


-- ----------------------------------------------------------------------------
-- 9. Who may call what
-- ----------------------------------------------------------------------------
revoke all on function servicio.dish_out(uuid, uuid, date)                              from public, anon, authenticated;
revoke all on function servicio.dish_sellable(uuid, uuid, timestamptz)                  from public, anon, authenticated;
revoke all on function servicio.group_as_saved(uuid, uuid)                              from public, anon, authenticated;
revoke all on function servicio.dish_as_saved(uuid, uuid)                               from public, anon, authenticated;
revoke all on function servicio.dishes_answer(uuid)                                     from public, anon, authenticated;
revoke all on function servicio.menu_words(jsonb, text, integer, boolean)               from public, anon, authenticated;
revoke all on function servicio.menu_id(jsonb, text)                                    from public, anon, authenticated;
revoke all on function servicio.menu_money(jsonb, text, numeric)                        from public, anon, authenticated;
revoke all on function servicio.menu_number(jsonb, text, integer, integer, integer)     from public, anon, authenticated;
revoke all on function servicio.menu_list(jsonb, text, integer)                         from public, anon, authenticated;
revoke all on function servicio.menu_keys(jsonb, text, text[])                          from public, anon, authenticated;
revoke all on function public.kitchen_dishes(uuid)                                      from public, anon;
revoke all on function public.save_dishes(uuid, jsonb)                                  from public, anon;
revoke all on function public.set_dish_out(uuid, text, uuid, boolean, timestamptz)      from public, anon;
revoke all on function public.dishes_of(uuid)                                           from public, anon;
grant execute on function public.kitchen_dishes(uuid)                                    to authenticated;
grant execute on function public.save_dishes(uuid, jsonb)                                to authenticated;
grant execute on function public.set_dish_out(uuid, text, uuid, boolean, timestamptz)    to authenticated;
grant execute on function public.dishes_of(uuid)                                         to authenticated;
