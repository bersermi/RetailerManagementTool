-- ============================================================================
-- 0108 — A promotion may have hours: *Los martes, de 13:00 a 17:00*
-- ============================================================================
-- Card wera-mx/pendientes#80. Since `0087` a promotion has days; this gives it
-- hours, optional: a start and an end in the same day, in the kitchen's zone.
--
-- WHAT THIS DOES:
--   1. Two columns on `servicio.promotion`: `from_minute` and `to_minute`, minutes
--      from midnight (780 is 13:00; 1440 the day's end). Both or neither; NULL is
--      the whole day, which every promotion made before this file reads.
--   2. `create_promotion` takes them, defaulted to none: the call every build in
--      the field makes is answered as before.
--   3. `kitchen_promotions` and the door send them, so the kitchen's list and a
--      neighbour's page can say *Hoy, de 13:00 a 17:00*.
--   4. An offer joins one only when its pickup window is open for part of those
--      hours, on the pickup's day (`TD031` else, as for its days).
--   5. The alert to those who follow the kitchen says the hours with the days.
--
-- ⚠️ THE HOURS HIDE NOTHING: `promotion_shown` is untouched. A promotion of
-- Tuesdays is seen on Monday, saying *Los martes*, so a neighbour can plan; and
-- an offer published on Monday for Tuesday can still join it. Which goes first
-- and what it says that day is the phone's.
-- ⚠️ IT NEVER CROSSES MIDNIGHT: a promotion from 20:00 to 1:00 is written to 24:00.
-- ⚠️ A BUILD THAT DOES NOT KNOW THE HOURS shows the promotion without them, and
-- its conditions, written by the kitchen's phone, say them.
--
-- ⚠️ THE FIELD RULE (ADR-035 §2.2): two nullable columns on a table no client
-- reaches, one function added (granted to nobody), one signature changed by drop
-- and re-create with its new arguments defaulted, and four functions re-made with
-- their signatures and every key kept.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Its hours
-- ----------------------------------------------------------------------------


alter table servicio.promotion add column from_minute smallint;
alter table servicio.promotion add column to_minute smallint;
alter table servicio.promotion
  add constraint promotion_hours check (
    (from_minute is null and to_minute is null)
    or (from_minute is not null and to_minute is not null
        and from_minute >= 0 and from_minute < to_minute and to_minute <= 1440));

comment on column servicio.promotion.from_minute is
  'The minute of the day its hours begin, in the kitchen''s zone (780 is 13:00), or NULL with '
  'to_minute: the whole day. 0108, card 80.';
comment on column servicio.promotion.to_minute is
  'The minute of the day its hours end, after from_minute and at most 1440 (24:00), or NULL '
  'with it. 0108, card 80.';

-- *, de 13:00 a 17:00*, as both apps write an hour; nothing for the whole day.
create function servicio.hours_words(p_from smallint, p_to smallint)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(', de ' || p_from / 60 || ':' || lpad((p_from % 60)::text, 2, '0')
                  || ' a ' || p_to / 60 || ':' || lpad((p_to % 60)::text, 2, '0'), '')
$$;

comment on function servicio.hours_words(smallint, smallint) is
  'A promotion''s hours after its days: ", de 13:00 a 17:00", or an empty text for the whole '
  'day. Granted to nobody. 0108, card 80.';

-- ----------------------------------------------------------------------------
-- 2. The kitchen's side
-- ----------------------------------------------------------------------------
-- `0087`'s two bodies, statement for statement, with the hours.

create or replace function public.kitchen_promotions(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_kind  public.workspace_kind;
  v_today date;
begin
  if auth.uid() is null then
    raise exception 'kitchen_promotions requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_promotions: that kitchen is not one of yours' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'kitchen_promotions: only a kitchen has promotions' using errcode = 'TD013';
  end if;
  v_today := servicio.kitchen_today(p_workspace_id);

  return jsonb_build_object(
    'day',       to_char(v_today, 'YYYY-MM-DD'),
    'max',       3,
    'running',   (select count(*)::integer from servicio.promotion p
                   where p.workspace_id = p_workspace_id and servicio.promotion_running(p)),
    'card_open', servicio.kitchen_card_open(p_workspace_id),
    'promotions', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id',           x.id,
               'kind',         x.kind,
               'what',         x.what,
               'more',         x.more,
               'image_path',   x.image_path,
               'days',         to_jsonb(x.days),
               -- 0108: its hours, in minutes from midnight; NULL is the whole day.
               'from_minute',  x.from_minute,
               'to_minute',    x.to_minute,
               'starts_on',    to_char(x.starts_on, 'YYYY-MM-DD'),
               'ends_on',      to_char(x.ends_on, 'YYYY-MM-DD'),
               'conditions',   x.conditions,
               'created_at',   x.created_at,
               'state',        case when x.running then 'activa' else 'terminada' end,
               -- The day it ended: Terminarla hoy's, else its last.
               'ended_on',     case when not x.running then
                                 to_char(coalesce((x.ended_at at time zone servicio.kitchen_zone(p_workspace_id))::date,
                                                  x.ends_on), 'YYYY-MM-DD') end,
               'shown',        x.shown,
               -- *n ofertas de hoy llevan su marca*: hers that wear it in Itacate now —
               -- the promotion shown, the offer picked up today in her zone, not
               -- taken down, its window not over and something left (the door's rule).
               'offers_today', case when x.shown then
                                 (select count(*)::integer from public.listing li
                                   where li.promotion_id = x.id and li.withdrawn_at is null
                                     and li.pickup_end > now()
                                     and (li.pickup_start at time zone servicio.kitchen_zone(p_workspace_id))::date = v_today
                                     and exists (select 1 from public.listing_line ll
                                                  where ll.listing_id = li.id
                                                    and ll.quantity > public.listing_line_taken(ll.id)))
                                 else 0 end)
             order by x.running desc, x.sort_at desc, x.id)
        -- A running one sorts by when it was made; an ended one by when it ended —
        -- Terminarla hoy's moment, else the close of its last day in her zone.
        from (select y.*, row_number() over (partition by y.running order by y.sort_at desc, y.id) as nth
                from (select p.*, servicio.promotion_running(p) as running, servicio.promotion_shown(p) as shown,
                             case when servicio.promotion_running(p) then p.created_at
                                  else coalesce(p.ended_at, (p.ends_on + 1)::timestamp at time zone
                                                             servicio.kitchen_zone(p_workspace_id)) end as sort_at
                        from servicio.promotion p
                       where p.workspace_id = p_workspace_id) y) x
       where x.running or x.nth <= 10), '[]'::jsonb)
  );
