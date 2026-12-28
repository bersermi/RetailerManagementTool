-- ============================================================================
-- 0154 — a delivery charge lowered is told, and a cancelled order says all it came to
-- ============================================================================
-- On `0125`'s *Quién hizo qué* and `0152`. ⚠️ BORN OFF with `domicilio`: with no delivery charged, nothing here is ever read.
--
-- `0152` keeps each time a delivery was quoted, and by whom, and no screen told it: whoever takes orders could charge a
-- customer the whole of it, lower it afterwards, and only the sum would be less. A discount has always left its line.
--
--   1. `envio`: a charge said again for less than it was, or taken off. Its amount is what it came down by. ⚠️ One left
--      to be quoted again counts as nothing, so taking it off and then saying 0 is told once. One raised is not told.
--   2. `cancelado`: what the order came to, with what it was charged for delivering it.
--
-- No table, no column, no signature: a build that does not know `envio` leaves the line out (`@/api/historial`).
-- ============================================================================

do $$
declare
  v_one  record;
  v_def  text;
  v_said text;
begin
  for v_one in
    select * from (values
      -- (before, after)
      (E'l.order_id = o.id and l.cancelled_at is null),\n         o.cancel_reason',
       E'l.order_id = o.id and l.cancelled_at is null)\n           + coalesce((select d.fee from servicio.order_delivery_now(o) d), 0),\n         o.cancel_reason'),
      (E'  union all\n  select ''fuera_de_puesto''', $a$  union all
  -- `0154`: what it cost to deliver, said again for less.
  select 'envio', d.id, d.set_at, o.location_id, b.fee - coalesce(d.fee, 0), null, d.by_user, d.by_person, d.by_turn, o.id, null, null, null,
         case when coalesce(d.fee, 0) = 0 then 'quitado' end
    from servicio.order_delivery d join servicio.kitchen_order o on o.workspace_id = d.workspace_id and o.id = d.order_id,
         lateral (select p.fee from servicio.order_delivery p
                   where p.workspace_id = d.workspace_id and p.order_id = d.order_id and (p.set_at, p.created_at, p.id) < (d.set_at, d.created_at, d.id)
                   order by p.set_at desc, p.created_at desc, p.id desc limit 1) b
   where d.workspace_id = p_workspace_id and d.set_at >= p_from and d.set_at < p_to and b.fee > coalesce(d.fee, 0)
  union all
  select 'fuera_de_puesto'$a$)
    ) as x (before, after)
  loop
    select pg_get_functiondef(p.oid) into strict v_def
      from pg_proc p where p.pronamespace = 'servicio'::regnamespace and p.proname = 'history_of';
    v_said := replace(v_def, v_one.before, v_one.after);
    if (length(v_def) - length(replace(v_def, v_one.before, ''))) <> length(v_one.before) then
      raise exception '0154: history_of does not say once what is changed in it';
    end if;
    execute v_said;
  end loop;
end;
$$;
