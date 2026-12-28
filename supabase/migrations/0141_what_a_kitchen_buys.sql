-- ============================================================================
-- 0141 — what a kitchen buys, from whom, and what it paid
-- ============================================================================
-- `E7-3` of Wera Cocina, its first card. ⚠️ BORN OFF, with a switch of Wera's own, `compras`: it is part of *Insumos* and not one more
-- thing to choose, but it keeps amounts and suppliers' names, so it is turned on apart, after the privacy notice says so.
--
-- WHAT IS HERE:
--   1. `servicio.supply_purchase` and `supply_purchase_line`: when, where, from whom, what, how much of it, and what was paid.
--   2. Who is told the amounts.
--   3. `kitchen_purchases`, `save_purchase`, `cancel_purchase`, `save_supplier`.
--
-- ⚠️ NOT WERA TIENDA'S `purchase`: every manager reads that one's prices, whatever the owner lets her see, and a login reads all it
-- wrote, which on a device several people share is everybody's. These two tables are granted to nobody. A supplier is Tienda's
-- `provider`, ⚠️ BY ITS NAME ALONE: nothing here reads or writes a phone, a contact nor an address.
--
-- ⚠️ THE AMOUNTS ARE FOR WHOEVER MAY SEE THE NUMBERS (`numeros`, `0121`): the owner, and her manager if she lets her. Who wrote a
-- purchase reads its amounts that same day, to put it right. Everybody else is told what was bought and not for how much.
--
-- ⚠️ NOTHING IS ASKED THAT SHE MAY NOT KNOW: how much of it, what each thing cost, the total and the supplier are each left out if she
-- does not say them. What is not said is not made up: a purchase with one line unpriced has no total unless she wrote it.
-- ⚠️ THE TAX IS WHAT THE TICKET SAYS (`tax_shown`), if she copies it: never asked for, never worked out. Amounts are as paid, tax in.
--
-- WHAT COMES IN: a line of a supply says *entró* of it (`supply_mark`, `0131`), with that line's id, and *hay* of what is not counted. Taken
-- back, it says *salió* at that same moment, so a count made since is not moved by either, and its *hay* stands no more.
-- ⚠️ THERE IS NEVER LESS THAN NOTHING: with more sold than was counted, something came in that nobody wrote, so what comes in next is all
-- there. Nothing is written for it: `supply_now` works it out each time, so what lands late or is taken back needs no mending.
-- ============================================================================

insert into servicio.feature_switch (name, is_on) values ('compras', false);


-- ----------------------------------------------------------------------------
-- 1. The two tables
-- ----------------------------------------------------------------------------
create table servicio.supply_purchase (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null,
  location_id  uuid not null references public.location (id) on delete cascade,
  -- Null, she did not say from whom.
  provider_id  uuid,
  -- When it was bought, by this database's clock as a mark's is.
  bought_at    timestamptz not null,
  -- Of the whole ticket, if she wrote it; else it is what its lines add up to.
  total        numeric(12,2),
  tax_shown    numeric(12,2),
  -- Of what was sent, so that the same id twice is the same purchase or is refused.
  payload      text not null,
  created_at   timestamptz not null default now(),
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,
  cancelled_at        timestamptz,
  cancelled_by        uuid,
  cancelled_by_turn   uuid,
  cancelled_by_person uuid,

  primary key (workspace_id, id),
  -- ⚠️ Not `restrict`: with the kitchen gone both go, and that would refuse it.
  foreign key (provider_id, workspace_id) references public.provider (id, workspace_id) on delete no action,
  constraint supply_purchase_total check (total >= 0),
  constraint supply_purchase_tax check (tax_shown >= 0),
  constraint supply_purchase_cancelled check ((cancelled_at is null) = (cancelled_by is null))
);
create index supply_purchase_last on servicio.supply_purchase (workspace_id, location_id, bought_at desc);
create index supply_purchase_provider on servicio.supply_purchase (workspace_id, provider_id);

