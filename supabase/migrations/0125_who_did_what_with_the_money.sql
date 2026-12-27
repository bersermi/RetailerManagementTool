-- ============================================================================
-- 0125 — who cancelled, gave back, took out, discounted or counted short
-- ============================================================================
-- `E3-7` of delivery 3 (team and till) of Wera Cocina: the history whoever runs the kitchen
-- reads, by person and by day.
--
-- ⚠️ IT IS NOT A LOG BESIDE WHAT HAPPENED: IT IS WHAT HAPPENED. Every line is read from the row
-- that did it — the order, the payment, the discount, the movement, the count — and none of
-- those can be deleted, nor their money edited. So nothing can be done and left out of it, and
-- nothing taken out of it. The two that say who allowed it and what came against a post are
-- held the same way here.
--
-- ⚠️ NOTHING IS SWITCHED ON: with nothing cancelled nor given back it is an empty list.
--
-- WHO READS IT: the owner and her manager (`historial` of `servicio.level_powers()`), each at
-- the places where she works. In the turn of anybody else, nobody.
-- ============================================================================

-- What was allowed, and what came against a post, stay as they were.
create function servicio.history_is_kept()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from public.workspace w where w.id = old.workspace_id) then
      raise exception 'the history is not deleted' using errcode = '42501';
    end if;
    return old;
  end if;
  -- Two that were one person (`link_person`): the permission is of the one that stays, and nothing else of it changes.
  if tg_table_name = 'permit' and to_jsonb(new) - 'person_id' = to_jsonb(old) - 'person_id' then
    return new;
  end if;
  -- A permission not used yet may be given again; what came against a post is as it came.
  if tg_table_name = 'against_post' or (to_jsonb(old) ->> 'used_at') is not null and to_jsonb(new) is distinct from to_jsonb(old) then
    raise exception 'the history is not edited' using errcode = '42501';
  end if;
  return new;
end;
$$;
comment on function servicio.history_is_kept() is
  'A permission once used, and what came against a post, are not edited nor deleted; a permission may only change to the person two were joined in. Granted to nobody. 0125.';
revoke all on function servicio.history_is_kept() from public, anon, authenticated;
create trigger permit_kept before update or delete on servicio.permit for each row execute function servicio.history_is_kept();
create trigger against_post_kept before update or delete on servicio.against_post for each row execute function servicio.history_is_kept();

