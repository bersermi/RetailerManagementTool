-- ============================================================================
-- 0120 — the people of a business, their PIN, and who signs each thing
-- ============================================================================
-- The base under `E3-1` of delivery 3 (team and till) of Wera Cocina, written so that Wera
-- Tienda can use it.
--
-- ⚠️ BORN OFF: Wera's switch `equipo` is written here, off. With it off nobody is added and
-- no PIN is set; each login goes on signing as itself.
--
-- WHAT IS HERE:
--   1. `servicio.person`: one row per login of a business, and one per person with none.
--   2. `servicio.person_pin` and `servicio.person_turn`: the PIN, and each time one enters.
--   3. Who signs: every order, line, payment and discount keeps its login, its person and its
--      turn, written by a trigger so that no function can forget it.
--   4. The functions that write, each with `p_turn`; and what an order answers, with names.
--   5. `my_team`, `save_person`, `remove_person`, `set_person_pin`, `link_person`,
--      `open_turn`, `close_turn`.
--
-- ⚠️ WHO SIGNS IS WRITTEN WHEN IT HAPPENS, never worked out when it is read: the person of
-- the turn, or with no turn the person of the login. A login linked to another person
-- later does not change who signed before.
--
-- ⚠️ A TURN THE DATABASE DOES NOT KNOW NEVER REFUSES A WRITE. With no signal an order may
-- arrive before the turn it was taken in: it is kept, signed by the login, and listed in
-- `person_turn_missing` until the turn arrives and completes it. Only a turn of the same
-- business and the same login does.
--
-- ⚠️ THE NAME AND THE LEVEL OF WHO HAS A LOGIN ARE READ FROM `workspace_member`, never
-- copied, so nothing about her changes and the two cannot disagree. Who leaves, or deletes
-- her account, keeps her row there and its name (`0053`), and so her past orders do.
--
-- ⚠️ A PIN IS NEVER KEPT NOR ANSWERED: it is mixed with a secret in the vault, then hashed
-- (bcrypt). A wrong one is ANSWERED, not raised: raising would undo the count of tries.
-- 5 wrong close it for a minute, 10 for five, 15 for fifteen; at 20 only a new PIN opens it.
--
-- ⚠️ A TURN GIVES NO POWER HERE: it says who signs. What each post may do is another card's,
-- and a turn whose PIN the database did not check must never give more than its login has.
--
-- ROWS WRITTEN BEFORE THIS FILE have no person. Orders were never switched on, so there are
-- none but trials: they are given the person their login has today, once, here.
--
-- THE REFUSALS (custom SQLSTATEs reach PostgREST as a 400):
--   42501  nobody signed in; not a member; not hers to change
--   22023  not a person, a PIN or a turn
--   TD024  adding somebody or setting a PIN while Wera has the team switched off
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): `hand_over_reservation`, the one
-- function here that a build calls, takes one argument more, optional, and answers the same.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. The people
-- ----------------------------------------------------------------------------
create table servicio.person (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  user_id      uuid,
  name         text,
  level        public.workspace_role,
  posts        text[] not null default '{}',
  created_at   timestamptz not null default now(),
  removed_at   timestamptz,

  primary key (workspace_id, id),
  -- With a login, its name and level are the membership's; without one, they are here.
  constraint person_of_a_login check
    (case when user_id is null then name is not null and level in ('manager', 'staff')
          else name is null and level is null and removed_at is null end),
  constraint person_name check (char_length(name) between 1 and 60 and name ~ '\S'),
  constraint person_posts check (posts <@ array['caja', 'mesas', 'cocina', 'reparto', 'compras'])
);
-- ⚠️ ONE PERSON PER LOGIN IN A BUSINESS, or her history would be in two.
create unique index person_one_per_login on servicio.person (workspace_id, user_id) where user_id is not null;

create table servicio.person_pin (
  workspace_id uuid not null,
  person_id    uuid not null,
  hash         text not null,
  set_at       timestamptz not null default now(),
  set_by       uuid not null,
  wrong        integer not null default 0,
  closed_until timestamptz,

  primary key (workspace_id, person_id),
  foreign key (workspace_id, person_id) references servicio.person (workspace_id, id) on delete cascade
);

-- `checked`: how it was known that it was her. pin: here. aparato: by the device, with no
-- signal, after a PIN checked here on it. sin_revisar: she only touched her name.
create table servicio.person_turn (
  workspace_id uuid not null,
  id           uuid not null,
  person_id    uuid not null,
  by_user      uuid not null,
  checked      text not null,
  opened_at    timestamptz not null,
  created_at   timestamptz not null default now(),
  closed_at    timestamptz,

  primary key (workspace_id, id),
  foreign key (workspace_id, person_id) references servicio.person (workspace_id, id) on delete cascade,
  constraint person_turn_checked check (checked in ('pin', 'aparato', 'sin_revisar'))
);
create index person_turn_person on servicio.person_turn (workspace_id, person_id, by_user);

-- What was signed in a turn not known yet: which row, and which of its signatures.
create table servicio.person_turn_missing (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  turn_id      uuid not null,
  by_user      uuid not null,
  signed       text not null,
  slot         text not null,
  row_id       uuid not null,
  created_at   timestamptz not null default now(),

  primary key (workspace_id, turn_id, signed, slot, row_id)
);

comment on table servicio.person is
  'The people of a business: one per login (her name and level read from workspace_member) and one per '
  'person with none, with her name and level here; the posts they have. Never deleted while the '
  'business exists, except when joined with another by link_person. 0120.';
comment on table servicio.person_pin is
  'A person''s PIN, mixed with a secret in the vault and hashed, and its wrong tries. Read by open_turn '
  'alone. 0120.';
comment on table servicio.person_turn is
  'Each time a person entered on a device: under which login, when, and how it was known that it was her. '
  'Its id is made on the device. 0120.';
comment on table servicio.person_turn_missing is
  'What was signed in a turn that has not arrived: signed by the login until it does. 0120.';
revoke all on servicio.person              from public, anon, authenticated;
revoke all on servicio.person_pin          from public, anon, authenticated;
revoke all on servicio.person_turn         from public, anon, authenticated;
revoke all on servicio.person_turn_missing from public, anon, authenticated;

insert into servicio.feature_switch (name, is_on) values ('equipo', false);

