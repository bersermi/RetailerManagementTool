-- ============================================================================
-- 0139 — the counter's computer, opened with a number
-- ============================================================================
-- Cards wera-mx/pendientes#50 and #52, drawn and approved by the owner on 2026-12-26. A shop's computer
-- sells with nobody's account: it shows six digits, an Encargado or the Dueño types them on her
-- phone, and from then on it sells, buys and writes off as an Empleado, until one of them closes it.
--
-- HOW: the computer signs in with no data (`0138`), so to every policy it is a signed-in person,
-- and opening it gives that login one Empleado's membership at one store. ⚠️ SO NO POLICY AND NO
-- `record_…` CHANGES: what an Empleado may do is what it may do, and it reads only what was
-- recorded on it (`0122`). ⚠️ NONE CAN EXIST UNTIL THE PROJECT ALLOWS ANONYMOUS SIGN-INS.
--
-- THE DECISIONS THIS FILE TAKES ITSELF:
--   a. ONE OPENING IS ONE LOGIN. Closed, a login never opens again: the computer takes a new one.
--      What was sold on it is therefore for ever under whoever opened it that time, and never under
--      the next person who does.
--   b. ITS NAME IN THE SHOP IS *Ana (computadora)*: a build already in a phone lists it among the
--      people, and the month's file says it beside each sale. It has to read well in both.
--   c. THE NUMBER LASTS TEN MINUTES, IS SPENT ONCE, AND IS KEPT AS IT IS: it opens nothing by
--      itself, and only the computer that shows it gains anything. Twenty wrong ones in ten minutes
--      refuse whoever types them for the rest (`TD028`, `0085`'s count).
--   d. A KITCHEN'S OPENS THE SAME WAY, by its owner, as a helper: it hands over and publishes.
--      Closing it ends a membership, so the kitchen's sealing secret is renewed (`0088`).
--   e. IT NEVER HAS ANOTHER ROLE, whoever asks: the shop's owner may change a role in every build.
--   f. WHOEVER OPENED IT MAY LEAVE THE SHOP AND IT STAYS OPEN: the Dueño sees it and closes it.
--   g. NO NIGHTLY CLEANING EVER TAKES ONE THAT A BUSINESS OPENED, open or closed, however long it
--      has been off: what it sold is signed by its login, and one turned off for months still
--      holds what it could not send (section 5).
--
-- The field rule: nothing renamed or removed. A saved account sees no change.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. The computers
-- ----------------------------------------------------------------------------

create table servicio.counter (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  number       text,
  expires_at   timestamptz,
  workspace_id uuid references public.workspace (id) on delete cascade,
  opened_by    uuid references auth.users (id) on delete set null,
  opened_at    timestamptz,

  constraint counter_number_digits check (number ~ '^[0-9]{6}$'),
  constraint counter_waits_or_open check (
    (number is not null and expires_at is not null and workspace_id is null and opened_at is null)
    or (number is null and expires_at is null and workspace_id is not null and opened_at is not null))
);
create index counter_by_workspace on servicio.counter (workspace_id) where workspace_id is not null;
create index counter_by_number on servicio.counter (number) where number is not null;
create index counter_by_opener on servicio.counter (opened_by) where opened_by is not null;

revoke all on table servicio.counter from public, anon, authenticated;

comment on table servicio.counter is
  'One row per counter computer: waiting, with the number on its screen, or opened at a shop. '
  'Whether it is still open is its membership''s is_active, so removing it in any way closes it. '
  'Read by no client. 0139, card wera-mx/pendientes#50.';


-- ----------------------------------------------------------------------------
-- 2. The membership of an account with no data, for this one case
-- ----------------------------------------------------------------------------

-- `0138`'s body, word for word, but for the exception.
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
  -- written by its owner. New in 0139: but a computer `open_counter` has just opened there.
  if servicio.sin_datos(new.user_id)
     and not exists (select 1 from servicio.counter c
                      where c.user_id = new.user_id and c.workspace_id = new.workspace_id) then
    raise exception 'an account with no data belongs to no business: it is saved first'
      using errcode = 'TD033';
  end if;
  return new;
end;
$$;

create function servicio.counter_stays_staff()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from servicio.counter c
              where c.user_id = new.user_id and c.workspace_id = new.workspace_id) then
    raise exception 'a counter''s computer is never more than an Empleado' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function servicio.counter_stays_staff() from public, anon, authenticated;

create trigger counter_stays_staff
  before insert or update of role on public.workspace_member
  for each row when (new.role <> 'staff')
  execute function servicio.counter_stays_staff();


-- ----------------------------------------------------------------------------
-- 3. The computer's two doors
-- ----------------------------------------------------------------------------

create function public.my_counter()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user    uuid := auth.uid();
  v_counter servicio.counter%rowtype;
