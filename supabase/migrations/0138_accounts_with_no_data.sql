-- ============================================================================
-- 0138 — Accounts with no data: what they may not do, joined into a saved one,
--        the wall's days, and forgotten after ninety days unused
-- ============================================================================
-- Card wera-mx/pendientes#12 (`10.9p-i`), the first part of the neighbours' app
-- with no sign-up, approved by the owner on 2026-12-24 (eight calls, each *sí*).
--
-- ⚠️ AN ACCOUNT WITH NO DATA IS SUPABASE'S ANONYMOUS SIGN-IN, AND TO POSTGRES IT
-- IS `authenticated`: every policy and every door open to a signed-in person is
-- open to it. ⚠️ NOTHING CHANGES UNTIL THE PROJECT'S AUTH SETTING IS SWITCHED ON
-- (`enable_anonymous_sign_ins`, the owner's, card 13): until then no such account
-- can exist, and this file only waits for the first.
--
-- ----------------------------------------------------------------------------
-- WHAT IT COULD DO, READ DOOR BY DOOR ON 2026-12-26, AND AGAIN TO `0137` ON 2026-12-27
-- ----------------------------------------------------------------------------
--   * TABLES AND FILES: every policy but two asks a membership (`my_workspaces`,
--     `my_locations`, `has_role`), so it reads and writes nothing. The two are
--     `unit` and the prebuilt catalogue's pictures, the same for everybody; a
--     kitchen's pictures are the ones the door already shows.
--   * A MEMBERSHIP IS THEREFORE THE WALL, and it had two ways to one: opening a
--     business, and a code an owner gave it (`redeem_invite`, `0083`'s helpers);
--     an owner could also write one through the API. Refused in
--     `onboard_workspace`, and for every way at once in the trigger that already
--     asks whether a new membership names a living login (`0053`).
--     `request_access` always refused it: it has no address.
--   * RESERVING: refused in `reserve_plate`. Every other door about a reservation
--     needs one.
--   * WHAT IT KEEPS, as ruled: the door, following and its bell, its cards, its
--     code, scanning a kitchen's, its phone's notifications, deleting itself.
--   * ⚠️ TWENTY MISSED CODES IN TEN MINUTES IS A LIMIT PER ACCOUNT, and these
--     accounts are free. What holds instead: Supabase's sign-ins-per-address
--     limit, and a day's stamps counted once when accounts are joined, below.
--
-- ----------------------------------------------------------------------------
-- THE DECISIONS THIS FILE TAKES ITSELF, each a function body to reverse
-- ----------------------------------------------------------------------------
--   a. WHETHER IT HAS DATA IS READ FROM `auth.users`, NEVER FROM THE TOKEN'S CLAIM:
--      a token outlives the saving of an account by up to an hour, and she would
--      be refused the plate she just saved her account for.
--   b. JOINING, PER KITCHEN: her saved account's card decides the rules, and the
--      stamps are summed on it. With no card there, the other one is hers as it is.
--      Full, it is a prize, and the rest starts a card on the kitchen's terms today.
--   c. ⚠️ THE DAY'S LIMIT HOLDS ACROSS THE TWO: stamps of a day on which her saved
--      account was stamped too count only up to the card's limit, and two scans of the
--      kitchen's code on one day are one — or one phone with ten accounts fills a card
--      in an afternoon.
--   d. STAMPS WHOSE DAYS RAN OUT ARE NOT JOINED, and nothing is at a kitchen she
--      works at (its own people never stamp there, `0085`).
--   e. HER PHONE'S SECRET MOVES WITH HER, so a code read with no signal before she
--      joined still stamps her when the kitchen's phone sends it.
--      A stamp given while the two are being joined waits, and lands on her saved account.
--   f. HER SAVED ACCOUNT'S OWN ANSWERS STAY: consents, notification switches and the
--      yes before reserving are not brought over.
--   g. ⚠️ THE TOKEN LASTS AS LONG AS THE ACCOUNT IT OPENS CAN, UNUSED: ninety days. She may
--      lose her signal between signing in and joining, and by then the phone has let that
--      account's login go: a token that ended sooner would leave her stamps where nobody
--      can reach them. It is kept where that login was and opens less: it is stored hashed,
--      joins one account, is spent once and is replaced by the next. Asked again by the same
--      account it repeats its answer: the reply may have been lost on the way.
--   h. «UNUSED» counts her sessions, her phone's last registration and her stamps.
--   i. ⚠️⚠️ ONE WITH A PLACE IN A BUSINESS IS NEVER DELETED, whatever its days: that is what the
--      counter's computer will be (card 50). Open or closed, its row in the team is what keeps it.
--
-- The field rule: nothing renamed or removed; three doors added; `reserve_plate`,
-- `onboard_workspace` and `give_card_stamps` keep their signatures. No saved account sees a change.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Which account it is
-- ----------------------------------------------------------------------------

create function servicio.sin_datos(p_user uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select u.is_anonymous from auth.users u where u.id = p_user), true)
$$;

revoke all on function servicio.sin_datos(uuid) from public, anon, authenticated;

comment on function servicio.sin_datos(uuid) is
  'Whether an account has no data (Supabase''s anonymous sign-in) — an id with no login '
  'has none either — read from auth.users and '
  'not from the token, which outlives the saving of an account by up to an hour. Called '
  'inside security definer functions; granted to nobody. 0138, card wera-mx/pendientes#12.';


-- ----------------------------------------------------------------------------
-- 2. What it may not do: belong to a business, open one, reserve
-- ----------------------------------------------------------------------------

create or replace function public.workspace_member_login_exists()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users u where u.id = new.user_id) then
    raise exception 'no login % exists for a new membership', new.user_id
      using errcode = 'foreign_key_violation';
  end if;
  -- New in 0138: every way into a business at once — opened, joined by a code, or
  -- written by its owner.
  if servicio.sin_datos(new.user_id) then
    raise exception 'an account with no data belongs to no business: it is saved first'
      using errcode = 'TD033';
  end if;
  return new;