create table servicio.supply_purchase_line (
  workspace_id uuid not null,
  id           uuid not null,
  purchase_id  uuid not null,
  -- Null, something that is not on her list.
  supply_id    uuid,
  -- As it was called then.
  name         text not null,
  -- All of it, in the base unit; null, she did not say.
  quantity     numeric(14,3),
  base_code    text references public.unit (code),
  unit_code    text references public.unit (code),
  -- How many sacks or boxes it came in, when it did.
  packs        integer,
  -- For all of it, as paid; null, she did not say.
  paid         numeric(12,2),
  position     integer not null default 0,

  primary key (workspace_id, id),
  foreign key (workspace_id, purchase_id) references servicio.supply_purchase (workspace_id, id) on delete cascade,
  foreign key (workspace_id, supply_id) references servicio.supply (workspace_id, id) on delete cascade,
  constraint supply_purchase_line_name check (char_length(name) between 1 and 60 and name ~ '\S'),
  constraint supply_purchase_line_quantity check (quantity > 0),
  constraint supply_purchase_line_unit check ((quantity is null) = (base_code is null) and (quantity is null) = (unit_code is null)),
  constraint supply_purchase_line_packs check (packs is null or (packs between 1 and 9999 and quantity is not null)),
  constraint supply_purchase_line_paid check (paid >= 0)
);
create index supply_purchase_line_of on servicio.supply_purchase_line (workspace_id, purchase_id);
create index supply_purchase_line_supply on servicio.supply_purchase_line (workspace_id, supply_id);

comment on table servicio.supply_purchase is
  'What a kitchen bought at once: when, where, from whom, and the ticket''s total and tax if she wrote them. Cancelled, never edited nor deleted. 0141.';
comment on table servicio.supply_purchase_line is
  'One thing of a purchase: the supply, how much of it in the base unit, and what was paid for it. Never edited nor deleted. 0141.';
revoke all on servicio.supply_purchase, servicio.supply_purchase_line from public, anon, authenticated;

create function servicio.purchase_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Who did it is completed when her turn arrives (`0120`).
  v_signs text[] := array['by_person', 'cancelled_by_person'];
begin
  if tg_op = 'DELETE' then
    if not exists (select 1 from public.workspace w where w.id = old.workspace_id) then
      return old;
    end if;
  elsif tg_table_name = 'supply_purchase' and to_jsonb(new) - v_signs = to_jsonb(old) - v_signs then
    return new;
  elsif tg_table_name = 'supply_purchase' and to_jsonb(old) ->> 'cancelled_at' is null and to_jsonb(new) ->> 'cancelled_at' is not null
        and to_jsonb(new) - v_signs - array['cancelled_at', 'cancelled_by', 'cancelled_by_turn'] = to_jsonb(old) - v_signs - array['cancelled_at', 'cancelled_by', 'cancelled_by_turn'] then
    return new;
  end if;
  raise exception 'a purchase stays as it was written: cancel it and write it again' using errcode = '42501';
end;
$$;
comment on function servicio.purchase_is_kept() is 'A purchase is cancelled once, and never edited nor deleted. Granted to nobody. 0141.';
revoke all on function servicio.purchase_is_kept() from public, anon, authenticated;
create trigger supply_purchase_kept before update or delete on servicio.supply_purchase for each row execute function servicio.purchase_is_kept();
create trigger supply_purchase_line_kept before update or delete on servicio.supply_purchase_line for each row execute function servicio.purchase_is_kept();
create trigger supply_purchase_signed before insert or update on servicio.supply_purchase for each row execute function servicio.sign_row();
create trigger announced after insert or update or delete on servicio.supply_purchase for each row execute function servicio.announce_change('insumos');

-- `0133`'s, with this one.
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
         ('till', 'by', 'by_user'), ('till_movement', 'by', 'by_user'), ('till_count', 'by', 'by_user'),
         ('supply_mark', 'by', 'by_user'),
         ('sitting', 'by', 'by_user'), ('sitting_event', 'by', 'by_user'),
         ('supply_purchase', 'by', 'by_user'), ('supply_purchase', 'cancelled_by', 'cancelled_by')
$$;


-- ----------------------------------------------------------------------------
-- 2. What is told, and to whom
-- ----------------------------------------------------------------------------
-- She wrote it today. ⚠️ With the team on, by a person who entered with her PIN, or by a login that is one person's: what a shared
-- device wrote with nobody entered is nobody's.
create function servicio.purchase_is_hers(p_purchase servicio.supply_purchase, p_turn uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_purchase.by_user = auth.uid()
     and (p_purchase.created_at at time zone z.zone)::date = (now() at time zone z.zone)::date
     and case when not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false) then true
              when exists (select 1 from servicio.person_turn t where t.workspace_id = p_purchase.workspace_id and t.id = p_turn and t.by_user = auth.uid())
              then exists (select 1 from servicio.person_turn t join servicio.person p on p.workspace_id = t.workspace_id and p.id = t.person_id
                            where t.workspace_id = p_purchase.workspace_id and t.id = p_turn and t.by_user = auth.uid() and t.person_id = p_purchase.by_person
                              and t.checked = 'pin' and t.closed_at is null and t.created_at > now() - interval '16 hours' and servicio.person_works(p))
              else not servicio.is_device(auth.uid())
                   and p_purchase.by_person = (select p.id from servicio.person p where p.workspace_id = p_purchase.workspace_id and p.user_id = auth.uid()) end
    from (select servicio.kitchen_zone(p_purchase.workspace_id) as zone) z