begin
  if v_user is null then
    raise exception 'my_counter requires an authenticated caller' using errcode = '42501';
  end if;
  select * into v_counter from servicio.counter c where c.user_id = v_user;
  if not found then
    return jsonb_build_object('state', 'ninguna');
  end if;
  if v_counter.expires_at <= now() then
    return jsonb_build_object('state', 'ninguna');
  end if;
  if v_counter.number is not null then
    return jsonb_build_object('state', 'espera', 'number', v_counter.number, 'expires_at', v_counter.expires_at);
  end if;
  if not exists (select 1 from public.workspace_member wm
                  where wm.user_id = v_user and wm.workspace_id = v_counter.workspace_id and wm.is_active) then
    return jsonb_build_object('state', 'cerrada');
  end if;
  return jsonb_build_object('state', 'abierta', 'opened_at', v_counter.opened_at,
    'opened_by', (select wm.display_name from public.workspace_member wm
                   where wm.user_id = v_counter.opened_by and wm.workspace_id = v_counter.workspace_id));
end;
$$;

comment on function public.my_counter() is
  'Asked by a counter''s computer: {state: ninguna | espera, number, expires_at | abierta, '
  'opened_by, opened_at | cerrada}. A closed one is closed for good: the computer signs in '
  'again. 0139, card wera-mx/pendientes#50.';

create function public.ask_counter_number()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_number text;
  v_tries  integer := 0;
begin
  if v_user is null then
    raise exception 'ask_counter_number requires an authenticated caller' using errcode = '42501';
  end if;
  if not servicio.sin_datos(v_user) or not exists (select 1 from auth.users u where u.id = v_user) then
    raise exception 'ask_counter_number: a computer with an account of its own needs no number' using errcode = '22023';
  end if;

  -- One at a time, or two computers could be shown the same number.
  perform pg_advisory_xact_lock(hashtextextended('servicio.counter.number', 0));

  if exists (select 1 from servicio.counter c
              where c.user_id = v_user and (c.number is null or c.expires_at > now())) then
    return public.my_counter();
  end if;

  loop
    -- Three random bytes over a million: some numbers come up one time in sixteen more often than
    -- others, which helps nobody guess one that lasts ten minutes.
    v_number := lpad((('x' || encode(extensions.gen_random_bytes(3), 'hex'))::bit(24)::integer % 1000000)::text, 6, '0');
    exit when not exists (select 1 from servicio.counter c where c.number = v_number and c.expires_at > now());
    v_tries := v_tries + 1;
    if v_tries >= 100 then
      raise exception 'ask_counter_number: no number is free' using errcode = '54000';
    end if;
  end loop;

  insert into servicio.counter as c (user_id, number, expires_at)
  values (v_user, v_number, now() + interval '10 minutes')
  on conflict (user_id) do update set number = excluded.number, expires_at = excluded.expires_at;
  return public.my_counter();
end;
$$;

comment on function public.ask_counter_number() is
  'The six digits a counter''s computer shows, good for ten minutes; asked again before that, the '
  'same ones. Answers what my_counter does. 22023 for a saved account. 0139, card '
  'wera-mx/pendientes#50.';


-- ----------------------------------------------------------------------------
-- 4. The three for an Encargado or the Dueño
-- ----------------------------------------------------------------------------

