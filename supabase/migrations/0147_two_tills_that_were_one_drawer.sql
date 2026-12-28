-- ============================================================================
-- 0147 — two tills that were one drawer. Card 211 of the board, on `0124`.
--
-- Two phones with no signal each open the same drawer, and its float is counted twice. Joined, they are read as one: the float
-- whoever runs the kitchen says there was, once; every movement, charge and count of both, each with its hour and who made it.
--
-- ⚠️ NO SWITCH OF ITS OWN: nothing here answers without `caja` (`0124`), which is off.
-- ⚠️⚠️ NO TILL IS WRITTEN OVER. Joining is a row (`servicio.till_join`); what each till has keeps saying the till it was sent to, so taking
--    the row back leaves every figure as it was, and a charge that arrives late from a phone that never knew is still counted.
-- ⚠️ IT CAN HIDE MONEY THAT IS MISSING: two real drawers read as one with half the float. So it is only for whoever may see what there
--    should be, it is said in *Quién hizo qué*, and `preview` answers what it would leave before anything is written.
-- ⚠️ WHAT WAS COUNTED WAS THE WHOLE DRAWER, so what there should have been at each count is worked out over both.
--
-- WHICH ONE STAYS, and with it whether what is left is open: of two open, the one opened first. Of one closed and one open, the closed
-- one, unless the open one had money or a count after that. Of two closed, the one closed last. A closing of 0 never
-- stays before one with money, or an open one. The other's closing is then a count more.
--
-- TAKEN BACK until somebody counts it. Neither for a till closed more than seven days ago: its sheet was sent.
-- ============================================================================

create table servicio.till_join (
  workspace_id uuid not null,
  id           uuid not null,
  -- The one that stays, and the one read inside it.
  till_id      uuid not null,
  joined_id    uuid not null,
  -- What the drawer started with, and what the two said between them.
  float        numeric(12,2) not null,
  floats_were  numeric(12,2) not null,
  joined_at    timestamptz not null default now(),
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,
  -- Taken back.
  cancelled_at        timestamptz,
  cancelled_by        uuid,
  cancelled_by_turn   uuid,
  cancelled_by_person uuid,

  primary key (workspace_id, id),
  foreign key (workspace_id, till_id)   references servicio.till (workspace_id, id) on delete cascade,
  foreign key (workspace_id, joined_id) references servicio.till (workspace_id, id) on delete cascade,
  constraint till_join_two check (till_id <> joined_id),
  constraint till_join_float check (float >= 0),
  constraint till_join_back check ((cancelled_at is null) = (cancelled_by is null))
);
create unique index till_join_once on servicio.till_join (workspace_id, joined_id) where cancelled_at is null;
create index till_join_into on servicio.till_join (workspace_id, till_id) where cancelled_at is null;
create index till_join_joined on servicio.till_join (workspace_id, joined_id);
comment on table servicio.till_join is
  'Two tills that were one drawer: till_id is read with joined_id inside it, from float. Never edited nor deleted: it is taken back (cancelled_at). 0147.';
revoke all on servicio.till_join from public, anon, authenticated;

-- A closing that arrived after its till was joined, of when the other went on: a count, and the drawer is not closed by it.
alter table servicio.till_count add column gave_way boolean not null default false;
alter table servicio.till_count add constraint till_count_gave_way check (not (gave_way and closes));
comment on column servicio.till_count.gave_way is 'It was sent as a closing, and arrived once its till was joined with one that went on: it is a count more. 0147.';

create function servicio.till_join_is_kept()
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
  elsif to_jsonb(new) - array['by_person', 'cancelled_at', 'cancelled_by', 'cancelled_by_turn', 'cancelled_by_person']
          = to_jsonb(old) - array['by_person', 'cancelled_at', 'cancelled_by', 'cancelled_by_turn', 'cancelled_by_person']
        and (old.cancelled_at is null or (new.cancelled_at, new.cancelled_by) = (old.cancelled_at, old.cancelled_by)) then
    return new;
  end if;
  raise exception 'two tills joined are taken apart, never written over' using errcode = '42501';
end;
$$;
comment on function servicio.till_join_is_kept() is 'A joining is taken back once and nothing else of it changes. Granted to nobody. 0147.';
revoke all on function servicio.till_join_is_kept() from public, anon, authenticated;
create trigger till_join_kept before update or delete on servicio.till_join for each row execute function servicio.till_join_is_kept();
create trigger till_join_signed before insert or update on servicio.till_join for each row execute function servicio.sign_row();
create trigger announced after insert or update or delete on servicio.till_join for each row execute function servicio.announce_change('caja');