$$;

create function servicio.purchase_total(p_purchase servicio.supply_purchase)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_purchase.total, (select case when bool_and(l.paid is not null) then sum(l.paid) end from servicio.supply_purchase_line l
                                      where l.workspace_id = p_purchase.workspace_id and l.purchase_id = p_purchase.id))
$$;

-- ⚠️ Without `p_amounts` the keys of the money are not there at all: it cannot be read by whoever looks at the answer.
create function servicio.purchase_answer(p_purchase servicio.supply_purchase, p_amounts boolean, p_hers boolean, p_changes boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', p_purchase.id, 'location_id', p_purchase.location_id, 'at', p_purchase.bought_at,
      'supplier', (select v.name from public.provider v where v.workspace_id = p_purchase.workspace_id and v.id = p_purchase.provider_id),
      'by', servicio.signed(p_purchase.workspace_id, p_purchase.by_user, p_purchase.by_person),
      'cancelled_at', p_purchase.cancelled_at,
      'cancelled_by', case when p_purchase.cancelled_at is not null then servicio.signed(p_purchase.workspace_id, p_purchase.cancelled_by, p_purchase.cancelled_by_person) end,
      'may_cancel', p_purchase.cancelled_at is null and (p_hers or p_changes),
      'lines', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'supply_id', l.supply_id, 'name', l.name, 'unit', l.unit_code,
                         'quantity', servicio.supply_said(l.quantity, l.unit_code), 'packs', l.packs)
                         || case when p_amounts or p_hers then jsonb_build_object('paid', l.paid::text) else '{}'::jsonb end order by l.position, l.id), '[]'::jsonb)
                  from servicio.supply_purchase_line l where l.workspace_id = p_purchase.workspace_id and l.purchase_id = p_purchase.id))
    || case when p_amounts or p_hers then jsonb_build_object('total', servicio.purchase_total(p_purchase)::text, 'tax_shown', p_purchase.tax_shown::text) else '{}'::jsonb end
$$;

-- An amount in pesos, as text.
create function servicio.purchase_money(p_from jsonb, p_key text)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
begin
  if coalesce(jsonb_typeof(p_from -> p_key), 'null') = 'null' then
    return null;
  end if;
  if jsonb_typeof(p_from -> p_key) <> 'string' or (p_from ->> p_key) !~ '^[0-9]{1,7}(\.[0-9]{1,2})?$' then
    raise exception 'save_purchase: % is an amount in pesos, as text', p_key using errcode = '22023';
  end if;
  return (p_from ->> p_key)::numeric(12,2);
end;
$$;

comment on function servicio.purchase_is_hers(servicio.supply_purchase, uuid) is 'Whether who signs wrote this purchase today. Granted to nobody. 0141.';
comment on function servicio.purchase_total(servicio.supply_purchase) is
  'What a purchase cost: as she wrote it, or what its lines add up to; null while one has no amount. Granted to nobody. 0141.';
comment on function servicio.purchase_answer(servicio.supply_purchase, boolean, boolean, boolean) is
  'What the app is told of a purchase, its amounts only to who may read them. Granted to nobody. 0141.';