-- The secret every PIN is mixed with. Lost, every PIN has to be set again.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'person_pin_key',
  'Mixed with every PIN before it is hashed. 0120.');

-- Everybody who works somewhere now, and everybody from now on.
insert into servicio.person (workspace_id, id, user_id)
select m.workspace_id, gen_random_uuid(), m.user_id from public.workspace_member m;

-- ⚠️ A DEVICE WITH AN ACCOUNT OF ITS OWN IS NOBODY: it is not in the team, and what is done on
-- it with nobody entered is signed with the account alone. There is none yet: whoever makes
-- them (`wera-mx/pendientes#50`) writes this function again to know its own.
create function servicio.is_device(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select false $$;
comment on function servicio.is_device(uuid) is
  'Whether an account is a device''s and not a person''s. None is, until devices exist. Granted to nobody. 0120.';
revoke all on function servicio.is_device(uuid) from public, anon, authenticated;

create function servicio.person_of_a_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if servicio.is_device(new.user_id) then
    return null;
  end if;
  insert into servicio.person (workspace_id, id, user_id) values (new.workspace_id, gen_random_uuid(), new.user_id)
  on conflict (workspace_id, user_id) where user_id is not null do nothing;
  return null;
end;
$$;
comment on function servicio.person_of_a_member() is
  'Trigger: who joins a business is one of its people. Granted to nobody. 0120.';
revoke all on function servicio.person_of_a_member() from public, anon, authenticated;
create trigger member_is_a_person after insert on public.workspace_member
  for each row execute function servicio.person_of_a_member();

-- Who stops working there: her PIN goes and her turns close. A membership deleted (not only
-- ended) leaves her name with her, or her past orders would lose it.
create function servicio.person_of_no_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person uuid;
begin
  if not exists (select 1 from public.workspace w where w.id = old.workspace_id) then
    return null;
  end if;
  select p.id into v_person from servicio.person p where p.workspace_id = old.workspace_id and p.user_id = old.user_id;
  delete from servicio.person_pin n where n.workspace_id = old.workspace_id and n.person_id = v_person;
  update servicio.person_turn t set closed_at = now()
   where t.workspace_id = old.workspace_id and t.person_id = v_person and t.closed_at is null;
  if tg_op = 'DELETE' then
    update servicio.person p set user_id = null, level = 'staff', removed_at = now(),
           name = left(coalesce(nullif(btrim(old.display_name), ''), 'Alguien del equipo'), 60)
     where p.workspace_id = old.workspace_id and p.id = v_person;
  end if;
  return null;
end;
$$;
comment on function servicio.person_of_no_member() is
  'Trigger: who stops working in a business loses her PIN, her turns close, and her name stays. Granted to nobody. 0120.';
revoke all on function servicio.person_of_no_member() from public, anon, authenticated;
create trigger person_leaves after update of is_active on public.workspace_member
  for each row when (old.is_active and not new.is_active) execute function servicio.person_of_no_member();
create trigger person_goes after delete on public.workspace_member
  for each row execute function servicio.person_of_no_member();


-- ----------------------------------------------------------------------------
-- 2. Who signs
-- ----------------------------------------------------------------------------
alter table servicio.kitchen_order
  add column by_turn             uuid,
  add column cancelled_by_turn   uuid,
  add column state_by_user       uuid,
  add column state_by_person     uuid,
  add column state_by_turn       uuid;
alter table servicio.kitchen_order_line
  add column by_turn             uuid,
  add column cancelled_by_turn   uuid;
alter table servicio.kitchen_order_discount
  add column by_turn             uuid,
  add column cancelled_by_turn   uuid;
alter table servicio.kitchen_payment
  add column by_turn             uuid;

-- Who handed an apartado over, beside `reservation.handed_over_by`, which a neighbour's own
-- row carries and must not say more. No foreign key to it, as its payment has none.
create table servicio.apartado_handover (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  by_user      uuid not null,
  by_person    uuid,
  by_turn      uuid,

  primary key (workspace_id, id)
);
comment on table servicio.apartado_handover is
  'The person who handed an apartado over (its id is the reservation''s), kept when the kitchen uses '
  'Pedidos or she did it in a turn. 0120.';
revoke all on servicio.apartado_handover from public, anon, authenticated;

-- The turn this call is made in. ⚠️ TAKEN BEFORE ANY ROW IS HELD, as `open_turn` does: a turn
-- arriving at the same moment either is seen by this call or completes what it writes.
create function servicio.sign_as(p_turn uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('wera.turn', coalesce(p_turn::text, ''), true);
  if p_turn is not null then
    perform pg_advisory_xact_lock_shared(hashtextextended('turn:' || p_turn::text, 0));
  end if;
end;
$$;

-- ⚠️ THE ONE RULE OF WHO SIGNS: the person of the turn, if the turn is this business's and
-- this login's; else the person of the login.
create function servicio.signer(p_workspace_id uuid, p_user uuid, p_turn uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select t.person_id from servicio.person_turn t
      where t.workspace_id = p_workspace_id and t.id = p_turn and t.by_user = p_user),
    (select p.id from servicio.person p where p.workspace_id = p_workspace_id and p.user_id = p_user))
$$;

create function servicio.sign_later(p_workspace_id uuid, p_user uuid, p_turn uuid, p_signed text, p_slot text, p_row uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into servicio.person_turn_missing (workspace_id, turn_id, by_user, signed, slot, row_id)
  select p_workspace_id, p_turn, p_user, p_signed, p_slot, p_row
   where p_turn is not null
     and not exists (select 1 from servicio.person_turn t where t.workspace_id = p_workspace_id and t.id = p_turn)
  on conflict do nothing
$$;

-- ⚠️ A TRIGGER, so that whatever writes one of these signs it.
create function servicio.sign_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_turn uuid := nullif(current_setting('wera.turn', true), '')::uuid;
begin
  if tg_op = 'INSERT' then
    new.by_turn   := v_turn;
    new.by_person := servicio.signer(new.workspace_id, new.by_user, v_turn);
    perform servicio.sign_later(new.workspace_id, new.by_user, v_turn, tg_table_name, 'by', new.id);
    return new;
  end if;
  if new.cancelled_by is not null and old.cancelled_by is null then
    new.cancelled_by_turn   := v_turn;
    new.cancelled_by_person := servicio.signer(new.workspace_id, new.cancelled_by, v_turn);
    perform servicio.sign_later(new.workspace_id, new.cancelled_by, v_turn, tg_table_name, 'cancelled_by', new.id);
  end if;
  if tg_table_name = 'kitchen_order' then
    if new.state_tap_at is distinct from old.state_tap_at and auth.uid() is not null then
      new.state_by_user   := auth.uid();
      new.state_by_turn   := v_turn;
      new.state_by_person := servicio.signer(new.workspace_id, new.state_by_user, v_turn);
      perform servicio.sign_later(new.workspace_id, new.state_by_user, v_turn, tg_table_name, 'state_by', new.id);
    end if;
  end if;
  return new;
end;
$$;
create trigger kitchen_order_signed before insert or update on servicio.kitchen_order
  for each row execute function servicio.sign_row();
create trigger kitchen_order_line_signed before insert or update on servicio.kitchen_order_line
  for each row execute function servicio.sign_row();
create trigger kitchen_order_discount_signed before insert or update on servicio.kitchen_order_discount
  for each row execute function servicio.sign_row();
create trigger kitchen_payment_signed before insert on servicio.kitchen_payment
  for each row execute function servicio.sign_row();
create trigger apartado_handover_signed before insert on servicio.apartado_handover
  for each row execute function servicio.sign_row();

-- ⚠️ A PAYMENT IS STILL NEVER EDITED. The one thing that may be completed is which person its
-- signature is; the login, the turn, the amount and all the rest stay as written.
create or replace function servicio.order_payment_is_not_edited()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.by_person is not null and new.by_person is distinct from old.by_person
     and to_jsonb(new) - 'by_person' = to_jsonb(old) - 'by_person' then
    return new;
  end if;
  raise exception 'a payment is given back, never edited' using errcode = '42501';
end;
$$;
comment on function servicio.order_payment_is_not_edited() is
  'Refuses any change to a payment, for every role, but completing which person signed it. Granted to nobody. 0117, 0120.';

-- The trials written before this file.
update servicio.kitchen_order o set
  by_person = servicio.signer(o.workspace_id, o.by_user, null),
  cancelled_by_person = case when o.cancelled_by is not null then servicio.signer(o.workspace_id, o.cancelled_by, null) end;
update servicio.kitchen_order_line l set
  by_person = servicio.signer(l.workspace_id, l.by_user, null),
  cancelled_by_person = case when l.cancelled_by is not null then servicio.signer(l.workspace_id, l.cancelled_by, null) end;
update servicio.kitchen_order_discount d set
  by_person = servicio.signer(d.workspace_id, d.by_user, null),
  cancelled_by_person = case when d.cancelled_by is not null then servicio.signer(d.workspace_id, d.cancelled_by, null) end;
update servicio.kitchen_payment y set by_person = servicio.signer(y.workspace_id, y.by_user, null)
 where servicio.signer(y.workspace_id, y.by_user, null) is not null;

-- Which signatures there are: the table, and the column of its login. Its person and its turn
-- are beside it.
create function servicio.signatures()
returns table (signed text, slot text, login text)
language sql
immutable
set search_path = ''
as $$
  values ('kitchen_order', 'by', 'by_user'), ('kitchen_order', 'cancelled_by', 'cancelled_by'),
         ('kitchen_order', 'state_by', 'state_by_user'),
         ('kitchen_order_line', 'by', 'by_user'), ('kitchen_order_line', 'cancelled_by', 'cancelled_by'),
         ('kitchen_order_discount', 'by', 'by_user'), ('kitchen_order_discount', 'cancelled_by', 'cancelled_by'),
         ('kitchen_payment', 'by', 'by_user'), ('apartado_handover', 'by', 'by_user')
$$;

-- What was signed in a turn before it arrived is its person's.
create function servicio.sign_completed(p_turn servicio.person_turn)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m record;
begin
  for v_m in
    delete from servicio.person_turn_missing x using servicio.signatures() s
     where x.workspace_id = p_turn.workspace_id and x.turn_id = p_turn.id and x.by_user = p_turn.by_user
       and s.signed = x.signed and s.slot = x.slot
    returning x.signed, x.slot, x.row_id, s.login
  loop
    execute format('update servicio.%I set %I = $1 where workspace_id = $2 and id = $3 and %I = $4 and %I = $5',
                   v_m.signed, v_m.slot || '_person', v_m.slot || '_turn', v_m.login)
      using p_turn.person_id, p_turn.workspace_id, v_m.row_id, p_turn.id, p_turn.by_user;
  end loop;
end;
$$;


-- ----------------------------------------------------------------------------
-- 3. Names
-- ----------------------------------------------------------------------------
create function servicio.person_name(p_person servicio.person)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(p_person.name, (select m.display_name from public.workspace_member m
                                   where m.workspace_id = p_person.workspace_id and m.user_id = p_person.user_id))
$$;

create function servicio.person_level(p_person servicio.person)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(p_person.level, (select m.role from public.workspace_member m
                                    where m.workspace_id = p_person.workspace_id and m.user_id = p_person.user_id))::text
$$;

-- Who is there to be chosen: not removed, or a login that still works there.
create function servicio.person_works(p_person servicio.person)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case when p_person.user_id is null then p_person.removed_at is null
              else exists (select 1 from public.workspace_member m where m.workspace_id = p_person.workspace_id
                              and m.user_id = p_person.user_id and m.is_active) end
$$;

create function servicio.signed(p_workspace_id uuid, p_user uuid, p_person uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce((select servicio.person_name(p) from servicio.person p where p.workspace_id = p_workspace_id and p.id = p_person),
                  servicio.order_who(p_workspace_id, p_user))
$$;

-- cuenta: her own login. pin, aparato, sin_revisar: how her turn was checked. pendiente: in a
-- turn the database does not know, signed by the login meanwhile.
create function servicio.signed_how(p_workspace_id uuid, p_user uuid, p_turn uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select case when p_user is null then null
              when p_turn is null then 'cuenta'
              else coalesce((select t.checked from servicio.person_turn t
                              where t.workspace_id = p_workspace_id and t.id = p_turn and t.by_user = p_user),
                            -- Another login's turn signs nothing.
                            (select 'cuenta' from servicio.person_turn t where t.workspace_id = p_workspace_id and t.id = p_turn),
                            'pendiente') end
$$;

comment on function servicio.sign_as(uuid) is
  'Says in which turn the rest of the call is made. Granted to nobody. 0120.';
comment on function servicio.signer(uuid, uuid, uuid) is
  'Who signs: the person of the turn when it is this business''s and this login''s, else the login''s. Granted to nobody. 0120.';
comment on function servicio.sign_later(uuid, uuid, uuid, text, text, uuid) is
  'Keeps a signature made in a turn not known yet, to be completed. Granted to nobody. 0120.';
comment on function servicio.sign_row() is
  'Trigger: writes the person and the turn of every signature. Granted to nobody. 0120.';
comment on function servicio.signatures() is
  'Every signature there is. Granted to nobody. 0120.';
comment on function servicio.sign_completed(servicio.person_turn) is
  'Gives what was signed in a turn before it arrived to its person. Granted to nobody. 0120.';
comment on function servicio.person_name(servicio.person) is
  'A person''s name: her membership''s, or her own. Granted to nobody. 0120.';
comment on function servicio.person_level(servicio.person) is
  'A person''s level: her membership''s role, or her own. Granted to nobody. 0120.';
comment on function servicio.person_works(servicio.person) is
  'Whether a person still works there. Granted to nobody. 0120.';
comment on function servicio.signed(uuid, uuid, uuid) is
  'The name of who signed. Granted to nobody. 0120.';
comment on function servicio.signed_how(uuid, uuid, uuid) is
  'How it was known who signed: cuenta, pin, aparato, sin_revisar or pendiente. Granted to nobody. 0120.';
revoke all on function servicio.sign_as(uuid)                                     from public, anon, authenticated;
revoke all on function servicio.signer(uuid, uuid, uuid)                          from public, anon, authenticated;
revoke all on function servicio.sign_later(uuid, uuid, uuid, text, text, uuid)    from public, anon, authenticated;
revoke all on function servicio.sign_row()                                        from public, anon, authenticated;
revoke all on function servicio.signatures()                                      from public, anon, authenticated;
revoke all on function servicio.sign_completed(servicio.person_turn)              from public, anon, authenticated;
revoke all on function servicio.person_name(servicio.person)                      from public, anon, authenticated;
revoke all on function servicio.person_level(servicio.person)                     from public, anon, authenticated;
revoke all on function servicio.person_works(servicio.person)                     from public, anon, authenticated;
revoke all on function servicio.signed(uuid, uuid, uuid)                          from public, anon, authenticated;
revoke all on function servicio.signed_how(uuid, uuid, uuid)                      from public, anon, authenticated;

-- `0117`'s and `0119`'s, with who signed each thing and how it was known.
create or replace function servicio.order_answer(p_order servicio.kitchen_order)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_order.id, 'location_id', p_order.location_id, 'day', p_order.day, 'folio', p_order.folio,
    'channel', p_order.channel, 'eat', p_order.eat, 'label', p_order.label, 'note', p_order.note,
    'state', servicio.order_state(p_order),
    'due_at', p_order.due_at, 'taken_at', p_order.taken_at, 'preparing_at', p_order.preparing_at,
    'ready_at', p_order.ready_at, 'delivered_at', p_order.delivered_at,
    -- A name while she is on the team or was; never the login's id.
    'taken_by', servicio.signed(p_order.workspace_id, p_order.by_user, p_order.by_person),
    'taken_how', servicio.signed_how(p_order.workspace_id, p_order.by_user, p_order.by_turn),
    'state_by', servicio.signed(p_order.workspace_id, p_order.state_by_user, p_order.state_by_person),
    'state_how', servicio.signed_how(p_order.workspace_id, p_order.state_by_user, p_order.state_by_turn),
    'cancelled_at', p_order.cancelled_at, 'cancel_reason', p_order.cancel_reason,
    'cancelled_by', servicio.signed(p_order.workspace_id, p_order.cancelled_by, p_order.cancelled_by_person),
    'cancelled_how', servicio.signed_how(p_order.workspace_id, p_order.cancelled_by, p_order.cancelled_by_turn),
    'subtotal', servicio.order_subtotal(p_order)::text,
    'total', servicio.order_total(p_order)::text,
    'paid', servicio.order_paid(p_order)::text,
    'due', (servicio.order_total(p_order) - servicio.order_paid(p_order))::numeric(12,2)::text,
    'discounts', (select coalesce(jsonb_agg(jsonb_build_object(
                           'id', d.id, 'amount', d.amount::text, 'reason', d.reason, 'at', d.given_at,
                           'by', servicio.signed(d.workspace_id, d.by_user, d.by_person),
                           'how', servicio.signed_how(d.workspace_id, d.by_user, d.by_turn),
                           'cancelled_at', d.cancelled_at, 'cancelled_by', servicio.signed(d.workspace_id, d.cancelled_by, d.cancelled_by_person),
                           'cancelled_how', servicio.signed_how(d.workspace_id, d.cancelled_by, d.cancelled_by_turn))
                         order by d.given_at, d.created_at, d.id), '[]'::jsonb)
                    from servicio.kitchen_order_discount d
                   where d.workspace_id = p_order.workspace_id and d.order_id = p_order.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                          'id', y.id, 'kind', y.kind, 'method', y.method, 'amount', y.amount::text, 'tip', y.tip::text,
                          'tendered', y.tendered::text, 'change', (y.tendered - y.amount - y.tip)::text,
                          'refund_of', y.refund_of, 'reason', y.reason, 'day', y.day, 'at', y.taken_at,
                          'by', servicio.signed(y.workspace_id, y.by_user, y.by_person), 'how', servicio.signed_how(y.workspace_id, y.by_user, y.by_turn))
                        order by y.taken_at, y.created_at, y.kind desc, y.id), '[]'::jsonb)
                   from servicio.kitchen_payment y
                  where y.workspace_id = p_order.workspace_id and y.order_id = p_order.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', l.id, 'dish_id', l.dish_id, 'size_id', l.size_id, 'name', l.name, 'size', l.size_name,
                       'price', l.unit_price::text, 'quantity', l.quantity, 'note', l.note,
                       'total', servicio.order_line_total(l)::text,
                       'round', l.round, 'added_at', l.added_at,
                       'added_by', servicio.signed(l.workspace_id, l.by_user, l.by_person),
                       'added_how', servicio.signed_how(l.workspace_id, l.by_user, l.by_turn),
                       'cancelled_at', l.cancelled_at, 'cancel_reason', l.cancel_reason, 'replaced_by', l.replaced_by,
                       'cancelled_by', servicio.signed(l.workspace_id, l.cancelled_by, l.cancelled_by_person),
                       'cancelled_how', servicio.signed_how(l.workspace_id, l.cancelled_by, l.cancelled_by_turn),
                       'choices', (select coalesce(jsonb_agg(jsonb_build_object(
                                            'option_id', c.option_id, 'group', c.group_name, 'name', c.name,
                                            'extra_price', c.extra_price::text)
                                          order by c.position), '[]'::jsonb)
                                     from servicio.kitchen_order_choice c
                                    where c.workspace_id = l.workspace_id and c.line_id = l.id))
                     order by l.position), '[]'::jsonb)
                from servicio.kitchen_order_line l
               where l.workspace_id = p_order.workspace_id and l.order_id = p_order.id))
