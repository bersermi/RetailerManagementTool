-- ============================================================================
-- 0121 — what each post may do, held by the database
-- ============================================================================
-- `E3-5` of delivery 3 (team and till) of Wera Cocina, and the permission table of its proposal.
--
-- ⚠️ BORN OFF with `0120`'s switch `equipo`: off, nothing here refuses anything.
--
-- WHAT IS HERE:
--   1. `servicio.post_powers()`: the table itself, one row per post and thing done. ⚠️ THE ONE
--      PLACE IT IS WRITTEN: the functions below ask it, and the app reads it with `my_powers`.
--   2. `servicio.power(…)`: what the person who signs may do, and `servicio.must(…)`, which
--      refuses it; a sale already made is kept and marked.
--   3. `allow_once`: whoever runs the kitchen puts her PIN on the same device, for one thing.
--   4. What the owner lets her manager do: promotions and card, numbers, team. None, until she
--      says so: today they are the owner's alone.
--   5. The functions that write, each asking first.
--
-- ⚠️ WHO HAS NO POSTS AND HER OWN ACCOUNT IS AS SHE WAS. Posts limit; without them nothing changes.
--
-- ⚠️ A TURN GIVES MORE THAN ITS LOGIN ONLY IF THE DATABASE CHECKED ITS PIN, while it is open
-- and for 16 hours. Checked by the device, or not at all, a manager is nobody special: what
-- needs a PIN needs it. So a copied turn, or a device that lies, gives nothing.
--
-- ⚠️ A PERMISSION IS FOR ONE THING: the refund, the discount or the line it names, up to the
-- amount she saw, by the login she gave it to. Sent again after a lost reply, it still holds.
--
-- ⚠️ A SALE ALREADY MADE IS NEVER REFUSED by a post, a PIN or a turn. One sent again answers as
-- always. An order, a line added or a payment that says WHEN it happened (`taken_at`, `at`,
-- `p_at`) happened, perhaps with no signal and before her post was changed: it is kept, and
-- marked for whoever runs the kitchen (`servicio.against_post`, read with
-- `done_against_post`). With no moment it is asked now, and is refused. Money given back and
-- discounts are not sales: those wait for a PIN, and `TD038` loses nothing.
--
-- THE REFUSALS (custom SQLSTATEs reach PostgREST as a 400):
--   TD040  her post does not do that. ⚠️ NOT 42501: a phone with a queue reads that one as a
--          sign-in it lost, and would hold back every sale behind the one refused
--   TD038  it needs the PIN of whoever runs the kitchen: `allow_once`, then again
--   TD039  the turn it was done in has not arrived: send it, then again
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): what a build calls keeps its
-- arguments and answers, and off refuses nothing new.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. The table
-- ----------------------------------------------------------------------------
-- '' is who has her own account and no posts: today's helper. si, pin (with the permission of
-- whoever runs the kitchen), domicilio (an order to be delivered); not here, no.
create function servicio.post_powers()
returns table (post text, what text, may text)
language sql
immutable
set search_path = ''
as $$
  values
    -- Taking an order, adding to it, changing or cancelling what is not paid.
    ('', 'pedir', 'si'),       ('caja', 'pedir', 'si'),     ('mesas', 'pedir', 'si'),
    ('', 'cobrar', 'si'),      ('caja', 'cobrar', 'si'),    ('mesas', 'cobrar', 'si'),  ('reparto', 'cobrar', 'domicilio'),
    -- Cancelling or giving back what is paid.
    ('', 'devolver', 'si'),    ('caja', 'devolver', 'pin'), ('mesas', 'devolver', 'pin'),
    ('', 'descuento', 'si'),   ('caja', 'descuento', 'pin'), ('mesas', 'descuento', 'pin'),
    -- Saying that the kitchen is on it, or that it is ready.
    ('', 'comandas', 'si'),    ('cocina', 'comandas', 'si'),
    ('', 'agotar', 'si'),      ('caja', 'agotar', 'si'),    ('mesas', 'agotar', 'si'),  ('cocina', 'agotar', 'si'),
    -- The till's: opening and counting it; money in and out; the drawer with no sale. What
    -- should be in it is for whoever runs the kitchen alone, so it is not here.
    ('', 'caja', 'si'),        ('caja', 'caja', 'si'),
    ('', 'movimiento', 'pin'), ('caja', 'movimiento', 'pin'),
    ('', 'cajon', 'pin'),      ('caja', 'cajon', 'pin'),
    ('', 'compras', 'si'),     ('compras', 'compras', 'si')