comment on function servicio.purchase_money(jsonb, text) is 'Reads an amount of a purchase. Granted to nobody. 0141.';
revoke all on function servicio.purchase_is_hers(servicio.supply_purchase, uuid)                       from public, anon, authenticated;
revoke all on function servicio.purchase_total(servicio.supply_purchase)                               from public, anon, authenticated;
revoke all on function servicio.purchase_answer(servicio.supply_purchase, boolean, boolean, boolean)   from public, anon, authenticated;
revoke all on function servicio.purchase_money(jsonb, text)                                            from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 3. Reading, writing, cancelling
-- ----------------------------------------------------------------------------
create function public.kitchen_purchases(p_workspace_id uuid, p_before timestamptz default null, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_amounts boolean;
  v_changes boolean;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_purchases: that kitchen is not one of yours' using errcode = '42501';
  end if;
  v_amounts := servicio.may_run(p_workspace_id, p_turn, 'numeros');
  v_changes := servicio.may_read(p_workspace_id, p_turn, 'menu');
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'compras'), false),
    'amounts', v_amounts,
    'changes', v_changes,
    'suppliers', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name) order by v.normalized_name, v.id), '[]'::jsonb)
                    from public.provider v where v.workspace_id = p_workspace_id and v.is_active and not v.is_generic),
    -- ⚠️ Thirty at a time, the latest first.
    'purchases', (select coalesce(jsonb_agg(servicio.purchase_answer(b, v_amounts, servicio.purchase_is_hers(b, p_turn), v_changes) order by b.bought_at desc, b.id desc), '[]'::jsonb)
                    from (select x.* from servicio.supply_purchase x
                           where x.workspace_id = p_workspace_id and x.location_id in (select public.my_locations()) and (p_before is null or x.bought_at < p_before)
                           order by x.bought_at desc, x.id desc limit 30) b));
end;
$$;

-- What a mark was written for: a purchase's line.
alter table servicio.supply_mark add column because_of uuid;
comment on column servicio.supply_mark.because_of is
  'Written by itself for that purchase line. Once that purchase is taken back it says nothing. 0141.';

create function servicio.mark_stands(p_workspace_id uuid, p_because_of uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_because_of is null or not exists (
    select 1 from servicio.supply_purchase_line l join servicio.supply_purchase b on b.workspace_id = l.workspace_id and b.id = l.purchase_id
     where l.workspace_id = p_workspace_id and l.id = p_because_of and b.cancelled_at is not null)
$$;
comment on function servicio.mark_stands(uuid, uuid) is 'Whether what was written for a purchase still says something: not once it is taken back. Granted to nobody. 0141.';
revoke all on function servicio.mark_stands(uuid, uuid) from public, anon, authenticated;

-- ⚠️ `0137`'s and `0131`'s own words with these things changed, and each change is counted.
do $$
declare
  v_one  record;
  v_def  text;
  v_said text;
begin
  for v_one in
    select * from (values
      ('servicio', 'supply_now', $a$and k.kind = 'estado'$a$, $a$and k.kind = 'estado' and servicio.mark_stands(k.workspace_id, k.because_of)$a$),
      ('servicio', 'supply_now', E'k.location_id = p_location_id\n     and (p_before', E'k.location_id = p_location_id and (k.kind <> ''estado'' or servicio.mark_stands(k.workspace_id, k.because_of))\n     and (p_before'),
      ('public', 'supply_marks', $a$'reason', k.reason,$a$, $a$'reason', case when k.kind = 'estado' and not servicio.mark_stands(k.workspace_id, k.because_of) then 'Compra cancelada' else k.reason end,$a$),
      -- With no count after another there is nothing to work out, and it refused the whole list (22004).
      ('public', 'supply_marks', $a$where k.kind = 'conteo') a,$a$, $a$where k.kind = 'conteo' having count(*) > 0) a,$a$),
      -- Before each that came in since the count and was not taken back: how far below nothing it was, and the furthest is what nobody wrote.
      -- Asked of the sales again only where it could have been.
      ('servicio', 'supply_now', E'      v_real := v_real - v_sold - v_wasted;\n    end if;\n', $a$      v_real := v_real - v_sold - v_wasted;
    end if;
    declare
      v_when  timestamptz[];
      v_was   numeric[];
      v_short numeric;
    begin
      select array_agg(m.marked_at order by m.n), array_agg(m.was order by m.n) into v_when, v_was
        from (select k.id, k.kind, k.marked_at, row_number() over w as n,
                     v_c.quantity + coalesce(sum(case k.kind when 'entrada' then k.quantity else - k.quantity end) over (w rows between unbounded preceding and 1 preceding), 0) as was
                from servicio.supply_mark k
               where k.workspace_id = p_supply.workspace_id and k.supply_id = p_supply.id and k.location_id = p_location_id
                 and k.kind in ('entrada', 'salida') and k.base_code = v_c.base_code
                 and (k.marked_at, k.created_at, k.id) > (v_c.marked_at, v_c.created_at, v_c.id)
                 and (p_before is null or k.marked_at < p_before)
              window w as (order by k.marked_at, k.created_at, k.id)) m
       where m.kind = 'entrada' and m.was < v_sold + v_wasted and servicio.mark_stands(p_supply.workspace_id, m.id);
      if v_when is not null then
        if v_sold + v_wasted > 0 then
          select max(x.sold + x.wasted - v_was[x.n]) into v_short
            from servicio.supplies_used(p_supply.workspace_id, p_location_id, array_fill(p_supply.id, array[cardinality(v_when)]),
                                        array_fill(v_c.marked_at, array[cardinality(v_when)]), v_when) x;
        else
          select max(- w) into v_short from unnest(v_was) w;
        end if;
        v_real := v_real + greatest(coalesce(v_short, 0), 0);
      end if;
    end;
$a$)
    ) as x (s, f, before, after)
  loop
    select pg_get_functiondef(p.oid) into strict v_def from pg_proc p where p.pronamespace = v_one.s::regnamespace and p.proname = v_one.f;
    v_said := replace(v_def, v_one.before, v_one.after);
    if length(v_said) - length(v_def) <> length(v_one.after) - length(v_one.before) then
      raise exception '0141: % does not say once what is changed in it', v_one.f;
    end if;
    execute v_said;
  end loop;