end;
$$;

-- `0072`'s body, word for word, but for the one refusal.
create or replace function public.onboard_workspace(
  p_display_name       text,
  p_prices_include_tax boolean default true,
  p_location_name      text default null,
  p_kind               public.workspace_kind default 'tienda'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id      uuid := auth.uid();
  v_workspace_id uuid;
  -- R4: `display_name` means the SHOP three lines below and the PERSON here, in
  -- one function body. The local is named for the person so the two never read
  -- as one thing; the COLUMN keeps its name, which is right on each table.
  v_person_name  text;
begin
  if v_user_id is null then
    raise exception 'onboard_workspace requires an authenticated caller'
      using errcode = 'insufficient_privilege';
  end if;

  -- New in 0138: a business nobody could ever sign back into is not opened. An id with no
  -- login is left to the membership's trigger, which has always answered it (`0053`).
  if servicio.sin_datos(v_user_id) and exists (select 1 from auth.users u where u.id = v_user_id) then
    raise exception 'onboard_workspace: an account with no data opens no business: it is saved first'
      using errcode = 'TD033';
  end if;

  if btrim(coalesce(p_display_name, '')) = '' then
    raise exception 'workspace display name is required'
      using errcode = 'check_violation';
  end if;

  -- New in 0027. The kind, new in 0072; NULL is not a kind.
  insert into public.workspace (display_name, prices_include_tax, code, kind)
  values (btrim(p_display_name), p_prices_include_tax,
          public.generate_workspace_code(), coalesce(p_kind, 'tienda'))
  returning id into v_workspace_id;

  v_person_name := public.auth_full_name(v_user_id);

  insert into public.workspace_member (workspace_id, user_id, role, display_name)
  values (v_workspace_id, v_user_id, 'owner', v_person_name);

  insert into public.workspace_setting (workspace_id)
  values (v_workspace_id);

  insert into public.location (workspace_id, name)
  values (v_workspace_id, btrim(coalesce(p_location_name, p_display_name)));

  -- New in 0002. ⚠️ Renamed in 0039 on the owner's ruling of 2026-09-24: the row
  -- is the ABSENCE of a counterparty, not a description of how the goods were
  -- bought. See 0039's header.
  insert into public.provider (workspace_id, name, is_generic)
  values (v_workspace_id, 'Genérico', true);

  return v_workspace_id;
end;
$$;

-- `0110`'s body, word for word, but for the one refusal.
create or replace function public.reserve_plate(
  p_id         uuid,
  p_listing_id uuid,
  p_line_no    integer,
  p_pickup_at  timestamptz,
  p_payment    text,
  p_eat        text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user     uuid := auth.uid();
  v_old      public.reservation%rowtype;
  v_listing  public.listing%rowtype;
  v_line     public.listing_line%rowtype;
  v_page     public.kitchen_page%rowtype;
  v_zone     text;
  v_eat      text;
  v_day      date;
  v_code     integer;
  v_tries    integer := 0;
  -- New in 0080: her score, and how many she may hold now.
  v_score    jsonb;
  v_limit    integer;
begin
  if v_user is null then
    raise exception 'reserve_plate requires an authenticated caller' using errcode = '42501';
  end if;
  -- New in 0110: the login is read, as `0053` reads it for a membership.
  if not exists (select 1 from auth.users u where u.id = v_user) then
    raise exception 'reserve_plate: no such login' using errcode = '42501';
  end if;
  -- New in 0138: the kitchen hands a plate to somebody, so she saves her account first.
  if servicio.sin_datos(v_user) then
    raise exception 'reserve_plate: an account with no data does not reserve: she saves it first'
      using errcode = 'TD033';
  end if;
  if p_id is null then
    raise exception 'reserve_plate: the phone must make the reservation''s id' using errcode = '22023';
  end if;

  -- A retry of a reservation already made is that reservation.
  select * into v_old from public.reservation r where r.id = p_id;
  if found then
    if v_old.buyer_id is distinct from v_user then
      raise exception 'reserve_plate: that id is not one of your reservations' using errcode = '42501';
    end if;
    -- New in 0088: its seal, the QR on her ticket.
    return jsonb_build_object('id', v_old.id, 'code', v_old.code, 'seal', servicio.reservation_seal(v_old.id));
  end if;

  perform pg_advisory_xact_lock(hashtextextended('tienda.reserve.buyer:' || v_user::text, 0));

  select li.* into v_listing
    from public.listing li
    join public.workspace w on w.id = li.workspace_id
   where li.id = p_listing_id
     and w.kind = 'cocina' and w.is_active
     and li.withdrawn_at is null and li.pickup_end > now();
  if not found then
    raise exception 'reserve_plate: that offer is no longer on offer' using errcode = 'TD015';
  end if;

  if exists (select 1 from public.workspace_member wm
              where wm.workspace_id = v_listing.workspace_id
                and wm.user_id = v_user and wm.is_active) then
    raise exception 'reserve_plate: a kitchen''s own people do not reserve at it' using errcode = 'TD017';
  end if;

  -- New in 0080: her express yes, once, before her first reservation.
  if not exists (select 1 from servicio.neighbour_yes y where y.user_id = v_user) then
    raise exception 'reserve_plate: she has not yet said yes to what the kitchens see of her'
      using errcode = 'TD021';
  end if;

  -- New in 0080: who may reserve at this kitchen, by her score. A neighbour with
  -- fewer than three thumbs always passes; "más de" is strictly more, on the
  -- exact share, so a rounded 80% on her screen never decides it.
  select * into v_page from public.kitchen_page p where p.workspace_id = v_listing.workspace_id;
  if v_page.min_score is not null then
    v_score := public.neighbour_score(v_user);
    if (v_score ->> 'total')::integer >= 3
       and (v_score ->> 'up')::integer * 100 <= v_page.min_score * (v_score ->> 'total')::integer then
      raise exception 'reserve_plate: this kitchen reserves for neighbours above % per cent', v_page.min_score
        using errcode = 'TD020';
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('tienda.reserve.business:' || v_listing.workspace_id::text, 0));

  select * into v_line from public.listing_line ll
   where ll.listing_id = v_listing.id and ll.line_no = p_line_no;
  if not found then
    raise exception 'reserve_plate: that offer has no line %', p_line_no using errcode = '22023';
  end if;

  -- New in 0080: trust that grows — one until her first pickup, then three; two
  -- misses in her last ten take her back to one until she collects the next.
  v_limit := public.neighbour_limit(v_user);
  if (select count(*) from public.reservation r
       where r.buyer_id = v_user
         and public.reservation_state(r.cancelled_at, r.handed_over_at, r.picked_up_at,
                                      r.held_until, r.pickup_at, r.cancelled_by) = 'apartado') >= v_limit then
    raise exception 'reserve_plate: % still to collect is as many as she may hold now', v_limit
      using errcode = 'TD016';
  end if;

  if v_line.quantity - public.listing_line_taken(v_line.id) < 1 then
    raise exception 'reserve_plate: nothing is left of that dish' using errcode = 'TD015';
  end if;

  if p_payment is null
     or p_payment not in ('efectivo', 'tarjeta', 'transferencia')
     or (p_payment = 'tarjeta' and not coalesce(v_page.accepts_card, false))
     or (p_payment = 'transferencia' and not coalesce(v_page.accepts_transfer, false)) then
    raise exception 'reserve_plate: the kitchen does not take that — cash always, a card or a transfer when she says so'
      using errcode = '22023';
  end if;

  if p_eat is null then
    v_eat := case when v_line.para_llevar then 'llevar' else 'aqui' end;
  elsif p_eat = 'llevar' and v_line.para_llevar then
    v_eat := 'llevar';
  elsif p_eat = 'aqui' and v_line.para_aqui then
    v_eat := 'aqui';
  else
    raise exception 'reserve_plate: that dish is not eaten that way' using errcode = '22023';
  end if;

  -- Her hour: a quarter hour, from the current one, inside the window, until 15
  -- minutes before it ends (call 11). `date_bin` keeps it free of any zone.
  if p_pickup_at is null
     or date_bin('15 minutes', p_pickup_at, timestamptz '2000-01-01 00:00:00+00') <> p_pickup_at
     or p_pickup_at < v_listing.pickup_start
     or p_pickup_at > v_listing.pickup_end - interval '15 minutes'
     or p_pickup_at < date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00') then
    raise exception 'reserve_plate: her hour is a quarter hour from now until 15 minutes before the window ends'
      using errcode = '22023';
  end if;

  select l.timezone into v_zone from public.location l where l.id = v_listing.location_id;
  v_day := (p_pickup_at at time zone v_zone)::date;

  -- The code: random, unused at that business that day.
  loop
    v_code := 100 + floor(random() * 900)::integer;
    exit when not exists (select 1 from public.reservation r
                           where r.workspace_id = v_listing.workspace_id
                             and r.pickup_day = v_day and r.code = v_code);
    v_tries := v_tries + 1;
    if v_tries >= 20 then
      select min(c) into v_code
        from generate_series(100, 999) c
       where not exists (select 1 from public.reservation r
                          where r.workspace_id = v_listing.workspace_id
                            and r.pickup_day = v_day and r.code = c);
      if v_code is null then
        raise exception 'reserve_plate: every code of that day is taken' using errcode = '54000';
      end if;
      exit;
    end if;
  end loop;

  insert into public.reservation
    (id, workspace_id, location_id, listing_id, buyer_id, code, pickup_at, pickup_day,
     held_until, payment, eat)
  values
    (p_id, v_listing.workspace_id, v_listing.location_id, v_listing.id, v_user, v_code,
     p_pickup_at, v_day, v_listing.pickup_end, p_payment, v_eat);

  insert into public.reservation_line
    (reservation_id, line_no, workspace_id, location_id, listing_line_id, quantity,
     unit_price, container_price)
  values
    (p_id, 1, v_listing.workspace_id, v_listing.location_id, v_line.id, 1,
     v_line.unit_price, case when v_eat = 'llevar' then v_listing.container_price end);

  -- New in 0088: its seal, the QR on her ticket (J2).
  return jsonb_build_object('id', p_id, 'code', v_code, 'seal', servicio.reservation_seal(p_id));
end;
$$;


-- ----------------------------------------------------------------------------
-- 3. The wall's days, a value
-- ----------------------------------------------------------------------------

create table servicio.wall_rule (
  id         boolean primary key default true,
  days       smallint not null default 7,
  changed_at timestamptz not null default now(),
  constraint wall_rule_one  check (id),
  constraint wall_rule_days check (days between 1 and 90)
);

insert into servicio.wall_rule default values;

revoke all on table servicio.wall_rule from public, anon, authenticated;

comment on table servicio.wall_rule is
  'One row: how many days the neighbours'' app is used with no saved account before it asks '
  'for one (the owner''s call 2 of 2026-12-24: seven, changed here with no new version). '
  'Read by my_wall(). 0138, card wera-mx/pendientes#12.';

create function public.my_wall()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_since timestamptz;
  v_days  smallint;
begin
  if v_user is null then
    raise exception 'my_wall requires an authenticated caller' using errcode = '42501';
  end if;
  select u.created_at into v_since from auth.users u where u.id = v_user;
  if not found then
    raise exception 'my_wall: that account is gone' using errcode = '42501';
  end if;
  select r.days into v_days from servicio.wall_rule r;
  if not servicio.sin_datos(v_user) then
    return jsonb_build_object('saved', true, 'days', v_days, 'since', null, 'asks_at', null);
  end if;
  return jsonb_build_object('saved', false, 'days', v_days, 'since', v_since,
                            'asks_at', v_since + make_interval(days => v_days));
end;
$$;

comment on function public.my_wall() is
  'Her account, for the wall: {saved, days, since, asks_at}. With an account saved, since and '
  'asks_at are null and nothing is asked. days is servicio.wall_rule''s. It draws the wall and '
  'guards nothing: what an account with no data may not do is refused where it is done. '
  '0138, card wera-mx/pendientes#12.';


-- ----------------------------------------------------------------------------
-- 4. What is left of an account with no data, deleted with it
-- ----------------------------------------------------------------------------
-- `delete_my_account`'s neighbour half (`0080`, `0084`, `0085`), for an account that
-- can hold no business and no reservation. What a table keys to `auth.users` with a
-- cascade goes with the login.

create function servicio.delete_account_with_no_data(p_user uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  -- ⚠️ Asked again here, under a lock: the moment she saves it, it is hers for good.
  perform 1 from auth.users u where u.id = p_user and u.is_anonymous for update;
  if not found
     or exists (select 1 from public.workspace_member wm where wm.user_id = p_user)
     or exists (select 1 from public.reservation r where r.buyer_id = p_user) then
    return false;
  end if;
  delete from servicio.follow f where f.user_id = p_user;
  delete from servicio.kitchen_gone g where g.user_id = p_user;
  delete from servicio.loyalty_card c where c.user_id = p_user;
  delete from servicio.card_reward r where r.user_id = p_user and r.claimed_at is null;
  update servicio.card_reward r set user_id = null where r.user_id = p_user;
  update servicio.card_stamp s set user_id = null where s.user_id = p_user;
  delete from servicio.neighbour_key k where k.user_id = p_user;
  delete from servicio.neighbour_yes y where y.user_id = p_user;
  delete from servicio.code_miss m where m.user_id = p_user;
  delete from auth.users u where u.id = p_user;
  return true;
end;
$$;

revoke all on function servicio.delete_account_with_no_data(uuid) from public, anon, authenticated;

comment on function servicio.delete_account_with_no_data(uuid) is
  'Deletes one account with no data and what is only hers; the stamps and claimed prizes a '
  'kitchen counts stay, pointing to nobody (as delete_my_account). False, changing nothing, '
  'for a saved account or one with a membership or a reservation. Granted to nobody. 0138.';


-- ----------------------------------------------------------------------------
-- 5. Joining it into the account she already had
-- ----------------------------------------------------------------------------

create table servicio.join_token (
  token_hash text primary key,
  -- The account with no data; null once joined, its login gone.
  user_id    uuid references auth.users (id) on delete cascade,
  made_at    timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '90 days',
  -- The account it was joined into, and what it was told.
  used_by    uuid references auth.users (id) on delete cascade,
  answer     jsonb,
  -- Once joined, the id the other account had: a stamp on its way to it goes to her.
  was        uuid,
  constraint join_token_hash check (token_hash ~ '^[0-9a-f]{64}$'),
  constraint join_token_used_whole check ((used_by is null) = (answer is null)),
  constraint join_token_somebodys check (user_id is not null or used_by is not null)
);
create unique index join_token_one_live on servicio.join_token (user_id) where user_id is not null;
create index join_token_by_was on servicio.join_token (was) where was is not null;
create index join_token_by_used on servicio.join_token (used_by) where used_by is not null;

revoke all on table servicio.join_token from public, anon, authenticated;

comment on table servicio.join_token is
  'The one-time tokens that join an account with no data into a saved one: hashed, ninety '
  'days, one live per account; spent, it stays as long, so a lost reply can be asked again. Read by no '
  'client. 0138, card wera-mx/pendientes#12.';

-- `0107`'s body, word for word, but for whose stamp it is: her login is held first, so a
-- stamp and the joining of her account run one after the other.
create or replace function servicio.give_card_stamps(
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
  -- New in 0138.
  v_now     uuid;
begin
  if not servicio.card_switched_on() then
    return jsonb_build_object('result', 'apagada', 'given', 0, 'won', 0);
  end if;
  -- New in 0138: held until this ends. Joined a moment ago, the stamp is her saved account's.
  perform 1 from auth.users u where u.id = p_user_id for key share;
  if not found then
    select t.used_by into v_now from servicio.join_token t where t.was = p_user_id;
    p_user_id := coalesce(v_now, p_user_id);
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

create function public.make_join_token()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user    uuid := auth.uid();
  v_token   text := encode(extensions.gen_random_bytes(32), 'hex');
  v_expires timestamptz;
begin
  if v_user is null then
    raise exception 'make_join_token requires an authenticated caller' using errcode = '42501';
  end if;
  if not servicio.sin_datos(v_user) then
    raise exception 'make_join_token: only an account with no data is joined into another'
      using errcode = '22023';
  end if;
  insert into servicio.join_token as t (token_hash, user_id)
  values (encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), v_user)
  on conflict (user_id) where user_id is not null do update
     set token_hash = excluded.token_hash, made_at = now(), expires_at = excluded.expires_at
  returning t.expires_at into v_expires;
  return jsonb_build_object('token', v_token, 'expires_at', v_expires);
end;
$$;

comment on function public.make_join_token() is
  'Asked by an account with no data before she signs into the one she already had: a token '
  'that joins the first into the second (join_my_account), once, within ninety days. A new one '
  'replaces the last. 22023 for a saved account. 0138, card wera-mx/pendientes#12.';

create function servicio.join_cards(p_from uuid, p_to uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_ws       uuid;
  v_from     servicio.loyalty_card%rowtype;
  v_to       servicio.loyalty_card%rowtype;
  v_terms    servicio.card_terms%rowtype;
  v_cur      servicio.card_terms%rowtype;
  v_has      boolean;
  v_over     integer;
  v_sum      integer;
  v_last     timestamptz;
  v_started  timestamptz;
  v_kitchens integer := 0;
  v_stamps   integer := 0;
  v_won      integer := 0;
  v_prizes   integer;
begin
  for v_ws in
    select c.workspace_id from servicio.loyalty_card c where c.user_id = p_from
    union
    select s.workspace_id from servicio.card_stamp s where s.user_id = p_from
    union
    select r.workspace_id from servicio.card_reward r where r.user_id = p_from
    order by 1
  loop
    -- `give_card_stamps`' lock, the two accounts' — after the login's, there and here.
    perform pg_advisory_xact_lock(hashtextextended('card:' || v_ws::text || ':' || p_from::text, 0));
    perform pg_advisory_xact_lock(hashtextextended('card:' || v_ws::text || ':' || p_to::text, 0));

    -- Decision d: a kitchen's own people hold no card there. What is left goes with the account.
    continue when exists (select 1 from public.workspace_member wm
                           where wm.workspace_id = v_ws and wm.user_id = p_to and wm.is_active);

    v_over := 0;
    v_from := null;
    select * into v_from from servicio.loyalty_card c where c.user_id = p_from and c.workspace_id = v_ws;
    if found then
      select * into v_terms from servicio.card_terms t where t.id = v_from.terms_id;
      if coalesce(servicio.card_ends(v_from.started_at, v_from.last_stamp_at,
                                     v_terms.expiry_days, v_terms.from_first) <= now(), false) then
        -- Its days ran out and the nightly job has not come: erased and counted as it would.
        perform servicio.count_erased(v_ws,
          (servicio.card_ends(v_from.started_at, v_from.last_stamp_at, v_terms.expiry_days, v_terms.from_first)
             at time zone servicio.kitchen_zone(v_ws))::date);
        delete from servicio.loyalty_card c where c.user_id = p_from and c.workspace_id = v_ws;
        v_from := null;
      elsif servicio.card_kept_until(v_ws) <= now() then
        -- A card the kitchen closed over thirty days ago (G12).
        delete from servicio.loyalty_card c where c.user_id = p_from and c.workspace_id = v_ws;
        v_from := null;
      end if;
    end if;

    if v_from.user_id is not null then
      v_to := null;
      select * into v_to from servicio.loyalty_card c where c.user_id = p_to and c.workspace_id = v_ws;
      v_has := found;
      if v_has then
        select * into v_terms from servicio.card_terms t where t.id = v_to.terms_id;
        if coalesce(servicio.card_ends(v_to.started_at, v_to.last_stamp_at,
                                       v_terms.expiry_days, v_terms.from_first) <= now(), false) then
          perform servicio.count_erased(v_ws,
            (servicio.card_ends(v_to.started_at, v_to.last_stamp_at, v_terms.expiry_days, v_terms.from_first)
               at time zone servicio.kitchen_zone(v_ws))::date);
          delete from servicio.loyalty_card c where c.user_id = p_to and c.workspace_id = v_ws;
          v_has := false;
          select * into v_terms from servicio.card_terms t where t.id = v_from.terms_id;
        end if;
      end if;

      -- Decision c: of the stamps on this card, those over a day's limit once the two are one.
      select coalesce(sum(least(m.n, greatest(
               case when v_terms.per_day is null then 0 else greatest(0, m.n + h.n - v_terms.per_day) end,
               case when m.scanned and h.scanned then 1 else 0 end))), 0)::integer
        into v_over
        from (select x.day, count(*)::integer as n, bool_or(x.via = 'codigo_cocina') as scanned
                from (select s.day, s.via from servicio.card_stamp s
                       where s.user_id = p_from and s.workspace_id = v_ws
                       order by s.given_at desc, s.seq desc
                       limit v_from.stamps) x
               group by x.day) m
        join lateral (select count(*)::integer as n, bool_or(s.via = 'codigo_cocina') as scanned
                        from servicio.card_stamp s
                       where s.user_id = p_to and s.workspace_id = v_ws and s.day = m.day) h on h.n > 0;

      delete from servicio.loyalty_card c where c.user_id in (p_from, p_to) and c.workspace_id = v_ws;
      v_sum := greatest(v_from.stamps - v_over, 0);
      v_stamps := v_stamps + v_sum;
      v_sum := v_sum + case when v_has then v_to.stamps else 0 end;
      v_last := case when v_has then greatest(v_from.last_stamp_at, v_to.last_stamp_at) else v_from.last_stamp_at end;
      v_started := case when v_has then v_to.started_at else v_from.started_at end;

      -- Decision b: full, a prize; the rest starts a card on today's terms while the card is open.
      while v_sum >= v_terms.stamps loop
        insert into servicio.card_reward (workspace_id, user_id, terms_id, reward, won_at)
        values (v_ws, p_to, v_terms.id, v_terms.reward, now());
        v_won := v_won + 1;
        v_sum := v_sum - v_terms.stamps;
        v_started := v_last;
        select * into v_cur from servicio.card_terms t
         where t.workspace_id = v_ws and t.replaced_at is null and t.closed_at is null;
        if found then
          v_terms := v_cur;
        end if;
      end loop;
      if v_sum > 0 then
        insert into servicio.loyalty_card (user_id, workspace_id, terms_id, stamps, started_at, last_stamp_at)
        values (p_to, v_ws, v_terms.id, v_sum, v_started, v_last);
      end if;
    end if;

    -- Her stamps' history, but a second scan of one day: that one points to nobody.
    update servicio.card_stamp s set user_id = null
     where s.user_id = p_from and s.workspace_id = v_ws and s.via = 'codigo_cocina'
       and exists (select 1 from servicio.card_stamp h
                    where h.user_id = p_to and h.workspace_id = v_ws and h.day = s.day
                      and h.via = 'codigo_cocina');
    update servicio.card_stamp s set user_id = p_to where s.user_id = p_from and s.workspace_id = v_ws;
    update servicio.card_reward r set user_id = p_to where r.user_id = p_from and r.workspace_id = v_ws;
    v_kitchens := v_kitchens + 1;
  end loop;

  select count(*)::integer into v_prizes from servicio.card_reward r
   where r.user_id = p_to and r.claimed_at is null;
  return jsonb_build_object('kitchens', v_kitchens, 'stamps', v_stamps, 'won', v_won, 'prizes', v_prizes);
end;
$$;

revoke all on function servicio.join_cards(uuid, uuid) from public, anon, authenticated;

comment on function servicio.join_cards(uuid, uuid) is
  'Per kitchen, the stamps, prizes and history of an account with no data put on a saved '
  'one''s: summed on her card''s rules, a day''s limit held across the two, full a prize and '
  'the rest carried. {kitchens, stamps, won, prizes}. Granted to nobody. 0138.';

create function public.join_my_account(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user    uuid := auth.uid();
  v_hash    text;
  v_token   servicio.join_token%rowtype;
  v_from    uuid;
  v_cards   jsonb;
  v_follows integer;
  v_answer  jsonb;
begin
  if v_user is null then
    raise exception 'join_my_account requires an authenticated caller' using errcode = '42501';
  end if;
  if servicio.sin_datos(v_user) then
    raise exception 'join_my_account: she signs into her saved account first' using errcode = 'TD033';
  end if;

  v_hash := encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  select * into v_token from servicio.join_token t where t.token_hash = v_hash for update;
  if v_token.used_by = v_user then
    return v_token.answer;
  end if;
  if v_token.token_hash is null or v_token.used_by is not null or v_token.expires_at <= now() then
    return jsonb_build_object('result', 'no_valido');
  end if;
  v_from := v_token.user_id;

  -- ⚠️ The login is held first: if she saved it meanwhile it is an account of its own (this
  -- same one, or another), and nothing is taken from it.
  perform 1 from auth.users u where u.id = v_from and u.is_anonymous for update;
  if not found then
    delete from servicio.join_token t where t.token_hash = v_hash;
    return jsonb_build_object('result', 'ya_guardada');
  end if;

  -- Decision e, and before the cards: a code read from now on finds her saved account.
  update servicio.neighbour_key k set user_id = v_user where k.user_id = v_from;
  v_cards := servicio.join_cards(v_from, v_user);

  insert into servicio.follow as f (user_id, workspace_id, following, bell, since, changed_at)
  select v_user, o.workspace_id, o.following, o.bell, o.since, o.changed_at
    from servicio.follow o where o.user_id = v_from
  on conflict (user_id, workspace_id) do update
     set following = f.following or excluded.following,
         bell = f.bell or excluded.bell,
         since = least(f.since, excluded.since),
         changed_at = greatest(f.changed_at, excluded.changed_at);
  get diagnostics v_follows = row_count;
  insert into servicio.kitchen_gone (user_id, workspace_id, name, gone_at)
  select v_user, g.workspace_id, g.name, g.gone_at from servicio.kitchen_gone g where g.user_id = v_from
  on conflict (user_id, workspace_id) do nothing;

  v_answer := jsonb_build_object('result', 'juntada', 'follows', v_follows) || v_cards;
  -- Spent before its login goes: the row stays, with what she was told.
  update servicio.join_token t set user_id = null, used_by = v_user, answer = v_answer, was = v_from
   where t.token_hash = v_hash;
  if not servicio.delete_account_with_no_data(v_from) then
    raise exception 'join_my_account: the account with no data holds more than it may' using errcode = '55000';
  end if;
  return v_answer;
end;
$$;

comment on function public.join_my_account(text) is
  'Asked by her saved account with the token make_join_token gave the one with no data: its '
  'stamps, prizes, follows and phone''s secret become hers and it is deleted, in one '
  'transaction. {result: juntada, kitchens, stamps, won, prizes, follows}; no_valido for a '
  'token unknown, spent by another or over ninety days old; ya_guardada when that account was '
  'saved meanwhile, which stays as it is. Asked again it repeats its answer. TD033 when the '
  'caller has no data either. 0138, card wera-mx/pendientes#12.';


-- ----------------------------------------------------------------------------
-- 6. Ninety days unused
-- ----------------------------------------------------------------------------

create function servicio.forget_accounts_with_no_data(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old  uuid;
  v_n    integer := 0;
  v_line timestamptz := p_now - interval '90 days';
begin
  delete from servicio.join_token t where t.expires_at <= p_now;

  for v_old in
    select u.id
      from auth.users u
     where u.is_anonymous
       and greatest(u.created_at, u.last_sign_in_at) <= v_line
       and not exists (select 1 from auth.sessions s
                        where s.user_id = u.id
                          and greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'UTC') > v_line)
       and not exists (select 1 from servicio.push_token t where t.user_id = u.id and t.seen_at > v_line)
       and not exists (select 1 from servicio.card_stamp s where s.user_id = u.id and s.given_at > v_line)
     order by u.created_at
     limit 5000
  loop
    -- One that cannot go never holds back the rest.
    begin
      if servicio.delete_account_with_no_data(v_old) then
        v_n := v_n + 1;
      end if;
    exception when others then
      raise warning 'forget_accounts_with_no_data: one stayed (%: %)', sqlstate, sqlerrm;
    end;
  end loop;
  return v_n;
end;
$$;

revoke all on function servicio.forget_accounts_with_no_data(timestamptz) from public, anon, authenticated;

comment on function servicio.forget_accounts_with_no_data(timestamptz) is
  'Run every night by pg_cron (forget-accounts-with-no-data): deletes the accounts with no '
  'data unused for 90 days (the owner''s call 6 of 2026-12-24) — no session, phone or stamp '
  'since — at most 5000 a night, and the join tokens past their ninety days. A saved account '
  'is never one. Granted to nobody. Returns how many accounts. 0138.';

-- 09:29 UTC is 03:29 in Mexico City, after the other nightly jobs.
select cron.schedule('forget-accounts-with-no-data', '29 9 * * *',
                     'select servicio.forget_accounts_with_no_data()');


-- ----------------------------------------------------------------------------
-- 7. Discord's line: a saved account, not *Empezar*
-- ----------------------------------------------------------------------------
-- `0076`'s words. The count is of saved accounts; the line also goes when one with no
-- data is saved, which is the moment it becomes an account anybody can come back to.

create or replace function servicio.aviso_cuenta_nueva()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_via   text;
  v_total bigint;
begin
  if new.is_anonymous then
    return null;
  end if;
  v_via := case new.raw_app_meta_data ->> 'provider'
             when 'email'  then 'con correo'
             when 'google' then 'con Google'
             when 'apple'  then 'con Apple'
             else null
           end;
  select count(*) into v_total from auth.users u where not u.is_anonymous;

  perform servicio.avisar_a_wera(format(
    '👤 Nueva cuenta%s. Ya son %s cuentas.',
    case when v_via is null then '' else ' (' || v_via || ')' end,
    v_total));
  return null;
exception when others then
  raise warning 'servicio.aviso_cuenta_nueva: % (%)', sqlerrm, sqlstate;
  return null;
end;
$$;

create trigger wera_avisa_cuenta_guardada
  after update of is_anonymous on auth.users
  for each row
  when (old.is_anonymous and not new.is_anonymous)
  execute function servicio.aviso_cuenta_nueva();


-- ----------------------------------------------------------------------------
-- 8. The doors
-- ----------------------------------------------------------------------------

revoke all on function public.my_wall()             from public, anon;
revoke all on function public.make_join_token()     from public, anon;
revoke all on function public.join_my_account(text) from public, anon;

grant execute on function public.my_wall()             to authenticated;
grant execute on function public.make_join_token()     to authenticated;
grant execute on function public.join_my_account(text) to authenticated;
