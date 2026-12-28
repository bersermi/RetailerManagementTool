-- ============================================================================
-- 0157 — ONE KITCHEN AT A TIME
--
-- Every tool of Wera Cocina has one switch for everybody (`servicio.feature_switch`, `0080`; *Tu pedido está
-- listo*, its kind's `is_on`, `0155`). A tool is tried in one kitchen first, so a kitchen may now be offered it
-- alone: a row in `servicio.feature_kitchen`. ⚠️ BORN EMPTY: with no row, every function answers as it did.
--
--   on for one kitchen    insert into servicio.feature_kitchen (workspace_id, name) values ('<kitchen>', 'pedidos');
--   off again             delete that row — nothing it recorded is lost, as with the switch
--   on for everybody      the switch, as always; the rows then change nothing
--
-- ⚠️ It says what Wera OFFERS that kitchen; she still turns each on in *¿Qué más quieres usar?*, as anybody.
-- ⚠️ `servicio.offered(name, kitchen)` IS THE ONE ANSWER: a new function asks it, and never the table of switches.
-- The last statement here refuses a function that does not.
-- ⚠️ A neighbour of that kitchen sees what it shows her (its dishes, a guisado to choose): the switch is the
-- kitchen's, not the person's.
-- Not here, and still for everybody: `tarjeta`, `promociones`, `kitchen_cancel` and `proximamente`.
-- ============================================================================

create table servicio.feature_kitchen (
  workspace_id uuid        not null references public.workspace (id) on delete cascade,
  name         text        not null,
  since        timestamptz not null default now(),
  constraint feature_kitchen_pkey primary key (workspace_id, name),
  constraint feature_kitchen_known check (name in (
    'numeros', 'menu', 'platillos', 'guisados', 'pedidos', 'equipo', 'caja', 'insumos', 'compras', 'mesas', 'comandas',
    'domicilio', 'sucursales', 'listo'))
);
comment on table servicio.feature_kitchen is
  'A tool offered to one kitchen while its switch is off for everybody (servicio.feature_switch; for listo, its kind''s '
  'is_on). Written by the owner of the database; deleted, that kitchen is as the others and what it recorded stays. 0157.';
alter table servicio.feature_kitchen enable row level security;
revoke all on table servicio.feature_kitchen from public, anon, authenticated;

create function servicio.offered(p_name text, p_workspace_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from servicio.feature_switch s where s.name = p_name and s.is_on)
      or exists (select 1 from servicio.feature_kitchen k where k.workspace_id = p_workspace_id and k.name = p_name)
$$;
comment on function servicio.offered(text, uuid) is
  'Whether Wera offers this tool to this kitchen: on for everybody, or for it alone. 0157.';
revoke all on function servicio.offered(text, uuid) from public, anon, authenticated;

-- *Ya está listo* has no switch of its own but its kind's.
create function servicio.ready_offered(p_workspace_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from servicio.notification_kind k where k.kind = 'listo' and k.is_on)
      or exists (select 1 from servicio.feature_kitchen f where f.workspace_id = p_workspace_id and f.name = 'listo')
$$;
comment on function servicio.ready_offered(uuid) is
  'Whether this kitchen may mark an apartado ready: its kind''s is_on, or the kitchen alone. 0155, 0157.';
revoke all on function servicio.ready_offered(uuid) from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- Every function that asked the switch asks for its kitchen, as the database holds each
-- ----------------------------------------------------------------------------
do $$
declare
  -- Whose kitchen, where it is not `p_workspace_id`.
  v_whose constant jsonb := '{
    "kitchen_picture_shown": "v_ws",
    "offer_choices": "li.workspace_id",
    "publish_listing_choosing": "(select li.workspace_id from public.listing li where li.id = v_id)",
    "order_follows_its_lines": "new.workspace_id",
    "pin_refused": "p_person.workspace_id",
    "purchase_is_hers": "p_purchase.workspace_id",
    "waste_is_hers": "p_waste.workspace_id",
    "seat_at": "p_order.workspace_id"}';
  v_one  record;
  v_def  text;
  v_ws   text;
  v_left text;