end;
$$;

create function public.save_purchase(p_workspace_id uuid, p_purchase jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b      servicio.supply_purchase%rowtype;
  v_l      servicio.supply_purchase_line%rowtype;
  v_i      servicio.supply%rowtype;
  v_e      jsonb;
  v_n      bigint;
  v_name   text;
  v_said   timestamptz;
  v_sent   timestamptz;
  v_moment timestamptz;
  v_sum    numeric := 0;
  v_came   boolean;
  v_now    jsonb;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'save_purchase: that kitchen is not one of yours' using errcode = '42501';
  end if;
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'save_purchase: only a kitchen buys here' using errcode = 'TD013';
  end if;
  perform servicio.sign_as(p_turn);
  perform servicio.must(p_workspace_id, p_turn, 'compras');
  perform servicio.menu_keys(p_purchase, 'a purchase', array['id', 'location_id', 'supplier', 'total', 'tax_shown', 'lines', 'at', 'sent']);
  v_b.workspace_id := p_workspace_id;
  v_b.id           := servicio.menu_id(p_purchase -> 'id', 'a purchase');
  v_b.location_id  := servicio.menu_id(p_purchase -> 'location_id', 'its place');
  v_name           := servicio.menu_words(p_purchase, 'supplier', 60, false);
  v_b.total        := servicio.purchase_money(p_purchase, 'total');
  v_b.tax_shown    := servicio.purchase_money(p_purchase, 'tax_shown');
  v_said           := servicio.order_moment(p_purchase, 'at');
  v_sent           := servicio.order_moment(p_purchase, 'sent');
  v_b.payload      := md5((p_purchase - 'sent')::text);
  if v_said is null or v_sent is null or jsonb_array_length(servicio.menu_list(p_purchase, 'lines', 100)) = 0 then
    raise exception 'save_purchase: what was bought, when, and when it was sent' using errcode = '22023';
  end if;
  if regexp_replace(v_name, '[\s().+-]', '', 'g') ~ '[0-9]{7}' then
    raise exception 'save_purchase: a supplier is a name, never a phone nor an account' using errcode = '22023';
  end if;
  if v_b.location_id not in (select public.my_locations())
     or not exists (select 1 from public.location l where l.id = v_b.location_id and l.workspace_id = p_workspace_id) then
    raise exception 'save_purchase: you do not work at that place' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('supplies:' || p_workspace_id::text, 0));

  -- ⚠️ Sent twice, it is one; what was already written is answered though the switch went off since.
  if exists (select 1 from servicio.supply_purchase b where b.workspace_id = p_workspace_id and b.id = v_b.id) then
    if (select b.payload from servicio.supply_purchase b where b.workspace_id = p_workspace_id and b.id = v_b.id) <> v_b.payload then
      raise exception 'save_purchase: another purchase has that id' using errcode = '22023';
    end if;
    select b.* into v_b from servicio.supply_purchase b where b.workspace_id = p_workspace_id and b.id = v_b.id;
    return servicio.purchase_answer(v_b, servicio.may_run(p_workspace_id, p_turn, 'numeros'), servicio.purchase_is_hers(v_b, p_turn), servicio.may_read(p_workspace_id, p_turn, 'menu'));
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'compras'), false) then
    raise exception 'save_purchase: purchases are not offered now' using errcode = 'TD024';
  end if;

  -- The wait between the tap and the sending is right though the phone's clock is not (`0131`).
  v_b.bought_at := now() - least(greatest(v_sent - v_said, interval '0'), interval '30 days');
  if v_name is not null then
    -- One she had put away comes back. Wera's own *Genérico* is nobody.
    select v.id into v_b.provider_id from public.provider v
     where v.workspace_id = p_workspace_id and v.normalized_name = public.normalize_name(v_name) and not v.is_generic;
    if found then
      update public.provider v set is_active = true where v.id = v_b.provider_id and not v.is_active;
    elsif not exists (select 1 from public.provider v where v.workspace_id = p_workspace_id and v.normalized_name = public.normalize_name(v_name)) then
      insert into public.provider (workspace_id, name) values (p_workspace_id, v_name) returning id into v_b.provider_id;
    end if;
  end if;
  insert into servicio.supply_purchase (workspace_id, id, location_id, provider_id, bought_at, total, tax_shown, payload, by_user)
  values (p_workspace_id, v_b.id, v_b.location_id, v_b.provider_id, v_b.bought_at, v_b.total, v_b.tax_shown, v_b.payload, auth.uid());

  for v_e, v_n in select e, n from jsonb_array_elements(p_purchase -> 'lines') with ordinality x (e, n) loop
    perform servicio.menu_keys(v_e, 'a line', array['id', 'supply_id', 'name', 'quantity', 'unit', 'packs', 'paid']);
    v_l := null;
    v_i := null;
    v_l.id        := servicio.menu_id(v_e -> 'id', 'a line');
    v_l.name      := servicio.menu_words(v_e, 'name', 60, true);
    v_l.unit_code := servicio.menu_words(v_e, 'unit', 5, false);
    v_l.quantity  := servicio.supply_quantity(v_e, 'quantity', v_l.unit_code);
    v_l.base_code := (select u.base_code from public.unit u where u.code = v_l.unit_code);
    v_l.packs     := servicio.menu_number(v_e, 'packs', 1, 9999, null);
    v_l.paid      := servicio.purchase_money(v_e, 'paid');
    if (coalesce(jsonb_typeof(v_e -> 'quantity'), 'null') = 'null') is distinct from (v_l.unit_code is null) or v_l.quantity = 0 or (v_l.packs is not null and v_l.quantity is null) then
      raise exception 'save_purchase: how much and in what go together, or neither' using errcode = '22023';
    end if;
    if coalesce(jsonb_typeof(v_e -> 'supply_id'), 'null') <> 'null' then
      v_l.supply_id := servicio.menu_id(v_e -> 'supply_id', 'its supply');
      select i.* into v_i from servicio.supply i where i.workspace_id = p_workspace_id and i.id = v_l.supply_id;
      if not found then
        raise exception 'save_purchase: there is no such supply' using errcode = '42501';
      end if;
    end if;
    v_sum := v_sum + coalesce(v_l.paid, 0);
    insert into servicio.supply_purchase_line (workspace_id, id, purchase_id, supply_id, name, quantity, base_code, unit_code, packs, paid, position)
    values (p_workspace_id, v_l.id, v_b.id, v_l.supply_id, v_l.name, v_l.quantity, v_l.base_code, v_l.unit_code, v_l.packs, v_l.paid, v_n);

    if v_l.supply_id is not null then
      v_moment := v_b.bought_at;
      v_came   := false;
      -- ⚠️ Measured otherwise since (kilos then, pieces now), the purchase stands and says nothing of how much there is.
      if v_l.quantity is not null and v_l.base_code = (select u.base_code from public.unit u where u.code = v_i.unit_code) then
        perform public.mark_supply(p_workspace_id, jsonb_build_object('id', v_l.id, 'supply_id', v_l.supply_id, 'location_id', v_b.location_id, 'kind', 'entrada',
          'quantity', v_e -> 'quantity', 'unit', v_l.unit_code, 'reason', 'Compra', 'at', p_purchase -> 'at', 'sent', p_purchase -> 'sent'), p_turn);
        v_came := true;
        v_moment := (select k.marked_at from servicio.supply_mark k where k.workspace_id = p_workspace_id and k.id = v_l.id);
      end if;
      v_now := servicio.supply_now(v_i, v_b.location_id, v_moment + interval '1 microsecond');
      -- Where a count says how much there is, that is enough. ⚠️ Bought without saying how much, what was low or gone is there again.
      if v_now ->> 'quantity' is null or (not v_came and v_now ->> 'state' <> 'hay') then
        insert into servicio.supply_mark (workspace_id, id, supply_id, location_id, kind, state, reason, marked_at, tapped_at, by_user, because_of)
        values (p_workspace_id, gen_random_uuid(), v_l.supply_id, v_b.location_id, 'estado', 'hay', 'Compra', v_moment, v_said, auth.uid(), v_l.id);
      end if;
    end if;
  end loop;
  if v_b.total < v_sum then
    raise exception 'save_purchase: the whole is not less than its parts' using errcode = '22023';
  end if;
  if v_b.tax_shown > coalesce(v_b.total, v_sum) then
    raise exception 'save_purchase: the tax is part of what was paid' using errcode = '22023';
  end if;
  select b.* into v_b from servicio.supply_purchase b where b.workspace_id = p_workspace_id and b.id = v_b.id;
  -- Who wrote it is answered what she has just written.
  return servicio.purchase_answer(v_b, true, true, true);