end;
$$;

comment on function public.kitchen_promotions(uuid) is
  'Promociones, and ¿Es parte de una promoción? in Publicar: every member reads her kitchen''s '
  'promotions (a helper publishes, G36). {day (her zone, YYYY-MM-DD), max: 3, running, '
  'card_open (whether Para tus clientes may be made), promotions: [{id, kind, what, more, '
  'image_path, days, from_minute and to_minute (0108: its hours, null for the whole day), starts_on, ends_on, conditions, created_at, state: activa | terminada, '
  'ended_on, shown (a neighbour sees it now), offers_today (hers picked up today wearing its mark '
  'in Itacate now; 0 while it is not shown)}]} — the running ones first, newest '
  'first, then the last ten ended. 42501 not a member; TD013 a shop. 0087, plan 10.9g-i; 0108, card 80.';

drop function public.create_promotion(uuid, uuid, text, text, text, text, integer[], date, text);

create function public.create_promotion(
  p_workspace_id uuid,
  p_id           uuid,
  p_kind         text,
  p_what         text,
  p_more         text,
  p_image_path   text,
  p_days         integer[],
  p_ends_on      date,
  p_conditions   text,
  p_from_minute  integer default null,
  p_to_minute    integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind   public.workspace_kind;
  v_found  servicio.promotion%rowtype;
  -- Trimmed of every kind of space, not only ' ' (a tab or a line break alone is blank).
  v_what   text := regexp_replace(coalesce(p_what, ''), '^\s+|\s+$', '', 'g');
  v_more   text := nullif(regexp_replace(coalesce(p_more, ''), '^\s+|\s+$', '', 'g'), '');
  v_photo  text := nullif(btrim(coalesce(p_image_path, '')), '');
  v_cond   text := regexp_replace(coalesce(p_conditions, ''), '^\s+|\s+$', '', 'g');
  v_days   smallint[];
  v_today  date;
begin
  if auth.uid() is null then
    raise exception 'create_promotion requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not public.has_role(p_workspace_id, 'owner') then
    raise exception 'create_promotion: only the kitchen''s owner makes a promotion' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'create_promotion: only a kitchen has promotions' using errcode = 'TD013';
  end if;
  if p_id is null then
    raise exception 'create_promotion: the phone must make the promotion''s id' using errcode = '22023';
  end if;

  -- One at a time per kitchen, before anything is looked at: two sends of one
  -- press are one promotion, and two at once count as two (the fourth refused).
  perform pg_advisory_xact_lock(hashtextextended('promotion:' || p_workspace_id::text, 0));

  -- A retry of one already made is that promotion, as it stands.
  select * into v_found from servicio.promotion p where p.id = p_id;
  if found then
    if v_found.workspace_id is distinct from p_workspace_id then
      raise exception 'create_promotion: that id is not this kitchen''s' using errcode = '22023';
    end if;
    return public.kitchen_promotions(p_workspace_id);
  end if;

  if not servicio.promotions_switched_on() then
    raise exception 'create_promotion: promotions are not offered yet' using errcode = 'TD024';
  end if;

  if p_kind is null or p_kind not in ('nuevo', 'temporada', 'dia', 'clientes') then
    raise exception 'create_promotion: the kind is nuevo, temporada, dia or clientes' using errcode = '22023';
  end if;
  if char_length(v_what) not between 1 and 40 or v_what ~ '[[:cntrl:]]' then
    raise exception 'create_promotion: what she offers is one line of 1 to 40 characters' using errcode = '22023';
  end if;
  if char_length(coalesce(v_more, '')) > 80 or coalesce(v_more, '') ~ '[[:cntrl:]]' then
    raise exception 'create_promotion: the more is one line of at most 80 characters' using errcode = '22023';
  end if;
  if v_photo is not null and not public.picture_in_folder(v_photo, p_workspace_id) then
    raise exception 'create_promotion: the photo is not a picture in this kitchen''s own folder'
      using errcode = '22023';
  end if;
  if p_days is null or cardinality(p_days) = 0
     or exists (select 1 from unnest(p_days) d where d is null or d not between 1 and 7) then
    raise exception 'create_promotion: the days are weekdays, 1 Monday to 7 Sunday, at least one'
      using errcode = '22023';
  end if;
  select array_agg(distinct d::smallint order by d::smallint) into v_days from unnest(p_days) d;
  if p_kind = 'dia' and cardinality(v_days) = 7 then
    raise exception 'create_promotion: un día especial names its days, not all seven' using errcode = '22023';
  end if;
  v_today := servicio.kitchen_today(p_workspace_id);
  if p_ends_on is null or p_ends_on < v_today or p_ends_on > v_today + 56 then
    raise exception 'create_promotion: it ends from today to eight weeks on' using errcode = '22023';
  end if;
  -- New in 0108: its hours, both or neither, in one day — it never crosses midnight.
  if (p_from_minute is null) <> (p_to_minute is null)
     or p_from_minute < 0 or p_to_minute > 1440 or p_from_minute >= p_to_minute then
    raise exception 'create_promotion: its hours are a start and a later end in the same day, or none'
      using errcode = '22023';
  end if;
  if char_length(v_cond) not between 1 and 400 then
    raise exception 'create_promotion: the conditions are 1 to 400 characters' using errcode = '22023';
  end if;

  -- *Para tus clientes* holds her card's open terms while it is made: a card
  -- closing at that moment waits, then its trigger ends this one — or, closed
  -- first, this is refused. Asked before the three: the card is what she can fix.
  if p_kind = 'clientes' then
    perform 1 from servicio.card_terms t
     where t.workspace_id = p_workspace_id and t.replaced_at is null and t.closed_at is null
       for share;
    if not found or not servicio.card_switched_on() then
      raise exception 'create_promotion: para tus clientes needs her loyalty card open' using errcode = 'TD030';
    end if;
  end if;

  if (select count(*) from servicio.promotion p
       where p.workspace_id = p_workspace_id and servicio.promotion_running(p)) >= 3 then
    raise exception 'create_promotion: three are running — end one to make another' using errcode = 'TD029';
  end if;

  insert into servicio.promotion (id, workspace_id, kind, what, more, image_path, days, starts_on, ends_on, conditions,
                                  from_minute, to_minute)
  values (p_id, p_workspace_id, p_kind, v_what, v_more, v_photo, v_days, v_today, p_ends_on, v_cond,
          p_from_minute, p_to_minute);

  insert into servicio.kitchen_feature as f (workspace_id, feature, state)
  values (p_workspace_id, 'promociones', 'on')
  on conflict (workspace_id, feature) do update
     set state = 'on',
         changed_at = case when f.state = 'on' then f.changed_at else now() end;

  return public.kitchen_promotions(p_workspace_id);
end;
$$;

comment on function public.create_promotion(uuid, uuid, text, text, text, text, integer[], date, text, integer, integer) is
  'Publicar promoción (call 25, G28, G29): the owner''s (G18). The phone''s id (a retry is that '
  'promotion), the kind, what (1–40), more (≤ 80), a photo in her folder, the days (ISO '
  'weekdays; dia not all seven), the last day (today to 56 days on, her zone) and the '
  'conditions she publishes (1–400); what and more one line each. Begins today; turns her choice of promociones on. Answers '
  'kitchen_promotions. 42501, TD013, 22023, TD024 switched off, TD029 three running, TD030 '
  'para tus clientes without her card open. Since 0108 its hours (p_from_minute, p_to_minute: minutes '
  'from midnight, both or neither, in one day; none by default). 0087, plan 10.9g-i; 0108, card 80.';

-- ----------------------------------------------------------------------------
-- 3. An offer joins one within its hours
-- ----------------------------------------------------------------------------
-- `0087`'s body, with one condition more.

create or replace function public.publish_listing(p_id uuid, p_location_id uuid, p_pickup_start timestamp with time zone, p_pickup_end timestamp with time zone, p_lines jsonb, p_promotion_id uuid default null)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user      uuid := auth.uid();
  v_loc       public.location%rowtype;
  v_kind      public.workspace_kind;
  v_existing  public.listing%rowtype;
  v_line      jsonb;
  v_n         integer;
  v_i         integer := 0;
  v_name      text;
  v_desc      text;
  v_tags      text[];
  v_price     numeric;
  v_usual     numeric;
  v_qty       numeric;
  v_surprise  boolean;
  v_line_id   uuid;
  v_photo     text;
  v_known     constant text[] := array['pica', 'cerdo', 'mariscos', 'cacahuate', 'lacteos', 'gluten'];
  -- New in 0079: the kitchen's ways and desechable, and each line's.
  v_page      public.kitchen_page%rowtype;
  v_k_llevar  boolean;
  v_k_aqui    boolean;
  v_llevar    boolean;
  v_aqui      boolean;
  -- New in 0087: the promotion it joins, and the day it is picked up on.
  v_promo     servicio.promotion%rowtype;
  v_day       date;
begin
  if v_user is null then
    raise exception 'publish_listing requires an authenticated caller'
      using errcode = '42501';
  end if;
  if p_location_id is null
     or p_location_id not in (select public.my_locations()) then
    raise exception 'publish_listing: that kitchen is not one of yours'
      using errcode = '42501';
  end if;

  select * into v_loc from public.location l where l.id = p_location_id;

  -- 0082 (`10.9b-i`, the owner's ruling G36 of 2026-11-17): at a kitchen a helper
  -- publishes too — `staff`. Anywhere else the role stays `manager`, so a shop's
  -- Empleado is refused 42501 here exactly as before, and TD013 below is unchanged.
  select w.kind into v_kind from public.workspace w where w.id = v_loc.workspace_id;
  if not public.has_role(v_loc.workspace_id,
                         case when v_kind = 'cocina' then 'staff' else 'manager' end::public.workspace_role) then
    raise exception 'publish_listing: only someone who works at that kitchen publishes'
      using errcode = '42501';
  end if;

  if v_kind is distinct from 'cocina' then
    raise exception 'publish_listing: only a kitchen publishes' using errcode = 'TD013';
  end if;

  if p_id is null then
    raise exception 'publish_listing: the phone must make the publication''s id'
      using errcode = '22023';
  end if;

  -- A retry of a publication already recorded is that publication.
  select * into v_existing from public.listing x where x.id = p_id;
  if found then
    if v_existing.workspace_id is distinct from v_loc.workspace_id then
      raise exception 'publish_listing: that id is not this kitchen''s'
        using errcode = '42501';
    end if;
    return v_existing.id;
  end if;

  if p_pickup_start is null or p_pickup_end is null
     or p_pickup_end <= p_pickup_start
     or p_pickup_end <= now()
     or p_pickup_start > now() + interval '24 hours'
     or p_pickup_end - p_pickup_start > interval '12 hours' then
    raise exception 'publish_listing: the window must be a window of at most twelve '
                    'hours that has not ended and starts within a day'
      using errcode = '22023';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array' then
    raise exception 'publish_listing: the lines are a list' using errcode = '22023';
  end if;
  v_n := jsonb_array_length(p_lines);
  if v_n < 1 or v_n > 10 then
    raise exception 'publish_listing: one to ten lines, not %', v_n using errcode = '22023';
  end if;

  -- New in 0079: the kitchen's ways (no page is para llevar only).
  select * into v_page from public.kitchen_page p where p.workspace_id = v_loc.workspace_id;
  v_k_llevar := coalesce(v_page.para_llevar, true);
  v_k_aqui   := coalesce(v_page.para_aqui, false);

  -- Every line is checked before anything is written.
  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    v_i := v_i + 1;
    if jsonb_typeof(v_line) <> 'object' then
      raise exception 'publish_listing: line % is not an object', v_i using errcode = '22023';
    end if;
    begin
      v_name  := nullif(btrim(coalesce(v_line ->> 'name', '')), '');
      v_price := (v_line ->> 'unit_price')::numeric;
      v_qty   := (v_line ->> 'quantity')::numeric;
      v_usual := (v_line ->> 'usual_price')::numeric;
      v_line_id := (v_line ->> 'id')::uuid;
    exception when others then
      raise exception 'publish_listing: line % has a value that is not a number or an id', v_i
        using errcode = '22023';
    end;
    if v_name is null or char_length(v_name) > 80 then
      raise exception 'publish_listing: line % needs a name of at most 80 characters', v_i
        using errcode = '22023';
    end if;
    if char_length(btrim(coalesce(v_line ->> 'description', ''))) > 200 then
      raise exception 'publish_listing: line %''s description is over 200 characters', v_i
        using errcode = '22023';
    end if;
    if v_price is null or v_price <= 0 or v_price <> round(v_price, 2) or v_price >= 100000 then
      raise exception 'publish_listing: line %''s price is pesos and centavos above zero', v_i
        using errcode = '22023';
    end if;
    if v_qty is null or v_qty <> trunc(v_qty) or v_qty < 1 or v_qty > 999 then
      raise exception 'publish_listing: line %''s count is a whole number from 1 to 999', v_i
        using errcode = '22023';
    end if;
    if v_usual is not null
       and (v_usual <= v_price or v_usual <> round(v_usual, 2) or v_usual >= 100000) then
      raise exception 'publish_listing: line %''s usual price is pesos and centavos above its price', v_i
        using errcode = '22023';
    end if;
    if v_line ? 'surprise' and jsonb_typeof(v_line -> 'surprise') not in ('boolean', 'null') then
      raise exception 'publish_listing: line %''s surprise is yes or no', v_i using errcode = '22023';
    end if;
    if v_line ? 'tags' and jsonb_typeof(v_line -> 'tags') not in ('array', 'null') then
      raise exception 'publish_listing: line %''s tags are a list', v_i using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(
                 case jsonb_typeof(v_line -> 'tags') when 'array' then v_line -> 'tags' else '[]'::jsonb end) t
                where jsonb_typeof(t) <> 'string' or not (t #>> '{}') = any (v_known)) then
      raise exception 'publish_listing: line % carries a tag that is not on the list', v_i
        using errcode = '22023';
    end if;
    -- New in 0076: the dish's photo, a picture in this kitchen's own folder.
    if v_line ? 'image_path' and jsonb_typeof(v_line -> 'image_path') not in ('string', 'null') then
      raise exception 'publish_listing: line %''s photo is a path, or null', v_i using errcode = '22023';
    end if;
    v_photo := nullif(btrim(coalesce(v_line ->> 'image_path', '')), '');
    if v_photo is not null and not public.picture_in_folder(v_photo, v_loc.workspace_id) then
      raise exception 'publish_listing: line %''s photo is not a picture in this kitchen''s own folder', v_i
        using errcode = '22023';
    end if;
    -- New in 0079: how a dish may be eaten, narrowed from the kitchen's ways.
    if (v_line ? 'para_llevar' and jsonb_typeof(v_line -> 'para_llevar') not in ('boolean', 'null'))
       or (v_line ? 'para_aqui' and jsonb_typeof(v_line -> 'para_aqui') not in ('boolean', 'null')) then
      raise exception 'publish_listing: line %''s ways are yes or no', v_i using errcode = '22023';
    end if;
    if not coalesce((v_line ->> 'surprise')::boolean, false) then
      v_llevar := coalesce((v_line ->> 'para_llevar')::boolean, v_k_llevar);
      v_aqui   := coalesce((v_line ->> 'para_aqui')::boolean, v_k_aqui);
      if (v_llevar and not v_k_llevar) or (v_aqui and not v_k_aqui) then
        raise exception 'publish_listing: line % offers a way the kitchen does not', v_i
          using errcode = '22023';
      end if;
      if not (v_llevar or v_aqui) then
        raise exception 'publish_listing: line % is para llevar, para comer aquí, or both', v_i
          using errcode = '22023';
      end if;
    end if;
  end loop;

  -- New in 0087 (`10.9g-i`, G30): *¿Es parte de una promoción?* — one of her
  -- kitchen's, shown to neighbours now, and only on one of its days, by the day
  -- it is picked up in her zone (*y tus ofertas de esos días llevan la marca*).
  if p_promotion_id is not null then
    select * into v_promo from servicio.promotion p
     where p.id = p_promotion_id and p.workspace_id = v_loc.workspace_id;
    v_day := (p_pickup_start at time zone servicio.kitchen_zone(v_loc.workspace_id))::date;
    if v_promo.id is null or not servicio.promotion_shown(v_promo)
       or v_day not between v_promo.starts_on and v_promo.ends_on
       or not (extract(isodow from v_day)::smallint = any (v_promo.days))
       -- New in 0108: and, when it has hours, a window that is open for part of them that day.
       or (v_promo.from_minute is not null
           and not ((p_pickup_start at time zone servicio.kitchen_zone(v_loc.workspace_id))
                      < v_day + make_interval(mins => v_promo.to_minute)
                    and (p_pickup_end at time zone servicio.kitchen_zone(v_loc.workspace_id))
                      > v_day + make_interval(mins => v_promo.from_minute))) then
      raise exception 'publish_listing: that promotion is not one this offer can join today'
        using errcode = 'TD031';
    end if;
  end if;

  insert into public.listing (id, workspace_id, location_id, pickup_start, pickup_end, created_by,
                              container_price, promotion_id)
  values (p_id, v_loc.workspace_id, v_loc.id, p_pickup_start, p_pickup_end, v_user,
          v_page.container_price, p_promotion_id);

  v_i := 0;
  for v_line in select value from jsonb_array_elements(p_lines)
  loop
    v_i := v_i + 1;
    v_desc := nullif(btrim(coalesce(v_line ->> 'description', '')), '');
    select coalesce(array_agg(distinct t #>> '{}' order by t #>> '{}'), '{}')
      into v_tags
      from jsonb_array_elements(
             case jsonb_typeof(v_line -> 'tags') when 'array' then v_line -> 'tags' else '[]'::jsonb end) t;
    v_surprise := coalesce((v_line ->> 'surprise')::boolean, false);
    v_photo := nullif(btrim(coalesce(v_line ->> 'image_path', '')), '');
    if v_surprise then
      v_llevar := true;
      v_aqui   := false;
    else
      v_llevar := coalesce((v_line ->> 'para_llevar')::boolean, v_k_llevar);
      v_aqui   := coalesce((v_line ->> 'para_aqui')::boolean, v_k_aqui);
    end if;

    insert into public.listing_line
      (id, listing_id, workspace_id, location_id, line_no, name, description, tags,
       unit_price, quantity, surprise, usual_price, image_path, para_llevar, para_aqui)
    values
      (coalesce((v_line ->> 'id')::uuid, gen_random_uuid()), p_id, v_loc.workspace_id, v_loc.id,
       v_i, btrim(v_line ->> 'name'), v_desc, v_tags,
       (v_line ->> 'unit_price')::numeric, (v_line ->> 'quantity')::numeric, v_surprise,
       (v_line ->> 'usual_price')::numeric, v_photo, v_llevar, v_aqui);
  end loop;

  return p_id;
end;
$function$;

comment on function public.publish_listing(uuid, uuid, timestamptz, timestamptz, jsonb, uuid) is
  'A kitchen publishes: one pickup window at one of her kitchens and one to ten lines, each a dish or a surprise bag, each with a photo in her own folder if she took one (0076), and since 0079 how each dish may be eaten (para_llevar, para_aqui: narrowed from the kitchen''s ways, which a line that sends neither takes; a bag is para llevar), with the kitchen''s desechable copied onto it. Anyone who works at the kitchen — a helper (staff) since 0082, G36; manager elsewhere, so a shop is refused as before. Since 0087 the promotion it joins (p_promotion_id, none by default — ¿Es parte de una promoción?, G30): one of her kitchen''s, shown now, on one of its days by the pickup''s day in her zone and, since 0108, its window open for part of its hours, else TD031. The id is the phone''s; a retry returns it. 42501 / TD013 (a shop) / 22023 / TD031 — see 0072, 0076, 0079, 0082, 0087 and 0108. Plans 10.4a, 10.5b-i, 10.9b-i, 10.9g-i.';

-- ----------------------------------------------------------------------------
-- 4. The alert says them
-- ----------------------------------------------------------------------------
-- `0094`'s body, with the hours after the days.

create or replace function public.alert_promotion(p_workspace_id uuid, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind public.workspace_kind;
  v_p    servicio.promotion;
begin
  if auth.uid() is null then
    raise exception 'alert_promotion requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not public.has_role(p_workspace_id, 'owner') then
    raise exception 'alert_promotion: only the kitchen''s owner announces a promotion' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'alert_promotion: only a kitchen has promotions' using errcode = 'TD013';
  end if;
  select * into v_p from servicio.promotion p where p.id = p_id and p.workspace_id = p_workspace_id;
  if not found then
    raise exception 'alert_promotion: no such promotion in this kitchen' using errcode = '22023';
  end if;
  if not exists (select 1 from servicio.notification_kind k where k.kind = 'promocion_cocina' and k.is_on) then
    return jsonb_build_object('offered', false, 'alerted', false);
  end if;
  if not servicio.promotion_shown(v_p) then
    raise exception 'alert_promotion: a promotion no neighbour sees is announced to nobody' using errcode = '22023';
  end if;

  -- The drawing's words: *Fonda Doña Mari: Jueves pozolero* · *Pozole rojo o verde. Los
  -- jueves, hasta el 30 de noviembre.*
  insert into servicio.notice (kind, user_id, workspace_id, kitchen_name, about, about_id, title, body, data, expires_at)
  select 'promocion_cocina', f.user_id, p_workspace_id, w.display_name, 'promotion:' || v_p.id, v_p.id,
         w.display_name || ': ' || v_p.what,
         coalesce(regexp_replace(v_p.more, '[.!?]?$', '. '), '')
           || servicio.days_words(v_p.days) || servicio.hours_words(v_p.from_minute, v_p.to_minute) || ', hasta el ' || servicio.day_words(v_p.ends_on) || '.',
         jsonb_build_object('kind', 'promocion_cocina', 'opens', 'mis_cocinas', 'opens_id', p_workspace_id),
         (v_p.ends_on + 1)::timestamp at time zone servicio.kitchen_zone(p_workspace_id)
    from servicio.follow f
    join public.workspace w on w.id = p_workspace_id
    join auth.users u on u.id = f.user_id
   where f.workspace_id = p_workspace_id
     and not exists (select 1 from public.workspace_member m
                      where m.workspace_id = p_workspace_id and m.user_id = f.user_id and m.is_active)
  on conflict (user_id, kind, about) do nothing;

  return jsonb_build_object('offered', true, 'alerted', true);
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. The door
-- ----------------------------------------------------------------------------
-- `0107`'s body, with two keys more on each promotion.

create or replace function public.on_offer_now()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'on_offer_now requires an authenticated caller'
      using errcode = 'insufficient_privilege';
  end if;

  return (
    with kitchen as (
      select w.id, w.display_name, w.giro_principal, l.id as location_id, l.street,
             l.street_number, l.colonia, l.city, l.postal_code, l.directions,
             l.timezone, l.pin_lat, l.pin_lng, l.google_at,
             -- ⚠️ THE ONE PLACE GOOGLE'S POINT IS READ: handed out, never compared.
             jsonb_build_object('lat', l.google_lat, 'lng', l.google_lng, 'source', 'google') as google_point,
             -- 0079: the kitchen's settings; no page is cash and para llevar only.
             coalesce(kp.accepts_card, false) as accepts_card,
             coalesce(kp.accepts_transfer, false) as accepts_transfer,
             coalesce(kp.para_llevar, true) as para_llevar,
             coalesce(kp.para_aqui, false) as para_aqui,
             -- 0080: who may reserve here, by her score (NULL is everyone).
             kp.min_score
        from public.workspace w
        join lateral (
               select loc.*
                 from public.location loc
                where loc.workspace_id = w.id and loc.is_active
                order by loc.created_at, loc.id
                limit 1) l on true
        left join public.kitchen_page kp on kp.workspace_id = w.id
       where w.kind = 'cocina' and w.is_active
         and (exists (select 1 from public.listing li
                       where li.workspace_id = w.id
                         and ((li.withdrawn_at is null and li.pickup_end > now())
                              or li.created_at >= now() - interval '14 days'))
              -- 0087: a kitchen with a promotion shown is here, though quiet for longer.
              or exists (select 1 from servicio.promotion p
                          where p.workspace_id = w.id and servicio.promotion_shown(p)))
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', k.id,
             'name', k.display_name,
             'giro', k.giro_principal,
             'address', jsonb_build_object(
                'street', k.street, 'street_number', k.street_number, 'colonia', k.colonia,
                'city', k.city, 'postal_code', k.postal_code),
             'directions', k.directions,
             -- Her own pin wins; else Google's copy while it is under 29 days old.
             'point', case
                        when k.pin_lat is not null then
                          jsonb_build_object('lat', k.pin_lat, 'lng', k.pin_lng, 'source', 'pin')
                        when k.google_at > now() - interval '29 days' then k.google_point
                      end,
             'page', (select jsonb_build_object(
                               'sentence', p.sentence, 'color', p.color, 'cover_path', p.cover_path,
                               'logo_path', p.logo_path, 'maps_link', p.maps_link)
                        from public.kitchen_page p
                       where p.workspace_id = k.id),
             -- 0079: how she takes payment (cash always) and the ways she hands plates over.
             'payment', to_jsonb(array['efectivo']
                                 || case when k.accepts_card then array['tarjeta'] else '{}'::text[] end
                                 || case when k.accepts_transfer then array['transferencia'] else '{}'::text[] end),
             'eat', to_jsonb(case when k.para_llevar then array['llevar'] else '{}'::text[] end
                             || case when k.para_aqui then array['aqui'] else '{}'::text[] end),
             -- 0080: who may reserve here, so her phone says it before she taps.
             'min_score', k.min_score,
             -- 0081: what a neighbour sees this kitchen use — the loyalty card and
             -- promotions she turned on, while Wera has each switched on for everyone.
             -- Never her numbers; never off or interesada. A build ignores a name it does not know.
             'features', (select coalesce(jsonb_agg(f.feature
                                            order by array_position(array['tarjeta', 'promociones'], f.feature)),
                                          '[]'::jsonb)
                            from servicio.kitchen_feature f
                            join servicio.feature_switch s on s.name = f.feature and s.is_on
                           where f.workspace_id = k.id and f.state = 'on'
                             and f.feature in ('tarjeta', 'promociones')),
             -- 0085: her loyalty card's current terms while it is open and Wera has the
             -- card switched on — what a neighbour starts on before her first stamp
             -- (G12); the name and address above are who promises it (G41). NULL else.
             -- 0099: and its condition, her words (NULL for none). 0107: how many stamps she may
             -- gather in a day (NULL, no limit), and whether the days count from her first.
             'card', (select jsonb_build_object('reward', t.reward, 'stamps', t.stamps,
                                                'expiry_days', t.expiry_days,
                                                'conditions', t.conditions,
                                                'per_day', t.per_day, 'from_first', t.from_first)
                        from servicio.card_terms t
                       where t.workspace_id = k.id and t.replaced_at is null and t.closed_at is null
                         and servicio.card_switched_on()),
             -- 0087: her promotions a neighbour sees now — running, Wera's switch and her
             -- choice on, a Para tus clientes only while her card is open — newest first;
             -- three at most. Itacate's band draws the newest and y 2 más (G29). [] else.
             'promotions', coalesce((
                select jsonb_agg(jsonb_build_object(
                         'id', p.id, 'kind', p.kind, 'what', p.what, 'more', p.more,
                         'image_path', p.image_path, 'days', to_jsonb(p.days),
                         -- 0108: its hours, in minutes from midnight; NULL is the whole day.
                         'from_minute', p.from_minute, 'to_minute', p.to_minute,
                         'starts_on', to_char(p.starts_on, 'YYYY-MM-DD'),
                         'ends_on', to_char(p.ends_on, 'YYYY-MM-DD'),
                         'conditions', p.conditions)
                       order by p.created_at desc, p.id)
                  from servicio.promotion p
                 where p.workspace_id = k.id and servicio.promotion_shown(p)), '[]'::jsonb),
             -- 0080: the neighbours' stars, from five, counted the day after; its three
             -- most given good tags.
             'stars', (select case when count(*) >= 5 then jsonb_build_object(
                                 'average', round(avg(c.stars), 1)::text,
                                 'count', count(*)::integer,
                                 'tags', (select coalesce(jsonb_agg(g.tag order by g.times desc, g.tag), '[]'::jsonb)
                                            from (select t.tag, count(*) as times
                                                    from public.kitchen_ratings_counted(k.id) c2
                                                   cross join unnest(c2.tags) t(tag)
                                                   where t.tag in ('lista_a_tiempo', 'buena_porcion', 'muy_rica', 'me_atendieron_bien')
                                                   group by t.tag
                                                   order by count(*) desc, t.tag
                                                   limit 3) g)) end
                         from public.kitchen_ratings_counted(k.id) c),
             'on_offer', coalesce((
                select jsonb_agg(jsonb_build_object(
                         'id', li.id,
                         'pickup_start', li.pickup_start,
                         'pickup_end', li.pickup_end,
                         -- 0079: the desechable as she stated it when she published.
                         'container_price', li.container_price::text,
                         -- 0087: the promotion it joined, while that promotion is shown — its mark.
                         'promotion_id', (select p.id from servicio.promotion p
                                           where p.id = li.promotion_id and servicio.promotion_shown(p)),
                         -- 0079: `quantity` is what is LEFT; a line with nothing left is not sent.
                         'lines', (select jsonb_agg(jsonb_build_object(
                                            'line_no', ll.line_no, 'name', ll.name,
                                            'description', ll.description, 'tags', to_jsonb(ll.tags),
                                            'unit_price', ll.unit_price::text,
                                            'quantity', (ll.quantity - t.taken)::numeric(12,3)::text,
                                            'surprise', ll.surprise,
                                            'usual_price', ll.usual_price::text,
                                            'image_path', ll.image_path,
                                            'para_llevar', ll.para_llevar,
                                            'para_aqui', ll.para_aqui)
                                          order by ll.line_no)
                                     from public.listing_line ll
                                    cross join lateral (select public.listing_line_taken(ll.id) as taken) t
                                    where ll.listing_id = li.id
                                      and ll.quantity > t.taken))
                         order by li.pickup_start, li.id)
                  from public.listing li
                 where li.workspace_id = k.id
                   and li.withdrawn_at is null and li.pickup_end > now()
                   -- 0079: on offer only with something left.
                   and exists (select 1 from public.listing_line x
                                where x.listing_id = li.id
                                  and x.quantity > public.listing_line_taken(x.id))), '[]'::jsonb),
             -- What she usually publishes, over four weeks, in her kitchen's own zone.
             'summary', jsonb_build_object(
                'weekdays', (select jsonb_agg(coalesce(c.n, 0) order by d.dow)
                               from generate_series(1, 7) d(dow)
                               left join (select extract(isodow from li.pickup_start at time zone k.timezone)::int as dow,
                                                 count(*)::int as n
                                            from public.listing li
                                           where li.workspace_id = k.id
                                             and li.created_at >= now() - interval '28 days'
                                           group by 1) c on c.dow = d.dow),
                'usual_hour', (select extract(hour from li.pickup_start at time zone k.timezone)::int
                                 from public.listing li
                                where li.workspace_id = k.id
                                  and li.created_at >= now() - interval '28 days'
                                group by 1
                                order by count(*) desc, 1
                                limit 1),
                'last_day', (select to_char(max(li.pickup_start at time zone k.timezone), 'YYYY-MM-DD')
                               from public.listing li
                              where li.workspace_id = k.id
                                and li.created_at >= now() - interval '28 days'),
                'repeats', coalesce((
                   select jsonb_agg(jsonb_build_object('name', r.name, 'times', r.times,
                                                       'usual_price', r.usual_price::text)
                                    order by r.times desc, r.last_seen desc, r.name)
                     from (select (array_agg(ll.name order by li.created_at desc))[1] as name,
                                  count(distinct li.id)::int as times,
                                  mode() within group (order by ll.unit_price) as usual_price,
                                  max(li.created_at) as last_seen
                             from public.listing_line ll
                             join public.listing li on li.id = ll.listing_id
                            where li.workspace_id = k.id
                              and li.created_at >= now() - interval '28 days'
                            group by public.normalize_name(ll.name)
                           having count(distinct li.id) >= 2
                            order by count(distinct li.id) desc, max(li.created_at) desc
                            limit 5) r), '[]'::jsonb))
           ) order by k.id), '[]'::jsonb)
      from kitchen k
  );
end;
$$;

comment on function public.on_offer_now() is
  'THE ONE DOOR (ADR-035 §2.7): every kitchen a neighbour may see — on offer now (not '
  'withdrawn, its window not over, something left) or published in the last 14 days — '
  'with its name, trade, address, directions, page, how it takes payment and the ways it '
  'hands plates over (0079), who may reserve there by score and its stars from five, '
  'counted the day after, with its three most given good tags (0080), what it offers now '
  'line by line — quantity is what is left, with each line''s ways and each offer''s '
  'desechable (0079) — a summary of what it usually publishes over four weeks, and the '
  'point to draw: her own pin, else Google''s 30-day copy while under 29 days old, else '
  'none. For the pilot it takes no area: her phone works out distance and order. Never a '
  'cost, a member, a ledger row or who reserved; money and quantities as decimal '
  'strings. Since 0081, features: the loyalty card (tarjeta) and promotions (promociones) '
  'when the kitchen turned them on and Wera has them switched on for everyone — never '
  'her numbers. Since 0085, card: the loyalty card''s current terms {reward, stamps, '
  'expiry_days, conditions (0099), per_day and from_first (0107)} while it is open and Wera has it switched on, else null. Since 0087, '
  'promotions: those a neighbour sees now [{id, kind, what, more, image_path, days, from_minute, to_minute (0108), '
  'starts_on, ends_on, conditions}] newest first (running, Wera''s switch and the kitchen''s '
  'choice on, Para tus clientes only while her card is open), and each offer''s promotion_id '
  'while that promotion is shown; a kitchen with one shown is in the door though quiet for '
  'longer than 14 days. 0078, 0079, 0080, 0081, 0085, 0087, 0099 and 0107, plans 10.5-i-b-i, '
  '10.5b-i, 10.5b-ii-b, 10.9a-i, 10.9e-i, 10.9g-i, 10.9m and 10.9o.';

-- ----------------------------------------------------------------------------
-- 6. Who may call what
-- ----------------------------------------------------------------------------

revoke all on function servicio.hours_words(smallint, smallint) from public, anon, authenticated;

revoke all on function public.create_promotion(uuid, uuid, text, text, text, text, integer[], date, text, integer, integer)
  from public, anon;
grant execute on function public.create_promotion(uuid, uuid, text, text, text, text, integer[], date, text, integer, integer)
  to authenticated;
