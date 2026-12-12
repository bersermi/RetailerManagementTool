-- ============================================================================
-- 0107 — Several stamps a day, and days counted from her first stamp
-- ============================================================================
-- The owner's rulings of 2026-12-12, on a page he could try (`10.9o`): a kitchen
-- may run a campaign such as *por cuatro, la quinta gratis* in one visit, so how
-- many stamps a neighbour gathers in a day is the kitchen's to choose; and her
-- stamps may be erased counting from her LAST stamp, as today, or from her FIRST.
--
-- WHAT THIS DOES:
--   1. Two choices on each version of a kitchen's terms: `per_day` (1 to 12;
--      NULL no limit) and `from_first`. Every version before this file reads
--      one a day, from the last stamp: nothing changes for any card.
--   2. `servicio.card_ends` — THE ONE PLACE a card's end is worked out; every
--      reading of `last_stamp_at` plus the days now asks it.
--   3. `servicio.give_card_stamps` — the stamp path, for one or several at once.
--      `give_card_stamp` (one stamp) is kept and calls it.
--   4. `set_card_terms` takes the two choices; `give_stamp` how many, and the
--      give's own id.
--   5. The reads carry them: her card, the kitchen's, the door, her numbers.
--
-- ⚠️ ONE A DAY WAS ALSO WHAT MADE A SCAN SENT TWICE HARMLESS: the second answered
-- `ya_hoy`. With several a day each give carries its own id, made on the phone
-- (`p_give`); the same id again gives nothing and answers what the first gave.
-- ⚠️ SO A BUILD THAT SENDS NO ID STILL GIVES ONE A DAY, whatever the kitchen
-- chose — every build in the field before `10.9o`.
-- ⚠️ SHE CANNOT STAMP HERSELF FROM THE TABLE: her own scan of the kitchen's code
-- stays one a day, always. Several a day come only from the kitchen's hand: its
-- scan of her code, and each reservation it hands over. A stamp she scanned
-- herself that day is the handover's own — one visit, one stamp, as before.
-- ⚠️ A DAY WITH FOUR STAMPS IS ONE VISIT in *Tus números*: visits already counted
-- one person one day; the median days between visits now reads her days, not her
-- stamps; and a deleted account's give stays one visit.
-- ⚠️ A CARD KEEPS WHAT IT STARTED ON (G12), these two included: more stamps a day
-- and from-the-last are easier and move a card going; fewer, or from-the-first,
-- do not.
-- ⚠️ THE REMINDER'S WORDS: *si no vienes* is false of a card counted from its first
-- stamp, so that card's says the date alone. Who is told, and when, is unchanged.
--
-- ⚠️ THE FIELD RULE (ADR-035 §2.2): two columns with defaults, three more on a
-- table no client reaches, two functions added (granted to nobody), two
-- signatures changed by drop and re-create with their new arguments defaulted,
-- and the rest re-made with their signatures and every key kept.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Her two choices, on each version of her terms
-- ----------------------------------------------------------------------------

alter table servicio.card_terms add column per_day smallint default 1;
alter table servicio.card_terms
  add constraint card_terms_per_day check (per_day between 1 and 12);
alter table servicio.card_terms add column from_first boolean not null default false;

comment on column servicio.card_terms.per_day is
  'How many stamps a neighbour may gather at the kitchen in one of its days: 1 to 12, or NULL '
  'for no limit. 1 for every version saved before 0107. Her own scan of the kitchen''s code '
  'stays one a day whatever this says. 0107, plan 10.9o.';
comment on column servicio.card_terms.from_first is
  'Whether expiry_days count from the card''s first stamp (true) or from its last (false — '
  'every version before 0107, and any with Nunca). Read through servicio.card_ends. 0107, plan '
  '10.9o.';


-- ----------------------------------------------------------------------------
-- 2. Several stamps of one person in one day
-- ----------------------------------------------------------------------------
-- A row stays one stamp. `card_stamp_one_a_day` held the day's limit, which is now
-- her card's terms', kept by `give_card_stamps` under her lock; what must still be
-- one a day — her own scan — keeps a unique key of its own.

alter table servicio.card_stamp add column give_id uuid;
alter table servicio.card_stamp add column seq smallint not null default 1;
alter table servicio.card_stamp add constraint card_stamp_seq check (seq between 1 and 12);
alter table servicio.card_stamp drop constraint card_stamp_one_a_day;

create index card_stamp_by_day on servicio.card_stamp (workspace_id, user_id, day);
create unique index card_stamp_one_self_scan_a_day on servicio.card_stamp (workspace_id, user_id, day)
  where via = 'codigo_cocina';
create unique index card_stamp_one_give on servicio.card_stamp (workspace_id, give_id, seq)
  where give_id is not null;

comment on column servicio.card_stamp.give_id is
  'The give this stamp came in: an id made on the kitchen''s phone for one Dar sello, so the '
  'same send arriving twice gives once. NULL for a handover, her own scan, and every build '
  'before 0107. 0107, plan 10.9o.';
comment on column servicio.card_stamp.seq is
  'Which of its give''s stamps this is, 1 to 12. 1 for a stamp given alone. 0107, plan 10.9o.';
comment on table servicio.card_stamp is
  'Every loyalty card stamp, a row each: the kitchen, the neighbour (a plain id, NULL once '
  'her account is deleted), the day in the kitchen''s zone (as many a day as her card''s '
  'terms allow — 0107; one before it, G14), when, the member who gave it (G19), how — '
  'entrega (the reservation''s handover, G9), su_codigo (the kitchen scanned hers) or '
  'codigo_cocina (she scanned the kitchen''s: one a day) — the give it came in, and her '
  'count after it. Kept after her card is over: the visits her numbers count (10.9f). Goes '
  'with the kitchen. 0085, plan 10.9e-i; 0107, plan 10.9o.';


-- ----------------------------------------------------------------------------
-- 3. When a card ends — the one place
-- ----------------------------------------------------------------------------

create function servicio.card_ends(
  p_started    timestamptz,
  p_last       timestamptz,
  p_days       smallint,
  p_from_first boolean
)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case when p_from_first then p_started else p_last end + make_interval(days => p_days)
$$;

comment on function servicio.card_ends(timestamptz, timestamptz, smallint, boolean) is
  'The moment a loyalty card''s stamps are erased: its terms'' days after its first stamp '
  '(from_first) or its last — NULL with Nunca. The one place it is worked out. Granted to '
  'nobody. 0107, plan 10.9o.';


-- ----------------------------------------------------------------------------
-- 4. The stamp, one or several at once
-- ----------------------------------------------------------------------------
-- `0091`'s path, in a loop: each stamp is given exactly as one was — its card
-- read, a card past its days erased and counted, the last stamp winning the reward
-- and the next starting a new card on the current terms. It stops at the day's
-- limit or a closed card, and answers how many it gave.