-- `0120`'s, and what she allowed goes with her.
create or replace function public.link_person(p_workspace_id uuid, p_person_id uuid, p_account_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keep servicio.person%rowtype;
  v_gone servicio.person%rowtype;
  v_s    record;
begin
  if not coalesce(public.has_role(p_workspace_id, 'owner'), false) then
    raise exception 'link_person: only the owner' using errcode = '42501';
  end if;
  select p.* into v_keep from servicio.person p where p.workspace_id = p_workspace_id and p.id = p_person_id for update;
  select p.* into v_gone from servicio.person p where p.workspace_id = p_workspace_id and p.id = p_account_id for update;
  -- Said again after a lost reply.
  if v_keep.user_id is not null and v_gone.id is null then
    return servicio.person_answer(v_keep);
  end if;
  if v_keep.id is null or v_keep.user_id is not null or v_gone.user_id is null then
    raise exception 'link_person: a person with no account, and the one of an account' using errcode = '22023';
  end if;

  update servicio.person_turn t set person_id = v_keep.id where t.workspace_id = p_workspace_id and t.person_id = v_gone.id;
  for v_s in select s.signed, s.slot from servicio.signatures() s loop
    execute format('update servicio.%I set %I = $1 where workspace_id = $2 and %I = $3', v_s.signed, v_s.slot || '_person', v_s.slot || '_person')
      using v_keep.id, p_workspace_id, v_gone.id;
  end loop;
  -- What she allowed with her PIN stays hers: it would have gone with her.
  update servicio.permit m set person_id = v_keep.id where m.workspace_id = p_workspace_id and m.person_id = v_gone.id;
  delete from servicio.person p where p.workspace_id = p_workspace_id and p.id = v_gone.id;
  update servicio.person p set user_id = v_gone.user_id, name = null, level = null, removed_at = null
   where p.workspace_id = p_workspace_id and p.id = v_keep.id
  returning p.* into v_keep;
  return servicio.person_answer(v_keep);
end;
$$;

create index kitchen_order_cancelled_when on servicio.kitchen_order (workspace_id, cancelled_at) where cancelled_at is not null;
create index kitchen_order_line_cancelled_when on servicio.kitchen_order_line (workspace_id, cancelled_at) where cancelled_at is not null;
create index kitchen_order_discount_when on servicio.kitchen_order_discount (workspace_id, given_at);
create index kitchen_payment_refunded_when on servicio.kitchen_payment (workspace_id, taken_at) where kind = 'devolucion';
create index till_movement_when on servicio.till_movement (workspace_id, moved_at);
create index till_count_when on servicio.till_count (workspace_id, counted_at);

-- Everything of a kitchen between two moments. what: cancelado (an order), quitado (a line),
-- devuelto, descuento, entrada, retiro, corte (one that did not match), fuera_de_puesto.
create function servicio.history_of(p_workspace_id uuid, p_from timestamptz, p_to timestamptz)
returns table (what text, id uuid, at timestamptz, location_id uuid, amount numeric, reason text, by_user uuid, by_person uuid, by_turn uuid,
               order_id uuid, reservation_id uuid, till_id uuid, permit text, detail text)
language sql
stable
security definer
set search_path = ''
as $$
  select 'cancelado', o.id, o.cancelled_at, o.location_id,
         (select coalesce(sum(servicio.order_line_total(l)), 0) from servicio.kitchen_order_line l
           where l.workspace_id = o.workspace_id and l.order_id = o.id and l.cancelled_at is null),
         o.cancel_reason, o.cancelled_by, o.cancelled_by_person, o.cancelled_by_turn, o.id, null::uuid, null::uuid, 'devolver', null::text
    from servicio.kitchen_order o
   where o.workspace_id = p_workspace_id and o.cancelled_at >= p_from and o.cancelled_at < p_to
  union all
  -- ⚠️ Changed for another (one beer less of five, a price put right), what was taken off is what it went down; one that
  -- costs the same or more took nothing off.
  select 'quitado', l.id, l.cancelled_at, o.location_id, servicio.order_line_total(l) - coalesce(n.now, 0), l.cancel_reason, l.cancelled_by, l.cancelled_by_person, l.cancelled_by_turn,
         o.id, null, null, 'devolver', l.name
    from servicio.kitchen_order_line l join servicio.kitchen_order o on o.workspace_id = l.workspace_id and o.id = l.order_id
    left join lateral (select servicio.order_line_total(r) as now from servicio.kitchen_order_line r where r.workspace_id = l.workspace_id and r.id = l.replaced_by) n on true
   where l.workspace_id = p_workspace_id and l.cancelled_at >= p_from and l.cancelled_at < p_to
     and (l.replaced_by is null or n.now < servicio.order_line_total(l))
  union all
  select 'devuelto', y.id, y.taken_at, coalesce(o.location_id, r.location_id), y.amount + y.tip, y.reason, y.by_user, y.by_person, y.by_turn,
         y.order_id, y.reservation_id, y.till_id, 'devolver', y.method
    from servicio.kitchen_payment y
    left join servicio.kitchen_order o on o.workspace_id = y.workspace_id and o.id = y.order_id
    left join public.reservation r on r.workspace_id = y.workspace_id and r.id = y.reservation_id
   where y.workspace_id = p_workspace_id and y.kind = 'devolucion' and y.taken_at >= p_from and y.taken_at < p_to
  union all
  select 'descuento', d.id, d.given_at, o.location_id, d.amount, d.reason, d.by_user, d.by_person, d.by_turn, o.id, null, null, 'descuento',
         case when d.cancelled_at is not null then 'retirado' end
    from servicio.kitchen_order_discount d join servicio.kitchen_order o on o.workspace_id = d.workspace_id and o.id = d.order_id
   where d.workspace_id = p_workspace_id and d.given_at >= p_from and d.given_at < p_to
  union all
  select m.kind, m.id, m.moved_at, t.location_id, m.amount, m.reason, m.by_user, m.by_person, m.by_turn, null, null, t.id, 'movimiento', t.name
    from servicio.till_movement m join servicio.till t on t.workspace_id = m.workspace_id and t.id = m.till_id
   where m.workspace_id = p_workspace_id and m.moved_at >= p_from and m.moved_at < p_to
  union all
  select 'corte', c.id, c.counted_at, t.location_id, c.counted - e.expected, c.note, c.by_user, c.by_person, c.by_turn, null, null, t.id, null, t.name
    from servicio.till_count c join servicio.till t on t.workspace_id = c.workspace_id and t.id = c.till_id,
         lateral (select servicio.till_expected(c.workspace_id, c.till_id, c.counted_at) as expected) e
   where c.workspace_id = p_workspace_id and c.counted_at >= p_from and c.counted_at < p_to and c.counted <> e.expected
  union all
  select 'fuera_de_puesto', a.target_id, a.happened_at, o.location_id, null, null, a.by_user,
         coalesce((select t.person_id from servicio.person_turn t where t.workspace_id = a.workspace_id and t.id = a.by_turn and t.by_user = a.by_user),
                  (select p.id from servicio.person p where p.workspace_id = a.workspace_id and p.user_id = a.by_user)),
         a.by_turn, o.id, null, null, null, a.what
    from servicio.against_post a join servicio.kitchen_order o on o.workspace_id = a.workspace_id and o.id = a.order_id
   where a.workspace_id = p_workspace_id and a.happened_at >= p_from and a.happened_at < p_to
$$;
comment on function servicio.history_of(uuid, timestamptz, timestamptz) is
  'What was cancelled, taken off, given back, discounted, moved in or out of a till, counted with a difference or '
  'done against a post, read from the rows themselves. Granted to nobody. 0125.';
revoke all on function servicio.history_of(uuid, timestamptz, timestamptz) from public, anon, authenticated;

create function public.kitchen_history(p_workspace_id uuid, p_from date, p_to date, p_person uuid default null, p_after jsonb default null, p_turn uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_zone text;
  v_at   timestamptz;
  v_id   uuid;
  v_what text;
  v_rows jsonb;
  c_page constant integer := 100;
begin
  if not servicio.may_read(p_workspace_id, p_turn, 'historial') then
    raise exception 'kitchen_history: whoever runs the kitchen' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'kitchen_history: from a day to another, a year at most' using errcode = '22023';
  end if;
  v_zone := servicio.kitchen_zone(p_workspace_id);
  if p_after is not null then
    perform servicio.menu_keys(p_after, 'where it was left', array['at', 'id', 'what']);
    v_at   := servicio.order_moment(p_after, 'at');
    v_id   := servicio.menu_id(p_after -> 'id', 'where it was left');
    v_what := servicio.menu_words(p_after, 'what', 20, true);
  end if;
  -- The newest first, a page and one more to know whether it goes on.
  select coalesce(jsonb_agg(x.one order by x.at desc, x.id desc, x.what desc), '[]'::jsonb) into v_rows from (
    select h.at, h.id, h.what, jsonb_build_object(
             'what', h.what, 'id', h.id, 'at', h.at, 'location_id', h.location_id, 'amount', h.amount::numeric(12,2)::text, 'reason', h.reason, 'detail', h.detail,
             'person_id', h.by_person, 'by', servicio.signed(p_workspace_id, h.by_user, h.by_person), 'how', servicio.signed_how(p_workspace_id, h.by_user, h.by_turn),
             -- The device: whose account it is signed in with.
             'account', servicio.order_who(p_workspace_id, h.by_user),
             'allowed_by', (select servicio.person_name(p) from servicio.permit m join servicio.person p on p.workspace_id = m.workspace_id and p.id = m.person_id
                             where m.workspace_id = p_workspace_id and m.what = h.permit and m.target_id = h.id and m.used_at is not null),
             'order_id', h.order_id, 'folio', o.folio, 'day', o.day, 'reservation_id', h.reservation_id, 'till_id', h.till_id) as one
      from servicio.history_of(p_workspace_id, p_from::timestamp at time zone v_zone, (p_to + 1)::timestamp at time zone v_zone) h
      left join servicio.kitchen_order o on o.workspace_id = p_workspace_id and o.id = h.order_id
     where h.location_id in (select public.my_locations())
       and (p_person is null or h.by_person = p_person)
       and (p_after is null or (h.at, h.id, h.what) < (v_at, v_id, v_what))
     order by h.at desc, h.id desc, h.what desc
     limit c_page + 1) x;
  return jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(e order by n), '[]'::jsonb) from jsonb_array_elements(v_rows) with ordinality u (e, n) where n <= c_page),
    'more', jsonb_array_length(v_rows) > c_page,
    -- To choose one: those who are and those who were.
    'people', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', servicio.person_name(p), 'works', servicio.person_works(p))
                                order by servicio.person_works(p) desc, servicio.person_name(p), p.id), '[]'::jsonb)
                 from servicio.person p where p.workspace_id = p_workspace_id));
end;
$$;
comment on function public.kitchen_history(uuid, date, date, uuid, jsonb, uuid) is
  'The owner and her manager: {rows: the newest first, a hundred at most, [{what: cancelado, quitado, devuelto, descuento, '
  'entrada, retiro, corte or fuera_de_puesto, id, at, location_id, amount (of a corte, the difference; of a quitado changed for another, what it went down), reason, detail, '
  'person_id, by, how, account, allowed_by, order_id, folio, day, reservation_id, till_id}], more, people: [{id, name, '
  'works}]}, between two days of the kitchen, of one person if p_person; p_after is {at, id, what} of the last row seen. '
  '42501, 22023. 0125.';
revoke all on function public.kitchen_history(uuid, date, date, uuid, jsonb, uuid) from public, anon;
grant execute on function public.kitchen_history(uuid, date, date, uuid, jsonb, uuid) to authenticated;