-- ----------------------------------------------------------------------------
-- 1. Which are read as one
-- ----------------------------------------------------------------------------
create function servicio.till_root(p_workspace_id uuid, p_till_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  with recursive up (id, n) as (
    select p_till_id, 0
    union all
    select j.till_id, up.n + 1 from up join servicio.till_join j on j.workspace_id = p_workspace_id and j.joined_id = up.id and j.cancelled_at is null where up.n < 50
  )
  select up.id from up order by up.n desc limit 1
$$;
-- Itself and those read inside it.
create function servicio.till_parts(p_workspace_id uuid, p_till_id uuid)
returns table (id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive down (id, n) as (
    select servicio.till_root(p_workspace_id, p_till_id), 0
    union all
    select j.joined_id, down.n + 1 from down join servicio.till_join j on j.workspace_id = p_workspace_id and j.till_id = down.id and j.cancelled_at is null where down.n < 50
  )
  select down.id from down
$$;
create function servicio.till_is_joined(p_workspace_id uuid, p_till_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from servicio.till_join j where j.workspace_id = p_workspace_id and j.joined_id = p_till_id and j.cancelled_at is null)
$$;
-- The last joining there is in one, which is the one that can be taken back.
create function servicio.till_last_join(p_workspace_id uuid, p_till_id uuid)
returns servicio.till_join
language sql
stable
security definer
set search_path = ''
as $$
  select j from servicio.till_join j
   where j.workspace_id = p_workspace_id and j.cancelled_at is null and j.till_id = servicio.till_root(p_workspace_id, p_till_id)
   order by j.joined_at desc, j.id desc limit 1
$$;
create function servicio.till_opened_at(p_workspace_id uuid, p_till_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select min(t.opened_at) from servicio.till_parts(p_workspace_id, p_till_id) p join servicio.till t on t.workspace_id = p_workspace_id and t.id = p.id
$$;
create function servicio.till_float(p_workspace_id uuid, p_till_id uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((servicio.till_last_join(p_workspace_id, p_till_id)).float,
                  (select t.float from servicio.till t where t.workspace_id = p_workspace_id and t.id = p_till_id))
$$;
-- Why the last joining of one cannot be taken back; null, it can.
create function servicio.till_not_apart(p_join servicio.till_join)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_join.id is distinct from (servicio.till_last_join(p_join.workspace_id, p_join.till_id)).id then 'otra'
    when exists (select 1 from servicio.till_parts(p_join.workspace_id, p_join.till_id) p
                   join servicio.till_count c on c.workspace_id = p_join.workspace_id and c.till_id = p.id where c.counted_at >= p_join.joined_at) then 'contada'
    when exists (select 1 from servicio.till_count c
                  where c.workspace_id = p_join.workspace_id and c.till_id = p_join.till_id and c.closes and c.counted_at < now() - interval '7 days') then 'hace_mucho'
  end
$$;
comment on function servicio.till_root(uuid, uuid)        is 'The till one is read as: itself, or the one it was joined into. Granted to nobody. 0147.';
comment on function servicio.till_parts(uuid, uuid)       is 'Every till read as the same one, itself first. Granted to nobody. 0147.';
comment on function servicio.till_is_joined(uuid, uuid)   is 'Whether a till is read inside another. Granted to nobody. 0147.';
comment on function servicio.till_last_join(uuid, uuid)   is 'The last joining there is in a till. Granted to nobody. 0147.';
comment on function servicio.till_opened_at(uuid, uuid)   is 'When a drawer was first opened. Granted to nobody. 0147.';
comment on function servicio.till_float(uuid, uuid)       is 'What a drawer started with: its own, or what was said when it was joined. Granted to nobody. 0147.';
comment on function servicio.till_not_apart(servicio.till_join) is 'Why a joining cannot be taken back: otra (a later one is), contada or hace_mucho. Null, it can. Granted to nobody. 0147.';
revoke all on function servicio.till_root(uuid, uuid)      from public, anon, authenticated;
revoke all on function servicio.till_parts(uuid, uuid)     from public, anon, authenticated;
revoke all on function servicio.till_is_joined(uuid, uuid) from public, anon, authenticated;
revoke all on function servicio.till_last_join(uuid, uuid) from public, anon, authenticated;
revoke all on function servicio.till_opened_at(uuid, uuid) from public, anon, authenticated;
revoke all on function servicio.till_float(uuid, uuid)     from public, anon, authenticated;
revoke all on function servicio.till_not_apart(servicio.till_join) from public, anon, authenticated;


-- ⚠️ Cash charged there while two of a drawer's tills were open and no other, by a phone that had not said which: it went to neither
-- (`till_of_payment`), and it is in the drawer. Nothing is written on it, so taken apart it is in none again.
create function servicio.till_loose(p_workspace_id uuid, p_till_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with p as materialized (select x.id from servicio.till_parts(p_workspace_id, p_till_id) x),
  s as materialized (
    select t.opened_at, coalesce(c.counted_at, 'infinity'::timestamptz) as shut_at, t.id in (select p.id from p) as is_mine, t.location_id
      from servicio.till t left join servicio.till_count c on c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes
     where t.workspace_id = p_workspace_id and t.location_id = (select r.location_id from servicio.till r where r.workspace_id = p_workspace_id and r.id = p_till_id)
  )
  select y.id
    from servicio.kitchen_payment y
    left join servicio.kitchen_order o on o.workspace_id = y.workspace_id and o.id = y.order_id
    left join public.reservation r on r.workspace_id = y.workspace_id and r.id = y.reservation_id
   where (select count(*) from p) > 1 and y.workspace_id = p_workspace_id and y.method = 'efectivo' and y.till_id is null
     and y.taken_at >= (select min(s.opened_at) from s where s.is_mine)
     and coalesce(o.location_id, r.location_id) = (select min(s.location_id::text)::uuid from s)
     and (select count(*) filter (where s.is_mine) > 1 and count(*) filter (where not s.is_mine) = 0
            from s where s.opened_at <= y.taken_at and s.shut_at >= y.taken_at)
$$;
comment on function servicio.till_loose(uuid, uuid) is
  'The cash charged with no till while only those of one drawer were open, and more than one: it is in that drawer. Granted to nobody. 0147.';
revoke all on function servicio.till_loose(uuid, uuid) from public, anon, authenticated;

-- A closing of nothing in one of two that were a drawer is no count of it: the app told her to put 0 there.
create function servicio.till_count_was_nothing(p_count servicio.till_count)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_count.counted = 0 and case when p_count.gave_way then (servicio.till_last_join(p_count.workspace_id, p_count.till_id)).id is not null
                                      else p_count.closes and servicio.till_is_joined(p_count.workspace_id, p_count.till_id) end
$$;
comment on function servicio.till_count_was_nothing(servicio.till_count) is
  'Whether a count is the 0 put in one of two tills that were one drawer: nothing is missing by it. Granted to nobody. 0147.';
revoke all on function servicio.till_count_was_nothing(servicio.till_count) from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 2. What `0124` and `0126` answer, over all of them. With none joined, as before
-- ----------------------------------------------------------------------------
create or replace function servicio.till_cash(p_workspace_id uuid, p_till_id uuid)
returns table (what text, amount numeric, at timestamptz, arrived_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with p as materialized (select x.id from servicio.till_parts(p_workspace_id, p_till_id) x)
  select 'fondo', servicio.till_float(p_workspace_id, t.id), servicio.till_opened_at(p_workspace_id, t.id), t.created_at
    from servicio.till t where t.workspace_id = p_workspace_id and t.id = servicio.till_root(p_workspace_id, p_till_id)
  union all
  select m.kind, case m.kind when 'retiro' then - m.amount else m.amount end, m.moved_at, m.created_at
    from servicio.till_movement m where m.workspace_id = p_workspace_id and m.till_id in (select p.id from p)
  union all
  -- The tip is in the drawer with the rest.
  select case y.kind when 'devolucion' then 'devuelto' else 'cobrado' end,
         case y.kind when 'devolucion' then - (y.amount + y.tip) else y.amount + y.tip end, y.taken_at, y.created_at
    from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.method = 'efectivo'
     and (y.till_id in (select p.id from p) or y.id in (select l from servicio.till_loose(p_workspace_id, p_till_id) l))
$$;
comment on function servicio.till_cash(uuid, uuid) is
  'Every movement of cash of a till, and of those joined with it, with its sign: fondo, entrada, retiro, cobrado, devuelto. Granted to nobody. 0124, 0147.';

create or replace function servicio.till_answer(p_till servicio.till, p_sees boolean, p_works boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', p_till.id, 'location_id', p_till.location_id, 'name', p_till.name, 'opened_at', servicio.till_opened_at(p_till.workspace_id, p_till.id),
           'closed_at', (select c.counted_at from servicio.till_count c where c.workspace_id = p_till.workspace_id and c.till_id = p_till.id and c.closes))
    || case when not (p_sees or p_works) then '{}'::jsonb else jsonb_build_object(
         'float', servicio.till_float(p_till.workspace_id, p_till.id)::text, 'opened_by', servicio.signed(p_till.workspace_id, p_till.by_user, p_till.by_person),
         'opened_how', servicio.signed_how(p_till.workspace_id, p_till.by_user, p_till.by_turn),
         'movements', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'amount', m.amount::text, 'reason', m.reason, 'at', m.moved_at,
                                 'by', servicio.signed(m.workspace_id, m.by_user, m.by_person), 'how', servicio.signed_how(m.workspace_id, m.by_user, m.by_turn),
                                 'allowed_by', (select servicio.person_name(p) from servicio.permit a join servicio.person p on p.workspace_id = a.workspace_id and p.id = a.person_id
                                                 where a.workspace_id = m.workspace_id and a.what = 'movimiento' and a.target_id = m.id))
                               order by m.moved_at, m.created_at, m.id), '[]'::jsonb)
                         from servicio.till_movement m where m.workspace_id = p_till.workspace_id and m.till_id in (select q.id from servicio.till_parts(p_till.workspace_id, p_till.id) q)),
         -- ⚠️ `closes`, only what closed this one. `closed_other`: it closed one joined with it, and is a count more.
         'counts', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'closes', c.closes and c.till_id = p_till.id, 'counted', c.counted::text, 'note', c.note, 'at', c.counted_at,
                                 'by', servicio.signed(c.workspace_id, c.by_user, c.by_person), 'how', servicio.signed_how(c.workspace_id, c.by_user, c.by_turn))
                               || case when (c.closes and c.till_id <> p_till.id) or (c.gave_way and (servicio.till_last_join(c.workspace_id, c.till_id)).id is not null) then jsonb_build_object('closed_other', true) else '{}'::jsonb end
                               || case when not p_sees or servicio.till_count_was_nothing(c) then '{}'::jsonb else jsonb_build_object(
                                    'expected', e.expected::text, 'difference', (c.counted - e.expected)::text,
                                    -- What reached the database after it was counted, of what was there by then.
                                    'late', (select coalesce(sum(k.amount), 0)::numeric(12,2) from servicio.till_cash(c.workspace_id, c.till_id) k
                                              where k.at <= c.counted_at and k.arrived_at > c.created_at)::text) end
                               order by c.counted_at, c.created_at, c.id), '[]'::jsonb)
                      from servicio.till_count c, lateral (select servicio.till_expected(c.workspace_id, c.till_id, c.counted_at) as expected) e
                     where c.workspace_id = p_till.workspace_id and c.till_id in (select q.id from servicio.till_parts(p_till.workspace_id, p_till.id) q)),
         -- Those joined with it, the first one first; none, and it is an empty list.
         'joined', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'till_id', t.id, 'name', t.name, 'opened_at', t.opened_at,
                                 'opened_by', servicio.signed(t.workspace_id, t.by_user, t.by_person), 'float', t.float::text, 'said', j.float::text,
                                 'floats_were', j.floats_were::text, 'at', j.joined_at,
                                 'by', servicio.signed(j.workspace_id, j.by_user, j.by_person), 'how', servicio.signed_how(j.workspace_id, j.by_user, j.by_turn),
                                 'apart', servicio.till_not_apart(j) is null) order by j.joined_at, j.id), '[]'::jsonb)
                      from servicio.till_join j join servicio.till t on t.workspace_id = j.workspace_id and t.id = j.joined_id
                     where j.workspace_id = p_till.workspace_id and j.cancelled_at is null and j.joined_id in (select q.id from servicio.till_parts(p_till.workspace_id, p_till.id) q))) end
    || case when not p_sees then '{}'::jsonb else (
         select jsonb_build_object('expected', servicio.till_expected(p_till.workspace_id, p_till.id)::text,
                  'charged',  coalesce(sum(k.amount) filter (where k.what = 'cobrado'), 0)::numeric(12,2)::text,
                  'refunded', coalesce(- sum(k.amount) filter (where k.what = 'devuelto'), 0)::numeric(12,2)::text,
                  -- Cash that a phone with no signal took after it was counted: outside its difference.
                  'after_closing', coalesce(sum(k.amount) filter (where k.at > (select c.counted_at from servicio.till_count c
                                     where c.workspace_id = p_till.workspace_id and c.till_id = p_till.id and c.closes)), 0)::numeric(12,2)::text)
           from servicio.till_cash(p_till.workspace_id, p_till.id) k) end