begin
  for v_one in
    select p.oid, p.proname from pg_proc p
     where p.pronamespace in ('public'::regnamespace, 'servicio'::regnamespace) and p.prokind = 'f'
       and p.proname not in ('offered', 'cancel_reservation_as_kitchen', 'card_switched_on', 'promotions_switched_on', 'on_offer_now')
       and pg_get_functiondef(p.oid) ~ 'servicio\.feature_switch'
  loop
    v_def := pg_get_functiondef(v_one.oid);
    v_ws  := coalesce(v_whose ->> v_one.proname::text, 'p_workspace_id');
    -- The shapes it was asked in.
    v_def := regexp_replace(v_def,
      $r$coalesce\(\(select (\w)\.is_on from servicio\.feature_switch \1 where \1\.name = ('(?!proximamente)\w+'|v_feature)\), false\)$r$,
      'servicio.offered(\2, ' || v_ws || ')', 'g');
    v_def := regexp_replace(v_def,
      $r$exists \(select 1 from servicio\.feature_switch s where s\.name = ('\w+'|p_feature) and s\.is_on\)$r$,
      'servicio.offered(\1, ' || v_ws || ')', 'g');
    v_def := replace(v_def, $r$(select s.is_on from servicio.feature_switch s where s.name = 'equipo')$r$,
      'servicio.offered(''equipo'', ' || v_ws || ')');
    v_def := replace(v_def, $r$(select count(*) = 2 from servicio.feature_switch s where s.name in ('insumos', 'compras') and s.is_on)$r$,
      'servicio.offered(''insumos'', ' || v_ws || ') and servicio.offered(''compras'', ' || v_ws || ')');
    if v_one.proname = 'order_follows_its_lines' then
      v_def := replace(replace(v_def, 'servicio.kitchen_feature f join servicio.feature_switch s on s.name = f.feature', 'servicio.kitchen_feature f'),
        $r$f.feature = 'comandas' and f.state = 'on' and s.is_on$r$, $r$f.feature = 'comandas' and f.state = 'on' and servicio.offered('comandas', new.workspace_id)$r$);
    elsif v_one.proname = 'my_kitchen_features' then
      v_def := replace(v_def, 'where s.is_on and s.name in (', 'where servicio.offered(s.name, p_workspace_id) and s.name in (');
    end if;
    execute v_def;
  end loop;

  -- *Ya está listo*, in its three.
  for v_one in
    select x.f, x.whose from (values ('mark_reservation_ready', 'v_r.workspace_id'), ('reservations_ready', 'p_workspace_id'), ('my_reservations', 'r.workspace_id')) x (f, whose)
  loop
    select pg_get_functiondef(p.oid) into strict v_def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = v_one.f;
    execute replace(v_def, 'servicio.ready_offered()', 'servicio.ready_offered(' || v_one.whose || ')');
  end loop;
  drop function servicio.ready_offered();
  -- And its message leaves. ⚠️ Its switch is not among the neighbour's in *Notificaciones* until it is on for everybody.
  for v_one in
    select * from (values
      ('notice_gate', 'if not v_k.is_on then', $r$if not v_k.is_on and not (n.kind = 'listo' and servicio.ready_offered(n.workspace_id)) then$r$),
      ('push_send', 'if not found or not v_kind.is_on or',
       $r$if not found or not (v_kind.is_on or (p_kind = 'listo' and exists (select 1 from servicio.feature_kitchen f where f.name = 'listo'))) or$r$)
    ) x (f, before, after)
  loop
    select pg_get_functiondef(p.oid) into strict v_def from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname = v_one.f;
    v_ws := replace(v_def, v_one.before, v_one.after);
    if length(v_ws) - length(v_def) is distinct from length(v_one.after) - length(v_one.before) then
      raise exception '0157: % does not say once what is changed in it', v_one.f;
    end if;
    execute v_ws;
  end loop;

  -- ⚠️ None is left asking for everybody, but the four that are for everybody.
  select string_agg(p.proname, ', ') into v_left from pg_proc p
   where p.pronamespace in ('public'::regnamespace, 'servicio'::regnamespace) and p.prokind = 'f'
     and p.proname not in ('offered', 'cancel_reservation_as_kitchen', 'card_switched_on', 'promotions_switched_on', 'on_offer_now', 'my_kitchen_features')
     and (pg_get_functiondef(p.oid) ~ 'servicio\.feature_switch' or pg_get_functiondef(p.oid) ~ 'servicio\.ready_offered\(\)');
  if v_left is not null then
    raise exception '0157: still asking the switch of everybody: %', v_left;
  end if;
end;
$$;