$$;

create or replace function servicio.apartado_answer(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'source', 'apartado', 'apartado', s.state,
    'id', r.id, 'location_id', r.location_id, 'day', r.pickup_day, 'folio', r.code::text,
    'channel', 'wera', 'eat', r.eat, 'label', null, 'note', null,
    'state', case s.state when 'apartado' then 'tomado' when 'recogido' then 'entregado' else 'cancelado' end,
    'due_at', r.pickup_at, 'taken_at', r.created_at, 'preparing_at', null, 'ready_at', null,
    'delivered_at', coalesce(r.handed_over_at, r.picked_up_at), 'taken_by', null, 'taken_how', null,
    'state_by', servicio.signed(r.workspace_id, r.handed_over_by, h.by_person),
    'state_how', servicio.signed_how(r.workspace_id, r.handed_over_by, h.by_turn),
    'cancelled_at', case when s.state = 'liberado' then r.held_until
                         when s.state <> 'recogido' then r.cancelled_at end,
    'cancel_reason', r.cancel_reason,
    'cancelled_by', servicio.order_who(r.workspace_id, r.cancelled_by),
    'cancelled_how', servicio.signed_how(r.workspace_id, r.cancelled_by, null),
    'subtotal', t.total::text, 'total', t.total::text, 'paid', p.paid::text,
    'due', (case when s.state = 'apartado' or (s.state = 'recogido' and r.handed_over_at is null)
                 then t.total else 0 end)::numeric(12,2)::text,
    'discounts', '[]'::jsonb,
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                          'id', y.id, 'kind', y.kind, 'method', y.method, 'amount', y.amount::text, 'tip', y.tip::text,
                          'tendered', y.tendered::text, 'change', null, 'refund_of', y.refund_of, 'reason', y.reason,
                          'day', y.day, 'at', y.taken_at, 'by', servicio.signed(y.workspace_id, y.by_user, y.by_person), 'how', servicio.signed_how(y.workspace_id, y.by_user, y.by_turn))
                        order by y.taken_at, y.created_at, y.kind desc, y.id), '[]'::jsonb)
                   from servicio.kitchen_payment y where y.workspace_id = r.workspace_id and y.reservation_id = r.id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', rl.listing_line_id, 'dish_id', null, 'size_id', null, 'name', ll.name, 'size', null,
                       'price', rl.unit_price::text, 'container_price', rl.container_price::text,
                       'quantity', trim_scale(rl.quantity), 'note', null,
                       'total', (rl.quantity * (rl.unit_price + coalesce(rl.container_price, 0)))::numeric(12,2)::text,
                       'round', 1, 'added_at', r.created_at, 'added_by', null, 'added_how', null, 'cancelled_at', null,
                       'cancel_reason', null, 'cancelled_by', null, 'cancelled_how', null, 'replaced_by', null, 'choices', '[]'::jsonb)
                     order by rl.line_no), '[]'::jsonb)
                from public.reservation_line rl join public.listing_line ll on ll.id = rl.listing_line_id
               where rl.reservation_id = r.id))
    from public.reservation r
    left join servicio.apartado_handover h on h.workspace_id = r.workspace_id and h.id = r.id
   cross join lateral (select public.reservation_state(r.cancelled_at, r.handed_over_at, r.picked_up_at,
                                                       r.held_until, r.pickup_at, r.cancelled_by) as state) s
   cross join lateral (select case when s.state in ('apartado', 'recogido') then servicio.apartado_total(r.id)
                                   else 0::numeric(12,2) end as total) t
   cross join lateral (select coalesce(sum(case when y.kind = 'devolucion' then - y.amount else y.amount end), 0)::numeric(12,2) as paid
                         from servicio.kitchen_payment y where y.workspace_id = r.workspace_id and y.reservation_id = r.id) p
   where r.id = p_id
