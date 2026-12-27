-- ============================================================================
-- 0146 — the numbers of each place. Card 228 of the board (`E8-3`), on `0144`.
--
-- What was sold, what it left, what the apps kept, who did what, what was bought and what was thrown away, of one place or of all of them.
--
-- ⚠️ BORN OFF, with `sucursales`: asked with no place, each answers as it did; `kitchen_sales` says one key more (`places`), and `app_fees` another (`changes`).
-- ⚠️ EIGHT READS TAKE ONE MORE ARGUMENT, `p_location_id`, and are said again as the database holds them with that alone changed:
--    `drop` and `create`, never an overload. A place that is not hers answers nothing, as a day with no sales.
-- ⚠️ A MANAGER OF ONE PLACE reads its profit and what was done there against somebody's post, which `0144` had closed until each was cut by
--    place. What each supply costs (`supply_prices`) and what an app keeps (`set_app_commission`) are every place's, and stay closed to her.
-- ⚠️ What a dish costs to make is worked out with what the whole kitchen paid for its supplies, wherever it was bought.
-- ============================================================================

create function servicio.places_read(p_location_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select l from public.my_locations() l where p_location_id is null or l = p_location_id
$$;
comment on function servicio.places_read(uuid) is 'Where this login works, or that one alone if it is one of them. Granted to nobody. 0146.';
revoke all on function servicio.places_read(uuid) from public, anon, authenticated;

-- Cash of the day that is in no till, by place too: `my_tills` adds it up for every place she works at, and the till of one read the others'.
do $$
declare
  v_def  text := pg_get_functiondef('public.my_tills(uuid, date, uuid)'::regprocedure);
  v_said text := replace(v_def, $a$jsonb_build_object('outside', ($a$, $a$jsonb_build_object('outside_by_place', (
         select coalesce(jsonb_object_agg(x.place, x.amount::numeric(12,2)::text), '{}'::jsonb)
           from (select coalesce(o.location_id, r.location_id) as place, sum(case y.kind when 'devolucion' then - (y.amount + y.tip) else y.amount + y.tip end) as amount
                   from servicio.kitchen_payment y
                   left join servicio.kitchen_order o on o.workspace_id = y.workspace_id and o.id = y.order_id
                   left join public.reservation r on r.id = y.reservation_id
                  where y.workspace_id = p_workspace_id and y.day = v_day and y.method = 'efectivo'
                    and not exists (select 1 from servicio.till t where t.workspace_id = y.workspace_id and t.id = y.till_id)
                    and coalesce(o.location_id, r.location_id) in (select public.my_locations())
                  group by 1) x), 'outside', ($a$);
begin
  if v_said = v_def then
    raise exception '0146: my_tills does not say what this changes';
  end if;
  execute v_said;
end;
$$;
do $$
begin
  execute format('comment on function public.my_tills(uuid, date, uuid) is %L',
    obj_description('public.my_tills(uuid, date, uuid)'::regprocedure, 'pg_proc') || ' With outside_by_place: {location_id: amount}, the same cash, each place''s. 0146.');
end;
$$;

do $$
declare
  v_one     record;
  v_oid     oid;
  v_def     text;
  v_said    text;
  v_comment text;
  c_turn constant text := 'p_turn uuid DEFAULT NULL::uuid)';
begin
  for v_one in
    select * from (values
      ('kitchen_sales', '    -- Those closed in those days, the latest first.', $a$    -- `0146`: what each place took, less what it gave back.
    'places', case when servicio.may_run(p_workspace_id, p_turn, 'numeros') then (select coalesce(jsonb_agg(jsonb_build_object(
                       'location_id', x.place, 'payments', x.payments, 'charged', x.charged::numeric(12,2)::text, 'tips', x.tips::numeric(12,2)::text) order by x.charged desc, x.place), '[]'::jsonb)
                from (select coalesce(o.location_id, r.location_id) as place, sum(case y.kind when 'pago' then y.amount else - y.amount end) as charged,
                             sum(case y.kind when 'pago' then y.tip else - y.tip end) as tips, count(*) filter (where y.kind = 'pago') as payments
                        from servicio.kitchen_payment y
                        left join servicio.kitchen_order o on o.workspace_id = y.workspace_id and o.id = y.order_id
                        left join public.reservation r on r.workspace_id = y.workspace_id and r.id = y.reservation_id
                       where y.workspace_id = p_workspace_id and y.day between p_from and p_to
                         and coalesce(o.location_id, r.location_id) in (select public.my_locations())
                       group by 1) x) end,
    -- Those closed in those days, the latest first.$a$),
      ('kitchen_sales_detail', null, null),
      ('kitchen_margin', $a$not (servicio.may_run(p_workspace_id, p_turn, 'numeros') and servicio.may_read(p_workspace_id, p_turn, 'de_todas'))$a$, $a$not servicio.may_run(p_workspace_id, p_turn, 'numeros')$a$),
      ('app_fees', $a$    'percents', (select$a$, $a$    -- `0146`: whether she may say what one keeps.
    'changes', servicio.may_read(p_workspace_id, p_turn, 'de_todas'),
    'percents', (select$a$),
      ('kitchen_history', null, null),
      -- Thirty at a time: cut on her phone, a page could come empty with the next one full.
      ('kitchen_purchases', null, null),
      ('kitchen_waste', null, null),
      ('done_against_post', $a$'de_todas') then$a$, $a$'historial') then$a$)
    ) as x (f, before, after)
  loop
    select p.oid, pg_get_functiondef(p.oid), obj_description(p.oid, 'pg_proc') into strict v_oid, v_def, v_comment
      from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = v_one.f;
    v_said := v_def;
    if v_one.before is not null then
      if position(v_one.before in v_said) = 0 then
        raise exception '0146: % does not say what this changes', v_one.f;
      end if;
      v_said := replace(v_said, v_one.before, v_one.after);
    end if;
    if v_one.f = 'done_against_post' then
      v_said := replace(v_said, 'and a.happened_at < p_to)', 'and a.happened_at < p_to and o.location_id in (select public.my_locations()))');
    end if;
    if position(c_turn in v_said) = 0 or position('(select public.my_locations())' in v_said) = 0 then
      raise exception '0146: % does not say what this changes', v_one.f;
    end if;
    v_said := replace(replace(v_said, c_turn, 'p_turn uuid DEFAULT NULL::uuid, p_location_id uuid DEFAULT NULL::uuid)'), '(select public.my_locations())', '(select servicio.places_read(p_location_id))');
    execute format('drop function %s', v_oid::regprocedure);
    execute v_said;
    select p.oid into strict v_oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = v_one.f;
    execute format('comment on function %s is %L', v_oid::regprocedure, coalesce(v_comment, '') || ' With p_location_id, of that place alone. 0146.');
    execute format('revoke all on function %s from public, anon', v_oid::regprocedure);
    execute format('grant execute on function %s to authenticated', v_oid::regprocedure);
  end loop;
end;
$$;
