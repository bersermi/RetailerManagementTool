-- ============================================================================
-- 0124 — the till
-- ============================================================================
-- `E3-8` of delivery 3 (team and till) of Wera Cocina: opened with its float, money in and out
-- with a reason, counts, and more than one till.
--
-- ⚠️ BORN OFF, and with its own switch: `caja`. Off, no till is opened, nobody is asked for one
-- and nothing here is said to anybody.
--
-- WHAT IS HERE:
--   1. `servicio.till`: one opening of one till, by its name, at one place.
--      `servicio.till_movement`: money put in or taken out, and why.
--      `servicio.till_count`: what somebody counted: a count along the day, or the closing one.
--      None is edited nor deleted: a mistake is another movement.
--   2. Which till a payment in cash went to: the one the device says, else the only one open
--      there at that moment, else none. ⚠️ A SALE WITH NO TILL IS NEVER REFUSED.
--   3. `servicio.till_expected(…)`: ⚠️ WHAT SHOULD BE THERE IS COUNTED FROM THE MOVEMENTS EACH
--      TIME IT IS ASKED, AND WRITTEN NOWHERE. A payment that arrives late, from a phone with no
--      signal, moves it, and `late` says by how much.
--   4. `open_till`, `move_till`, `count_till`, `my_tills`.
--   5. `caja` among what a kitchen chooses to use (`0081`), offered while the switch is on.
--
-- ⚠️ A BLIND COUNT IS HELD HERE, NOT BY THE SCREEN: what should be there, the difference and
-- the cash charged are in no answer to who may not see it (`ver_esperado`: whoever runs the
-- kitchen). `my_tills` says `blind: true` and leaves them out, and `count_till` answers the
-- same to her whatever she counted. The payments of each order she can see are still hers to
-- add up: she charged them.
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): `pay_order`, `refund_payment` and
-- `hand_over_reservation` gain `p_till`, at the end and optional.
-- ============================================================================

insert into servicio.feature_switch (name, is_on) values ('caja', false);


-- ----------------------------------------------------------------------------
-- 1. The three tables
-- ----------------------------------------------------------------------------
create table servicio.till (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  location_id  uuid not null,
  name         text not null,
  float        numeric(12,2) not null,
  opened_at    timestamptz not null,
  created_at   timestamptz not null default now(),
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,

  primary key (workspace_id, id),
  constraint till_name check (char_length(name) between 1 and 30),
  constraint till_float check (float >= 0)
);
create index till_opened on servicio.till (workspace_id, location_id, opened_at);

create table servicio.till_movement (
  workspace_id uuid not null,
  id           uuid not null,
  till_id      uuid not null,
  kind         text not null,
  amount       numeric(12,2) not null,
  reason       text not null,
  moved_at     timestamptz not null,
  created_at   timestamptz not null default now(),
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,

  primary key (workspace_id, id),
  foreign key (workspace_id, till_id) references servicio.till (workspace_id, id) on delete cascade,
  constraint till_movement_kind check (kind in ('entrada', 'retiro')),
  constraint till_movement_amount check (amount > 0),
  constraint till_movement_reason check (char_length(reason) between 1 and 200)
);
create index till_movement_till on servicio.till_movement (workspace_id, till_id);

create table servicio.till_count (
  workspace_id uuid not null,
  id           uuid not null,
  till_id      uuid not null,
  closes       boolean not null,
  counted      numeric(12,2) not null,
  note         text,
  counted_at   timestamptz not null,
  created_at   timestamptz not null default now(),
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,

  primary key (workspace_id, id),
  foreign key (workspace_id, till_id) references servicio.till (workspace_id, id) on delete cascade,
  constraint till_count_counted check (counted >= 0),
  constraint till_count_note check (char_length(note) between 1 and 200)
);
create index till_count_till on servicio.till_count (workspace_id, till_id);
-- A till is closed once.
create unique index till_count_closes on servicio.till_count (workspace_id, till_id) where closes;

comment on table servicio.till is
  'One opening of one till, with its float. Closed when a till_count closes it. Never edited nor deleted. 0124.';
comment on table servicio.till_movement is
  'Money put in a till or taken out of it, and why. Never edited nor deleted: a mistake is another movement. 0124.';
comment on table servicio.till_count is
  'What somebody counted in a till. What should have been there is counted from the movements each time it is '
  'asked (servicio.till_expected), and is not here. Never edited nor deleted. 0124.';