$$;

-- What whoever runs the kitchen may do besides: the manager, the last three if the owner lets her.
create function servicio.level_powers()
returns table (what text, manager text)
language sql
immutable
set search_path = ''
as $$
  values ('ver_esperado', 'si'), ('menu', 'si'), ('historial', 'si'), ('sucursales', 'no'),
         ('promociones', 'regla'), ('numeros', 'regla'), ('equipo', 'regla')
$$;

create table servicio.manager_rule (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  what         text not null,
  set_at       timestamptz not null default now(),
  set_by       uuid not null,

  primary key (workspace_id, what),
  constraint manager_rule_what check (what in ('promociones', 'numeros', 'equipo'))
);
comment on table servicio.manager_rule is
  'What the owner lets her manager do: a row is a yes, none a no. 0121.';
revoke all on servicio.manager_rule from public, anon, authenticated;

create table servicio.permit (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  what         text not null,
  target_id    uuid not null,
  amount       numeric(12,2),
  person_id    uuid not null,
  by_user      uuid not null,
  given_at     timestamptz not null default now(),
  used_at      timestamptz,

  primary key (workspace_id, what, target_id),
  foreign key (workspace_id, person_id) references servicio.person (workspace_id, id) on delete cascade,
  constraint permit_what check (what in ('devolver', 'descuento', 'movimiento', 'cajon'))
);
comment on table servicio.permit is
  'A permission given with a PIN for one thing: what, which (the id of the refund, the discount, the order or '
  'the line), up to how much, by whom, and under which login. Never deleted, and once used never given again: it says who allowed it. 0121.';
revoke all on servicio.permit from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 2. What she may do
-- ----------------------------------------------------------------------------
create function servicio.manager_may(p_workspace_id uuid, p_what text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false)
     and exists (select 1 from servicio.manager_rule r where r.workspace_id = p_workspace_id and r.what = p_what)
$$;