end;
$$;

create function public.cancel_purchase(p_workspace_id uuid, p_purchase_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b       servicio.supply_purchase%rowtype;
  v_changes boolean;
  v_hers    boolean;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'cancel_purchase: that kitchen is not one of yours' using errcode = '42501';
  end if;
  perform servicio.sign_as(p_turn);
  perform pg_advisory_xact_lock(hashtextextended('supplies:' || p_workspace_id::text, 0));
  select b.* into v_b from servicio.supply_purchase b
   where b.workspace_id = p_workspace_id and b.id = p_purchase_id and b.location_id in (select public.my_locations()) for update;
  v_changes := servicio.may_read(p_workspace_id, p_turn, 'menu');
  v_hers    := v_b.id is not null and servicio.purchase_is_hers(v_b, p_turn);
  -- ⚠️ Said apart: a phone that took one off before knowing whether it had arrived is done.
  if v_b.id is null then
    raise exception 'cancel_purchase: there is no such purchase at your places' using errcode = '42501';
  end if;
  if not (v_changes or v_hers) then
    raise exception 'cancel_purchase: whoever runs the kitchen, or who wrote it that day' using errcode = '42501';
  end if;
  if v_b.cancelled_at is null then
    update servicio.supply_purchase b set cancelled_at = now(), cancelled_by = auth.uid() where b.workspace_id = p_workspace_id and b.id = p_purchase_id returning b.* into v_b;
    -- ⚠️ At the moment it came in, not now: whoever counted since counted without it.
    insert into servicio.supply_mark (workspace_id, id, supply_id, location_id, kind, quantity, base_code, reason, marked_at, by_user)
    select k.workspace_id, gen_random_uuid(), k.supply_id, k.location_id, 'salida', k.quantity, k.base_code, 'Compra cancelada', k.marked_at, auth.uid()
      from servicio.supply_purchase_line l
      join servicio.supply_mark k on k.workspace_id = l.workspace_id and k.id = l.id and k.kind = 'entrada'
     where l.workspace_id = p_workspace_id and l.purchase_id = p_purchase_id;
  end if;
  return servicio.purchase_answer(v_b, servicio.may_run(p_workspace_id, p_turn, 'numeros'), v_hers, v_changes);
end;
$$;

-- Another name for one, or off the list: what was bought from it stays.
create function public.save_supplier(p_workspace_id uuid, p_supplier jsonb, p_turn uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id   uuid;
  v_name text;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces())
     or not servicio.may_read(p_workspace_id, p_turn, 'menu') then
    raise exception 'save_supplier: whoever runs the kitchen' using errcode = '42501';
  end if;
  if (select w.kind from public.workspace w where w.id = p_workspace_id) is distinct from 'cocina' then
    raise exception 'save_supplier: only a kitchen buys here' using errcode = 'TD013';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'compras'), false) then
    raise exception 'save_supplier: purchases are not offered now' using errcode = 'TD024';
  end if;
  perform servicio.menu_keys(p_supplier, 'a supplier', array['id', 'name', 'away']);
  v_id   := servicio.menu_id(p_supplier -> 'id', 'a supplier');
  v_name := servicio.menu_words(p_supplier, 'name', 60, true);
  if jsonb_typeof(p_supplier -> 'away') is distinct from 'boolean' or regexp_replace(v_name, '[\s().+-]', '', 'g') ~ '[0-9]{7}' then
    raise exception 'save_supplier: a name, never a phone nor an account, and whether it is off the list' using errcode = '22023';
  end if;
  update public.provider v set name = v_name, is_active = not (p_supplier ->> 'away')::boolean
   where v.workspace_id = p_workspace_id and v.id = v_id and not v.is_generic;
  if not found then
    raise exception 'save_supplier: there is no such supplier' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name) order by v.normalized_name, v.id), '[]'::jsonb)
            from public.provider v where v.workspace_id = p_workspace_id and v.is_active and not v.is_generic);