revoke all on servicio.till, servicio.till_movement, servicio.till_count from public, anon, authenticated;

-- Never edited nor deleted; who signed it is completed when her turn arrives (`0120`).
create function servicio.till_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if not exists (select 1 from public.workspace w where w.id = old.workspace_id) then
      return old;
    end if;
  elsif new.by_person is not null and new.by_person is distinct from old.by_person
        and to_jsonb(new) - 'by_person' = to_jsonb(old) - 'by_person' then
    return new;
  end if;
  raise exception 'what is written of a till stays: a mistake is another movement' using errcode = '42501';
end;
$$;
comment on function servicio.till_is_kept() is 'Nothing of a till is edited nor deleted. Granted to nobody. 0124.';
revoke all on function servicio.till_is_kept() from public, anon, authenticated;

create trigger till_kept before update or delete on servicio.till for each row execute function servicio.till_is_kept();
create trigger till_movement_kept before update or delete on servicio.till_movement for each row execute function servicio.till_is_kept();
create trigger till_count_kept before update or delete on servicio.till_count for each row execute function servicio.till_is_kept();
create trigger till_signed before insert on servicio.till for each row execute function servicio.sign_row();
create trigger till_movement_signed before insert on servicio.till_movement for each row execute function servicio.sign_row();
create trigger till_count_signed before insert on servicio.till_count for each row execute function servicio.sign_row();

-- `0120`'s, with the three of the till.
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
         ('till', 'by', 'by_user'), ('till_movement', 'by', 'by_user'), ('till_count', 'by', 'by_user')
$$;


-- ----------------------------------------------------------------------------
-- 2. Which till a payment in cash went to
-- ----------------------------------------------------------------------------
-- Not a reference: a till opened with no signal may arrive after what it charged.
alter table servicio.kitchen_payment add column till_id uuid;
create index kitchen_payment_till on servicio.kitchen_payment (workspace_id, till_id) where till_id is not null;

create function servicio.till_of_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_said  uuid := nullif(current_setting('wera.till', true), '')::uuid;
  v_place uuid;
begin
  new.till_id := null;
  if new.method <> 'efectivo' then
    return new;
  end if;
  v_place := coalesce((select o.location_id from servicio.kitchen_order o where o.workspace_id = new.workspace_id and o.id = new.order_id),
                      (select r.location_id from public.reservation r where r.workspace_id = new.workspace_id and r.id = new.reservation_id));
  -- One of another place is not where it went, and is no reason to lose the sale.
  if v_said is not null and not exists (select 1 from servicio.till t
      where t.workspace_id = new.workspace_id and t.id = v_said and t.location_id is distinct from v_place) then
    new.till_id := v_said;
    return new;
  end if;
  select case when count(*) = 1 then min(t.id::text)::uuid end into new.till_id
    from servicio.till t
    left join servicio.till_count c on c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes
   where t.workspace_id = new.workspace_id and t.location_id = v_place and t.opened_at <= new.taken_at
     and (c.id is null or c.counted_at >= new.taken_at);
  return new;
end;
$$;
comment on function servicio.till_of_payment() is
  'The till a payment in cash went to: the one said, else the only one open there then, else none. Granted to nobody. 0124.';
revoke all on function servicio.till_of_payment() from public, anon, authenticated;
create trigger kitchen_payment_in_a_till before insert on servicio.kitchen_payment for each row execute function servicio.till_of_payment();