-- The owner; or the manager, if the owner lets her. In place of `has_role(…, 'owner')`.
create function servicio.runs(p_workspace_id uuid, p_what text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(p_workspace_id, 'owner')
      or (public.has_role(p_workspace_id, 'manager') and servicio.manager_may(p_workspace_id, p_what))
$$;

-- si, pin, domicilio, no; or turno: it needs the turn, which has not arrived.
create function servicio.power(p_workspace_id uuid, p_turn uuid, p_what text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_t      servicio.person_turn%rowtype;
  v_p      servicio.person%rowtype;
  v_level  text;
  v_posts  text[];
  v_sure   boolean := true;
  v_may    text;
begin
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false) then
    return 'si';
  end if;
  if p_turn is not null then
    select t.* into v_t from servicio.person_turn t where t.workspace_id = p_workspace_id and t.id = p_turn;
  end if;
  if v_t.by_user = auth.uid() then
    select p.* into v_p from servicio.person p where p.workspace_id = p_workspace_id and p.id = v_t.person_id;
    v_sure  := v_t.checked = 'pin' and v_t.closed_at is null and v_t.created_at > now() - interval '16 hours'
               and servicio.person_works(v_p);
    v_level := case when v_sure then servicio.person_level(v_p) else 'staff' end;
    -- With no posts, or a manager not proved to be one: any post's.
    v_posts := case when servicio.person_level(v_p) <> 'staff' or v_p.posts = '{}'
                    then array['caja', 'mesas', 'cocina', 'reparto', 'compras'] else v_p.posts end;
  else
    select p.* into v_p from servicio.person p where p.workspace_id = p_workspace_id and p.user_id = auth.uid();
    v_level := public.my_role(p_workspace_id)::text;
    -- A device with nobody entered does the ordinary of any post; what needs a PIN needs it.
    v_posts := case when servicio.is_device(auth.uid()) then array['caja', 'mesas', 'cocina', 'reparto', 'compras']
                    when v_p.posts <> '{}' then v_p.posts else array[''] end;
  end if;

  if v_level = 'owner' then
    return 'si';
  elsif exists (select 1 from servicio.level_powers() l where l.what = p_what) then
    return case when v_level <> 'manager' then 'no'
                else (select case l.manager when 'regla' then case when servicio.manager_may(p_workspace_id, p_what) then 'si' else 'no' end
                                            else l.manager end from servicio.level_powers() l where l.what = p_what) end;
  elsif v_level = 'manager' then
    return 'si';
  end if;
  select w.may into v_may from servicio.post_powers() w where w.what = p_what and w.post = any (v_posts)
   order by array_position(array['si', 'domicilio', 'pin'], w.may) limit 1;
  if v_may = 'pin' and p_turn is not null and v_t.id is null then
    return 'turno';
  end if;
  return coalesce(v_may, 'no');
end;
$$;

-- ⚠️ REFUSES what she may not. Silent for a business that is not hers: the function it stands in
-- front of says so. p_target and p_amount are what a permission has to name.
create function servicio.must(p_workspace_id uuid, p_turn uuid, p_what text, p_target uuid default null, p_amount numeric default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_may text;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    return;
  end if;
  v_may := servicio.power(p_workspace_id, p_turn, p_what);
  if v_may = 'si' then
    return;
  elsif v_may = 'turno' then
    raise exception 'the turn this was done in has not arrived' using errcode = 'TD039';
  elsif v_may = 'pin' then
    update servicio.permit m set used_at = coalesce(m.used_at, now())
     where m.workspace_id = p_workspace_id and m.what = p_what
       and m.target_id = p_target and m.by_user = auth.uid() and (p_amount is null or m.amount >= p_amount);
    if found then
      return;
    end if;
    raise exception 'it needs the PIN of whoever runs the kitchen' using errcode = 'TD038';
  end if;
  raise exception 'her post does not do that: %', p_what using errcode = 'TD040';
end;
$$;

comment on function servicio.post_powers() is
  'What each post may do, the one place it is written: si, pin or domicilio; not listed, no. Granted to nobody. 0121.';
comment on function servicio.level_powers() is
  'What only the owner and her manager do: si, no, or regla (if the owner lets her). Granted to nobody. 0121.';
comment on function servicio.manager_may(uuid, text) is
  'Whether the owner lets her manager do one of the three. Granted to nobody. 0121.';
comment on function servicio.runs(uuid, text) is
  'The owner, or her manager if the owner lets her. Granted to nobody. 0121.';
comment on function servicio.power(uuid, uuid, text) is
  'What the person who signs may do: si, pin, domicilio, no or turno. Granted to nobody. 0121.';
comment on function servicio.must(uuid, uuid, text, uuid, numeric) is
  'Refuses what the person who signs may not do: TD040, TD038 or TD039. Granted to nobody. 0121.';
revoke all on function servicio.post_powers()                              from public, anon, authenticated;
revoke all on function servicio.level_powers()                             from public, anon, authenticated;
revoke all on function servicio.manager_may(uuid, text)                    from public, anon, authenticated;
revoke all on function servicio.runs(uuid, text)                           from public, anon, authenticated;
revoke all on function servicio.power(uuid, uuid, text)                    from public, anon, authenticated;
revoke all on function servicio.must(uuid, uuid, text, uuid, numeric)      from public, anon, authenticated;

-- What was already done by who may not: kept, and marked.
create table servicio.against_post (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  what         text not null,
  target_id    uuid not null,
  order_id     uuid not null,
  by_user      uuid not null,
  by_turn      uuid,
  happened_at  timestamptz not null,
  created_at   timestamptz not null default now(),

  primary key (workspace_id, what, target_id),
  constraint against_post_what check (what in ('pedido', 'renglon', 'pago'))
);
create index against_post_when on servicio.against_post (workspace_id, happened_at);
comment on table servicio.against_post is
  'An order, a line or a payment already made by who may not make it: kept as it came, and marked here for '
  'whoever runs the kitchen. Never deleted. 0121.';
revoke all on servicio.against_post from public, anon, authenticated;

-- For a sale: true when it is let in but has to be marked. p_happened: it says when it was.
create function servicio.sale_to_mark(p_workspace_id uuid, p_turn uuid, p_what text, p_happened boolean, p_home boolean default false)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_may text;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    return false;
  end if;
  v_may := servicio.power(p_workspace_id, p_turn, p_what);
  if v_may = 'si' or (v_may = 'domicilio' and p_home) then
    return false;
  elsif p_happened then
    return true;
  end if;
  raise exception 'her post does not do that: %', p_what using errcode = 'TD040';
end;
$$;
comment on function servicio.sale_to_mark(uuid, uuid, text, boolean, boolean) is
  'Whether a sale is by who may not make it: refused if it is asked now, true if it already happened. Granted to nobody. 0121.';
revoke all on function servicio.sale_to_mark(uuid, uuid, text, boolean, boolean) from public, anon, authenticated;

-- Whether who signs may read what only some may. Off, whoever runs the kitchen, as always.
create function servicio.may_read(p_workspace_id uuid, p_turn uuid, p_what text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(case when (select s.is_on from servicio.feature_switch s where s.name = 'equipo')
                       then p_workspace_id in (select public.my_workspaces()) and servicio.power(p_workspace_id, p_turn, p_what) = 'si'
                       else public.has_role(p_workspace_id, 'manager') end, false)
$$;
comment on function servicio.may_read(uuid, uuid, text) is
  'Whether who signs may read what only some may; with the team off, the owner and her manager. Granted to nobody. 0121.';
revoke all on function servicio.may_read(uuid, uuid, text) from public, anon, authenticated;

create function public.done_against_post(p_workspace_id uuid, p_from timestamptz, p_to timestamptz, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'historial') then
    raise exception 'done_against_post: whoever runs the kitchen' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('what', a.what, 'id', a.target_id, 'order_id', a.order_id, 'folio', o.folio, 'day', o.day,
                            'at', a.happened_at, 'arrived_at', a.created_at,
                            'by', servicio.signed(a.workspace_id, a.by_user, (select t.person_id from servicio.person_turn t
                                    where t.workspace_id = a.workspace_id and t.id = a.by_turn and t.by_user = a.by_user)))
                          order by a.happened_at, a.target_id), '[]'::jsonb)
            from servicio.against_post a
            join servicio.kitchen_order o on o.workspace_id = a.workspace_id and o.id = a.order_id
           where a.workspace_id = p_workspace_id and a.happened_at >= p_from and a.happened_at < p_to);
