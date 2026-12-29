-- ============================================================================
-- 0158 — WHERE EACH OFFER IS PICKED UP
--
-- A kitchen with several places (`0144`) publishes at one of them, and the door sent every offer under the address
-- of the first. Now `on_offer_now` says, beside an offer handed over at another place, which: `place`, its address,
-- its directions and its point in the kitchen's own shape. ⚠️ `null` when it is the kitchen's own, so with one place
-- the answer is the one before; an app that does not know the name ignores it.
--
-- The kitchen's own address is that of her first place STILL OPEN: `place_closed` (`0144`) leaves `is_active` as it was.
--
-- And a guisado marked *Hoy ya no hay* at one place (`0145`) could still be chosen in an offer of that place:
-- `servicio.choice_out` asked the menu's mark alone. It asks the place's, which falls back to the menu's.
--
-- ⚠️ A neighbour is told nowhere at which places there still is some: the owner's *No* of 2026-12-29.
-- ============================================================================

create or replace function servicio.choice_out(p_choice_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1
                   from servicio.offer_choice c
                   join public.listing_line ll on ll.id = c.listing_line_id
                   join public.listing li on li.id = ll.listing_id
                  where c.id = p_choice_id
                    and c.menu_option_id is not null
                    and servicio.out_at(c.workspace_id, 'opcion', c.menu_option_id, li.location_id)
                        = (li.pickup_start at time zone servicio.kitchen_zone(c.workspace_id))::date)
$$;
comment on function servicio.choice_out(uuid) is
  'Whether a choice''s option of her menu is Hoy ya no hay on the day of the pickup, at the place that hands it over. '
  'Granted to nobody. 0123, 0158.';