-- ⚠️ THE THREE THAT MOVE CASH, as `0120` and `0121` left them, with the till they went to.
drop function public.pay_order(uuid, uuid, jsonb, timestamptz, uuid);
create function public.pay_order(p_workspace_id uuid, p_order_id uuid, p_payments jsonb, p_at timestamptz default null, p_turn uuid default null, p_till uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new    text[];
  v_mark   boolean := false;
  v_answer jsonb;
begin
  perform servicio.sign_as(p_turn);
  perform set_config('wera.till', coalesce(p_till::text, ''), true);
  if jsonb_typeof(p_payments) = 'array' then
    select array_agg(lower(e ->> 'id')) into v_new from jsonb_array_elements(p_payments) e
     where jsonb_typeof(e) = 'object' and not exists (select 1 from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.id::text = lower(e ->> 'id'));
  end if;
  if v_new is not null then
    -- Who delivers charges what is delivered.
    v_mark := servicio.sale_to_mark(p_workspace_id, p_turn, 'cobrar', p_at is not null,
      exists (select 1 from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = p_order_id and o.eat = 'domicilio'));
  end if;
  v_answer := servicio.pay_order(p_workspace_id, p_order_id, p_payments, p_at);
  if v_mark then
    insert into servicio.against_post (workspace_id, what, target_id, order_id, by_user, by_turn, happened_at)
    select y.workspace_id, 'pago', y.id, y.order_id, auth.uid(), p_turn, y.taken_at
      from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.id::text = any (v_new)
    on conflict do nothing;
  end if;
  return v_answer;
end;
$$;
comment on function public.pay_order(uuid, uuid, jsonb, timestamptz, uuid, uuid) is
  'As 0121 left it, and p_till is the till the cash went to or came out of; none, the only one open there then. '
  'What it answers and refuses is on servicio.pay_order. 0124.';
revoke all on function public.pay_order(uuid, uuid, jsonb, timestamptz, uuid, uuid) from public, anon;
grant execute on function public.pay_order(uuid, uuid, jsonb, timestamptz, uuid, uuid) to authenticated;

drop function public.refund_payment(uuid, uuid, jsonb, uuid);
create function public.refund_payment(p_workspace_id uuid, p_payment_id uuid, p_refund jsonb, p_turn uuid default null, p_till uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  perform set_config('wera.till', coalesce(p_till::text, ''), true);
  if not exists (select 1 from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.id::text = lower(p_refund ->> 'id')) then
    perform servicio.must(p_workspace_id, p_turn, 'devolver', servicio.menu_id(p_refund -> 'id', 'a refund'),
                          coalesce(servicio.menu_money(p_refund, 'amount', 0), 0) + coalesce(servicio.menu_money(p_refund, 'tip', 0), 0));
  end if;
  return servicio.refund_payment(p_workspace_id, p_payment_id, p_refund);
end;
$$;
comment on function public.refund_payment(uuid, uuid, jsonb, uuid, uuid) is
  'As 0121 left it, and p_till is the till the cash went to or came out of; none, the only one open there then. '
  'What it answers and refuses is on servicio.refund_payment. 0124.';
revoke all on function public.refund_payment(uuid, uuid, jsonb, uuid, uuid) from public, anon;
grant execute on function public.refund_payment(uuid, uuid, jsonb, uuid, uuid) to authenticated;

drop function public.hand_over_reservation(uuid, timestamptz, uuid);
create function public.hand_over_reservation(p_id uuid, p_at timestamptz default null, p_turn uuid default null, p_till uuid default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new    uuid;
  v_answer text;
begin
  perform servicio.sign_as(p_turn);
  perform set_config('wera.till', coalesce(p_till::text, ''), true);
  -- Which kitchen's, when nobody had handed it over: held as the function below holds it.
  select r.workspace_id into v_new from public.reservation r
   where r.id = p_id and r.handed_over_at is null
     and r.workspace_id in (select public.my_workspaces())
     and r.location_id  in (select public.my_locations())
   for update;
  v_answer := servicio.hand_over_reservation(p_id, p_at);
  if v_new is not null and (p_turn is not null or servicio.kitchen_uses(v_new, 'pedidos')) then
    insert into servicio.apartado_handover (workspace_id, id, by_user) values (v_new, p_id, auth.uid())
    on conflict do nothing;
  end if;
  return v_answer;
end;
$$;
comment on function public.hand_over_reservation(uuid, timestamptz, uuid, uuid) is
  'As 0121 left it, and p_till is the till the cash went to or came out of; none, the only one open there then. '
  'What it answers and refuses is on servicio.hand_over_reservation. 0124.';
revoke all on function public.hand_over_reservation(uuid, timestamptz, uuid, uuid) from public, anon;
grant execute on function public.hand_over_reservation(uuid, timestamptz, uuid, uuid) to authenticated;



-- ----------------------------------------------------------------------------
-- 3. What should be there
-- ----------------------------------------------------------------------------
-- Every movement of cash of a till, with its sign: the one place it is said what counts.
create function servicio.till_cash(p_workspace_id uuid, p_till_id uuid)
returns table (what text, amount numeric, at timestamptz, arrived_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select 'fondo', t.float, t.opened_at, t.created_at from servicio.till t where t.workspace_id = p_workspace_id and t.id = p_till_id
  union all
  select m.kind, case m.kind when 'retiro' then - m.amount else m.amount end, m.moved_at, m.created_at
    from servicio.till_movement m where m.workspace_id = p_workspace_id and m.till_id = p_till_id
  union all
  -- The tip went into the same drawer.
  select case y.kind when 'devolucion' then 'devuelto' else 'cobrado' end,
         case y.kind when 'devolucion' then - (y.amount + y.tip) else y.amount + y.tip end, y.taken_at, y.created_at
    from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.till_id = p_till_id and y.method = 'efectivo'
$$;
create function servicio.till_expected(p_workspace_id uuid, p_till_id uuid, p_at timestamptz default null)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(c.amount), 0)::numeric(12,2) from servicio.till_cash(p_workspace_id, p_till_id) c
   where p_at is null or c.at <= p_at or c.what = 'fondo'
$$;

-- p_sees: may see what should be there. p_works: opens and counts. Neither: only which it is.
create function servicio.till_answer(p_till servicio.till, p_sees boolean, p_works boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', p_till.id, 'location_id', p_till.location_id, 'name', p_till.name, 'opened_at', p_till.opened_at,
           'closed_at', (select c.counted_at from servicio.till_count c where c.workspace_id = p_till.workspace_id and c.till_id = p_till.id and c.closes))
    || case when not (p_sees or p_works) then '{}'::jsonb else jsonb_build_object(
         'float', p_till.float::text, 'opened_by', servicio.signed(p_till.workspace_id, p_till.by_user, p_till.by_person),
         'opened_how', servicio.signed_how(p_till.workspace_id, p_till.by_user, p_till.by_turn),
         'movements', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'amount', m.amount::text, 'reason', m.reason, 'at', m.moved_at,
                                 'by', servicio.signed(m.workspace_id, m.by_user, m.by_person), 'how', servicio.signed_how(m.workspace_id, m.by_user, m.by_turn),
                                 'allowed_by', (select servicio.person_name(p) from servicio.permit a join servicio.person p on p.workspace_id = a.workspace_id and p.id = a.person_id
                                                 where a.workspace_id = m.workspace_id and a.what = 'movimiento' and a.target_id = m.id))
                               order by m.moved_at, m.created_at, m.id), '[]'::jsonb)
                         from servicio.till_movement m where m.workspace_id = p_till.workspace_id and m.till_id = p_till.id),
         'counts', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'closes', c.closes, 'counted', c.counted::text, 'note', c.note, 'at', c.counted_at,
                                 'by', servicio.signed(c.workspace_id, c.by_user, c.by_person), 'how', servicio.signed_how(c.workspace_id, c.by_user, c.by_turn))
                               || case when not p_sees then '{}'::jsonb else jsonb_build_object(
                                    'expected', e.expected::text, 'difference', (c.counted - e.expected)::text,
                                    -- What came in after the count, of before it: a phone with no signal.
                                    'late', (select coalesce(sum(k.amount), 0)::numeric(12,2) from servicio.till_cash(c.workspace_id, c.till_id) k
                                              where k.at <= c.counted_at and k.arrived_at > c.created_at)::text) end
                               order by c.counted_at, c.created_at, c.id), '[]'::jsonb)
                      from servicio.till_count c, lateral (select servicio.till_expected(c.workspace_id, c.till_id, c.counted_at) as expected) e
                     where c.workspace_id = p_till.workspace_id and c.till_id = p_till.id)) end
    || case when not p_sees then '{}'::jsonb else (
         select jsonb_build_object('expected', servicio.till_expected(p_till.workspace_id, p_till.id)::text,
                  'charged',  coalesce(sum(k.amount) filter (where k.what = 'cobrado'), 0)::numeric(12,2)::text,
                  'refunded', coalesce(- sum(k.amount) filter (where k.what = 'devuelto'), 0)::numeric(12,2)::text,
                  -- Charged to it once it was closed: it is in no count.
                  'after_closing', coalesce(sum(k.amount) filter (where k.at > (select c.counted_at from servicio.till_count c
                                     where c.workspace_id = p_till.workspace_id and c.till_id = p_till.id and c.closes)), 0)::numeric(12,2)::text)
           from servicio.till_cash(p_till.workspace_id, p_till.id) k) end