exception when unique_violation then
  raise exception 'save_supplier: there is already one with that name' using errcode = 'TD042';
end;
$$;

comment on function public.kitchen_purchases(uuid, timestamptz, uuid) is
  'Any member, at the places where she works: {offered, amounts: whether she may see them, changes, suppliers: [{id, name}], purchases, the latest first, thirty before '
  'p_before: [{id, location_id, at, supplier, by, cancelled_at, cancelled_by, may_cancel, lines: [{id, supply_id, name, quantity, unit, packs}]}]}. The amounts (total, '
  'tax_shown and each line''s paid) are there only for who may see the numbers, and for who wrote it, that day. 42501. 0141.';
comment on function public.save_purchase(uuid, jsonb, uuid) is
  'Who may buy (0121) writes a purchase whole: {id, location_id, at, sent, supplier: a name, total, tax_shown, lines: [{id, supply_id, name, quantity, unit, packs, paid}]}, '
  'all but the ids, the moments and each name may be left out. Sent twice it is one. Answers it. 42501, TD013, TD024, TD039, TD040, 22023. 0141.';
comment on function public.cancel_purchase(uuid, uuid, uuid) is
  'Whoever runs the kitchen, or who wrote it that day: takes a purchase back, and what came in with it. Twice changes nothing. Answers it. 42501. 0141.';
