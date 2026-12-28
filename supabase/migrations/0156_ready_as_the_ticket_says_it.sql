-- ============================================================================
-- 0156 — «TU PEDIDO ESTÁ LISTO», AS HER TICKET SAYS IT
--
-- Card wera-mx/pendientes#145, on `0155`, from its first walk. Two of its functions said again:
--   · the hour in the message as her ticket writes it: *hasta las 9:53*, never *09:53*. ⚠️ Only in this message:
--     the others share `servicio.push_when`, and their words are read by neighbours today;
--   · ⚠️ switched off after being used, her ticket stops saying it too (`my_reservations`' `ready_at`), as the
--     kitchen's screen already did. The mark is kept, and shows again if Wera turns it back on within the day.
-- ============================================================================
do $$
declare
  v_one  record;
  v_def  text;
  v_said text;
begin
  for v_one in
    select * from (values
      ('public', 'mark_reservation_ready', $a$servicio.push_when(v_r.held_until, v_zone)$a$,
       $a$regexp_replace(servicio.push_when(v_r.held_until, v_zone), 'las 0', 'las ')$a$),
      ('public', 'my_reservations', 'where y.id = r.id and y.ready_at + servicio.ready_wait() <= now())',
       'where y.id = r.id and y.ready_at + servicio.ready_wait() <= now() and servicio.ready_offered())')
    ) as x (s, f, before, after)
  loop
    select pg_get_functiondef(p.oid) into strict v_def
      from pg_proc p where p.pronamespace = v_one.s::regnamespace and p.proname = v_one.f;
    v_said := replace(v_def, v_one.before, v_one.after);
    if (length(v_said) - length(v_def)) is distinct from (length(v_one.after) - length(v_one.before)) then
      raise exception '0156: % does not say once what is changed in it', v_one.f;
    end if;
    execute v_said;
  end loop;
end;
$$;
