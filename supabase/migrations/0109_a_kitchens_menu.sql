-- ============================================================================
-- 0109 — a kitchen's menu: typed as she sends it on WhatsApp, read on her page
-- ============================================================================
-- Card 75 of the board (wera-mx/pendientes), the plan's `I3-b`: *Tu menú*, her
-- fixed menu written as text — `# Desayunos`, `Molletes $45` — and shown as a
-- *Menú* band on her page. ⚠️ NOT APPROVED YET: which menu this is waits for the
-- owner's answer on the card. Wera's switch `menu` exists since `0081` and is off,
-- so with this applied nothing shows on any phone until it is turned on.
--
-- WHAT IS HERE:
--   1. `servicio.kitchen_menu` — one row per kitchen with a menu: her text as she
--      wrote it, and when she last saved it. No row is no menu.
--   2. `set_kitchen_menu` — the owner or a manager saves it; blank removes it.
--   3. `kitchen_menu` — every member of her kitchen reads it.
--   4. `menu_of` — a neighbour reads ONE kitchen's, when its page opens, while
--      Wera has menus switched on.
--
-- ⚠️ THE TEXT IS KEPT, NEVER ITS PARTS: a section, a dish and a price are read out
-- of it by the apps (`itacate/src/lib/menu.ts` and Wera Cocina's copy, held to it),
-- so what she wrote is never lost to a rule, and a better reading needs no
-- migration. The price in it is words: nothing is reserved or charged from a menu.
--
-- ⚠️ ITS OWN TABLE, NOT A COLUMN OF `kitchen_page`: the menu has a date of its own
-- (*Actualizado el…*), which `kitchen_page.updated_at` moves with every setting,
-- and `set_kitchen_page` stays as it is.
--
-- ⚠️ NOT IN THE DOOR: `on_offer_now` answers every kitchen at once, and a menu of
-- up to 4,000 characters in each would weigh on every neighbour's list. ADR-035
-- §2.7's reasons for one door hold for `menu_of`: signed in only, one business's
-- published words, no person in them.
--
-- THE REFUSALS (custom SQLSTATEs reach PostgREST as a 400):
--   42501  nobody signed in; not a member (the read); not the owner or a manager
--   TD013  a shop — only a kitchen has a menu
--   22023  over 4,000 characters
--   TD024  saving one while Wera has menus switched off. Removing it is never refused
--
-- ⚠️ THE DELETIONS: the row hangs off the kitchen with `on delete cascade`, holds
-- no person's id and blocks nothing — `delete_my_business`, `delete_my_account` and
-- the runbooks that call them take it with the kitchen, no body changed.
--
-- ⚠️ EVERY BUILD IN THE FIELD KEEPS WORKING (ADR-035 §2.2): a table in a schema no
-- client reaches and functions added. Nothing is changed or dropped.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Her menu, as she wrote it
-- ----------------------------------------------------------------------------
create table servicio.kitchen_menu (
  workspace_id uuid primary key references public.workspace (id) on delete cascade,
  body         text not null,
  saved_at     timestamptz not null default now(),

  constraint kitchen_menu_body check (char_length(body) between 1 and 4000 and body ~ '\S')
);

comment on table servicio.kitchen_menu is
  'A kitchen''s fixed menu, the text as she wrote it (1 to 4,000 characters; # opens a '
  'section), and when she last saved it. No row is no menu. Read by every member '
  '(kitchen_menu) and, while the switch menu is on, by any neighbour signed in (menu_of); '
  'written by the owner or a manager (set_kitchen_menu). Holds no person''s id. Goes with '
  'the kitchen. 0109.';

revoke all on servicio.kitchen_menu from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 2. The answer all three give
-- ----------------------------------------------------------------------------
-- {body, updated_on} — the day she saved it, in her kitchen's zone; both null when
-- she has none.
create function servicio.menu_answer(p_workspace_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
           'body', (select m.body from servicio.kitchen_menu m where m.workspace_id = p_workspace_id),
           'updated_on', (select to_char(m.saved_at at time zone servicio.kitchen_zone(p_workspace_id), 'YYYY-MM-DD')
                            from servicio.kitchen_menu m where m.workspace_id = p_workspace_id))
$$;

comment on function servicio.menu_answer(uuid) is
  'What kitchen_menu, set_kitchen_menu and menu_of answer: {body, updated_on (her zone, '
  'YYYY-MM-DD)}, both null with no menu. Granted to nobody. 0109.';


-- ----------------------------------------------------------------------------
-- 3. Her kitchen's side
-- ----------------------------------------------------------------------------
create function public.kitchen_menu(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'kitchen_menu requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or p_workspace_id not in (select public.my_workspaces()) then
    raise exception 'kitchen_menu: that kitchen is not one of yours' using errcode = '42501';
  end if;
  return servicio.menu_answer(p_workspace_id);
end;
$$;

comment on function public.kitchen_menu(uuid) is
  'Any member of a kitchen reads its menu, switched on or not: {body, updated_on}, both '
  'null with none. 42501 when it is not one of hers. 0109.';

-- ⚠️ SAVING THE SAME WORDS AGAIN MOVES THE DATE: that is how she says it still holds.
create function public.set_kitchen_menu(p_workspace_id uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
  -- One kind of line break, no other control character, no blank ends.
  v_body text := regexp_replace(
                   regexp_replace(
                     regexp_replace(coalesce(p_body, ''), E'\r\n?', E'\n', 'g'),
                     E'[\\x01-\\x09\\x0B-\\x1F\\x7F]', ' ', 'g'),
                   '^\s+|\s+$', '', 'g');
begin
  if auth.uid() is null then
    raise exception 'set_kitchen_menu requires an authenticated caller' using errcode = '42501';
  end if;
  if p_workspace_id is null or not public.has_role(p_workspace_id, 'manager') then
    raise exception 'set_kitchen_menu: only the owner or a manager of that kitchen writes its menu'
      using errcode = '42501';
  end if;
  select w.kind into v_kind from public.workspace w where w.id = p_workspace_id;
  if v_kind is distinct from 'cocina' then
    raise exception 'set_kitchen_menu: only a kitchen has a menu' using errcode = 'TD013';
  end if;

  if v_body = '' then
    delete from servicio.kitchen_menu where workspace_id = p_workspace_id;
    return servicio.menu_answer(p_workspace_id);
  end if;

  if char_length(v_body) > 4000 then
    raise exception 'set_kitchen_menu: a menu is at most 4000 characters' using errcode = '22023';
  end if;
  if not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'menu'), false) then
    raise exception 'set_kitchen_menu: menus are not offered now' using errcode = 'TD024';
  end if;

  insert into servicio.kitchen_menu as m (workspace_id, body, saved_at)
  values (p_workspace_id, v_body, now())
  on conflict (workspace_id) do update set body = excluded.body, saved_at = excluded.saved_at;

  return servicio.menu_answer(p_workspace_id);
end;
$$;

comment on function public.set_kitchen_menu(uuid, text) is
  'The owner or a manager of a kitchen saves its menu, the text as she wrote it (up to '
  '4,000 characters); blank removes it, always allowed. Saving again moves its date. '
  'Answers {body, updated_on}. 42501, TD013 a shop, 22023 too long, TD024 switched off. 0109.';


-- ----------------------------------------------------------------------------
-- 4. A neighbour's side: one kitchen's, when its page opens
-- ----------------------------------------------------------------------------
-- ⚠️ NEVER A REFUSAL FOR A KITCHEN IT HAS NOTHING OF: no menu, an id of a shop, a
-- business that is gone or switched off, and Wera's switch off all answer the same
-- empty menu, so nobody learns which it was.
create function public.menu_of(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'menu_of requires an authenticated caller' using errcode = '42501';
  end if;
  return servicio.menu_answer(
    (select w.id from public.workspace w
      where w.id = p_workspace_id and w.kind = 'cocina' and w.is_active
        and exists (select 1 from servicio.feature_switch s where s.name = 'menu' and s.is_on)));
end;
$$;

comment on function public.menu_of(uuid) is
  'A neighbour signed in reads one kitchen''s menu as its page opens: {body, updated_on}, '
  'both null when it has none, is not a kitchen, is not active, or Wera has menus switched '
  'off. Apart from the door (on_offer_now), which answers every kitchen at once. 0109.';


-- ----------------------------------------------------------------------------
-- 5. Who may call what
-- ----------------------------------------------------------------------------
revoke all on function servicio.menu_answer(uuid)            from public, anon, authenticated;
revoke all on function public.kitchen_menu(uuid)             from public, anon;
revoke all on function public.set_kitchen_menu(uuid, text)   from public, anon;
revoke all on function public.menu_of(uuid)                  from public, anon;
grant execute on function public.kitchen_menu(uuid)           to authenticated;
grant execute on function public.set_kitchen_menu(uuid, text) to authenticated;
grant execute on function public.menu_of(uuid)                to authenticated;
