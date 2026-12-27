-- ============================================================================
-- 0149 — each post does its own: who publishes, and who keeps the supplies
-- ============================================================================
-- `E3-6` of Wera Cocina, on `0121`. ⚠️ BORN OFF with `equipo`: off, `servicio.power` says si to everything and nothing here refuses.
--
-- `0121` left two things for anybody at the kitchen: publishing an offer, which the neighbours see, and marking the supplies. So a cook
-- could publish and a waiter could count the kitchen's flour. Now each is a power of `servicio.post_powers`:
--   publicar   the new post `ofertas`: publishing, taking down and saying how many are left
--   insumos    `cocina` and `compras`: marking a supply and writing what was thrown away
-- Selling was already `pedir` and `cobrar`, which `cocina` does not have.
--
-- ⚠️ SEVERAL POSTS ADD UP, so the owner lets her cook publish by giving her `ofertas` too. No other rule is needed.
-- ⚠️ WHO HAS NO POSTS AND HER OWN ACCOUNT IS AS SHE WAS, and so is who does everything by her PIN.
-- ⚠️ A SHARED DEVICE WITH NOBODY ENTERED does not publish: it is what the neighbours read, and signed by nobody. Hence `p_turn` on the
-- four that publish, defaulted: what a build calls today still answers.
-- ⚠️ What was recorded already is answered before the post is asked, so one sent twice is never refused.
--
-- ⚠️ `save_dishes` AND `set_kitchen_menu` TAKE THE TURN TOO: on a device signed in as the owner, whoever entered with her PIN had the
-- owner's menu to change. The power `menu` of `0121` is asked of the person now.
--
-- WHO DID IT, in *Quién hizo qué*: who published, who took an offer down, who changed the menu (`servicio.shown_change`). ⚠️ Kept only
-- while `equipo` is on. How many are left is asked of the post and not kept: a row for each tap would bury the rest.
-- ============================================================================

alter table servicio.person drop constraint person_posts;
alter table servicio.person add constraint person_posts check (posts <@ array['caja', 'mesas', 'cocina', 'reparto', 'compras', 'ofertas']);

-- What the neighbours read, changed: which, when and by whom.
create table servicio.shown_change (
  workspace_id uuid not null references public.workspace (id) on delete cascade,
  id           uuid not null default gen_random_uuid(),
  what         text not null,
  at           timestamptz not null default clock_timestamp(),
  -- An offer's; the menu is every place's.
  location_id  uuid,
  listing_id   uuid,
  -- The first dishes it was about, and how many more.
  detail       text,
  by_user      uuid not null,
  by_turn      uuid,
  by_person    uuid,

  primary key (workspace_id, id),
  constraint shown_change_what check (what in ('publico', 'bajo_oferta', 'menu')),
  constraint shown_change_where check ((what = 'menu') = (location_id is null))
);
create index shown_change_when on servicio.shown_change (workspace_id, at);
comment on table servicio.shown_change is
  'Who published, took an offer down or changed the menu, while the team is on. Read by kitchen_history alone; never deleted while the business is. 0149.';
revoke all on servicio.shown_change from public, anon, authenticated;
create trigger shown_change_signed before insert on servicio.shown_change for each row execute function servicio.sign_row();
create trigger shown_change_kept before delete on servicio.shown_change for each row execute function servicio.history_is_kept();