create function public.open_counter(p_location_id uuid, p_number text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user      uuid := auth.uid();
  v_workspace uuid;
  v_name      text;
  v_counter   uuid;
  v_member    uuid;
begin
  if v_user is null then
    raise exception 'open_counter requires an authenticated caller' using errcode = '42501';
  end if;
  perform servicio.refuse_read_only();

  select l.workspace_id into v_workspace
    from public.location l
    join public.workspace w on w.id = l.workspace_id and w.is_active
   where l.id = p_location_id and l.id in (select public.my_locations());
  if v_workspace is null or not public.has_role(v_workspace, 'manager') then
    raise exception 'open_counter: only a manager or the owner of that business opens a computer in it'
      using errcode = '42501';
  end if;

  perform servicio.code_tries_left(v_user);
  select c.user_id into v_counter
    from servicio.counter c
   where c.number = servicio.code_digits(p_number) and c.expires_at > now()
     for update;
  if v_counter is null then
    insert into servicio.code_miss (user_id) values (v_user);
    return jsonb_build_object('result', 'no_valido');
  end if;

  select wm.display_name into v_name
    from public.workspace_member wm where wm.workspace_id = v_workspace and wm.user_id = v_user;

  -- ⚠️ The computer's row first: it is what lets the membership in (section 2).
  update servicio.counter c
     set number = null, expires_at = null, workspace_id = v_workspace, opened_by = v_user, opened_at = now()
   where c.user_id = v_counter;
  insert into public.workspace_member (workspace_id, user_id, role, display_name)
  values (v_workspace, v_counter, 'staff', coalesce(v_name || ' (computadora)', 'Computadora'))
  returning id into v_member;
  insert into public.member_location (member_id, location_id, workspace_id)
  values (v_member, p_location_id, v_workspace);
  return jsonb_build_object('result', 'abierta');
end;
$$;

comment on function public.open_counter(uuid, text) is
  'Opens the computer showing that number, at that store, as an Empleado named after whoever opens '
  'it. {result: abierta | no_valido}: unknown, spent or over ten minutes old. 42501 for anybody '
  'under Encargado there, TD028 after twenty wrong ones in ten minutes. 0139, card '
  'wera-mx/pendientes#50.';

create function public.counters_of(p_workspace_id uuid)
returns table (id uuid, opened_by text, opened_at timestamptz, last_used_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_role(p_workspace_id, 'manager') then
    raise exception 'counters_of: only a manager or the owner of that shop sees its computers' using errcode = '42501';
  end if;
  return query
    select c.user_id, o.display_name, c.opened_at,
           greatest(
             (select max(s.occurred_at) from public.sale s
               where s.created_by = c.user_id and s.workspace_id = c.workspace_id and s.reversal_of is null),
             (select max(r.handed_over_at) from public.reservation r
               where r.handed_over_by = c.user_id and r.workspace_id = c.workspace_id),
             (select max(k.taken_at) from servicio.kitchen_order k
               where k.by_user = c.user_id and k.workspace_id = c.workspace_id),
             (select max(p.taken_at) from servicio.kitchen_payment p
               where p.by_user = c.user_id and p.workspace_id = c.workspace_id))
      from servicio.counter c
      join public.workspace_member wm
        on wm.user_id = c.user_id and wm.workspace_id = c.workspace_id and wm.is_active
      left join public.workspace_member o on o.user_id = c.opened_by and o.workspace_id = c.workspace_id
     where c.workspace_id = p_workspace_id
     order by c.opened_at, c.user_id;
end;
$$;

comment on function public.counters_of(uuid) is
  'The computers open at a shop, for an Encargado or the Dueño: who opened each, when, and its last '
  'sale, handover, order or payment. id is its login''s, the user_id of its row in workspace_member: how a list of people leaves '
  'it out. 42501 for anybody else. 0139, card wera-mx/pendientes#50.';

create function public.close_counter(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workspace uuid;
begin
  select c.workspace_id into v_workspace from servicio.counter c where c.user_id = p_id;
  if v_workspace is null or not public.has_role(v_workspace, 'manager') then
    raise exception 'close_counter: only a manager or the owner of that shop closes its computers'
      using errcode = '42501';
  end if;
  update public.workspace_member wm set is_active = false
   where wm.workspace_id = v_workspace and wm.user_id = p_id and wm.is_active;
end;
$$;

comment on function public.close_counter(uuid) is
  'Closes a computer of the shop at once, and for good; closed already, it changes nothing. What it '
  'recorded stays. 42501 for anybody under Encargado there. 0139, card wera-mx/pendientes#50.';


-- ----------------------------------------------------------------------------
-- 5. A computer a business opened is nobody's account, and is never cleaned away
-- ----------------------------------------------------------------------------

-- `0120` left this to whoever made the first device: it is no one of the team, and what is done on
-- it with nobody entered is signed with the account alone.
create or replace function servicio.is_device(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from servicio.counter c where c.user_id = p_user and c.workspace_id is not null)
$$;

comment on function servicio.is_device(uuid) is
  'Whether an account is a counter''s computer, open or closed, and not a person''s. Granted to '
  'nobody. 0120, answered since 0139.';

-- `0138`'s body, word for word, but for the first of the three. ⚠️ ITS MEMBERSHIP IS NOT ENOUGH TO
-- KEEP IT: the owner's hand may delete that row, and what the computer sold would lose its author.
create or replace function servicio.delete_account_with_no_data(p_user uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  -- ⚠️ Asked again here, under a lock: the moment she saves it, it is hers for good.
  perform 1 from auth.users u where u.id = p_user and u.is_anonymous for update;
  if not found
     or servicio.is_device(p_user)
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

-- `0138`'s body, word for word, but for one line: kept ones are not counted in a night's 5000, or
-- in time they would be all of it.
create or replace function servicio.forget_accounts_with_no_data(p_now timestamptz default now())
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
       and not servicio.is_device(u.id)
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


-- ⚠️ NOR DOES ANYBODY DELETE IT, whoever stands at the counter included: `delete_my_account` answers for
-- it as for any login. Held on the login itself, so no door has to remember it. The business
-- deleted, its row in `servicio.counter` went first and nothing is held.
create function servicio.counter_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if servicio.is_device(old.id) then
    raise exception 'a counter''s computer is closed from a phone, never deleted' using errcode = '42501';
  end if;
  return old;
end;
$$;

revoke all on function servicio.counter_is_kept() from public, anon, authenticated;

create trigger counter_is_kept
  before delete on auth.users
  for each row when (old.is_anonymous)
  execute function servicio.counter_is_kept();


-- ----------------------------------------------------------------------------
-- 6. The doors
-- ----------------------------------------------------------------------------

revoke all on function public.my_counter()             from public, anon;
revoke all on function public.ask_counter_number()     from public, anon;
revoke all on function public.open_counter(uuid, text) from public, anon;
revoke all on function public.counters_of(uuid)        from public, anon;
revoke all on function public.close_counter(uuid)      from public, anon;

grant execute on function public.my_counter()             to authenticated;
grant execute on function public.ask_counter_number()     to authenticated;
grant execute on function public.open_counter(uuid, text) to authenticated;
grant execute on function public.counters_of(uuid)        to authenticated;
grant execute on function public.close_counter(uuid)      to authenticated;
