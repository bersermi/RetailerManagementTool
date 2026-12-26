-- ============================================================================
-- 0110 — `reserve_plate` reads the login it writes on a reservation
-- ============================================================================
-- Card wera-mx/pendientes#117, approved by the owner on 2026-12-26.
-- Before anything else, as the trigger on `workspace_member` has read it since `0053`.
--
-- The field rule: the same signature, answers and grants; one refusal more, `42501`,
-- the code this door already answers to a call with nobody behind it. No phone changes.
-- ⚠️ The next file that rewrites `reserve_plate` starts from this body.
-- ============================================================================

-- `0088`'s body, word for word, but for the one read.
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
