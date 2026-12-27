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
-- ============================================================================

alter table servicio.person drop constraint person_posts;
alter table servicio.person add constraint person_posts check (posts <@ array['caja', 'mesas', 'cocina', 'reparto', 'compras', 'ofertas']);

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
    execute format('comment on function %s is %L', v_oid::regprocedure, coalesce(v_comment, '') || ' With p_turn, by the person of that turn; TD040, her post does not publish. 0149.');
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