$$;

-- ⚠️ Whichever of them is asked for, the one it is read as is answered.
create or replace function servicio.till_said(p_till servicio.till, p_turn uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select servicio.till_answer(t, servicio.may_read(p_till.workspace_id, p_turn, 'ver_esperado'), servicio.power(p_till.workspace_id, p_turn, 'caja') = 'si')
    from servicio.till t where t.workspace_id = p_till.workspace_id and t.id = servicio.till_root(p_till.workspace_id, p_till.id)
$$;
comment on function servicio.till_said(servicio.till, uuid) is
  'servicio.till_answer for who signs, of the till this one is read as. Granted to nobody. 0124, 0147.';

create or replace function servicio.till_of_payment()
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
  -- ⚠️ Said as it was sent, though it be one read inside another: taken apart, it is its own again.
  if v_said is not null and not exists (select 1 from servicio.till t
      where t.workspace_id = new.workspace_id and t.id = v_said and t.location_id is distinct from v_place) then
    new.till_id := v_said;
    return new;
  end if;
  select case when count(*) = 1 then min(t.id::text)::uuid end into new.till_id
    from servicio.till t
    left join servicio.till_count c on c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes
   where t.workspace_id = new.workspace_id and t.location_id = v_place and not servicio.till_is_joined(t.workspace_id, t.id)
     and servicio.till_opened_at(t.workspace_id, t.id) <= new.taken_at
     and (c.id is null or c.counted_at >= new.taken_at);
  return new;
end;
$$;

-- The till one is read as, held until the end. ⚠️ Read again once held: two may have been joined while this waited.
create function servicio.till_mine_whole(p_workspace_id uuid, p_till_id uuid)
returns servicio.till
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t    servicio.till%rowtype := servicio.till_mine(p_workspace_id, p_till_id);
  v_root uuid := servicio.till_root(p_workspace_id, p_till_id);
begin
  while v_root <> v_t.id loop
    v_t    := servicio.till_mine(p_workspace_id, v_root);
    v_root := servicio.till_root(p_workspace_id, v_root);
  end loop;
  return v_t;
end;
$$;
comment on function servicio.till_mine_whole(uuid, uuid) is
  'servicio.till_mine of the till one is read as. Granted to nobody. 0147.';
revoke all on function servicio.till_mine_whole(uuid, uuid) from public, anon, authenticated;

create or replace function public.move_till(p_workspace_id uuid, p_till_id uuid, p_movement jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t    servicio.till%rowtype := servicio.till_mine_whole(p_workspace_id, p_till_id);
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
  v_at := greatest(least(coalesce(v_at, now()), now()), (select t.opened_at from servicio.till t where t.workspace_id = p_workspace_id and t.id = p_till_id));
  -- A closed till was counted: what a phone sends late is of when it was tapped, and what is after that is not its.
  select c.counted_at into v_shut from servicio.till_count c where c.workspace_id = p_workspace_id and c.till_id = v_t.id and c.closes;
  if v_at > v_shut then
    return jsonb_build_object('moved', false, 'why', 'cerrada', 'till', servicio.till_said(v_t, p_turn));
  end if;
  insert into servicio.till_movement (workspace_id, id, till_id, kind, amount, reason, moved_at, by_user)
  values (p_workspace_id, v_m.id, p_till_id, v_m.kind, v_m.amount, v_m.reason, v_at, auth.uid());
  return jsonb_build_object('moved', true, 'till', servicio.till_said(v_t, p_turn));
end;
$$;

create or replace function public.count_till(p_workspace_id uuid, p_till_id uuid, p_count jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t    servicio.till%rowtype := servicio.till_mine_whole(p_workspace_id, p_till_id);
  v_to   uuid := v_t.id;
  v_c    servicio.till_count%rowtype;
  v_old  servicio.till_count%rowtype;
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
  v_c.closes     := (p_count ->> 'closes')::boolean;
  v_c.counted_at := least(coalesce(servicio.order_moment(p_count, 'at'), now()), now());
  select c.* into v_old from servicio.till_count c where c.workspace_id = p_workspace_id and c.id = v_c.id;
  if found then
    if v_old.till_id not in (p_till_id, v_t.id) or (v_old.counted, v_old.closes) is distinct from (v_c.counted, v_c.closes and not v_old.gave_way) then
      raise exception 'count_till: another count has that id' using errcode = '22023';
    end if;
    return jsonb_build_object('counted', true, 'till', servicio.till_said(v_t, p_turn));
  end if;
  perform servicio.must(p_workspace_id, p_turn, 'caja');
  -- ⚠️ Counted before they were joined, by a phone that sends it now: it closes the one it says, as it did then, and not the two.
  if v_t.id <> p_till_id and v_c.counted_at < (select j.joined_at from servicio.till_join j where j.workspace_id = p_workspace_id and j.joined_id = p_till_id and j.cancelled_at is null) then
    v_to := p_till_id;
  end if;
  -- ⚠️ And of the one that stayed: had it been there when they were joined, `join_tills` would have asked this of it. A closing of nothing, or
  -- of before the other went on, closes no drawer.
  if v_c.closes and v_t.id = p_till_id and exists (
       select 1 from servicio.till_join j
        where j.workspace_id = p_workspace_id and j.till_id = v_t.id and j.cancelled_at is null and v_c.counted_at < j.joined_at
          and (v_c.counted = 0
               or exists (select 1 from servicio.till_parts(p_workspace_id, v_t.id) q
                           where q.id <> v_t.id
                             and (exists (select 1 from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.till_id = q.id and y.method = 'efectivo' and y.taken_at > v_c.counted_at)
                                  or exists (select 1 from servicio.till_movement m where m.workspace_id = p_workspace_id and m.till_id = q.id and m.moved_at > v_c.counted_at)
                                  or exists (select 1 from servicio.till_count k where k.workspace_id = p_workspace_id and k.till_id = q.id and k.counted_at > v_c.counted_at))))) then
    v_c.closes   := false;
    v_c.gave_way := true;
  end if;
  if exists (select 1 from servicio.till_count c where c.workspace_id = p_workspace_id and c.till_id = v_to and c.closes) then
    return jsonb_build_object('counted', false, 'why', 'cerrada', 'till', servicio.till_said(v_t, p_turn));
  end if;
  insert into servicio.till_count (workspace_id, id, till_id, closes, gave_way, counted, note, counted_at, by_user)
  values (p_workspace_id, v_c.id, v_to, v_c.closes, coalesce(v_c.gave_way, false), v_c.counted, v_c.note,
          greatest(v_c.counted_at, (select t.opened_at from servicio.till t where t.workspace_id = p_workspace_id and t.id = v_to)), auth.uid());
  return jsonb_build_object('counted', true, 'till', servicio.till_said(v_t, p_turn));
end;
$$;

create or replace function servicio.payments_of(p_workspace_id uuid, p_till_id uuid)
returns table (id uuid, kind text, method text, amount numeric, tip numeric, by_user uuid, by_person uuid, sale uuid, location_id uuid, in_till boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with p as materialized (select x.id from servicio.till_parts(p_workspace_id, p_till_id) x)
  select y.id, y.kind, y.method, y.amount, y.tip, y.by_user, y.by_person, coalesce(y.order_id, y.reservation_id), t.location_id,
         coalesce(y.till_id in (select p.id from p), false) or y.id in (select l from servicio.till_loose(p_workspace_id, p_till_id) l)
    from servicio.till t
    left join servicio.till_count c on c.workspace_id = t.workspace_id and c.till_id = t.id and c.closes
    join servicio.kitchen_payment y on y.workspace_id = t.workspace_id and y.taken_at <= coalesce(c.counted_at, now())
    left join servicio.kitchen_order o on o.workspace_id = y.workspace_id and o.id = y.order_id
    left join public.reservation r on r.workspace_id = y.workspace_id and r.id = y.reservation_id
   where t.workspace_id = p_workspace_id and t.id = p_till_id
     and (y.till_id in (select p.id from p)
          -- ⚠️ A till said by a phone and not opened yet is no till: `my_tills` counts it the same.
          or (not exists (select 1 from servicio.till x where x.workspace_id = y.workspace_id and x.id = y.till_id)
              and y.taken_at >= servicio.till_opened_at(t.workspace_id, t.id) and coalesce(o.location_id, r.location_id) = t.location_id))
$$;

create or replace function public.till_sheet(p_workspace_id uuid, p_till_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_t   servicio.till%rowtype;
  v_end timestamptz;
  v_in  uuid[];
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'ver_esperado') then
    raise exception 'till_sheet: whoever runs the kitchen' using errcode = '42501';
  end if;
  select t.* into v_t from servicio.till t
   where t.workspace_id = p_workspace_id and t.id = servicio.till_root(p_workspace_id, p_till_id) and t.location_id in (select public.my_locations());
  if not found then
    raise exception 'till_sheet: that till is not at one of your kitchens' using errcode = '42501';
  end if;
  v_in  := array(select x.id from servicio.till_parts(p_workspace_id, v_t.id) x);
  v_end := (select c.counted_at from servicio.till_count c where c.workspace_id = p_workspace_id and c.till_id = v_t.id and c.closes);
  return (
    select jsonb_build_object(
      'till', servicio.till_answer(v_t, true, true),
      'cash', jsonb_build_object('float', servicio.till_float(p_workspace_id, v_t.id)::text,
                'in',  (select coalesce(sum(m.amount), 0)::numeric(12,2)::text from servicio.till_movement m
                         where m.workspace_id = p_workspace_id and m.till_id = any (v_in) and m.kind = 'entrada' and (v_end is null or m.moved_at <= v_end)),
                'out', (select coalesce(sum(m.amount), 0)::numeric(12,2)::text from servicio.till_movement m
                         where m.workspace_id = p_workspace_id and m.till_id = any (v_in) and m.kind = 'retiro' and (v_end is null or m.moved_at <= v_end)),
                'charged',  coalesce(sum(y.amount) filter (where y.in_till and y.kind = 'pago'), 0)::numeric(12,2)::text,
                'tips',     coalesce(sum(y.tip) filter (where y.in_till and y.kind = 'pago'), 0)::numeric(12,2)::text,
                'refunded', coalesce(sum(y.amount + y.tip) filter (where y.in_till and y.kind = 'devolucion'), 0)::numeric(12,2)::text,
                'expected', servicio.till_expected(p_workspace_id, v_t.id, v_end)::text),
      'others', (select coalesce(jsonb_agg(jsonb_build_object('method', o.method, 'charged', o.charged::text, 'tips', o.tips::text, 'refunded', o.refunded::text)
                                 order by array_position(array['tarjeta', 'transferencia', 'plataforma'], o.method)), '[]'::jsonb)
                   from (select z.method, coalesce(sum(z.amount) filter (where z.kind = 'pago'), 0)::numeric(12,2) as charged,
                                coalesce(sum(z.tip) filter (where z.kind = 'pago'), 0)::numeric(12,2) as tips,
                                coalesce(sum(z.amount + z.tip) filter (where z.kind = 'devolucion'), 0)::numeric(12,2) as refunded
                           from servicio.payments_of(p_workspace_id, v_t.id) z where z.method <> 'efectivo' group by z.method) o),
      'outside', coalesce(sum(case y.kind when 'devolucion' then - (y.amount + y.tip) else y.amount + y.tip end)
                          filter (where y.method = 'efectivo' and not y.in_till), 0)::numeric(12,2)::text,
      'shared', exists (select 1 from servicio.till u
                          left join servicio.till_count c on c.workspace_id = u.workspace_id and c.till_id = u.id and c.closes
                         where u.workspace_id = p_workspace_id and u.location_id = v_t.location_id and u.id <> all (v_in)
                           and u.opened_at < coalesce(v_end, now()) and coalesce(c.counted_at, 'infinity') > servicio.till_opened_at(p_workspace_id, v_t.id)),
      'people', servicio.charged_by(p_workspace_id, v_t.id))
      from servicio.payments_of(p_workspace_id, v_t.id) y);
end;
$$;

-- Said again as the database holds them, with what is named here changed and nothing else.
do $$
declare
  v_one  record;
  v_def  text;
  v_said text;
begin
  for v_one in
    select * from (values
      ('public',   'open_till',  'and lower(t.name) = lower(v_t.name)', 'and lower(t.name) = lower(v_t.name) and not servicio.till_is_joined(t.workspace_id, t.id)'),
      ('public',   'my_tills',   E'from servicio.till t\n               where t.workspace_id = p_workspace_id',
                                 E'from servicio.till t\n               where not servicio.till_is_joined(t.workspace_id, t.id) and t.workspace_id = p_workspace_id'),
      ('public',   'my_tills',   E'and y.method = ''efectivo''\n            and not exists',
                                 E'and y.method = ''efectivo''\n            and y.id not in (select l from servicio.till_join j, servicio.till_loose(j.workspace_id, j.till_id) l where j.workspace_id = p_workspace_id and j.cancelled_at is null)\n            and not exists'),
      -- And by place (`0146`).
      ('public',   'my_tills',   E'and y.method = ''efectivo''\n                    and not exists',
                                 E'and y.method = ''efectivo''\n                    and y.id not in (select l from servicio.till_join j, servicio.till_loose(j.workspace_id, j.till_id) l where j.workspace_id = p_workspace_id and j.cancelled_at is null)\n                    and not exists'),
      -- One read inside another is not open: only the drawer it is in keeps a place from closing.
      ('public',   'save_place', 'from servicio.till t where t.workspace_id = p_workspace_id and t.location_id = v_id',
                                 'from servicio.till t where t.workspace_id = p_workspace_id and t.location_id = v_id and not servicio.till_is_joined(t.workspace_id, t.id)'),
      ('servicio', 'history_of', 'and c.counted <> e.expected', 'and c.counted <> e.expected and not servicio.till_count_was_nothing(c)'),
      ('public',   'kitchen_sales', 'and c.till_id = t.id and c.closes', 'and c.till_id = t.id and c.closes and not servicio.till_is_joined(t.workspace_id, t.id)'),
      ('servicio', 'signatures', $a$('till_count', 'by', 'by_user')$a$, $a$('till_count', 'by', 'by_user'),
         ('till_join', 'by', 'by_user'), ('till_join', 'cancelled_by', 'cancelled_by')$a$),
      ('servicio', 'history_of', E'  union all\n  select ''fuera_de_puesto''', $a$  union all
  -- `0147`: two tills joined, with what the float came down by; and taken apart.
  select 'caja_junta', j.id, j.joined_at, t.location_id, j.floats_were - j.float, null, j.by_user, j.by_person, j.by_turn, null, null, t.id, null, t.name
    from servicio.till_join j join servicio.till t on t.workspace_id = j.workspace_id and t.id = j.till_id
   where j.workspace_id = p_workspace_id and j.joined_at >= p_from and j.joined_at < p_to
  union all
  select 'caja_separa', j.id, j.cancelled_at, t.location_id, j.floats_were - j.float, null, j.cancelled_by, j.cancelled_by_person, j.cancelled_by_turn, null, null, t.id, null, t.name
    from servicio.till_join j join servicio.till t on t.workspace_id = j.workspace_id and t.id = j.till_id
   where j.workspace_id = p_workspace_id and j.cancelled_at >= p_from and j.cancelled_at < p_to
  union all
  select 'fuera_de_puesto'$a$)
    ) as x (s, f, before, after)
  loop
    select pg_get_functiondef(p.oid) into strict v_def from pg_proc p where p.pronamespace = v_one.s::regnamespace and p.proname = v_one.f;
    v_said := replace(v_def, v_one.before, v_one.after);
    if (length(v_said) - length(v_def)) is distinct from (length(v_one.after) - length(v_one.before)) then
      raise exception '0147: % does not say once what is changed in it', v_one.f;
    end if;
    execute v_said;
  end loop;
end;
$$;


-- ----------------------------------------------------------------------------
-- 3. Joining them, and taking them apart
-- ----------------------------------------------------------------------------
create function public.join_tills(p_workspace_id uuid, p_join jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_j       servicio.till_join%rowtype;
  v_was     servicio.till_join%rowtype;
  v_a       servicio.till%rowtype;
  v_b       servicio.till%rowtype;
  v_x       servicio.till%rowtype;
  v_one     uuid;
  v_two     uuid;
  v_shut_a  servicio.till_count%rowtype;
  v_shut_b  servicio.till_count%rowtype;
  v_before  jsonb;
  v_two_counts boolean;
  v_after   jsonb;
begin
  if auth.uid() is null or p_workspace_id is null or not servicio.may_read(p_workspace_id, p_turn, 'ver_esperado') then
    raise exception 'join_tills: whoever runs the kitchen' using errcode = '42501';
  end if;
  perform servicio.sign_as(p_turn);
  perform servicio.menu_keys(p_join, 'a joining', array['id', 'till_id', 'other_id', 'float', 'preview']);
  v_j.id    := servicio.menu_id(p_join -> 'id', 'a joining');
  v_j.float := servicio.menu_money(p_join, 'float', 0);
  v_one     := servicio.menu_id(p_join -> 'till_id', 'a till');
  v_two     := servicio.menu_id(p_join -> 'other_id', 'the other');
  if v_j.float is null or v_one = v_two or (p_join ? 'preview' and p_join -> 'preview' is distinct from 'true'::jsonb) then
    raise exception 'join_tills: two tills, what the drawer started with, and preview is true or is not there' using errcode = '22023';
  end if;
  -- ⚠️ Held in one order, whichever was said first; and nothing is opened at that place meanwhile.
  v_a := servicio.till_mine_whole(p_workspace_id, least(v_one, v_two));
  v_b := servicio.till_mine_whole(p_workspace_id, greatest(v_one, v_two));
  if v_a.location_id <> v_b.location_id then
    raise exception 'join_tills: two of one place' using errcode = '22023';
  end if;
  select j.* into v_was from servicio.till_join j where j.workspace_id = p_workspace_id and j.id = v_j.id;
  if found then
    if v_was.float <> v_j.float or (v_was.cancelled_at is null and v_a.id <> v_b.id) then
      raise exception 'join_tills: another joining has that id' using errcode = '22023';
    end if;
    -- ⚠️ Sent again once somebody took them apart: they are two.
    if v_was.cancelled_at is not null then
      return jsonb_build_object('joined', false, 'why', 'separadas', 'before', jsonb_build_array(servicio.till_said(v_a, p_turn), servicio.till_said(v_b, p_turn)));
    end if;
    return jsonb_build_object('joined', true, 'till', servicio.till_said(v_a, p_turn));
  end if;
  -- Another phone joined them already.
  if v_a.id = v_b.id then
    return jsonb_build_object('joined', false, 'why', 'ya', 'till', servicio.till_said(v_a, p_turn));
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'caja'), false) then
    raise exception 'join_tills: the till is not offered now' using errcode = 'TD024';
  end if;
  -- `v_a` is the one opened first.
  if (servicio.till_opened_at(p_workspace_id, v_b.id), v_b.id) < (servicio.till_opened_at(p_workspace_id, v_a.id), v_a.id) then
    v_x := v_a; v_a := v_b; v_b := v_x;
  end if;
  select c.* into v_shut_a from servicio.till_count c where c.workspace_id = p_workspace_id and c.till_id = v_a.id and c.closes;
  select c.* into v_shut_b from servicio.till_count c where c.workspace_id = p_workspace_id and c.till_id = v_b.id and c.closes;
  v_before := jsonb_build_array(servicio.till_said(v_a, p_turn), servicio.till_said(v_b, p_turn));
  -- One drawer is one while both were open.
  if v_shut_a.counted_at <= servicio.till_opened_at(p_workspace_id, v_b.id) then
    return jsonb_build_object('joined', false, 'why', 'no_a_la_vez', 'before', v_before);
  end if;
  if least(v_shut_a.counted_at, v_shut_b.counted_at) < now() - interval '7 days' then
    return jsonb_build_object('joined', false, 'why', 'hace_mucho', 'before', v_before);
  end if;
  -- ⚠️ Two that were each closed with money in them look like two drawers.
  v_two_counts := coalesce(v_shut_a.counted > 0 and v_shut_b.counted > 0, false);

  -- `v_a` is now the one that stays. ⚠️ A closing of nothing gives way: the app told her to count the drawer in one and put 0 in the other.
  if (case when v_shut_a.id is null and v_shut_b.id is null then false
          when v_shut_a.id is not null and v_shut_b.id is not null then
            (v_shut_b.counted > 0, v_shut_b.counted_at, v_b.id) > (v_shut_a.counted > 0, v_shut_a.counted_at, v_a.id)
          when v_shut_a.id is not null then v_shut_a.counted = 0 or servicio.till_went_on(p_workspace_id, v_b.id, v_shut_a.counted_at)
          else v_shut_b.counted > 0 and not servicio.till_went_on(p_workspace_id, v_a.id, v_shut_b.counted_at) end) then
    v_x := v_a; v_a := v_b; v_b := v_x;
  end if;

  begin
    insert into servicio.till_join (workspace_id, id, till_id, joined_id, float, floats_were, by_user)
    values (p_workspace_id, v_j.id, v_a.id, v_b.id, v_j.float,
            servicio.till_float(p_workspace_id, v_a.id) + servicio.till_float(p_workspace_id, v_b.id), auth.uid());
    v_after := servicio.till_said(v_a, p_turn);
    -- ⚠️ What it would leave is what it leaves: written, read and taken away.
    if p_join ? 'preview' then
      raise exception 'only to see' using errcode = 'TD049';
    end if;
  exception when sqlstate 'TD049' then
    return jsonb_build_object('joined', false, 'why', 'solo_ver', 'before', v_before, 'till', v_after, 'two_counts', v_two_counts);
  end;
  return jsonb_build_object('joined', true, 'before', v_before, 'till', v_after, 'two_counts', v_two_counts);
end;
$$;

create function servicio.till_went_on(p_workspace_id uuid, p_till_id uuid, p_after timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from servicio.till_cash(p_workspace_id, p_till_id) k where k.what <> 'fondo' and k.at > p_after)
      or exists (select 1 from servicio.till_parts(p_workspace_id, p_till_id) p join servicio.till_count c on c.workspace_id = p_workspace_id and c.till_id = p.id where c.counted_at > p_after)
$$;
comment on function servicio.till_went_on(uuid, uuid, timestamptz) is
  'Whether a till had cash or a count after a moment. Granted to nobody. 0147.';
revoke all on function servicio.till_went_on(uuid, uuid, timestamptz) from public, anon, authenticated;

create function public.split_tills(p_workspace_id uuid, p_join_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_j   servicio.till_join%rowtype;
  v_a   servicio.till%rowtype;
  v_b   servicio.till%rowtype;
  v_why text;
begin
  if auth.uid() is null or p_workspace_id is null or not servicio.may_read(p_workspace_id, p_turn, 'ver_esperado') then
    raise exception 'split_tills: whoever runs the kitchen' using errcode = '42501';
  end if;
  perform servicio.sign_as(p_turn);
  select j.* into v_j from servicio.till_join j where j.workspace_id = p_workspace_id and j.id = p_join_id;
  if not found then
    raise exception 'split_tills: there is no such joining' using errcode = '42501';
  end if;
  -- ⚠️ In the order `join_tills` holds them.
  v_a := servicio.till_mine(p_workspace_id, least(v_j.till_id, v_j.joined_id));
  v_b := servicio.till_mine(p_workspace_id, greatest(v_j.till_id, v_j.joined_id));
  select j.* into v_j from servicio.till_join j where j.workspace_id = p_workspace_id and j.id = p_join_id;
  if v_j.cancelled_at is null then
    v_why := servicio.till_not_apart(v_j);
    if v_why is not null then
      return jsonb_build_object('split', false, 'why', v_why, 'tills', jsonb_build_array(servicio.till_said(v_a, p_turn)));
    end if;
    update servicio.till_join j set cancelled_at = now(), cancelled_by = auth.uid() where j.workspace_id = p_workspace_id and j.id = p_join_id;
  end if;
  return jsonb_build_object('split', true, 'tills', jsonb_build_array(servicio.till_said(v_a, p_turn), servicio.till_said(v_b, p_turn)));
end;
$$;

comment on function public.join_tills(uuid, jsonb, uuid) is
  'Whoever may see what should be in a till: two tills of one place that were one drawer, read as one from here on. p_join is {id, till_id, other_id, '
  'float: what the drawer started with, preview: true to be told and write nothing}. Answers {joined: true, till, before: the two as they were, two_counts: '
  'each was closed with money in it} or {joined: false, why: solo_ver (the preview: till, before, two_counts), ya, separadas (that same joining, taken apart since), no_a_la_vez or hace_mucho}. The same id again answers the same. 42501, TD024, 22023. 0147.';
comment on function public.split_tills(uuid, uuid, uuid) is
  'Whoever may see what should be in a till: takes back the last joining of one, and each is as it was. Answers {split: true, tills: the two} or '
  '{split: false, why: otra (one after it), contada (counted since) or hace_mucho, tills}. 42501. 0147.';
revoke all on function public.join_tills(uuid, jsonb, uuid) from public, anon;
revoke all on function public.split_tills(uuid, uuid, uuid) from public, anon;
grant execute on function public.join_tills(uuid, jsonb, uuid) to authenticated;
grant execute on function public.split_tills(uuid, uuid, uuid) to authenticated;