$$;

-- What she is answered of one, by what she may.
create function servicio.till_said(p_till servicio.till, p_turn uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select servicio.till_answer(p_till, servicio.may_read(p_till.workspace_id, p_turn, 'ver_esperado'),
                              servicio.power(p_till.workspace_id, p_turn, 'caja') = 'si')
$$;

-- One of hers, held.
create function servicio.till_mine(p_workspace_id uuid, p_till_id uuid)
returns servicio.till
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t servicio.till%rowtype;
begin
  if auth.uid() is null then
    raise exception 'a till requires an authenticated caller' using errcode = '42501';
  end if;
  select t.* into v_t from servicio.till t
   where t.workspace_id = p_workspace_id and t.id = p_till_id
     and t.workspace_id in (select public.my_workspaces()) and t.location_id in (select public.my_locations())
   for update;
  if not found then
    raise exception 'that till is not at one of your kitchens' using errcode = '42501';
  end if;
  return v_t;
end;
$$;

comment on function servicio.till_cash(uuid, uuid) is
  'Every movement of cash of a till with its sign: fondo, entrada, retiro, cobrado, devuelto. Granted to nobody. 0124.';
comment on function servicio.till_expected(uuid, uuid, timestamptz) is
  'What should be in a till, at a moment or now, added up each time. Granted to nobody. 0124.';
comment on function servicio.till_answer(servicio.till, boolean, boolean) is
  'What the app is told of a till, by whether she may see what should be there and whether she works it. Granted to nobody. 0124.';
comment on function servicio.till_said(servicio.till, uuid) is
  'servicio.till_answer for who signs. Granted to nobody. 0124.';
comment on function servicio.till_mine(uuid, uuid) is
  'A till at one of the caller''s kitchens, held until the end. Granted to nobody. 0124.';
revoke all on function servicio.till_cash(uuid, uuid)                            from public, anon, authenticated;
revoke all on function servicio.till_expected(uuid, uuid, timestamptz)           from public, anon, authenticated;
revoke all on function servicio.till_answer(servicio.till, boolean, boolean)     from public, anon, authenticated;
revoke all on function servicio.till_said(servicio.till, uuid)                   from public, anon, authenticated;
revoke all on function servicio.till_mine(uuid, uuid)                            from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 4. Opening, moving, counting, reading
-- ----------------------------------------------------------------------------
create function public.open_till(p_workspace_id uuid, p_till jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t   servicio.till%rowtype;
  v_old servicio.till%rowtype;
  v_at  timestamptz;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'open_till: that kitchen is not one of yours' using errcode = '42501';
  end if;
  perform servicio.sign_as(p_turn);
  perform servicio.menu_keys(p_till, 'a till', array['id', 'location_id', 'name', 'float', 'at', 'fresh']);
  v_t.workspace_id := p_workspace_id;
  v_t.id          := servicio.menu_id(p_till -> 'id', 'a till');
  v_t.location_id := servicio.menu_id(p_till -> 'location_id', 'its place');
  v_t.name        := coalesce(servicio.menu_words(p_till, 'name', 30, false), 'Caja');
  v_t.float       := servicio.menu_money(p_till, 'float', 0);
  v_at            := servicio.order_moment(p_till, 'at');
  if p_till ? 'fresh' and p_till -> 'fresh' is distinct from 'true'::jsonb then
    raise exception 'open_till: fresh is true or is not there' using errcode = '22023';
  end if;
  if v_t.float is null then
    raise exception 'open_till: what it opens with, though it be 0' using errcode = '22023';
  end if;
  if v_t.location_id not in (select public.my_locations())
     or not exists (select 1 from public.location l where l.id = v_t.location_id and l.workspace_id = p_workspace_id) then
    raise exception 'open_till: you do not work at that place' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('tills:' || v_t.location_id::text, 0));

  -- Sent again after a lost reply.
  select t.* into v_old from servicio.till t where t.workspace_id = p_workspace_id and t.id = v_t.id;
  if found then
    if (v_old.location_id, v_old.name, v_old.float) is distinct from (v_t.location_id, v_t.name, v_t.float) then
      raise exception 'open_till: another till has that id' using errcode = '22023';
    end if;
    return jsonb_build_object('opened', true, 'till', servicio.till_said(v_old, p_turn));
  end if;
  perform servicio.must(p_workspace_id, p_turn, 'caja');
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'open_till: only a kitchen has a till here' using errcode = 'TD013';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'caja'), false) then
    raise exception 'open_till: the till is not offered now' using errcode = 'TD024';
  end if;
  -- Asked now (`fresh`: sent as soon as it was tapped, with its moment, which a slow clock says
  -- earlier), one of that name already open is the one to use. One opened with no signal is kept:
  -- it may be a drawer of its own, with its money in it.
  if v_at is null or p_till ? 'fresh' then
    select t.* into v_old from servicio.till t
     where t.workspace_id = p_workspace_id and t.location_id = v_t.location_id and lower(t.name) = lower(v_t.name)
       and not exists (select 1 from servicio.till_count c where c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes)
     order by t.opened_at limit 1;
    if found then
      return jsonb_build_object('opened', false, 'why', 'abierta', 'till', servicio.till_said(v_old, p_turn));
    end if;
  end if;
  insert into servicio.till (workspace_id, id, location_id, name, float, opened_at, by_user)
  values (v_t.workspace_id, v_t.id, v_t.location_id, v_t.name, v_t.float, least(coalesce(v_at, now()), now()), auth.uid())
  returning * into v_t;
  return jsonb_build_object('opened', true, 'till', servicio.till_said(v_t, p_turn));