end;
$$;
comment on function public.done_against_post(uuid, timestamptz, timestamptz, uuid) is
  'Whoever runs the kitchen: the orders, lines and payments that arrived already made by who may not make them, '
  '[{what: pedido, renglon or pago, id, order_id, folio, day, at, arrived_at, by}]. 42501. 0121.';
revoke all on function public.done_against_post(uuid, timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.done_against_post(uuid, timestamptz, timestamptz, uuid) to authenticated;

create function public.my_powers(p_workspace_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'my_powers: that business is not one of yours' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'powers', (select jsonb_object_agg(w.what, servicio.power(p_workspace_id, p_turn, w.what))
                 from (select what from servicio.post_powers() union select what from servicio.level_powers()) w),
    -- What holds now: with the switch off, none.
    'manager', (select coalesce(jsonb_agg(r.what order by r.what), '[]'::jsonb) from servicio.manager_rule r
                 where r.workspace_id = p_workspace_id and servicio.manager_may(p_workspace_id, r.what)));
end;
$$;
comment on function public.my_powers(uuid, uuid) is
  'Any member: {powers: {pedir, cobrar, devolver, descuento, comandas, agotar, caja, movimiento, cajon, compras, '
  'ver_esperado, menu, historial, sucursales, promociones, numeros, equipo: si, pin, domicilio, no or turno}, '
  'manager: what the owner lets her manager do}, for the person of p_turn or of the login. While the team is '
  'switched off all are si, and only the functions'' own rules hold. 42501. 0121.';

create function public.set_manager_rules(p_workspace_id uuid, p_rules jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_what text;
begin
  if not coalesce(public.has_role(p_workspace_id, 'owner'), false) then
    raise exception 'set_manager_rules: only the owner' using errcode = '42501';
  end if;
  perform servicio.menu_keys(p_rules, 'the rules', array['promociones', 'numeros', 'equipo']);
  for v_what in select k from jsonb_object_keys(p_rules) k loop
    if jsonb_typeof(p_rules -> v_what) <> 'boolean' then
      raise exception 'set_manager_rules: each is true or false' using errcode = '22023';
    end if;
    if (p_rules ->> v_what)::boolean then
      insert into servicio.manager_rule (workspace_id, what, set_by) values (p_workspace_id, v_what, auth.uid()) on conflict do nothing;
    else
      delete from servicio.manager_rule r where r.workspace_id = p_workspace_id and r.what = v_what;
    end if;
  end loop;
  return (select coalesce(jsonb_agg(r.what order by r.what), '[]'::jsonb) from servicio.manager_rule r where r.workspace_id = p_workspace_id);
end;
$$;
comment on function public.set_manager_rules(uuid, jsonb) is
  'The owner lets her manager do, or not: {promociones, numeros, equipo: true or false}, a key left out stays. '
  'Answers those that are a yes. 42501, 22023. 0121.';


-- ----------------------------------------------------------------------------
-- 3. One permission, with a PIN
-- ----------------------------------------------------------------------------
create function public.allow_once(p_workspace_id uuid, p_permit jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_p       servicio.person%rowtype;
  v_what    text;
  v_pin     text;
  v_amount  numeric;
  v_targets uuid[];
  v_no      jsonb;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'allow_once: that business is not one of yours' using errcode = '42501';
  end if;
  perform servicio.menu_keys(p_permit, 'a permission', array['person_id', 'pin', 'what', 'targets', 'amount']);
  v_what   := servicio.menu_words(p_permit, 'what', 20, true);
  v_pin    := servicio.menu_words(p_permit, 'pin', 20, true);
  v_amount := servicio.menu_money(p_permit, 'amount', 0.01);
  select array_agg(servicio.menu_id(e, 'what it is for')) into v_targets from jsonb_array_elements(servicio.menu_list(p_permit, 'targets', 100)) e;
  if v_what not in ('devolver', 'descuento', 'movimiento', 'cajon') or v_targets is null then
    raise exception 'allow_once: devolver, descuento, movimiento or cajon, and what it is for' using errcode = '22023';
  end if;
  select p.* into v_p from servicio.person p
   where p.workspace_id = p_workspace_id and p.id = servicio.menu_id(p_permit -> 'person_id', 'who allows it');
  -- Said before the PIN is tried, so that it is no way to try somebody else's.
  if v_p.id is null or coalesce(servicio.person_level(v_p), 'staff') = 'staff' then
    return jsonb_build_object('allowed', false, 'why', 'no_puede');
  end if;
  v_no := servicio.pin_refused(v_p, v_pin);
  if v_no is not null then
    return jsonb_build_object('allowed', false) || v_no;
  end if;
  insert into servicio.permit as m (workspace_id, what, target_id, amount, person_id, by_user)
  select p_workspace_id, v_what, x, v_amount, v_p.id, auth.uid() from (select distinct unnest(v_targets) x) y
  on conflict (workspace_id, what, target_id) do update
     set amount = excluded.amount, person_id = excluded.person_id, by_user = excluded.by_user, given_at = now()
   where m.used_at is null;
  return jsonb_build_object('allowed', true, 'by', servicio.person_name(v_p));
end;
$$;
comment on function public.allow_once(uuid, jsonb) is
  'The owner or a manager puts her PIN on the device of who asks: p_permit is {person_id, pin, what (devolver, '
  'descuento, movimiento, cajon), targets (the ids of the refund, the discount, the order cancelled or its lines), '
  'amount (up to how much; a refund, a discount and a movement need it)}. Answers {allowed: true, by} or '
  '{allowed: false, why: no_puede, or as open_turn}. A wrong PIN counts as in open_turn. 42501, 22023. 0121.';

revoke all on function public.my_powers(uuid, uuid)            from public, anon;
revoke all on function public.set_manager_rules(uuid, jsonb)   from public, anon;
revoke all on function public.allow_once(uuid, jsonb)          from public, anon;
grant execute on function public.my_powers(uuid, uuid)            to authenticated;
grant execute on function public.set_manager_rules(uuid, jsonb)   to authenticated;
grant execute on function public.allow_once(uuid, jsonb)          to authenticated;


-- ----------------------------------------------------------------------------
-- 4. What the owner lets her manager do
-- ----------------------------------------------------------------------------
-- ⚠️ EACH AS IT WAS, but for the one line that asked for the owner.
create or replace function public.create_promotion(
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
  if p_workspace_id is null or not servicio.runs(p_workspace_id, 'promociones') then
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

create or replace function public.end_promotion(p_workspace_id uuid, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind public.workspace_kind;
begin
  if auth.uid() is null then
    raise exception 'end_promotion requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not servicio.runs(p_workspace_id, 'promociones') then
    raise exception 'end_promotion: only the kitchen''s owner ends a promotion' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'end_promotion: only a kitchen has promotions' using errcode = 'TD013';
  end if;
  update servicio.promotion p
     set ended_at = greatest(now(), p.created_at)
   where p.id = p_id and p.workspace_id = p_workspace_id and servicio.promotion_running(p);

  return public.kitchen_promotions(p_workspace_id);
end;
$$;

create or replace function public.undo_promotion(p_workspace_id uuid, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind  public.workspace_kind;
  v_found servicio.promotion%rowtype;
begin
  if auth.uid() is null then
    raise exception 'undo_promotion requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not servicio.runs(p_workspace_id, 'promociones') then
    raise exception 'undo_promotion: only the kitchen''s owner undoes a promotion' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'undo_promotion: only a kitchen has promotions' using errcode = 'TD013';
  end if;

  select * into v_found from servicio.promotion p
   where p.id = p_id and p.workspace_id = p_workspace_id
     for update;
  if found then
    if v_found.created_at <= now() - interval '2 minutes' then
      raise exception 'undo_promotion: too late to undo — end it today instead' using errcode = 'TD032';
    end if;
    delete from servicio.promotion p where p.id = v_found.id;
  end if;

  return public.kitchen_promotions(p_workspace_id);
end;
$$;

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
  if p_workspace_id is null or not servicio.runs(p_workspace_id, 'promociones') then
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

create or replace function public.set_card_terms(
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
  if p_workspace_id is null or not servicio.runs(p_workspace_id, 'promociones') then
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

create or replace function public.close_card(p_workspace_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind public.workspace_kind;
begin
  if auth.uid() is null then
    raise exception 'close_card requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not servicio.runs(p_workspace_id, 'promociones') then
    raise exception 'close_card: only the kitchen''s owner closes its card' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'close_card: only a kitchen has a loyalty card' using errcode = 'TD013';
  end if;

  insert into servicio.kitchen_feature as f (workspace_id, feature, state)
  values (p_workspace_id, 'tarjeta', 'off')
  on conflict (workspace_id, feature) do update
     set state = 'off',
         changed_at = case when f.state = 'off' then f.changed_at else now() end;

  -- The trigger closes it when the choice changes; this closes it when the choice
  -- was already off and the card open (a card can only be open with it on, so this
  -- is belt and braces, and a retry is nothing).
  update servicio.card_terms t
     set closed_at = now()
   where t.workspace_id = p_workspace_id and t.replaced_at is null and t.closed_at is null;

  return public.kitchen_card(p_workspace_id);
end;
$$;

create or replace function public.kitchen_numbers(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_kind public.workspace_kind;
begin
  if auth.uid() is null then
    raise exception 'kitchen_numbers requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not servicio.runs(p_workspace_id, 'numeros') then
    raise exception 'kitchen_numbers: only the kitchen''s owner reads its numbers' using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'kitchen_numbers: only a kitchen has these numbers' using errcode = 'TD013';
  end if;

  return servicio.kitchen_numbers_at(p_workspace_id, now());
end;
$$;

-- `0120`'s, whose manager now needs the owner's yes.
create or replace function servicio.person_mine(p_workspace_id uuid, p_person_id uuid, p_or_me boolean)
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
  if not servicio.runs(p_workspace_id, 'equipo')
     or (v_p.id is not null and servicio.person_level(v_p) <> 'staff' and not public.has_role(p_workspace_id, 'owner')) then
    raise exception 'that person is not yours to change' using errcode = '42501';
  end if;
  return v_p;
end;
$$;


-- ----------------------------------------------------------------------------
-- 5. The functions that write, each asking first
-- ----------------------------------------------------------------------------
-- What is paid of an order, held until the end so that nobody charges it meanwhile. Null: none of hers.
create function servicio.paid_now(p_workspace_id uuid, p_order_id uuid)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_o servicio.kitchen_order%rowtype;
begin
  select o.* into v_o from servicio.kitchen_order o
   where o.workspace_id = p_workspace_id and o.id = p_order_id and o.workspace_id in (select public.my_workspaces()) for update;
  if not found then
    return null;
  end if;
  return servicio.order_paid(v_o);
end;
$$;
comment on function servicio.paid_now(uuid, uuid) is
  'What is paid of an order, the order held until the end. Granted to nobody. 0121.';
revoke all on function servicio.paid_now(uuid, uuid) from public, anon, authenticated;

create or replace function public.take_order(p_workspace_id uuid, p_order jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mark   boolean := false;
  v_answer jsonb;
begin
  perform servicio.sign_as(p_turn);
  if not exists (select 1 from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id::text = lower(p_order ->> 'id')) then
    v_mark := servicio.sale_to_mark(p_workspace_id, p_turn, 'pedir', p_order ->> 'taken_at' is not null);
  end if;
  v_answer := servicio.take_order(p_workspace_id, p_order);
  if v_mark then
    insert into servicio.against_post (workspace_id, what, target_id, order_id, by_user, by_turn, happened_at)
    select o.workspace_id, 'pedido', o.id, o.id, auth.uid(), p_turn, o.taken_at
      from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = (v_answer ->> 'id')::uuid
    on conflict do nothing;
  end if;
  return v_answer;
end;
$$;

create or replace function public.change_order(p_workspace_id uuid, p_order_id uuid, p_change jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paid   numeric;
  v_line   text;
  v_new    text[];
  v_mark   boolean := false;
  v_answer jsonb;
begin
  perform servicio.sign_as(p_turn);
  v_paid := servicio.paid_now(p_workspace_id, p_order_id);
  -- A line of an order with money in it is given back; one with none is only changed.
  if v_paid > 0 and jsonb_typeof(p_change -> 'cancel') = 'array' then
    for v_line in select e ->> 'id' from jsonb_array_elements(p_change -> 'cancel') e where jsonb_typeof(e) = 'object' loop
      if exists (select 1 from servicio.kitchen_order_line l where l.workspace_id = p_workspace_id and l.id::text = lower(v_line) and l.cancelled_at is null) then
        perform servicio.must(p_workspace_id, p_turn, 'devolver', v_line::uuid);
      end if;
    end loop;
  end if;
  if jsonb_typeof(p_change -> 'add') = 'array' then
    select array_agg(lower(e ->> 'id')) into v_new from jsonb_array_elements(p_change -> 'add') e
     where jsonb_typeof(e) = 'object' and not exists (select 1 from servicio.kitchen_order_line l where l.workspace_id = p_workspace_id and l.id::text = lower(e ->> 'id'));
  end if;
  if v_new is not null then
    v_mark := servicio.sale_to_mark(p_workspace_id, p_turn, 'pedir', p_change ->> 'at' is not null);
  elsif v_paid = 0 and exists (select 1 from servicio.kitchen_order_line l
                                where l.workspace_id = p_workspace_id and l.order_id = p_order_id and l.cancelled_at is null
                                  and p_change -> 'cancel' @> jsonb_build_array(jsonb_build_object('id', l.id))) then
    perform servicio.must(p_workspace_id, p_turn, 'pedir');
  end if;
  v_answer := servicio.change_order(p_workspace_id, p_order_id, p_change);
  if v_mark then
    insert into servicio.against_post (workspace_id, what, target_id, order_id, by_user, by_turn, happened_at)
    select l.workspace_id, 'renglon', l.id, l.order_id, auth.uid(), p_turn, l.added_at
      from servicio.kitchen_order_line l where l.workspace_id = p_workspace_id and l.id::text = any (v_new)
    on conflict do nothing;
  end if;
  return v_answer;
end;
$$;

create or replace function public.cancel_order(p_workspace_id uuid, p_order_id uuid, p_reason text, p_at timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  if servicio.paid_now(p_workspace_id, p_order_id) = 0 then
    perform servicio.must(p_workspace_id, p_turn, 'pedir');
  elsif exists (select 1 from servicio.kitchen_order o where o.workspace_id = p_workspace_id and o.id = p_order_id and o.cancelled_at is null) then
    perform servicio.must(p_workspace_id, p_turn, 'devolver', p_order_id);
  end if;
  return servicio.cancel_order(p_workspace_id, p_order_id, p_reason, p_at);
end;
$$;

create or replace function public.pay_order(p_workspace_id uuid, p_order_id uuid, p_payments jsonb, p_at timestamptz default null, p_turn uuid default null)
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

create or replace function public.refund_payment(p_workspace_id uuid, p_payment_id uuid, p_refund jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  if not exists (select 1 from servicio.kitchen_payment y where y.workspace_id = p_workspace_id and y.id::text = lower(p_refund ->> 'id')) then
    perform servicio.must(p_workspace_id, p_turn, 'devolver', servicio.menu_id(p_refund -> 'id', 'a refund'),
                          coalesce(servicio.menu_money(p_refund, 'amount', 0), 0) + coalesce(servicio.menu_money(p_refund, 'tip', 0), 0));
  end if;
  return servicio.refund_payment(p_workspace_id, p_payment_id, p_refund);
end;
$$;

create or replace function public.discount_order(p_workspace_id uuid, p_order_id uuid, p_discount jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  if exists (select 1 from servicio.kitchen_order_discount d where d.workspace_id = p_workspace_id and d.id::text = lower(p_discount ->> 'id')) then
    -- One taken back asks nobody: more is owed again. One sent again is there already.
    perform servicio.must(p_workspace_id, p_turn, 'cobrar');
  else
    perform servicio.must(p_workspace_id, p_turn, 'descuento', servicio.menu_id(p_discount -> 'id', 'a discount'),
                          coalesce(servicio.menu_money(p_discount, 'amount', 0), 0));
  end if;
  return servicio.discount_order(p_workspace_id, p_order_id, p_discount);
end;
$$;

create or replace function public.set_order_state(p_workspace_id uuid, p_order_id uuid, p_state text, p_at timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  -- Handing it over, or back to the list, is anybody's.
  if p_state in ('preparando', 'listo') then
    perform servicio.must(p_workspace_id, p_turn, 'comandas');
  end if;
  return servicio.set_order_state(p_workspace_id, p_order_id, p_state, p_at);
end;
$$;

alter function public.describe_order(uuid, uuid, jsonb) set schema servicio;
revoke all on function servicio.describe_order(uuid, uuid, jsonb) from public, anon, authenticated;
create function public.describe_order(p_workspace_id uuid, p_order_id uuid, p_details jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  perform servicio.must(p_workspace_id, p_turn, 'pedir');
  return servicio.describe_order(p_workspace_id, p_order_id, p_details);
end;
$$;
comment on function public.describe_order(uuid, uuid, jsonb, uuid) is
  'Any member who works at its place and may take orders corrects an order''s name, note or hour; p_turn is the '
  'turn of who does it, or none. What it answers and refuses is on servicio.describe_order. 0118, 0121.';
revoke all on function public.describe_order(uuid, uuid, jsonb, uuid) from public, anon;
grant execute on function public.describe_order(uuid, uuid, jsonb, uuid) to authenticated;

alter function public.set_dish_out(uuid, text, uuid, boolean, timestamptz) set schema servicio;
revoke all on function servicio.set_dish_out(uuid, text, uuid, boolean, timestamptz) from public, anon, authenticated;
create function public.set_dish_out(p_workspace_id uuid, p_what text, p_id uuid, p_out boolean, p_at timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform servicio.sign_as(p_turn);
  perform servicio.must(p_workspace_id, p_turn, 'agotar');
  return servicio.set_dish_out(p_workspace_id, p_what, p_id, p_out, p_at);
end;
$$;
comment on function public.set_dish_out(uuid, text, uuid, boolean, timestamptz, uuid) is
  'Any member whose post does it marks a dish, a size or an option out for today, or back; p_turn is the turn of '
  'who does it, or none. What it answers and refuses is on servicio.set_dish_out. 0113, 0121.';
revoke all on function public.set_dish_out(uuid, text, uuid, boolean, timestamptz, uuid) from public, anon;
grant execute on function public.set_dish_out(uuid, text, uuid, boolean, timestamptz, uuid) to authenticated;