-- The door as 0108 wrote it, whole, with those two.
create or replace function public.on_offer_now()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'on_offer_now requires an authenticated caller'
      using errcode = 'insufficient_privilege';
  end if;

  return (
    with kitchen as (
      select w.id, w.display_name, w.giro_principal, l.id as location_id, l.street,
             l.street_number, l.colonia, l.city, l.postal_code, l.directions,
             l.timezone, l.pin_lat, l.pin_lng, l.google_at,
             -- ⚠️ THE ONE PLACE GOOGLE'S POINT IS READ: handed out, never compared.
             jsonb_build_object('lat', l.google_lat, 'lng', l.google_lng, 'source', 'google') as google_point,
             -- 0079: the kitchen's settings; no page is cash and para llevar only.
             coalesce(kp.accepts_card, false) as accepts_card,
             coalesce(kp.accepts_transfer, false) as accepts_transfer,
             coalesce(kp.para_llevar, true) as para_llevar,
             coalesce(kp.para_aqui, false) as para_aqui,
             -- 0080: who may reserve here, by her score (NULL is everyone).
             kp.min_score
        from public.workspace w
        join lateral (
               select loc.*
                 from public.location loc
                where loc.workspace_id = w.id and loc.is_active
                order by exists (select 1 from servicio.place_closed pc where pc.location_id = loc.id), loc.created_at, loc.id
                limit 1) l on true
        left join public.kitchen_page kp on kp.workspace_id = w.id
       where w.kind = 'cocina' and w.is_active
         and (exists (select 1 from public.listing li
                       where li.workspace_id = w.id
                         and ((li.withdrawn_at is null and li.pickup_end > now())
                              or li.created_at >= now() - interval '14 days'))
              -- 0087: a kitchen with a promotion shown is here, though quiet for longer.
              or exists (select 1 from servicio.promotion p
                          where p.workspace_id = w.id and servicio.promotion_shown(p)))
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', k.id,
             'name', k.display_name,
             'giro', k.giro_principal,
             'address', jsonb_build_object(
                'street', k.street, 'street_number', k.street_number, 'colonia', k.colonia,
                'city', k.city, 'postal_code', k.postal_code),
             'directions', k.directions,
             -- Her own pin wins; else Google's copy while it is under 29 days old.
             'point', case
                        when k.pin_lat is not null then
                          jsonb_build_object('lat', k.pin_lat, 'lng', k.pin_lng, 'source', 'pin')
                        when k.google_at > now() - interval '29 days' then k.google_point
                      end,
             'page', (select jsonb_build_object(
                               'sentence', p.sentence, 'color', p.color, 'cover_path', p.cover_path,
                               'logo_path', p.logo_path, 'maps_link', p.maps_link)
                        from public.kitchen_page p
                       where p.workspace_id = k.id),
             -- 0079: how she takes payment (cash always) and the ways she hands plates over.
             'payment', to_jsonb(array['efectivo']
                                 || case when k.accepts_card then array['tarjeta'] else '{}'::text[] end
                                 || case when k.accepts_transfer then array['transferencia'] else '{}'::text[] end),
             'eat', to_jsonb(case when k.para_llevar then array['llevar'] else '{}'::text[] end
                             || case when k.para_aqui then array['aqui'] else '{}'::text[] end),
             -- 0080: who may reserve here, so her phone says it before she taps.
             'min_score', k.min_score,
             -- 0081: what a neighbour sees this kitchen use — the loyalty card and
             -- promotions she turned on, while Wera has each switched on for everyone.
             -- Never her numbers; never off or interesada. A build ignores a name it does not know.
             'features', (select coalesce(jsonb_agg(f.feature
                                            order by array_position(array['tarjeta', 'promociones'], f.feature)),
                                          '[]'::jsonb)
                            from servicio.kitchen_feature f
                            join servicio.feature_switch s on s.name = f.feature and s.is_on
                           where f.workspace_id = k.id and f.state = 'on'
                             and f.feature in ('tarjeta', 'promociones')),
             -- 0085: her loyalty card's current terms while it is open and Wera has the
             -- card switched on — what a neighbour starts on before her first stamp
             -- (G12); the name and address above are who promises it (G41). NULL else.
             -- 0099: and its condition, her words (NULL for none). 0107: how many stamps she may
             -- gather in a day (NULL, no limit), and whether the days count from her first.
             'card', (select jsonb_build_object('reward', t.reward, 'stamps', t.stamps,
                                                'expiry_days', t.expiry_days,
                                                'conditions', t.conditions,
                                                'per_day', t.per_day, 'from_first', t.from_first)
                        from servicio.card_terms t
                       where t.workspace_id = k.id and t.replaced_at is null and t.closed_at is null
                         and servicio.card_switched_on()),
             -- 0087: her promotions a neighbour sees now — running, Wera's switch and her
             -- choice on, a Para tus clientes only while her card is open — newest first;
             -- three at most. Itacate's band draws the newest and y 2 más (G29). [] else.
             'promotions', coalesce((
                select jsonb_agg(jsonb_build_object(
                         'id', p.id, 'kind', p.kind, 'what', p.what, 'more', p.more,
                         'image_path', p.image_path, 'days', to_jsonb(p.days),
                         -- 0108: its hours, in minutes from midnight; NULL is the whole day.
                         'from_minute', p.from_minute, 'to_minute', p.to_minute,
                         'starts_on', to_char(p.starts_on, 'YYYY-MM-DD'),
                         'ends_on', to_char(p.ends_on, 'YYYY-MM-DD'),
                         'conditions', p.conditions)
                       order by p.created_at desc, p.id)
                  from servicio.promotion p
                 where p.workspace_id = k.id and servicio.promotion_shown(p)), '[]'::jsonb),
             -- 0080: the neighbours' stars, from five, counted the day after; its three
             -- most given good tags.
             'stars', (select case when count(*) >= 5 then jsonb_build_object(
                                 'average', round(avg(c.stars), 1)::text,
                                 'count', count(*)::integer,
                                 'tags', (select coalesce(jsonb_agg(g.tag order by g.times desc, g.tag), '[]'::jsonb)
                                            from (select t.tag, count(*) as times
                                                    from public.kitchen_ratings_counted(k.id) c2
                                                   cross join unnest(c2.tags) t(tag)
                                                   where t.tag in ('lista_a_tiempo', 'buena_porcion', 'muy_rica', 'me_atendieron_bien')
                                                   group by t.tag
                                                   order by count(*) desc, t.tag
                                                   limit 3) g)) end
                         from public.kitchen_ratings_counted(k.id) c),
             'on_offer', coalesce((
                select jsonb_agg(jsonb_build_object(
                         'id', li.id,
                         'pickup_start', li.pickup_start,
                         'pickup_end', li.pickup_end,
                         -- 0079: the desechable as she stated it when she published.
                         'container_price', li.container_price::text,
                         -- New in 0158: the place that hands it over, when it is not the kitchen's own above.
                         'place', (select jsonb_build_object(
                                      'id', o.id,
                                      'address', jsonb_build_object(
                                         'street', o.street, 'street_number', o.street_number, 'colonia', o.colonia,
                                         'city', o.city, 'postal_code', o.postal_code),
                                      'directions', o.directions,
                                      'point', case
                                                 when o.pin_lat is not null then
                                                   jsonb_build_object('lat', o.pin_lat, 'lng', o.pin_lng, 'source', 'pin')
                                                 when o.google_at > now() - interval '29 days' then
                                                   jsonb_build_object('lat', o.google_lat, 'lng', o.google_lng, 'source', 'google')
                                               end)
                                     from public.location o
                                    where o.id = li.location_id and o.id <> k.location_id),
                         -- 0087: the promotion it joined, while that promotion is shown — its mark.
                         'promotion_id', (select p.id from servicio.promotion p
                                           where p.id = li.promotion_id and servicio.promotion_shown(p)),
                         -- 0079: `quantity` is what is LEFT; a line with nothing left is not sent.
                         'lines', (select jsonb_agg(jsonb_build_object(
                                            'line_no', ll.line_no, 'name', ll.name,
                                            'description', ll.description, 'tags', to_jsonb(ll.tags),
                                            'unit_price', ll.unit_price::text,
                                            'quantity', (ll.quantity - t.taken)::numeric(12,3)::text,
                                            'surprise', ll.surprise,
                                            'usual_price', ll.usual_price::text,
                                            'image_path', ll.image_path,
                                            'para_llevar', ll.para_llevar,
                                            'para_aqui', ll.para_aqui)
                                          order by ll.line_no)
                                     from public.listing_line ll
                                    cross join lateral (select public.listing_line_taken(ll.id) as taken) t
                                    where ll.listing_id = li.id
                                      and ll.quantity > t.taken))
                         order by li.pickup_start, li.id)
                  from public.listing li
                 where li.workspace_id = k.id
                   and li.withdrawn_at is null and li.pickup_end > now()
                   -- 0079: on offer only with something left.
                   and exists (select 1 from public.listing_line x
                                where x.listing_id = li.id
                                  and x.quantity > public.listing_line_taken(x.id))), '[]'::jsonb),
             -- What she usually publishes, over four weeks, in her kitchen's own zone.
             'summary', jsonb_build_object(
                'weekdays', (select jsonb_agg(coalesce(c.n, 0) order by d.dow)
                               from generate_series(1, 7) d(dow)
                               left join (select extract(isodow from li.pickup_start at time zone k.timezone)::int as dow,
                                                 count(*)::int as n
                                            from public.listing li
                                           where li.workspace_id = k.id
                                             and li.created_at >= now() - interval '28 days'
                                           group by 1) c on c.dow = d.dow),
                'usual_hour', (select extract(hour from li.pickup_start at time zone k.timezone)::int
                                 from public.listing li
                                where li.workspace_id = k.id
                                  and li.created_at >= now() - interval '28 days'
                                group by 1
                                order by count(*) desc, 1
                                limit 1),
                'last_day', (select to_char(max(li.pickup_start at time zone k.timezone), 'YYYY-MM-DD')
                               from public.listing li
                              where li.workspace_id = k.id
                                and li.created_at >= now() - interval '28 days'),
                'repeats', coalesce((
                   select jsonb_agg(jsonb_build_object('name', r.name, 'times', r.times,
                                                       'usual_price', r.usual_price::text)
                                    order by r.times desc, r.last_seen desc, r.name)
                     from (select (array_agg(ll.name order by li.created_at desc))[1] as name,
                                  count(distinct li.id)::int as times,
                                  mode() within group (order by ll.unit_price) as usual_price,
                                  max(li.created_at) as last_seen
                             from public.listing_line ll
                             join public.listing li on li.id = ll.listing_id
                            where li.workspace_id = k.id
                              and li.created_at >= now() - interval '28 days'
                            group by public.normalize_name(ll.name)
                           having count(distinct li.id) >= 2
                            order by count(distinct li.id) desc, max(li.created_at) desc
                            limit 5) r), '[]'::jsonb))
           ) order by k.id), '[]'::jsonb)
      from kitchen k
  );
end;
$$;