create function servicio.give_card_stamps(
  p_workspace_id   uuid,
  p_user_id        uuid,
  p_at             timestamptz,
  p_by             uuid,
  p_via            text,
  p_reservation_id uuid,
  p_stamps         integer,
  p_give           uuid
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_day     date;
  v_cur     servicio.card_terms%rowtype;
  v_terms   servicio.card_terms%rowtype;
  v_card    servicio.loyalty_card%rowtype;
  v_has     boolean;
  v_over    boolean;
  v_limit   smallint;
  v_today   integer;
  v_before  boolean;
  v_count   smallint;
  v_erased  integer;
  v_given   integer := 0;
  v_won     integer := 0;
  v_stopped text;
begin
  if not servicio.card_switched_on() then
    return jsonb_build_object('result', 'apagada', 'given', 0, 'won', 0);
  end if;
  if exists (select 1 from public.workspace_member wm
              where wm.workspace_id = p_workspace_id and wm.user_id = p_user_id and wm.is_active) then
    return jsonb_build_object('result', 'propia', 'given', 0, 'won', 0);
  end if;

  -- Two gives at once (her scan and the handover's trigger, the same minute) run one
  -- after the other: everything below runs for one of them at a time.
  perform pg_advisory_xact_lock(hashtextextended('card:' || p_workspace_id::text || ':' || p_user_id::text, 0));

  -- The same give, sent again: what it gave, and nothing more.
  if p_give is not null then
    select count(*)::integer, (count(*) filter (where s.count_after >= s.of_stamps))::integer
      into v_given, v_won
      from servicio.card_stamp s
     where s.workspace_id = p_workspace_id and s.user_id = p_user_id and s.give_id = p_give;
    if v_given > 0 then
      v_before := exists (select 1 from servicio.card_stamp s
                           where s.workspace_id = p_workspace_id and s.user_id = p_user_id
                             and s.give_id is distinct from p_give);
      return jsonb_build_object(
        'result', case when v_won > 0 then 'gano' when v_before then 'sello' else 'primer' end,
        'given', v_given, 'won', v_won);
    end if;
  end if;

  v_day := (p_at at time zone servicio.kitchen_zone(p_workspace_id))::date;

  -- She scanned the kitchen's code herself today: this handover's stamp is that one.
  if p_via = 'entrega' then
    update servicio.card_stamp s set reservation_id = p_reservation_id
     where s.workspace_id = p_workspace_id and s.user_id = p_user_id and s.day = v_day
       and s.via = 'codigo_cocina' and s.reservation_id is null;
    if found then
      return jsonb_build_object('result', 'ya_hoy', 'given', 0, 'won', 0);
    end if;
  end if;

  select * into v_cur from servicio.card_terms t
   where t.workspace_id = p_workspace_id and t.replaced_at is null;
  select count(*)::integer into v_today from servicio.card_stamp s
   where s.workspace_id = p_workspace_id and s.user_id = p_user_id and s.day = v_day;
  v_before := exists (select 1 from servicio.card_stamp s
                       where s.workspace_id = p_workspace_id and s.user_id = p_user_id);

  for i in 1 .. p_stamps loop
    select * into v_card from servicio.loyalty_card c
     where c.user_id = p_user_id and c.workspace_id = p_workspace_id;
    v_has  := found;
    v_over := false;
    v_terms := v_cur;
    if v_has then
      select * into v_terms from servicio.card_terms t where t.id = v_card.terms_id;
      v_over := coalesce(servicio.card_ends(v_card.started_at, v_card.last_stamp_at,
                                            v_terms.expiry_days, v_terms.from_first) <= p_at, false);
    end if;

    -- The day's limit: her card's terms', or the current ones for a new card. One a day
    -- always for her own scan, and for a kitchen's build that names no give.
    v_limit := case when p_via = 'codigo_cocina' or (p_via = 'su_codigo' and p_give is null) then 1
                    when v_has and not v_over then v_terms.per_day
                    else v_cur.per_day end;
    if v_limit is not null and v_today >= v_limit then
      v_stopped := 'ya_hoy';
      exit;
    end if;

    if v_over then
      -- Her days passed (G15): those stamps are erased — and counted (`0091`), on the day
      -- they ran out, unless the nightly job erased it (and counted it) in the moment
      -- between the read above and this delete.
      delete from servicio.loyalty_card c where c.user_id = p_user_id and c.workspace_id = p_workspace_id;
      get diagnostics v_erased = row_count;
      if v_erased > 0 then
        perform servicio.count_erased(p_workspace_id,
          (servicio.card_ends(v_card.started_at, v_card.last_stamp_at, v_terms.expiry_days, v_terms.from_first)
             at time zone servicio.kitchen_zone(p_workspace_id))::date);
      end if;
      v_has := false;
    end if;

    if v_has then
      -- A card going: kept for 30 days after the kitchen closed it (G12).
      if servicio.card_kept_until(p_workspace_id) <= now() then
        v_stopped := 'cerrada';
        exit;
      end if;
      v_count := v_card.stamps + 1;
    else
      -- A new card: only while the kitchen's card is open, on its current terms.
      if v_cur.id is null or v_cur.closed_at is not null then
        v_stopped := 'cerrada';
        exit;
      end if;
      v_terms := v_cur;
      v_count := 1;
    end if;

    insert into servicio.card_stamp
           (workspace_id, user_id, day, given_at, given_by, via, reservation_id, count_after, of_stamps, give_id, seq)
    values (p_workspace_id, p_user_id, v_day, p_at, p_by, p_via, p_reservation_id, v_count, v_terms.stamps, p_give, i);
    v_given := v_given + 1;
    v_today := v_today + 1;

    if v_count >= v_terms.stamps then
      -- The last stamp: the reward won, the card back to zero (G11, G17).
      delete from servicio.loyalty_card c where c.user_id = p_user_id and c.workspace_id = p_workspace_id;
      insert into servicio.card_reward (workspace_id, user_id, terms_id, reward, won_at)
      values (p_workspace_id, p_user_id, v_terms.id, v_terms.reward, p_at);
      v_won := v_won + 1;
    elsif v_has then
      update servicio.loyalty_card c
         set stamps = v_count, last_stamp_at = greatest(c.last_stamp_at, p_at)
       where c.user_id = p_user_id and c.workspace_id = p_workspace_id;
    else
      insert into servicio.loyalty_card (user_id, workspace_id, terms_id, stamps, started_at, last_stamp_at)
      values (p_user_id, p_workspace_id, v_terms.id, 1, p_at, p_at);
    end if;
  end loop;

  return jsonb_build_object(
    'result', case when v_won > 0 then 'gano'
                   when v_given > 0 then case when v_before then 'sello' else 'primer' end
                   else v_stopped end,
    'given', v_given, 'won', v_won);
end;
$$;

comment on function servicio.give_card_stamps(uuid, uuid, timestamptz, uuid, text, uuid, integer, uuid) is
  'One to twelve loyalty card stamps at once, whichever way they came: {result, given, won}. '
  'result is primer (her first ever there), sello, gano (won rewards, the rest on a new card), '
  'or, giving none, ya_hoy (the day''s limit reached: her card''s per_day — one for her own '
  'scan and for a give with no id), cerrada, propia or apagada. given may be fewer than asked. '
  'p_give sent again gives nothing and answers what it gave. A handover the same day as her '
  'own scan takes that stamp as its own. Granted to nobody. 0107, plan 10.9o.';

create or replace function servicio.give_card_stamp(
  p_workspace_id   uuid,
  p_user_id        uuid,
  p_at             timestamptz,
  p_by             uuid,
  p_via            text,
  p_reservation_id uuid
)
returns text
language sql
set search_path = ''
as $$
  select servicio.give_card_stamps(p_workspace_id, p_user_id, p_at, p_by, p_via, p_reservation_id, 1, null) ->> 'result'
$$;

comment on function servicio.give_card_stamp(uuid, uuid, timestamptz, uuid, text, uuid) is
  'One loyalty card stamp — the handover''s and her own scan''s: servicio.give_card_stamps'' '
  'result for one. Granted to nobody. 0085, plan 10.9e-i; 0091; 0107, plan 10.9o.';


-- ----------------------------------------------------------------------------
-- 5. *Dar sello*: how many, once
-- ----------------------------------------------------------------------------
-- `0085`'s body but for the two arguments. Dropped and re-made, never overloaded;
-- the four arguments every build in the field sends still answer.

drop function public.give_stamp(uuid, text, uuid, timestamptz);

create function public.give_stamp(
  p_workspace_id uuid,
  p_code         text,
  p_key          uuid default null,
  p_at           timestamptz default null,
  p_stamps       integer default 1,
  p_give         uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_kind   public.workspace_kind;
  v_code   text := servicio.code_digits(p_code);
  v_at     timestamptz := least(coalesce(p_at, now()), now());
  v_fits   integer;
  v_her    uuid;
  v_gave   jsonb;
begin
  if v_user is null then
    raise exception 'give_stamp requires an authenticated caller' using errcode = '42501';
  end if;
  perform servicio.refuse_read_only();
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'give_stamp: that kitchen is not one of yours' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'give_stamp: only a kitchen has a loyalty card' using errcode = 'TD013';
  end if;
  if not servicio.card_switched_on() then
    raise exception 'give_stamp: the loyalty card is not offered yet' using errcode = 'TD024';
  end if;
  if v_code is null then
    raise exception 'give_stamp: a code is six digits' using errcode = '22023';
  end if;
  if p_stamps is null or p_stamps not between 1 and 12 then
    raise exception 'give_stamp: 1 to 12 stamps at once' using errcode = '22023';
  end if;
  if v_at < now() - interval '7 days' then
    raise exception 'give_stamp: a scan more than 7 days old' using errcode = '22023';
  end if;
  perform servicio.code_tries_left(v_user);

  select o.o_fits, o.o_user into v_fits, v_her from servicio.neighbour_code_owner(v_code, v_at, p_key) o;
  if v_fits = 0 then
    insert into servicio.code_miss (user_id) values (v_user);
    return jsonb_build_object('result', 'no_valido');
  elsif v_fits > 1 then
    return jsonb_build_object('result', 'repite');
  end if;

  v_gave := servicio.give_card_stamps(p_workspace_id, v_her, v_at, v_user, 'su_codigo', null, p_stamps, p_give);
  if v_gave ->> 'result' = 'propia' then
    return jsonb_build_object('result', 'propia');
  end if;
  return v_gave || jsonb_build_object('name', public.neighbour_name(v_her))
         || servicio.card_state(p_workspace_id, v_her);
end;
$$;

comment on function public.give_stamp(uuid, text, uuid, timestamptz, integer, uuid) is
  'Dar sello: the kitchen stamps the neighbour whose code it scanned (G5, G6, G16). Any '
  'active member, recorded as who gave it (G19). p_at is the scan''s moment on the phone '
  '(its queue, with no signal), kept between 7 days back and now; her code is checked '
  'then. Since 0107 p_stamps (1 to 12) is how many, up to what her card''s terms allow a day, '
  'and p_give the give''s own id, made on the phone: the same id again gives nothing more. '
  'With no p_give, one a day. {result: primer | sello | gano | ya_hoy | cerrada, given, won, '
  'name, and her card} or {result: no_valido | repite | propia}. 42501, TD013, TD024, 22023 '
  '(not six digits, not 1 to 12, or older than 7 days), TD028. 0085, plan 10.9e-i; 0107, plan '
  '10.9o.';


-- ----------------------------------------------------------------------------
-- 6. The terms: her two choices, and what is easier
-- ----------------------------------------------------------------------------
-- `0099`'s bodies but for the two choices.

create or replace function servicio.card_terms_easier(p_old servicio.card_terms, p_new servicio.card_terms)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(p_new.reward) = lower(p_old.reward)
     and p_new.stamps <= p_old.stamps
     and (p_new.expiry_days is null
          or (p_old.expiry_days is not null and p_new.expiry_days >= p_old.expiry_days
              and (p_old.from_first or not p_new.from_first)))
     and (p_new.per_day is null
          or (p_old.per_day is not null and p_new.per_day >= p_old.per_day))
     and (p_new.conditions is null
          or (p_old.conditions is not null and lower(p_new.conditions) = lower(p_old.conditions)))
$$;

comment on function servicio.card_terms_easier(servicio.card_terms, servicio.card_terms) is
  'Whether the version p_new only makes a card started on p_old easier (the rule the owner '
  'added to G12 on 2026-11-27): the same reward (capitals ignored; both stored trimmed), no '
  'more stamps, no fewer days (NULL, Nunca, the most) and not from her first when they '
  'counted from her last (0107), no fewer stamps a day (NULL, no limit, the most — 0107), and '
  'the same condition or none. Such a card moves to p_new the day it is saved '
  '(set_card_terms). Granted to nobody. 0099, plan 10.9m; 0107, plan 10.9o.';

drop function public.set_card_terms(uuid, text, integer, integer, text);

create function public.set_card_terms(
  p_workspace_id uuid,
  p_reward       text,
  p_stamps       integer,
  p_expiry_days  integer,
  p_conditions   text default null,
  p_per_day      integer default null,
  p_from_first   boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_kind   public.workspace_kind;
  v_reward text := btrim(coalesce(p_reward, ''));
  v_days   smallint;
  v_cond   text;
  v_per    smallint;
  v_first  boolean;
  v_cur    servicio.card_terms%rowtype;
  v_new    servicio.card_terms%rowtype;
  v_her    uuid;
  v_card   servicio.loyalty_card%rowtype;
  v_old    servicio.card_terms%rowtype;
begin
  if v_user is null then
    raise exception 'set_card_terms requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not public.has_role(p_workspace_id, 'owner') then
    raise exception 'set_card_terms: only the kitchen''s owner sets its card' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'set_card_terms: only a kitchen has a loyalty card' using errcode = 'TD013';
  end if;
  if not servicio.card_switched_on() then
    raise exception 'set_card_terms: the loyalty card is not offered yet' using errcode = 'TD024';
  end if;
  if char_length(v_reward) not between 1 and 60 then
    raise exception 'set_card_terms: the reward is 1 to 60 characters' using errcode = '22023';
  end if;
  if p_stamps is null or p_stamps not between 4 and 12 then
    raise exception 'set_card_terms: 4 to 12 stamps' using errcode = '22023';
  end if;
  if p_expiry_days is null or (p_expiry_days <> 0 and p_expiry_days not between 14 and 365) then
    raise exception 'set_card_terms: the days are 0 (Nunca) or 14 to 365' using errcode = '22023';
  end if;
  if p_conditions is not null and char_length(btrim(p_conditions)) > 60 then
    raise exception 'set_card_terms: the condition is at most 60 characters' using errcode = '22023';
  end if;
  if p_per_day is not null and p_per_day not between 0 and 12 then
    raise exception 'set_card_terms: the stamps a day are 0 (no limit) or 1 to 12' using errcode = '22023';
  end if;
  v_days := nullif(p_expiry_days, 0);

  select * into v_cur from servicio.card_terms t
   where t.workspace_id = p_workspace_id and t.replaced_at is null
     for update;

  -- NULL keeps the current condition (a build that does not send it); '' clears it.
  v_cond := case when p_conditions is null then v_cur.conditions
                 else nullif(btrim(p_conditions), '') end;
  -- The same for the two of `0107`: NULL keeps the current ones — one a day, from her last
  -- stamp, on a first card. With Nunca there is nothing to count from.
  v_per := case when p_per_day is not null then nullif(p_per_day, 0)
                when v_cur.id is null then 1
                else v_cur.per_day end;
  v_first := v_days is not null and coalesce(p_from_first, v_cur.from_first, false);

  if not (v_cur.id is not null and v_cur.closed_at is null and v_cur.reward = v_reward
          and v_cur.stamps = p_stamps and v_cur.expiry_days is not distinct from v_days
          and v_cur.conditions is not distinct from v_cond
          and v_cur.per_day is not distinct from v_per and v_cur.from_first = v_first) then
    -- Opened again more than 30 days after it closed: what the closing ended stays
    -- ended, whether or not the nightly job has run yet (the review of 10.9e-i).
    if v_cur.closed_at is not null and v_cur.closed_at <= now() - interval '30 days' then
      delete from servicio.loyalty_card c where c.workspace_id = p_workspace_id;
      delete from servicio.card_reward r where r.workspace_id = p_workspace_id and r.claimed_at is null;
    end if;
    update servicio.card_terms t set replaced_at = now() where t.id = v_cur.id;
    insert into servicio.card_terms (workspace_id, reward, stamps, expiry_days, conditions, per_day, from_first, created_by)
    values (p_workspace_id, v_reward, p_stamps, v_days, v_cond, v_per, v_first, v_user)
    returning * into v_new;

    -- THE MOVE (the rule added to G12): each card going here, against ITS OWN
    -- version. Taken under the stamp's own lock and read again under it, so a
    -- stamp landing now counts once, on one version.
    for v_her in
      select c.user_id from servicio.loyalty_card c
       where c.workspace_id = p_workspace_id and c.terms_id <> v_new.id
       order by c.user_id
    loop
      perform pg_advisory_xact_lock(hashtextextended('card:' || p_workspace_id::text || ':' || v_her::text, 0));
      select * into v_card from servicio.loyalty_card c
       where c.user_id = v_her and c.workspace_id = p_workspace_id;
      continue when not found;
      select * into v_old from servicio.card_terms t where t.id = v_card.terms_id;
      -- Past its days, the card is over (G15): it does not move.
      continue when v_old.expiry_days is not null
                and servicio.card_ends(v_card.started_at, v_card.last_stamp_at, v_old.expiry_days, v_old.from_first) <= now();
      continue when not servicio.card_terms_easier(v_old, v_new);

      if v_card.stamps >= v_new.stamps then
        -- Already at the new number: the reward won today, the card back to zero (G11, G17).
        delete from servicio.loyalty_card c where c.user_id = v_her and c.workspace_id = p_workspace_id;
        insert into servicio.card_reward (workspace_id, user_id, terms_id, reward, won_at)
        values (p_workspace_id, v_her, v_new.id, v_new.reward, now());
      else
        update servicio.loyalty_card c set terms_id = v_new.id
         where c.user_id = v_her and c.workspace_id = p_workspace_id;
      end if;
    end loop;
  end if;

  insert into servicio.kitchen_feature as f (workspace_id, feature, state)
  values (p_workspace_id, 'tarjeta', 'on')
  on conflict (workspace_id, feature) do update
     set state = 'on',
         changed_at = case when f.state = 'on' then f.changed_at else now() end;

  return public.kitchen_card(p_workspace_id);
end;
$$;

comment on function public.set_card_terms(uuid, text, integer, integer, text, integer, boolean) is
  'Activar / Guardar cambios on the loyalty card''s setup (G7, G34): the reward (1 to 60 '
  'characters, trimmed), 4 to 12 stamps, the days after which hers are erased — 0 (Nunca) or '
  'a whole number from 14 to 365 (0089) — her condition (0099, p_conditions: NULL keeps the '
  'current one, '''' clears it, else 1 to 60 characters, trimmed), and since 0107 how many '
  'stamps a day (p_per_day: 1 to 12, 0 no limit) and whether the days count from her first '
  'stamp rather than her last (p_from_first) — NULL, what every build before sends, keeps the '
  'current ones: one a day and from her last on a first card. The owner''s (G18). The same '
  'terms again change nothing; other terms are a new version that new cards take (G12) — and '
  'since 0099 (the rule added to G12, plan 10.9m) every card going there that it only makes '
  'easier (servicio.card_terms_easier) moves to it the same day, one already at the new number '
  'of stamps winning its reward then (a card_reward, the card deleted). Reopens a closed card. '
  'Turns her choice of tarjeta on. Answers kitchen_card. 42501 signed out or not the owner, '
  'TD013 a shop, TD024 Wera''s switch off, 22023 a term out of range. 0085, plan 10.9e-i; 0089; '
  '0099; 0107.';


-- ----------------------------------------------------------------------------
-- 7. What her card, the kitchen's and the door read
-- ----------------------------------------------------------------------------
-- `0099`'s three bodies but for the two choices, how many stamps she has today, and
-- the kitchen's lines of today: one per give, not per stamp.

create or replace function servicio.card_state(p_workspace_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_tz     text := servicio.kitchen_zone(p_workspace_id);
  v_kept   timestamptz := servicio.card_kept_until(p_workspace_id);
  v_cur    servicio.card_terms%rowtype;
  v_has    boolean := false;
  v_stamps smallint;
  v_reward text;
  v_of     smallint;
  v_days   smallint;
  v_cond   text;
  v_day    smallint;
  v_first  boolean;
  v_ends   timestamptz;
  v_today  integer;
  v_open   boolean;
begin
  select * into v_cur from servicio.card_terms t
   where t.workspace_id = p_workspace_id and t.replaced_at is null;
  v_open := v_cur.id is not null and v_cur.closed_at is null;

  if v_kept > now() then
    select c.stamps, servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first),
           t.reward, t.stamps, t.expiry_days, t.conditions, t.per_day, t.from_first
      into v_stamps, v_ends, v_reward, v_of, v_days, v_cond, v_day, v_first
      from servicio.loyalty_card c
      join servicio.card_terms t on t.id = c.terms_id
     where c.user_id = p_user_id and c.workspace_id = p_workspace_id
       and (t.expiry_days is null or servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first) > now());
    v_has := found;
  end if;

  if not v_has and v_open then
    v_reward := v_cur.reward;
    v_of     := v_cur.stamps;
    v_days   := v_cur.expiry_days;
    v_cond   := v_cur.conditions;
    v_day    := v_cur.per_day;
    v_first  := v_cur.from_first;
  end if;

  select count(*)::integer into v_today from servicio.card_stamp s
   where s.workspace_id = p_workspace_id and s.user_id = p_user_id
     and s.day = (now() at time zone v_tz)::date;

  return jsonb_build_object(
    'stamps',      case when v_has then v_stamps else 0 end,
    'of',          v_of,
    'reward',      v_reward,
    'expiry_days', v_days,
    'conditions',  v_cond,
    'per_day',     v_day,
    'from_first',  coalesce(v_first, false),
    'expires_on',  case when v_has and v_days is not null
                        then to_char(v_ends at time zone v_tz, 'YYYY-MM-DD') end,
    'stamped_today', v_today > 0,
    'stamps_today', v_today,
    'rewards', case when v_kept > now() then coalesce((
                 select jsonb_agg(jsonb_build_object('id', r.id, 'reward', r.reward, 'won_at', r.won_at)
                                  order by r.won_at desc, r.id)
                   from servicio.card_reward r
                  where r.workspace_id = p_workspace_id and r.user_id = p_user_id and r.claimed_at is null),
                 '[]'::jsonb) else '[]'::jsonb end,
    'open',        v_open,
    'kept_until',  case when v_cur.closed_at is not null then v_cur.closed_at + interval '30 days' end
  );
end;
$$;

comment on function servicio.card_state(uuid, uuid) is
  'What a neighbour''s loyalty card at a kitchen reads now: {stamps, of, reward, '
  'expiry_days, conditions, per_day (null: no limit), from_first, expires_on (YYYY-MM-DD in '
  'the kitchen''s zone, or null), stamped_today, stamps_today (how many), rewards: [{id, '
  'reward, won_at}] newest first, open, kept_until (30 days after it closed, or null)}. of, '
  'reward, expiry_days, conditions (0099: her condition, or null for none), per_day and '
  'from_first (0107) are her card''s terms, else the current open ones, else null — from_first '
  'false. Granted to nobody. 0085, plan 10.9e-i; 0099, plan 10.9m; 0107, plan 10.9o.';

create or replace function public.kitchen_card(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_kind  public.workspace_kind;
  v_cur   servicio.card_terms%rowtype;
  v_tz    text;
  v_today date;
  v_kept  boolean;
begin
  if auth.uid() is null then
    raise exception 'kitchen_card requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_card: that kitchen is not one of yours' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'kitchen_card: only a kitchen has a loyalty card' using errcode = 'TD013';
  end if;

  select * into v_cur from servicio.card_terms t
   where t.workspace_id = p_workspace_id and t.replaced_at is null;
  v_tz    := servicio.kitchen_zone(p_workspace_id);
  v_today := (now() at time zone v_tz)::date;
  v_kept  := servicio.card_kept_until(p_workspace_id) > now();

  return jsonb_build_object(
    'terms', case when v_cur.id is not null then jsonb_build_object(
               'reward', v_cur.reward, 'stamps', v_cur.stamps,
               'expiry_days', v_cur.expiry_days, 'conditions', v_cur.conditions,
               'per_day', v_cur.per_day, 'from_first', v_cur.from_first,
               'since', v_cur.created_at) end,
    'open', v_cur.id is not null and v_cur.closed_at is null,
    'closed_at', v_cur.closed_at,
    'kept_until', case when v_cur.closed_at is not null then v_cur.closed_at + interval '30 days' end,
    'cards', case when v_kept then (
               select count(*)::integer
                 from servicio.loyalty_card c
                 join servicio.card_terms t on t.id = c.terms_id
                where c.workspace_id = p_workspace_id
                  and (t.expiry_days is null or servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first) > now()))
             else 0 end,
    'stamps_today', (select count(*)::integer from servicio.card_stamp s
                      where s.workspace_id = p_workspace_id and s.day = v_today),
    'rewards_to_give', case when v_kept then (
               select count(*)::integer from servicio.card_reward r
                where r.workspace_id = p_workspace_id and r.claimed_at is null)
             else 0 end,
    'today', (select coalesce(jsonb_agg(x.line order by x.at desc, x.n desc, x.k), '[]'::jsonb)
                from (select s.given_at as at, s.id as k, s.seq as n,
                             jsonb_build_object(
                               'at', s.given_at,
                               'kind', case when s.count_after >= s.of_stamps then 'gano' else 'sello' end,
                               'name', public.neighbour_name(s.user_id),
                               'stamps', s.count_after, 'of', s.of_stamps,
                               'reward', null::text, 'via', s.via, 'given', s.given) as line
                        -- `0107`: one line per give, not per stamp: its last stamp, and each one that
                        -- completed a card, with how many it gave since the line before it.
                        from (select g.*, g.seq - coalesce(lag(g.seq) over w, 0) as given
                                from (select t.*, lead(t.seq) over (partition by coalesce(t.give_id, t.id)
                                                                        order by t.seq) is null as is_last
                                        from servicio.card_stamp t
                                       where t.workspace_id = p_workspace_id and t.day = v_today) g
                               where g.is_last or g.count_after >= g.of_stamps
                              window w as (partition by coalesce(g.give_id, g.id) order by g.seq)) s
                      union all
                      select r.claimed_at, r.id, 0,
                             jsonb_build_object(
                               'at', r.claimed_at, 'kind', 'cobro',
                               'name', public.neighbour_name(r.user_id),
                               'stamps', null::integer, 'of', null::integer,
                               'reward', r.reward, 'via', r.claimed_via, 'given', null::integer)
                        from servicio.card_reward r
                       where r.workspace_id = p_workspace_id and r.claimed_at is not null
                         and (r.claimed_at at time zone v_tz)::date = v_today) x)
  );
end;
$$;

comment on function public.kitchen_card(uuid) is
  'The loyalty card''s screen, Hoy''s tile and Sellar''s lines — any active member (G18). '
  '{terms: {reward, stamps, expiry_days, conditions (0099: her condition, or null), per_day '
  '(0107: stamps a day, null no limit), from_first (0107), since} or null — the current '
  'version, open or closed; open; closed_at; kept_until (30 days after closing); cards (going, '
  'not past their days); stamps_today; rewards_to_give; today: [{at, kind (sello, gano, cobro), '
  'name (Ana R., neighbour_name — null once her account is gone), stamps, of, reward, via, '
  'given (0107: how many stamps the line is — null for a cobro)}] newest first, the kitchen''s '
  'day}: a line per give, and one for each card it completed. Never who holds a card, never '
  'who gave a stamp. 42501 signed out or not one of hers, TD013 a shop. 0085, plan 10.9e-i; '
  '0099, plan 10.9m; 0107, plan 10.9o.';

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
  'promotions: those a neighbour sees now [{id, kind, what, more, image_path, days, '
  'starts_on, ends_on, conditions}] newest first (running, Wera''s switch and the kitchen''s '
  'choice on, Para tus clientes only while her card is open), and each offer''s promotion_id '
  'while that promotion is shown; a kitchen with one shown is in the door though quiet for '
  'longer than 14 days. 0078, 0079, 0080, 0081, 0085, 0087, 0099 and 0107, plans 10.5-i-b-i, '
  '10.5b-i, 10.5b-ii-b, 10.9a-i, 10.9e-i, 10.9g-i, 10.9m and 10.9o.';



-- ----------------------------------------------------------------------------
-- 8. The clock: what time erases, who holds a card, and the reminder
-- ----------------------------------------------------------------------------
-- `0091`'s, `0094`'s and `0106`'s bodies, each asking `card_ends`; the reminder's
-- words and its silence on a card counted from her first stamp.

create or replace function servicio.forget_cards()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n     integer;
  v_total integer := 0;
begin
  -- Her days passed — from her last stamp, or her first (`0107`) — (G15): those stamps are erased, and counted,
  -- each on the day her days ran out (`0091`).
  with gone as (
    delete from servicio.loyalty_card c
     using servicio.card_terms t
     where t.id = c.terms_id and t.expiry_days is not null
       and servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first) <= now()
    returning c.workspace_id, servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first) as ran_out
  ),
  counted as (
    insert into servicio.card_erased as e (workspace_id, day, cards)
    select g.workspace_id, (g.ran_out at time zone servicio.kitchen_zone(g.workspace_id))::date, count(*)::integer
      from gone g
     group by 1, 2
    on conflict (workspace_id, day) do update set cards = e.cards + excluded.cards
  )
  select count(*)::integer into v_n from gone;
  v_total := v_total + v_n;

  -- Thirty days after a card closed (G12): the cards going there, and the rewards
  -- nobody claimed. A reward claimed stays: it is what the kitchen gave.
  delete from servicio.loyalty_card c
   using servicio.card_terms t
   where t.workspace_id = c.workspace_id and t.replaced_at is null
     and t.closed_at <= now() - interval '30 days';
  get diagnostics v_n = row_count;
  v_total := v_total + v_n;

  delete from servicio.card_reward r
   using servicio.card_terms t
   where t.workspace_id = r.workspace_id and t.replaced_at is null
     and t.closed_at <= now() - interval '30 days' and r.claimed_at is null;
  get diagnostics v_n = row_count;
  v_total := v_total + v_n;

  delete from servicio.code_miss m where m.at <= now() - interval '1 day';
  delete from servicio.code_used u where u.used_at <= now() - interval '8 days';

  return v_total;
end;
$$;

comment on function servicio.forget_cards() is
  'Every night: deletes the loyalty cards past their terms'' days (G15) — from the last stamp, '
  'or the first (0107, servicio.card_ends) — counting them in servicio.card_erased, each on '
  'the day her days ran out (0091), and 30 days after a kitchen closed its card the cards '
  'going there and the rewards nobody claimed (G12); and the misses older than a day. Run by '
  'pg_cron (the job forget-cards); granted to nobody. Returns how many cards and rewards it '
  'deleted. The reads already show none of them past their moment, so the job running late '
  'shows nothing older. 0085, plan 10.9e-i; 0091, plan 10.9l; 0107, plan 10.9o.';

create or replace function servicio.card_holders(p_workspace_id uuid, p_at timestamptz)
returns table (user_id uuid, stamps integer, rewards integer)
language sql
stable
security definer
set search_path = ''
as $$
  with s as (
    select c.user_id, c.stamps::integer as stamps
      from servicio.loyalty_card c
      join servicio.card_terms t on t.id = c.terms_id
     where c.workspace_id = p_workspace_id
       and (t.expiry_days is null or servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first) > p_at)
  ),
  r as (
    select x.user_id, count(*)::integer as rewards
      from servicio.card_reward x
     where x.workspace_id = p_workspace_id and x.claimed_at is null and x.user_id is not null
     group by x.user_id
  )
  select coalesce(s.user_id, r.user_id), coalesce(s.stamps, 0), coalesce(r.rewards, 0)
    from s full join r on r.user_id = s.user_id
$$;

create or replace function servicio.notice_still_true(p_id bigint, p_now timestamptz)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  n servicio.notice;
begin
  select * into n from servicio.notice where id = p_id;
  return case n.kind
    -- the offer still on (not taken down, its window open, something left), her bell still on
    when 'publico' then
      exists (select 1 from public.listing li
               where li.id = n.about_id and li.withdrawn_at is null and li.pickup_end > p_now
                 and exists (select 1 from public.listing_line ll
                              where ll.listing_id = li.id and ll.quantity > public.listing_line_taken(ll.id)))
      and exists (select 1 from servicio.follow f where f.user_id = n.user_id and f.workspace_id = n.workspace_id and f.bell)
    -- the promotion still shown to a neighbour
    when 'promocion_cocina' then
      exists (select 1 from servicio.promotion p where p.id = n.about_id and servicio.promotion_shown(p))
    -- the reward still hers to claim
    when 'premio' then
      exists (select 1 from servicio.card_reward r where r.id = n.about_id and r.claimed_at is null)
    -- her card still going on the day it said: a stamp since moves the day, and the
    -- next reminder is its own
    when 'sellos' then
      exists (select 1 from servicio.loyalty_card c join servicio.card_terms t on t.id = c.terms_id
               where c.user_id = n.user_id and c.workspace_id = n.workspace_id
                 and servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first) = n.expires_at)
    -- her kitchen still there, and still nothing published
    when 'primera_oferta' then
      exists (select 1 from public.workspace w where w.id = n.workspace_id)
      and not exists (select 1 from public.listing li where li.workspace_id = n.workspace_id)
    else true
  end;
end;
$$;

create or replace function servicio.queue_timed_notices(p_now timestamptz)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule  servicio.notification_rule;
  v_local timestamp;
  v_k     servicio.notification_kind;
  v_n     integer := 0;
  v_m     integer;
begin
  select * into v_rule from servicio.notification_rule;
  v_local := p_now at time zone v_rule.zone;

  -- (4) Her stamps go in `days_before` days: the card's own line, *Vence el … si no
  -- vienes* — *Vencen* here, after *sellos* (the owner's ruling of 2026-12-02). Never a
  -- card that keeps them (*Nunca*), one shorter than `min_days`, one whose
  -- kitchen's card is gone, or one whose reminder would fall on the day of her last stamp.
  -- `0107`: a card counted from her FIRST stamp ends that day whether or not she comes: it
  -- says the date alone, and a stamp during its last days does not silence it.
  select * into v_k from servicio.notification_kind k where k.kind = 'sellos';
  if found and v_k.is_on and v_k.days_before is not null and v_local::time >= coalesce(v_k.send_at, '00:00') then
    insert into servicio.notice (kind, user_id, workspace_id, kitchen_name, about, about_id, title, body, data, expires_at)
    select 'sellos', c.user_id, c.workspace_id, w.display_name,
           'sellos:' || c.workspace_id || ':' || to_char(x.ends at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS'), t.id,
           'Tus sellos en ' || w.display_name,
           c.stamps || ' de ' || t.stamps || ' sellos. Vencen el ' || servicio.day_words((x.ends at time zone z.zone)::date)
             || case when t.from_first then '.' else ' si no vienes.' end,
           jsonb_build_object('kind', 'sellos', 'opens', 'tarjeta', 'opens_id', c.workspace_id),
           x.ends
      from servicio.loyalty_card c
      join servicio.card_terms t on t.id = c.terms_id
      join public.workspace w on w.id = c.workspace_id
      join auth.users u on u.id = c.user_id
     cross join lateral (select servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first) as ends) x
     cross join lateral (select servicio.kitchen_zone(c.workspace_id) as zone) z
     where t.expiry_days is not null
       and t.expiry_days >= coalesce(v_k.min_days, 1)
       and x.ends > p_now
       and servicio.card_kept_until(c.workspace_id) > p_now
       and (x.ends at time zone z.zone)::date - v_k.days_before <= (p_now at time zone z.zone)::date
       and case when t.from_first then (p_now at time zone z.zone)::date
                else (x.ends at time zone z.zone)::date - v_k.days_before end
           > (c.last_stamp_at at time zone z.zone)::date
    on conflict (user_id, kind, about) do nothing;
    get diagnostics v_m = row_count;
    v_n := v_n + v_m;
  end if;

  -- (7) Her kitchen's `on_day`-th day and nothing published yet: one nudge to each of its
  -- people, in his words for the day's card (G32's round: *¿Tienes alguna oferta?
  -- Publícala y tus vecinos la verán*; *y la verán en Wera* since his ruling of
  -- 2026-12-02), until that day ends.
  select * into v_k from servicio.notification_kind k where k.kind = 'primera_oferta';
  if found and v_k.is_on and v_k.on_day is not null and v_local::time >= coalesce(v_k.send_at, '00:00') then
    insert into servicio.notice (kind, user_id, workspace_id, kitchen_name, about, about_id, title, body, data, expires_at)
    select 'primera_oferta', m.user_id, w.id, w.display_name, 'empujon:' || w.id, w.id,
           '¿Tienes alguna oferta?', 'Publícala y la verán en Wera.',
           jsonb_build_object('kind', 'primera_oferta', 'opens', 'publicar', 'workspace_id', w.id),
           (v_local::date + 1)::timestamp at time zone v_rule.zone
      from public.workspace w
      join public.workspace_member m on m.workspace_id = w.id and m.is_active
      join auth.users u on u.id = m.user_id
     where w.kind = 'cocina' and w.is_active
       and (w.created_at at time zone v_rule.zone)::date + (v_k.on_day - 1) = v_local::date
       and not exists (select 1 from public.listing li where li.workspace_id = w.id)
    on conflict (user_id, kind, about) do nothing;
    get diagnostics v_m = row_count;
    v_n := v_n + v_m;
  end if;

  return v_n;
end;
$$;


-- ----------------------------------------------------------------------------
-- 9. Her numbers: a day with several stamps is one visit
-- ----------------------------------------------------------------------------

create or replace function servicio.kitchen_events(p_workspace_id uuid, p_tz text)
returns setof servicio.kitchen_event
language sql
stable
set search_path = ''
as $$
  select coalesce(x.buyer_id::text, 'r' || x.id::text), x.buyer_id, (x.at at time zone p_tz)::date, x.at, true,
         coalesce((select sum(l.quantity) from public.reservation_line l where l.reservation_id = x.id), 0),
         coalesce((select sum(l.quantity * (l.unit_price + coalesce(l.container_price, 0)))
                     from public.reservation_line l where l.reservation_id = x.id), 0)
    from (select r.id, r.buyer_id,
                 case when r.handed_over_at is not null then least(r.handed_over_at, r.picked_up_at)
                      else least(r.picked_up_at, r.held_until) end as at
            from public.reservation r
           where r.workspace_id = p_workspace_id
             and public.reservation_state(r.cancelled_at, r.handed_over_at, r.picked_up_at,
                                          r.held_until, r.pickup_at, r.cancelled_by) = 'recogido') x
  union all
  select coalesce(s.user_id::text, 'r' || s.reservation_id::text, 'g' || s.give_id::text,
                  's' || s.id::text),
         s.user_id,
         s.day,
         s.given_at,
         false,
         0,
         0
    from servicio.card_stamp s
   where s.workspace_id = p_workspace_id
$$;

comment on function servicio.kitchen_events(uuid, text) is
  'Every event her numbers count at a kitchen, one servicio.kitchen_event each: a reservation '
  'collected (reservation_state recogido — the kitchen''s handover or her swipe, whichever came '
  'first, her swipe never later than her window''s end; its day in the zone given, its plates '
  'and its pesos at the reserved price with the desechable) or a loyalty card stamp — once her '
  'account is gone, her name is its reservation, its give (0107: the stamps given together stay '
  'one visit) or itself. Granted to nobody. 0086, plan 10.9f; 0107, plan 10.9o.';

create or replace function servicio.card_numbers_in(
  p_stamps  servicio.card_stamp[],
  p_rewards servicio.card_reward[],
  p_erased  servicio.card_erased[],
  p_tz      text,
  p_from    date,
  p_to      date,
  p_people  boolean,
  p_full    boolean
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with st as (
    select s.via from unnest(p_stamps) s where s.day between p_from and p_to
  ),
  -- Each gap between two of her DAYS with a stamp here (`0107`: a day may hold several),
  -- kept when it ends in the period.
  gap as (
    select g.user_id, g.days
      from (select s.user_id, s.day,
                   s.day - lag(s.day) over (partition by s.user_id order by s.day) as days
              from (select distinct d.user_id, d.day from unnest(p_stamps) d where d.user_id is not null) s) g
     where g.days is not null and g.day between p_from and p_to
  )
  select jsonb_build_object(
    'stamps',        (select count(*)::integer from st),
    'rewards_won',   (select count(*)::integer from unnest(p_rewards) r
                       where (r.won_at at time zone p_tz)::date between p_from and p_to),
    'cards_started', case when p_people then
                       (select count(*)::integer
                          from (select s.user_id, min(s.day) as first_day
                                  from unnest(p_stamps) s
                                 where s.user_id is not null
                                 group by s.user_id) f
                         where f.first_day between p_from and p_to) end,
    'return_days',   case when (select count(distinct g.user_id) from gap g) >= 5 then
                       (select round((percentile_cont(0.5) within group (order by g.days))::numeric)::integer
                          from gap g) end,
    'cards_erased',  (select coalesce(sum(e.cards), 0)::integer from unnest(p_erased) e
                       where e.day between p_from and p_to)
  ) || case when not p_full then '{}'::jsonb else jsonb_build_object(
    'stamps_handover', (select count(*)::integer from st where st.via = 'entrega'),
    'rewards_claimed', (select count(*)::integer from unnest(p_rewards) r
                         where r.claimed_at is not null
                           and (r.claimed_at at time zone p_tz)::date between p_from and p_to)
  ) end
$$;

create or replace function servicio.cards_going_now(p_workspace_id uuid, p_at timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with going as (
    select c.stamps, t.stamps as of_stamps
      from servicio.loyalty_card c
      join servicio.card_terms t on t.id = c.terms_id
     where c.workspace_id = p_workspace_id
       and c.started_at <= p_at
       and (t.expiry_days is null or servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first) > p_at)
       and servicio.card_kept_until(p_workspace_id) > p_at
  )
  select case when count(*) >= 5
              then jsonb_build_object('cards_going', count(*)::integer,
                                      'cards_one_away', (count(*) filter (where g.stamps = g.of_stamps - 1))::integer)
              else jsonb_build_object('cards_going', null, 'cards_one_away', null) end
    from going g
$$;

create or replace function servicio.cards_going_at(
  p_stamps servicio.card_stamp[],
  p_terms  servicio.card_terms[],
  p_at     timestamptz
)
returns integer
language sql
stable
set search_path = ''
as $$
  with s as (
    select x.user_id, x.given_at, x.seq, x.count_after, x.of_stamps
      from unnest(p_stamps) x
     where x.user_id is not null and x.given_at <= p_at
  ),
  last_stamp as (
    select distinct on (s.user_id) s.user_id, s.given_at, s.count_after, s.of_stamps
      from s order by s.user_id, s.given_at desc, s.seq desc
  ),
  began as (
    select distinct on (s.user_id) s.user_id, s.given_at
      from s where s.count_after = 1 order by s.user_id, s.given_at desc, s.seq desc
  ),
  card as (
    select b.given_at as began_at, servicio.card_ends(b.given_at, l.given_at, v.expiry_days, v.from_first) as ends
      from last_stamp l
      join began b on b.user_id = l.user_id
      left join lateral
           (select t.expiry_days, t.from_first from unnest(p_terms) t
             order by (t.created_at <= b.given_at) desc,
                      case when t.created_at <= b.given_at then t.created_at end desc nulls last,
                      t.created_at
             limit 1) v on true
     where l.count_after < l.of_stamps
  )
  select case when count(*) >= 5 then count(*)::integer end
    from card c
   where (c.ends is null or c.ends > p_at)
     and not exists (
       select 1 from unnest(p_terms) t
        where t.closed_at is not null
          and t.closed_at + interval '30 days' <= p_at
          and coalesce(t.replaced_at, 'infinity'::timestamptz) >= t.closed_at + interval '30 days'
          and c.began_at < t.closed_at + interval '30 days')
$$;

create or replace function servicio.kitchen_numbers_at(p_workspace_id uuid, p_now timestamptz)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_tz    text := servicio.kitchen_zone(p_workspace_id);
  v_today date := (p_now at time zone v_tz)::date;
  v_week  date := date_trunc('week', v_today)::date;
  v_month date := date_trunc('month', v_today)::date;
  v_ev    servicio.kitchen_event[];
  v_st    servicio.card_stamp[];
  v_rw    servicio.card_reward[];
  v_tm    servicio.card_terms[];
  v_er    servicio.card_erased[];
  v_going jsonb;
begin
  select coalesce(array_agg(e), '{}') into v_ev from servicio.kitchen_events(p_workspace_id, v_tz) e;
  select coalesce(array_agg(s), '{}') into v_st from servicio.card_stamp s where s.workspace_id = p_workspace_id;
  select coalesce(array_agg(r), '{}') into v_rw from servicio.card_reward r where r.workspace_id = p_workspace_id;
  select coalesce(array_agg(t), '{}') into v_tm from servicio.card_terms t where t.workspace_id = p_workspace_id;
  select coalesce(array_agg(row(p_workspace_id, x.day, x.cards)::servicio.card_erased), '{}') into v_er
    from (select e.day, e.cards
            from servicio.card_erased e
           where e.workspace_id = p_workspace_id
          union all
          select ((servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first)) at time zone v_tz)::date, 1
            from servicio.loyalty_card c
            join servicio.card_terms t on t.id = c.terms_id
           where c.workspace_id = p_workspace_id and t.expiry_days is not null
             and servicio.card_ends(c.started_at, c.last_stamp_at, t.expiry_days, t.from_first) <= p_now) x;
  v_going := servicio.cards_going_now(p_workspace_id, p_now);

  return jsonb_build_object(
    'day',    to_char(v_today, 'YYYY-MM-DD'),
    'since',  (select min(e.at) from unnest(v_ev) e where e.day <= v_today),
    'rewards_waiting',
              case when servicio.card_kept_until(p_workspace_id) > p_now then
                (select count(*)::integer from unnest(v_rw) r
                  where r.won_at <= p_now and (r.claimed_at is null or r.claimed_at > p_now))
              else 0 end,
    'dia',    servicio.period_numbers(v_ev, v_st, v_rw, v_er, v_tm, v_tz,
                                      v_today, v_today, v_today - 1, v_today - 1,
                                      v_going, p_now - interval '1 day'),
    'semana', servicio.period_numbers(v_ev, v_st, v_rw, v_er, v_tm, v_tz,
                                      v_week, v_today, v_week - 7, v_week - 1,
                                      v_going, p_now - interval '7 days'),
    'mes',    servicio.period_numbers(v_ev, v_st, v_rw, v_er, v_tm, v_tz,
                                      v_month, v_today, (v_month - interval '1 month')::date, v_month - 1,
                                      v_going, p_now - interval '1 month')
  );
end;
$$;


-- ----------------------------------------------------------------------------
-- 10. Who may call what
-- ----------------------------------------------------------------------------
-- The two doors are new by their signatures, so their rights are said again
-- (ADR-035 §2.7: never `from public` alone); their names stay on `_walls.sql`'s
-- list. The two helpers are granted to nobody. Every function re-made with its
-- signature keeps its rights; said again so this file alone shows them.

revoke all on function servicio.card_ends(timestamptz, timestamptz, smallint, boolean)     from public, anon, authenticated;
revoke all on function servicio.give_card_stamps(uuid, uuid, timestamptz, uuid, text, uuid, integer, uuid)
                                                                                           from public, anon, authenticated;
revoke all on function servicio.give_card_stamp(uuid, uuid, timestamptz, uuid, text, uuid) from public, anon, authenticated;
revoke all on function servicio.card_terms_easier(servicio.card_terms, servicio.card_terms) from public, anon, authenticated;
revoke all on function servicio.card_state(uuid, uuid)                                     from public, anon, authenticated;
revoke all on function servicio.forget_cards()                                             from public, anon, authenticated;
revoke all on function servicio.card_holders(uuid, timestamptz)                            from public, anon, authenticated;
revoke all on function servicio.notice_still_true(bigint, timestamptz)                     from public, anon, authenticated;
revoke all on function servicio.queue_timed_notices(timestamptz)                           from public, anon, authenticated;
revoke all on function servicio.kitchen_events(uuid, text)                                 from public, anon, authenticated;
revoke all on function servicio.card_numbers_in(servicio.card_stamp[], servicio.card_reward[], servicio.card_erased[],
                                                text, date, date, boolean, boolean)        from public, anon, authenticated;
revoke all on function servicio.cards_going_now(uuid, timestamptz)                         from public, anon, authenticated;
revoke all on function servicio.cards_going_at(servicio.card_stamp[], servicio.card_terms[], timestamptz)
                                                                                           from public, anon, authenticated;
revoke all on function servicio.kitchen_numbers_at(uuid, timestamptz)                      from public, anon, authenticated;

revoke all on function public.give_stamp(uuid, text, uuid, timestamptz, integer, uuid)     from public, anon;
revoke all on function public.set_card_terms(uuid, text, integer, integer, text, integer, boolean)
                                                                                           from public, anon;
revoke all on function public.kitchen_card(uuid)                                           from public, anon;
revoke all on function public.on_offer_now()                                               from public, anon;

grant execute on function public.give_stamp(uuid, text, uuid, timestamptz, integer, uuid)  to authenticated;
grant execute on function public.set_card_terms(uuid, text, integer, integer, text, integer, boolean)
                                                                                           to authenticated;
grant execute on function public.kitchen_card(uuid)                                        to authenticated;
grant execute on function public.on_offer_now()                                            to authenticated;