end;
$$;

create function public.move_till(p_workspace_id uuid, p_till_id uuid, p_movement jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t    servicio.till%rowtype := servicio.till_mine(p_workspace_id, p_till_id);
  v_m    servicio.till_movement%rowtype;
  v_old  servicio.till_movement%rowtype;
  v_at   timestamptz;
  v_shut timestamptz;
begin
  perform servicio.sign_as(p_turn);
  perform servicio.menu_keys(p_movement, 'a movement', array['id', 'kind', 'amount', 'reason', 'at']);
  v_m.id     := servicio.menu_id(p_movement -> 'id', 'a movement');
  v_m.kind   := servicio.menu_words(p_movement, 'kind', 20, true);
  v_m.amount := servicio.menu_money(p_movement, 'amount', 0.01);
  v_m.reason := servicio.order_reason(p_movement);
  v_at       := servicio.order_moment(p_movement, 'at');
  if v_m.kind not in ('entrada', 'retiro') or v_m.amount is null then
    raise exception 'move_till: an entrada or a retiro, and how much' using errcode = '22023';
  end if;
  select m.* into v_old from servicio.till_movement m where m.workspace_id = p_workspace_id and m.id = v_m.id;
  if found then
    if (v_old.till_id, v_old.kind, v_old.amount) is distinct from (p_till_id, v_m.kind, v_m.amount) then
      raise exception 'move_till: another movement has that id' using errcode = '22023';
    end if;
    return jsonb_build_object('moved', true, 'till', servicio.till_said(v_t, p_turn));
  end if;
  perform servicio.must(p_workspace_id, p_turn, 'movimiento', v_m.id, v_m.amount);
  -- Closed, nothing moves; what moved before it was closed is kept, though it arrive now.
  v_at := greatest(least(coalesce(v_at, now()), now()), v_t.opened_at);
  select c.counted_at into v_shut from servicio.till_count c where c.workspace_id = p_workspace_id and c.till_id = p_till_id and c.closes;
  if v_at > v_shut then
    return jsonb_build_object('moved', false, 'why', 'cerrada', 'till', servicio.till_said(v_t, p_turn));
  end if;
  insert into servicio.till_movement (workspace_id, id, till_id, kind, amount, reason, moved_at, by_user)
  values (p_workspace_id, v_m.id, p_till_id, v_m.kind, v_m.amount, v_m.reason, v_at, auth.uid());
  return jsonb_build_object('moved', true, 'till', servicio.till_said(v_t, p_turn));
end;
$$;

create function public.count_till(p_workspace_id uuid, p_till_id uuid, p_count jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t   servicio.till%rowtype := servicio.till_mine(p_workspace_id, p_till_id);
  v_c   servicio.till_count%rowtype;
  v_old servicio.till_count%rowtype;
begin
  perform servicio.sign_as(p_turn);
  perform servicio.menu_keys(p_count, 'a count', array['id', 'counted', 'closes', 'note', 'at']);
  v_c.id      := servicio.menu_id(p_count -> 'id', 'a count');
  v_c.counted := servicio.menu_money(p_count, 'counted', 0);
  v_c.note    := case when coalesce(jsonb_typeof(p_count -> 'note'), 'null') <> 'null'
                      then servicio.order_reason(jsonb_build_object('reason', p_count -> 'note')) end;
  if v_c.counted is null or jsonb_typeof(p_count -> 'closes') is distinct from 'boolean' then
    raise exception 'count_till: how much she counted, and whether it closes' using errcode = '22023';
  end if;
  v_c.closes  := (p_count ->> 'closes')::boolean;
  select c.* into v_old from servicio.till_count c where c.workspace_id = p_workspace_id and c.id = v_c.id;
  if found then
    if (v_old.till_id, v_old.counted, v_old.closes) is distinct from (p_till_id, v_c.counted, v_c.closes) then
      raise exception 'count_till: another count has that id' using errcode = '22023';
    end if;
    return jsonb_build_object('counted', true, 'till', servicio.till_said(v_t, p_turn));
  end if;
  perform servicio.must(p_workspace_id, p_turn, 'caja');
  if exists (select 1 from servicio.till_count c where c.workspace_id = p_workspace_id and c.till_id = p_till_id and c.closes) then
    return jsonb_build_object('counted', false, 'why', 'cerrada', 'till', servicio.till_said(v_t, p_turn));
  end if;
  insert into servicio.till_count (workspace_id, id, till_id, closes, counted, note, counted_at, by_user)
  values (p_workspace_id, v_c.id, p_till_id, v_c.closes, v_c.counted, v_c.note,
          greatest(least(coalesce(servicio.order_moment(p_count, 'at'), now()), now()), v_t.opened_at), auth.uid());
  return jsonb_build_object('counted', true, 'till', servicio.till_said(v_t, p_turn));
end;
$$;

create function public.my_tills(p_workspace_id uuid, p_day date default null, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_zone text;
  v_day  date;
  v_sees boolean;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'my_tills: that kitchen is not one of yours' using errcode = '42501';
  end if;
  v_zone := servicio.kitchen_zone(p_workspace_id);
  v_day  := coalesce(p_day, (now() at time zone v_zone)::date);
  v_sees := servicio.may_read(p_workspace_id, p_turn, 'ver_esperado');
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'caja'), false),
    'day', to_char(v_day, 'YYYY-MM-DD'), 'blind', not v_sees,
    -- Those opened that day or closed that day, and today those still open.
    'tills', (select coalesce(jsonb_agg(servicio.till_said(t, p_turn) order by t.opened_at, t.id), '[]'::jsonb)
                from servicio.till t
               where t.workspace_id = p_workspace_id and t.location_id in (select public.my_locations())
                 and ((t.opened_at >= v_day::timestamp at time zone v_zone and t.opened_at < (v_day + 1)::timestamp at time zone v_zone)
                      or exists (select 1 from servicio.till_count c where c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes
                                    and c.counted_at >= v_day::timestamp at time zone v_zone and c.counted_at < (v_day + 1)::timestamp at time zone v_zone)
                      or (p_day is null and not exists (select 1 from servicio.till_count c where c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes)))))
    -- Cash charged that day that is in no till: with none open, or said in one that has not arrived
    -- (when it does, it is in it) or that was refused.
    || case when not v_sees then '{}'::jsonb else jsonb_build_object('outside', (
         select coalesce(sum(case y.kind when 'devolucion' then - (y.amount + y.tip) else y.amount + y.tip end), 0)::numeric(12,2)::text
           from servicio.kitchen_payment y
          where y.workspace_id = p_workspace_id and y.day = v_day and y.method = 'efectivo'
            and not exists (select 1 from servicio.till t where t.workspace_id = y.workspace_id and t.id = y.till_id)
            and (exists (select 1 from servicio.kitchen_order o where o.workspace_id = y.workspace_id and o.id = y.order_id and o.location_id in (select public.my_locations()))
                 or exists (select 1 from public.reservation r where r.id = y.reservation_id and r.location_id in (select public.my_locations()))))) end;
