-- ============================================================================
-- 0151 — who reads the orders: the posts that work with them
-- ============================================================================
-- Card wera-mx/pendientes#232, on `0121` and `0149`. ⚠️ BORN OFF with `equipo`: off, `servicio.power` says si to everything and all read.
--
-- `0114` let any member read a kitchen's orders, with what each one paid. `0121` said what each post may DO and left the reading open, so
-- whoever keeps the offers or the purchases read what every table owed. Now it is of who takes an order, charges it or moves it along:
-- `pedir`, `cobrar` (one to be delivered too) or `comandas`, with a PIN or without. The others are refused with `TD040`.
--
-- ⚠️ REFUSED, NEVER AN EMPTY LIST: a list with nothing in it says that nothing was sold.
-- ⚠️ `kitchen_tickets` stays any member's: it says no price.
-- ⚠️ A device with nobody entered has the five posts of `0121`, and reads them as it did; so does who has no posts.
-- `p_turn` is defaulted: what a build calls today still answers.
-- ============================================================================

create function servicio.must_read_orders(p_workspace_id uuid, p_turn uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if servicio.power(p_workspace_id, p_turn, 'pedir') = 'no' and servicio.power(p_workspace_id, p_turn, 'cobrar') = 'no'
     and servicio.power(p_workspace_id, p_turn, 'comandas') = 'no' then
    raise exception 'her post does not work with the orders' using errcode = 'TD040';
  end if;
end;
$$;
comment on function servicio.must_read_orders(uuid, uuid) is
  'TD040 unless the person of p_turn, or of the login, takes orders, charges them or moves them along. Granted to nobody. 0151.';
revoke all on function servicio.must_read_orders(uuid, uuid) from public, anon, authenticated;

-- Said again as the database holds them, with the question asked once who calls is known to be of the kitchen.
do $$
declare
  v_one     record;
  v_oid     oid;
  v_def     text;
  v_said    text;
  v_args    text;
  v_comment text;
  c_asks constant text := E'  perform servicio.must_read_orders(p_workspace_id, p_turn);\n';
begin
  for v_one in
    select * from (values
      -- (function, before, after)
      ('kitchen_orders',      E'  v_today := (now() at time zone', c_asks || E'  v_today := (now() at time zone'),
      ('kitchen_orders_owed', E'  return (\n    with extra as (',  c_asks || E'  return (\n    with extra as ('),
      ('kitchen_day',         'public.kitchen_orders(p_workspace_id, p_day)', 'public.kitchen_orders(p_workspace_id, p_day, p_turn)'),
      ('kitchen_tables',      E'  return jsonb_build_object(\n    ''offered''', c_asks || E'  return jsonb_build_object(\n    ''offered'''),
      ('kitchen_sitting',     E'  -- Those joined to it: now, or when it was freed.\n', c_asks || E'  -- Those joined to it: now, or when it was freed.\n')
    ) as x (f, before, after)
  loop
    select p.oid, pg_get_functiondef(p.oid), obj_description(p.oid, 'pg_proc'), pg_get_function_arguments(p.oid) into strict v_oid, v_def, v_comment, v_args
      from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = v_one.f;
    v_said := replace(v_def, v_one.before, v_one.after);
    if (length(v_said) - length(v_def)) is distinct from (length(v_one.after) - length(v_one.before)) then
      raise exception '0151: % does not say once what is changed in it', v_one.f;
    end if;
    -- `drop` and `create`, never an overload: a build that sends no turn must find the same one.
    v_said := replace(v_said, '(' || v_args || ')', '(' || v_args || ', p_turn uuid DEFAULT NULL::uuid)');
    execute format('drop function %s', v_oid::regprocedure);
    execute v_said;
    select p.oid into strict v_oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = v_one.f;
    if 'p_turn' <> all ((select p.proargnames from pg_proc p where p.oid = v_oid)::text[]) then
      raise exception '0151: % does not take the turn', v_one.f;
    end if;
    execute format('comment on function %s is %L', v_oid::regprocedure, coalesce(v_comment, '') || ' With p_turn, by the person of that turn; TD040, her post does not work with the orders. 0151.');
    execute format('revoke all on function %s from public, anon', v_oid::regprocedure);
    execute format('grant execute on function %s to authenticated', v_oid::regprocedure);
  end loop;
end;
$$;