comment on function public.save_supplier(uuid, jsonb, uuid) is
  'Whoever runs the kitchen: {id, name, away}, another name for a supplier or off the list. Answers the list. 42501, TD013, TD024, TD042, 22023. 0141.';
revoke all on function public.kitchen_purchases(uuid, timestamptz, uuid) from public, anon;
revoke all on function public.save_purchase(uuid, jsonb, uuid)           from public, anon;
revoke all on function public.cancel_purchase(uuid, uuid, uuid)          from public, anon;
revoke all on function public.save_supplier(uuid, jsonb, uuid)           from public, anon;
grant execute on function public.kitchen_purchases(uuid, timestamptz, uuid) to authenticated;
grant execute on function public.save_purchase(uuid, jsonb, uuid)           to authenticated;
grant execute on function public.cancel_purchase(uuid, uuid, uuid)          to authenticated;
grant execute on function public.save_supplier(uuid, jsonb, uuid)           to authenticated;


-- ----------------------------------------------------------------------------
-- 4. `0137`'s, which says whether purchases are offered: her phone knows it with no signal
-- ----------------------------------------------------------------------------
create or replace function public.kitchen_supplies(p_workspace_id uuid, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_used jsonb;
begin
  if auth.uid() is null or p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_supplies: that kitchen is not one of yours' using errcode = '42501';
  end if;
  select coalesce(jsonb_object_agg(l.id, servicio.supplies_used_now(p_workspace_id, l.id)), '{}'::jsonb) into v_used
    from public.location l where l.workspace_id = p_workspace_id and l.is_active and l.id in (select public.my_locations());
  return jsonb_build_object(
    'offered', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'insumos'), false),
    'changes', servicio.may_read(p_workspace_id, p_turn, 'menu'),
    'buys', coalesce((select s.is_on from servicio.feature_switch s where s.name = 'compras'), false),
    'supplies', (select coalesce(jsonb_agg(servicio.supply_answer(i, v_used) order by public.normalize_name(i.name), i.id), '[]'::jsonb)
                   from servicio.supply i where i.workspace_id = p_workspace_id));
end;
$$;
comment on function public.kitchen_supplies(uuid, uuid) is
  'Any member: {offered, changes: whether she changes the list, buys: whether purchases are offered (`0141`), supplies: [{id, name, unit, by_quantity, away, used_in: [{kind: platillo, tamano or opcion, of}], '
  'places: [{location_id, state: hay, poco, no_hay or null, at, by; kept by quantity: minimum, quantity, real (below nothing, something was not written), '
  'needs_count, counted_at, before, sold and wasted (what the orders took since it was counted, wasted what was made and cancelled)}]}]}. '
  'Quantities as text, in the supply''s unit. 42501. 0131, 0137, 0141.';