create function servicio.shown_was_changed(p_workspace_id uuid, p_what text, p_location_id uuid, p_listing_id uuid, p_names text[], p_turn uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce((select s.is_on from servicio.feature_switch s where s.name = 'equipo'), false) then
    return;
  end if;
  perform servicio.sign_as(p_turn);
  insert into servicio.shown_change (workspace_id, what, location_id, listing_id, detail, by_user)
  values (p_workspace_id, p_what, p_location_id, p_listing_id,
          nullif(array_to_string(p_names[1:3], ', ') || case when cardinality(p_names) > 3 then ' +' || (cardinality(p_names) - 3) else '' end, ''),
          auth.uid());
end;
$$;
comment on function servicio.shown_was_changed(uuid, text, uuid, uuid, text[], uuid) is
  'Writes down who changed what the neighbours read, while the team is on. Granted to nobody. 0149.';
revoke all on function servicio.shown_was_changed(uuid, text, uuid, uuid, text[], uuid) from public, anon, authenticated;

-- Said again as the database holds them, with what is named here changed and nothing else.
do $$
declare
  v_one     record;
  v_oid     oid;
  v_def     text;
  v_said    text;
  v_comment text;
  c_five  constant text := $a$array['caja', 'mesas', 'cocina', 'reparto', 'compras']$a$;
  c_six   constant text := $a$array['caja', 'mesas', 'cocina', 'reparto', 'compras', 'ofertas']$a$;
begin
  for v_one in
    select * from (values
      -- (schema, function, before, after, whether it takes the turn now)
      ('servicio', 'post_powers', $a$('compras', 'compras', 'si')$a$, $a$('compras', 'compras', 'si'),
    -- New in 0149. What the neighbours see; and what there is in the kitchen.
    ('', 'publicar', 'si'),    ('ofertas', 'publicar', 'si'),
    ('', 'insumos', 'si'),     ('cocina', 'insumos', 'si'), ('compras', 'insumos', 'si')$a$, false),
      -- With no posts by her PIN she does them all. ⚠️ The device with nobody entered, below it, keeps the five.
      ('servicio', 'power', 'then ' || c_five || ' else v_p.posts end;', 'then ' || c_six || ' else v_p.posts end;', false),
      ('public', 'save_person', 'if not v_posts <@ ' || c_five || E' then\n    raise exception ''save_person: caja, mesas, cocina, reparto or compras''',
                                'if not v_posts <@ ' || c_six || E' then\n    raise exception ''save_person: caja, mesas, cocina, reparto, compras or ofertas''', false),
      ('public', 'save_person', $a$'posts', 5)$a$, $a$'posts', 6)$a$, false),
      ('public', 'publish_listing', E'    return v_existing.id;\n  end if;\n', E'    return v_existing.id;\n  end if;\n  perform servicio.must(v_loc.workspace_id, p_turn, ''publicar'');\n', true),
      ('public', 'publish_listing_choosing', 'p_lines, p_promotion_id);', 'p_lines, p_promotion_id, p_turn);', true),
      ('public', 'withdraw_listing', E'  update public.listing\n     set withdrawn_at = now()', E'  if v_listing.withdrawn_at is null then\n    perform servicio.must(v_listing.workspace_id, p_turn, ''publicar'');\n  end if;\n  update public.listing\n     set withdrawn_at = now()', true),
      ('public', 'set_listing_quantity', E'  if v_listing.withdrawn_at is not null or', E'  perform servicio.must(v_listing.workspace_id, p_turn, ''publicar'');\n\n  if v_listing.withdrawn_at is not null or', true),
      -- And who did it.
      ('public', 'publish_listing', E'  return p_id;\nend;', E'  perform servicio.shown_was_changed(v_loc.workspace_id, ''publico'', v_loc.id, p_id,\n    (select array_agg(l.name order by l.line_no) from public.listing_line l where l.listing_id = p_id), p_turn);\n  return p_id;\nend;', false),
      ('public', 'withdraw_listing', E'     and withdrawn_at is null;\nend;', E'     and withdrawn_at is null;\n  if found then\n    perform servicio.shown_was_changed(v_listing.workspace_id, ''bajo_oferta'', v_listing.location_id, v_listing.id,\n      (select array_agg(l.name order by l.line_no) from public.listing_line l where l.listing_id = v_listing.id), p_turn);\n  end if;\nend;', false),
      ('public', 'save_dishes', E'  -- One save at a time per kitchen, before anything is looked at.\n', E'  perform servicio.must(p_workspace_id, p_turn, ''menu'');\n\n  -- One save at a time per kitchen, before anything is looked at.\n', true),
      -- Before the dishes are taken off: their names go with them.
      ('public', 'save_dishes', E'  -- ---- the categories ----\n', E'  perform servicio.shown_was_changed(p_workspace_id, ''menu'', null, null,\n    (select array_agg(x.name order by x.o, x.n) from (\n       select btrim(e ->> ''name'') as name, 1 as o, n from jsonb_array_elements(servicio.menu_list(p_changes, ''dishes'', 400)) with ordinality u (e, n)\n       union all\n       select i.name, 2, n from jsonb_array_elements(servicio.menu_list(v_remove, ''dishes'', 400)) with ordinality u (e, n)\n         join servicio.menu_item i on i.workspace_id = p_workspace_id and i.id::text = e #>> ''{}'') x), p_turn);\n\n  -- ---- the categories ----\n', false),
      ('public', 'set_kitchen_menu', E'  if v_body = '''' then\n', E'  perform servicio.must(p_workspace_id, p_turn, ''menu'');\n  if v_body is distinct from coalesce((select m.body from servicio.kitchen_menu m where m.workspace_id = p_workspace_id), '''') then\n    perform servicio.shown_was_changed(p_workspace_id, ''menu'', null, null, null, p_turn);\n  end if;\n\n  if v_body = '''' then\n', true),
      ('servicio', 'signatures', $a$('till_count', 'by', 'by_user')$a$, $a$('till_count', 'by', 'by_user'), ('shown_change', 'by', 'by_user')$a$, false),
      ('servicio', 'history_of', E'  union all\n  select ''fuera_de_puesto''', $a$  union all
  -- `0149`: what the neighbours read.
  select s.what, s.id, s.at, s.location_id, null, null, s.by_user, s.by_person, s.by_turn, null, null, null, null, s.detail
    from servicio.shown_change s
   where s.workspace_id = p_workspace_id and s.at >= p_from and s.at < p_to
  union all
  select 'fuera_de_puesto'$a$, false),
      -- ⚠️ The menu is of no place: whoever runs them all reads it, asking for them all.
      ('public', 'kitchen_history', 'where h.location_id in (select servicio.places_read(p_location_id))',
                                    $a$where (h.location_id in (select servicio.places_read(p_location_id))
            or (h.location_id is null and p_location_id is null and servicio.may_read(p_workspace_id, p_turn, 'de_todas')))$a$, false),
      ('public', 'mark_supply', E'    return servicio.supply_answer(v_i);\n  end if;\n', E'    return servicio.supply_answer(v_i);\n  end if;\n  perform servicio.must(p_workspace_id, p_turn, ''insumos'');\n', false),
      ('public', 'save_waste', E'  if v_m.supply_id is not null and not exists', E'  perform servicio.must(p_workspace_id, p_turn, ''insumos'');\n  if v_m.supply_id is not null and not exists', false)
    ) as x (s, f, before, after, turn)
  loop
    select p.oid, pg_get_functiondef(p.oid), obj_description(p.oid, 'pg_proc') into strict v_oid, v_def, v_comment
      from pg_proc p where p.pronamespace = v_one.s::regnamespace and p.proname = v_one.f;
    v_said := replace(v_def, v_one.before, v_one.after);
    if (length(v_said) - length(v_def)) is distinct from (length(v_one.after) - length(v_one.before)) then
      raise exception '0149: % does not say once what is changed in it', v_one.f;
    end if;
    if not v_one.turn then
      execute v_said;
      continue;
    end if;
    -- `drop` and `create`, never an overload: a build that sends no turn must find the same one.
    v_def  := pg_get_function_arguments(v_oid);
    v_said := replace(v_said, '(' || v_def || ')', '(' || v_def || ', p_turn uuid DEFAULT NULL::uuid)');
    execute format('drop function %s', v_oid::regprocedure);
    execute v_said;
    select p.oid into strict v_oid from pg_proc p where p.pronamespace = v_one.s::regnamespace and p.proname = v_one.f;
    if 'p_turn' <> all ((select p.proargnames from pg_proc p where p.oid = v_oid)::text[]) then
      raise exception '0149: % does not take the turn', v_one.f;
    end if;
    execute format('comment on function %s is %L', v_oid::regprocedure, coalesce(v_comment, '') || ' With p_turn, by the person of that turn; TD040, it is not of her post. 0149.');
    execute format('revoke all on function %s from public, anon', v_oid::regprocedure);
    execute format('grant execute on function %s to authenticated', v_oid::regprocedure);
  end loop;
end;
$$;

comment on function public.my_powers(uuid, uuid) is
  'Any member: {powers: {pedir, cobrar, devolver, descuento, comandas, agotar, caja, movimiento, cajon, compras, publicar, insumos, '
  'ver_esperado, menu, historial, sucursales, de_todas, promociones, numeros, equipo: si, pin, domicilio, no or turno}, '
  'manager: what the owner lets her manager do}, for the person of p_turn or of the login. While the team is '
  'switched off all are si, and only the functions'' own rules hold. 42501. 0121, 0149.';