$$;


-- ----------------------------------------------------------------------------
-- 4. The functions that write, each with its turn
-- ----------------------------------------------------------------------------
-- ⚠️ WHAT EACH DOES IS UNCHANGED: it moves to `servicio`, out of every client's reach, and the
-- one in `public` says the turn and calls it.
alter function public.take_order(uuid, jsonb) set schema servicio;
revoke all on function servicio.take_order(uuid, jsonb) from public, anon, authenticated;
create function public.take_order(p_workspace_id uuid, p_order jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  return servicio.take_order(p_workspace_id, p_order);
end;
$$;
comment on function public.take_order(uuid, jsonb, uuid) is
  'Any member who works at its place takes an order, whole: p_order is {id, location_id, folio, channel, eat, label, note, due_at, taken_at, even_if_out, lines}. p_turn is the turn of the person who does it, or none. What it answers and refuses is on servicio.take_order. 0114, 0120.';
revoke all on function public.take_order(uuid, jsonb, uuid) from public, anon;
grant execute on function public.take_order(uuid, jsonb, uuid) to authenticated;

alter function public.set_order_state(uuid, uuid, text, timestamptz) set schema servicio;
revoke all on function servicio.set_order_state(uuid, uuid, text, timestamptz) from public, anon, authenticated;
create function public.set_order_state(p_workspace_id uuid, p_order_id uuid, p_state text, p_at timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  return servicio.set_order_state(p_workspace_id, p_order_id, p_state, p_at);
end;
$$;
comment on function public.set_order_state(uuid, uuid, text, timestamptz, uuid) is
  'Any member who works at its place says how far an order is: tomado, preparando, listo or entregado, the later tap winning. p_turn is the turn of the person who does it, or none. What it answers and refuses is on servicio.set_order_state. 0114, 0120.';
revoke all on function public.set_order_state(uuid, uuid, text, timestamptz, uuid) from public, anon;
grant execute on function public.set_order_state(uuid, uuid, text, timestamptz, uuid) to authenticated;

alter function public.change_order(uuid, uuid, jsonb) set schema servicio;
revoke all on function servicio.change_order(uuid, uuid, jsonb) from public, anon, authenticated;
create function public.change_order(p_workspace_id uuid, p_order_id uuid, p_change jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  return servicio.change_order(p_workspace_id, p_order_id, p_change);
end;
$$;
comment on function public.change_order(uuid, uuid, jsonb, uuid) is
  'Any member who works at its place adds lines to an order, cancels one or changes one: p_change is {add, cancel: [{id, reason, replaced_by}], at, even_if_out}. p_turn is the turn of the person who does it, or none. What it answers and refuses is on servicio.change_order. 0116, 0120.';
revoke all on function public.change_order(uuid, uuid, jsonb, uuid) from public, anon;
grant execute on function public.change_order(uuid, uuid, jsonb, uuid) to authenticated;

alter function public.cancel_order(uuid, uuid, text, timestamptz) set schema servicio;
revoke all on function servicio.cancel_order(uuid, uuid, text, timestamptz) from public, anon, authenticated;
create function public.cancel_order(p_workspace_id uuid, p_order_id uuid, p_reason text, p_at timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  return servicio.cancel_order(p_workspace_id, p_order_id, p_reason, p_at);
end;
$$;
comment on function public.cancel_order(uuid, uuid, text, timestamptz, uuid) is
  'Any member who works at its place cancels an order, with its reason. p_turn is the turn of the person who does it, or none. What it answers and refuses is on servicio.cancel_order. 0116, 0120.';
revoke all on function public.cancel_order(uuid, uuid, text, timestamptz, uuid) from public, anon;
grant execute on function public.cancel_order(uuid, uuid, text, timestamptz, uuid) to authenticated;

alter function public.pay_order(uuid, uuid, jsonb, timestamptz) set schema servicio;
revoke all on function servicio.pay_order(uuid, uuid, jsonb, timestamptz) from public, anon, authenticated;
create function public.pay_order(p_workspace_id uuid, p_order_id uuid, p_payments jsonb, p_at timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  return servicio.pay_order(p_workspace_id, p_order_id, p_payments, p_at);
end;
$$;
comment on function public.pay_order(uuid, uuid, jsonb, timestamptz, uuid) is
  'Any member who works at its place charges an order: p_payments is [{id, method, amount, tip, tendered}]. p_turn is the turn of the person who does it, or none. What it answers and refuses is on servicio.pay_order. 0117, 0120.';
revoke all on function public.pay_order(uuid, uuid, jsonb, timestamptz, uuid) from public, anon;
grant execute on function public.pay_order(uuid, uuid, jsonb, timestamptz, uuid) to authenticated;

alter function public.refund_payment(uuid, uuid, jsonb) set schema servicio;
revoke all on function servicio.refund_payment(uuid, uuid, jsonb) from public, anon, authenticated;
create function public.refund_payment(p_workspace_id uuid, p_payment_id uuid, p_refund jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  return servicio.refund_payment(p_workspace_id, p_payment_id, p_refund);
end;
$$;
comment on function public.refund_payment(uuid, uuid, jsonb, uuid) is
  'Any member who works at its place gives back a payment, whole or in part: p_refund is {id, amount, tip, method, reason, at}. p_turn is the turn of the person who does it, or none. What it answers and refuses is on servicio.refund_payment. 0117, 0120.';
revoke all on function public.refund_payment(uuid, uuid, jsonb, uuid) from public, anon;
grant execute on function public.refund_payment(uuid, uuid, jsonb, uuid) to authenticated;

alter function public.discount_order(uuid, uuid, jsonb) set schema servicio;
revoke all on function servicio.discount_order(uuid, uuid, jsonb) from public, anon, authenticated;
create function public.discount_order(p_workspace_id uuid, p_order_id uuid, p_discount jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  return servicio.discount_order(p_workspace_id, p_order_id, p_discount);
end;
$$;
comment on function public.discount_order(uuid, uuid, jsonb, uuid) is
  'Any member who works at its place takes an amount off an order, or the discount back: p_discount is {id, amount, reason, cancel, at}. p_turn is the turn of the person who does it, or none. What it answers and refuses is on servicio.discount_order. 0117, 0120.';
revoke all on function public.discount_order(uuid, uuid, jsonb, uuid) from public, anon;
grant execute on function public.discount_order(uuid, uuid, jsonb, uuid) to authenticated;


alter function public.hand_over_reservation(uuid, timestamptz) set schema servicio;
revoke all on function servicio.hand_over_reservation(uuid, timestamptz) from public, anon, authenticated;
create function public.hand_over_reservation(p_id uuid, p_at timestamptz default null, p_turn uuid default null)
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
comment on function public.hand_over_reservation(uuid, timestamptz, uuid) is
  'A member of the kitchen hands a reservation over (the code typed): always recorded, whatever its '
  'state; p_at is when, on her phone; a retry keeps the first; p_turn is the turn of the person who '
  'does it, or none, as every build before 0120 calls it. Answers recogido. 42501 when it is not at one '
  'of her kitchens. 0079, 0080, 0119, 0120.';
revoke all on function public.hand_over_reservation(uuid, timestamptz, uuid) from public, anon;
grant execute on function public.hand_over_reservation(uuid, timestamptz, uuid) to authenticated;


-- ----------------------------------------------------------------------------
-- 5. The team
-- ----------------------------------------------------------------------------
create function servicio.person_answer(p_person servicio.person)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_person.id, 'name', servicio.person_name(p_person), 'level', servicio.person_level(p_person),
    'posts', to_jsonb(p_person.posts), 'works', servicio.person_works(p_person),
    'has_account', p_person.user_id is not null, 'me', coalesce(p_person.user_id = auth.uid(), false),
    -- Whose membership it is, for the owner, who is the one that ends it. Never another owner's.
    'user_id', case when servicio.person_level(p_person) <> 'owner' and coalesce(public.has_role(p_person.workspace_id, 'owner'), false)
                    then p_person.user_id end,
    'has_pin', n.person_id is not null,
    'pin_closed', case when n.wrong >= 20 then 'hasta_cambiarlo' when n.closed_until > now() then 'un_rato' end,
    'pin_closed_until', case when n.wrong < 20 and n.closed_until > now() then n.closed_until end)
    from (select 1) x
    left join servicio.person_pin n on n.workspace_id = p_person.workspace_id and n.person_id = p_person.id
$$;

-- ⚠️ WHO MAY CHANGE WHOM: the owner, anybody; a manager, who is neither owner nor manager.
create function servicio.person_mine(p_workspace_id uuid, p_person_id uuid, p_or_me boolean)
returns servicio.person
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_p servicio.person%rowtype;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'that business is not one of yours' using errcode = '42501';
  end if;
  select p.* into v_p from servicio.person p where p.workspace_id = p_workspace_id and p.id = p_person_id for update;
  if p_or_me and v_p.user_id = auth.uid() then
    return v_p;
  end if;
  if not public.has_role(p_workspace_id, 'manager')
     or (v_p.id is not null and servicio.person_level(v_p) <> 'staff' and not public.has_role(p_workspace_id, 'owner')) then
    raise exception 'that person is not yours to change' using errcode = '42501';
  end if;
  return v_p;
end;
$$;

comment on function servicio.person_answer(servicio.person) is
  'A person as every function answers her: never her PIN nor her login. Granted to nobody. 0120.';
comment on function servicio.person_mine(uuid, uuid, boolean) is
  'A person the caller may change, held until the end (empty when there is none with that id); 42501 otherwise. Granted to nobody. 0120.';
revoke all on function servicio.person_answer(servicio.person)          from public, anon, authenticated;
revoke all on function servicio.person_mine(uuid, uuid, boolean)        from public, anon, authenticated;

create function public.my_team(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'my_team: that business is not one of yours' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false),
    'people', (select coalesce(jsonb_agg(servicio.person_answer(p) order by p.created_at, p.id), '[]'::jsonb)
                 from servicio.person p where p.workspace_id = p_workspace_id and servicio.person_works(p)));
end;
$$;
comment on function public.my_team(uuid) is
  'Any member: {offered, people}, who works there now, each {id, name, level (owner, manager, staff), posts, '
  'works, has_account, me, has_pin, pin_closed (un_rato, hasta_cambiarlo), pin_closed_until}. Never a PIN '
  'nor a login. 42501. 0120.';

create function public.save_person(p_workspace_id uuid, p_person jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid := servicio.menu_id(p_person -> 'id', 'a person');
  v_p     servicio.person%rowtype := servicio.person_mine(p_workspace_id, v_id, false);
  v_name  text;
  v_level text;
  v_posts text[];
begin
  perform servicio.menu_keys(p_person, 'a person', array['id', 'name', 'level', 'posts']);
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
  return (select servicio.person_answer(p) from servicio.person p where p.workspace_id = p_workspace_id and p.id = v_id);
end;
$$;
comment on function public.save_person(uuid, jsonb) is
  'The owner, or a manager for who is neither, adds a person with no account or changes one: p_person is '
  '{id (made on the phone), name, level (manager, staff), posts (caja, mesas, cocina, reparto, compras)}; a '
  'key left out stays. Of who has an account only the posts. One removed comes back. Answers her as '
  'my_team does. 42501, 22023, TD024 switched off (adding). 0120.';

create function public.remove_person(p_workspace_id uuid, p_person_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_p servicio.person%rowtype := servicio.person_mine(p_workspace_id, p_person_id, false);
begin
  if v_p.id is null or v_p.user_id is not null then
    raise exception 'remove_person: a person with no account' using errcode = '22023';
  end if;
  update servicio.person p set removed_at = coalesce(p.removed_at, now()) where p.workspace_id = p_workspace_id and p.id = v_p.id;
  delete from servicio.person_pin n where n.workspace_id = p_workspace_id and n.person_id = v_p.id;
  update servicio.person_turn t set closed_at = now()
   where t.workspace_id = p_workspace_id and t.person_id = v_p.id and t.closed_at is null;
end;
$$;
comment on function public.remove_person(uuid, uuid) is
  'The owner, or a manager for who is not one, removes a person with no account: her PIN goes, her turns '
  'close, and what she signed keeps her name. 42501, 22023. 0120.';

-- ⚠️ `extensions.crypt` is slow on purpose. The secret is mixed in first (`hmac`), so the table
-- alone gives nothing to try a PIN against.
create function servicio.person_pin_mixed(p_pin text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_key text := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'person_pin_key');
begin
  if v_key is null then
    raise exception 'the secret of the PINs is missing' using errcode = '55000';
  end if;
  return encode(extensions.hmac(convert_to(p_pin, 'UTF8'), convert_to(v_key, 'UTF8'), 'sha256'), 'hex');
end;
$$;
comment on function servicio.person_pin_mixed(text) is
  'A PIN mixed with the secret in the vault, to be hashed. Granted to nobody. 0120.';
revoke all on function servicio.person_pin_mixed(text) from public, anon, authenticated;

-- ⚠️ THE ONE PLACE A PIN IS TRIED: null when it is hers, else why not. The row is held, so
-- many tries at once are counted one by one.
create function servicio.pin_refused(p_person servicio.person, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n servicio.person_pin%rowtype;
begin
  select n.* into v_n from servicio.person_pin n
   where n.workspace_id = p_person.workspace_id and n.person_id = p_person.id for update;
  if not found or not servicio.person_works(p_person)
     or not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false) then
    return jsonb_build_object('why', 'sin_pin');
  end if;
  -- Closed, it is not even tried.
  if v_n.wrong >= 20 or v_n.closed_until > now() then
    return jsonb_build_object('why', 'cerrado', 'person', servicio.person_answer(p_person));
  end if;
  if extensions.crypt(servicio.person_pin_mixed(p_pin), v_n.hash) <> v_n.hash then
    update servicio.person_pin n set wrong = n.wrong + 1,
      closed_until = case n.wrong + 1 when 5 then now() + interval '1 minute' when 10 then now() + interval '5 minutes'
                                      when 15 then now() + interval '15 minutes' end
     where n.workspace_id = p_person.workspace_id and n.person_id = p_person.id
    returning n.* into v_n;
    return jsonb_build_object('why', 'pin', 'tries_left', 4 - (v_n.wrong + 4) % 5, 'person', servicio.person_answer(p_person));
  end if;
  update servicio.person_pin n set wrong = 0, closed_until = null
   where n.workspace_id = p_person.workspace_id and n.person_id = p_person.id and (n.wrong > 0 or n.closed_until is not null);
  return null;
end;
$$;
comment on function servicio.pin_refused(servicio.person, text) is
  'Tries a PIN and counts it: null when it is hers, else {why, tries_left, person}. Granted to nobody. 0120.';
revoke all on function servicio.pin_refused(servicio.person, text) from public, anon, authenticated;

create function public.set_person_pin(p_workspace_id uuid, p_person_id uuid, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_p servicio.person%rowtype := servicio.person_mine(p_workspace_id, p_person_id, true);
begin
  if v_p.id is null or not servicio.person_works(v_p) then
    raise exception 'set_person_pin: nobody with that id works there' using errcode = '22023';
  end if;
  if p_pin is null then
    delete from servicio.person_pin n where n.workspace_id = p_workspace_id and n.person_id = v_p.id;
    return servicio.person_answer(v_p);
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false) then
    raise exception 'set_person_pin: the team is not offered now' using errcode = 'TD024';
  end if;
  if p_pin !~ '^[0-9]{4,6}$' then
    raise exception 'set_person_pin: four to six digits' using errcode = '22023';
  end if;
  insert into servicio.person_pin as n (workspace_id, person_id, hash, set_by)
  values (p_workspace_id, v_p.id, extensions.crypt(servicio.person_pin_mixed(p_pin), extensions.gen_salt('bf', 10)), auth.uid())
  on conflict (workspace_id, person_id) do update
     set hash = excluded.hash, set_at = now(), set_by = excluded.set_by, wrong = 0, closed_until = null;
  return servicio.person_answer(v_p);
end;
$$;
comment on function public.set_person_pin(uuid, uuid, text) is
  'A PIN of four to six digits for a person, or none (null): the owner for anybody, a manager for who is '
  'not one, and who has an account her own. It opens one that was closed. No function ever answers a '
  'PIN. Answers her as my_team does. 42501, 22023, TD024 switched off. 0120.';

create function public.link_person(p_workspace_id uuid, p_person_id uuid, p_account_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keep servicio.person%rowtype;
  v_gone servicio.person%rowtype;
  v_s    record;
begin
  if not coalesce(public.has_role(p_workspace_id, 'owner'), false) then
    raise exception 'link_person: only the owner' using errcode = '42501';
  end if;
  select p.* into v_keep from servicio.person p where p.workspace_id = p_workspace_id and p.id = p_person_id for update;
  select p.* into v_gone from servicio.person p where p.workspace_id = p_workspace_id and p.id = p_account_id for update;
  -- Said again after a lost reply.
  if v_keep.user_id is not null and v_gone.id is null then
    return servicio.person_answer(v_keep);
  end if;
  if v_keep.id is null or v_keep.user_id is not null or v_gone.user_id is null then
    raise exception 'link_person: a person with no account, and the one of an account' using errcode = '22023';
  end if;

  update servicio.person_turn t set person_id = v_keep.id where t.workspace_id = p_workspace_id and t.person_id = v_gone.id;
  for v_s in select s.signed, s.slot from servicio.signatures() s loop
    execute format('update servicio.%I set %I = $1 where workspace_id = $2 and %I = $3', v_s.signed, v_s.slot || '_person', v_s.slot || '_person')
      using v_keep.id, p_workspace_id, v_gone.id;
  end loop;
  delete from servicio.person p where p.workspace_id = p_workspace_id and p.id = v_gone.id;
  update servicio.person p set user_id = v_gone.user_id, name = null, level = null, removed_at = null
   where p.workspace_id = p_workspace_id and p.id = v_keep.id
  returning p.* into v_keep;
  return servicio.person_answer(v_keep);
end;
$$;
comment on function public.link_person(uuid, uuid, uuid) is
  'The owner says that a person with no account (p_person_id) and the one of an account that joined '
  '(p_account_id) are the same: she keeps her id, her posts and her PIN, takes the account''s name and '
  'level, and what either signed is hers. Answers her as my_team does. 42501, 22023. 0120.';

create function public.open_turn(p_workspace_id uuid, p_turn jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
$$;
comment on function public.open_turn(uuid, jsonb) is
  'A person enters on a device: p_turn is {id (made on the device), person_id, pin, at}, or with no signal '
  '{id, person_id, checked (aparato, sin_revisar), at}, sent when it returns. Answers {entered: true, turn, '
  'checked, person} or {entered: false, why: pin (with tries_left before it closes), cerrado or '
  'sin_pin, person}. What was signed in that turn before it arrived becomes hers. 42501, 22023. 0120.';

create function public.close_turn(p_workspace_id uuid, p_turn_id uuid, p_at timestamptz default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update servicio.person_turn t set closed_at = coalesce(t.closed_at, greatest(least(coalesce(p_at, now()), now()), t.opened_at))
   where t.workspace_id = p_workspace_id and t.id = p_turn_id and t.by_user = auth.uid();
  return found;
end;
$$;
comment on function public.close_turn(uuid, uuid, timestamptz) is
  'Whose login it is says that a turn ended; true, or false when there is no such turn of hers. What '
  'arrives later and was done in it is still that person''s. 0120.';

revoke all on function public.my_team(uuid)                           from public, anon;
revoke all on function public.save_person(uuid, jsonb)                from public, anon;
revoke all on function public.remove_person(uuid, uuid)               from public, anon;
revoke all on function public.set_person_pin(uuid, uuid, text)        from public, anon;
revoke all on function public.link_person(uuid, uuid, uuid)           from public, anon;
revoke all on function public.open_turn(uuid, jsonb)                  from public, anon;
revoke all on function public.close_turn(uuid, uuid, timestamptz)     from public, anon;
grant execute on function public.my_team(uuid)                           to authenticated;
grant execute on function public.save_person(uuid, jsonb)                to authenticated;
grant execute on function public.remove_person(uuid, uuid)               to authenticated;
grant execute on function public.set_person_pin(uuid, uuid, text)        to authenticated;
grant execute on function public.link_person(uuid, uuid, uuid)           to authenticated;
grant execute on function public.open_turn(uuid, jsonb)                  to authenticated;
grant execute on function public.close_turn(uuid, uuid, timestamptz)     to authenticated;