end;
$$;

comment on function public.open_till(uuid, jsonb, uuid) is
  'Opens a till: p_till is {id, location_id, name (Caja unless said), float (as text, though it be 0), at, fresh: '
  'true when it is sent as it is tapped}. Answers {opened: true, till}, or {opened: false, why: abierta, till} when one of that '
  'name is open there and it is fresh or says no moment. The same id again '
  'answers the same. 42501, TD013, TD024, TD038, 22023. 0124.';
comment on function public.move_till(uuid, uuid, jsonb, uuid) is
  'Money in or out: p_movement is {id, kind: entrada or retiro, amount, reason, at}. Answers {moved: true, till} or '
  '{moved: false, why: cerrada, till}. 42501, TD038, TD039, 22023. 0124.';
comment on function public.count_till(uuid, uuid, jsonb, uuid) is
  'What somebody counted: p_count is {id, counted, closes: true or false, note, at}. Answers {counted: true, till} or '
  '{counted: false, why: cerrada, till}; what should have been there only to who may see it. 42501, 22023. 0124.';
comment on function public.my_tills(uuid, date, uuid) is
  'Any member: {offered, day, blind, tills: [{id, location_id, name, opened_at, closed_at; to who works them float, '
  'opened_by, movements, counts; to who may see it expected, charged, refunded, after_closing and, in each count, '
  'expected, difference, late}], outside: cash charged that day that is in no till}: those opened or closed that day, and with none '
  'said also those still open. 42501. 0124.';
revoke all on function public.open_till(uuid, jsonb, uuid)          from public, anon;
revoke all on function public.move_till(uuid, uuid, jsonb, uuid)    from public, anon;
revoke all on function public.count_till(uuid, uuid, jsonb, uuid)   from public, anon;
revoke all on function public.my_tills(uuid, date, uuid)            from public, anon;
grant execute on function public.open_till(uuid, jsonb, uuid)          to authenticated;
grant execute on function public.move_till(uuid, uuid, jsonb, uuid)    to authenticated;
grant execute on function public.count_till(uuid, uuid, jsonb, uuid)   to authenticated;
grant execute on function public.my_tills(uuid, date, uuid)            to authenticated;


-- ----------------------------------------------------------------------------
-- 5. Each kitchen's own choice: `0114`'s two functions, with one name more
-- ----------------------------------------------------------------------------
-- ⚠️ HER CHOICE HIDES, IT CLOSES NOTHING: who sells from home never chooses it and never meets a
-- till; turned off with one open, that one is still counted and closed. Neighbours are told
-- nothing of it: `on_offer_now` does not name it.
alter table servicio.kitchen_feature drop constraint kitchen_feature_known;
alter table servicio.kitchen_feature add constraint kitchen_feature_known
  check (feature in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja'));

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
                                  order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja'], f.feature)),
                                 '[]'::jsonb)
                   from servicio.kitchen_feature f
                  where f.workspace_id = p_workspace_id),
    -- What Wera offers now, in the same order.
    'available', (select coalesce(jsonb_agg(s.name
                                   order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja'], s.name)),
                                  '[]'::jsonb)
                    from servicio.feature_switch s
                   where s.is_on and s.name in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja')),
    'proximamente', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'proximamente'), false),
    'menu_requests', (select count(*)::integer from servicio.menu_request m where m.workspace_id = p_workspace_id)
  );
end;
$$;

comment on function public.my_kitchen_features(uuid) is
  'Any member of a kitchen: {features: [{feature, state, since}] — her choices, in the '
  'fixed order tarjeta, promociones, numeros, menu, pedidos, caja —, available: the features Wera '
  'offers now, proximamente: whether every Próximamente shows, menu_requests: how many times '
  'she told us about the menu}. 42501 when it is not one of hers. 0081, plan 10.9a-i; 0114, 0124.';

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
    if v_feature not in ('tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja') then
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

  for v_feature, v_value in select e.key, e.value from jsonb_each(p_choices) e
                             order by array_position(array['tarjeta', 'promociones', 'numeros', 'menu', 'pedidos', 'caja'], e.key) loop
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
        end || '.');
    end if;
  end loop;

  return public.my_kitchen_features(p_workspace_id);
end;
$$;

comment on function public.set_kitchen_features(uuid, jsonb) is
  'The owner of a kitchen chooses what it uses: p_choices is {feature: state} — tarjeta, '
  'promociones, numeros, menu, pedidos, caja; on, off or interesada — one or several, all checked '
  'before any is written; a retry keeps the moment. A feature becoming interesada (Me '
  'interesa) queues a Discord line naming nobody. Answers my_kitchen_features. 42501 not the '
  'owner, TD013 a shop, 22023 an unknown feature or state, TD024 on while Wera has it '
  'switched off. 0081, plan 10.9a-i; 0114, 0124.';
