-- ============================================================================
-- 0155 — «Tu pedido está listo»: marked by the kitchen, told once to who reserved it.
--
-- Section 1 off. 2 marked and told. 3 taken back. 4 what is not told. 5 whose it is.
--
-- Every call is made AS THE PERSON, under `set role authenticated`.
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK: nothing reaches Expo. `now()` is one moment throughout, so the sender is called WITH its moment
-- and a mark is made older by writing it. What is sent is read off pg_net's own queue, as `0092`'s and `0094`'s suites do.
-- ============================================================================
\set ON_ERROR_STOP on
\timing off

begin;

create table public._verify (n serial, label text, passed boolean, detail text);

create function public.chk(p_label text, p_cond boolean, p_detail text default '')
returns void language sql as $$
  insert into public._verify (label, passed, detail) values (p_label, coalesce(p_cond, false), p_detail);
  select null::void;
$$;
-- A statement as one person: its answer as text, 'null' for none, or ERR:<sqlstate>.
create function public._as(p_user uuid, p_sql text)
returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claims', case when p_user is null then '' else format('{"sub":"%s","role":"authenticated"}', p_user) end, true);
  if p_user is null then set local role anon; else set local role authenticated; end if;
  begin
    execute p_sql into v;
  exception when others then
    reset role;
    return 'ERR:' || sqlstate;
  end;
  reset role;
  return coalesce(v, 'null');
end;
$$;
create function public._r(p_n integer)
returns uuid language sql immutable as $$ select ('0155dddd-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
create function public._ready(p_who uuid, p_n integer, p_ready boolean default true)
returns text language sql as $$
  select public._as(p_who, format('select public.mark_reservation_ready(%L, %L)', public._r(p_n), p_ready))
$$;
create function public._list(p_who uuid, p_ws uuid)
returns jsonb language sql as $$ select public._as(p_who, format('select public.reservations_ready(%L)', p_ws))::jsonb $$;
create function public._ticket(p_who uuid, p_n integer)
returns jsonb language sql as $$
  select e from jsonb_array_elements(public._as(p_who, 'select public.my_reservations()')::jsonb) e where e ->> 'id' = public._r(p_n)::text
$$;
-- Every «listo» queued to a phone, as `title|body|channel|opens`.
create function public._told(p_tok text)
returns text language sql as $$
  select coalesce(string_agg(concat_ws('|', m ->> 'title', m ->> 'body', m ->> 'channelId', m -> 'data' ->> 'opens'), E'\n' order by q.id), '')
    from net.http_request_queue q, jsonb_array_elements(convert_from(q.body, 'UTF8')::jsonb) m
   where q.url = 'https://exp.host/--/api/v2/push/send' and m ->> 'to' = 'ExponentPushToken[' || p_tok || ']' and m -> 'data' ->> 'kind' = 'listo'
$$;
create function public._end(p_n integer)
returns text language sql as $$
  select coalesce((select case when x.sent_at is not null then 'sent' when x.dropped_at is not null then x.dropped_why else 'pending' end
                     from servicio.notice x where x.about = 'listo:' || public._r(p_n)), 'none')
$$;

\set mari '\'0155aaaa-0000-4000-8000-000000000001\''
\set cook '\'0155aaaa-0000-4000-8000-000000000002\''
\set otro '\'0155aaaa-0000-4000-8000-000000000003\''
\set tere '\'0155aaaa-0000-4000-8000-000000000004\''
\set ana  '\'0155aaaa-0000-4000-8000-000000000005\''
\set beto '\'0155aaaa-0000-4000-8000-000000000006\''
\set lis  '\'0155bbbb-0000-4000-8000-000000000001\''

insert into auth.users (id, email, raw_user_meta_data)
select u::uuid, n || '.0155@example.mx', jsonb_build_object('full_name', n || ' 0155')
  from (values (:mari, 'mari'), (:cook, 'cook'), (:otro, 'otro'), (:tere, 'tere'), (:ana, 'ana'), (:beto, 'beto')) x (u, n);
select public._as(:mari, $$select onboard_workspace(p_display_name => 'Fonda 0155', p_kind => 'cocina')$$) as ws \gset
select public._as(:tere, $$select onboard_workspace(p_display_name => 'Otra 0155', p_kind => 'cocina')$$) as ws2 \gset
select id as loc from public.location where workspace_id = :'ws' \gset
-- ⚠️ THE KITCHEN IS WHERE IT IS PAST SEVEN IN THE MORNING NOW: the same day at any hour of the run, and until when is said with one digit.
select ((7 - extract(hour from now() at time zone 'UTC')::int + 36) % 24) - 12 as off \gset
select case when :off >= 0 then 'Etc/GMT-' || :off else 'Etc/GMT+' || (- :off) end as zona \gset
update public.location set timezone = :'zona' where workspace_id = :'ws';
insert into public.location (workspace_id, name) values (:'ws', 'Sucursal 0155') returning id as loc2 \gset
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :cook, 'staff', 'Cook 0155'), (:'ws', :otro, 'staff', 'Otro 0155');
-- Cook works at the first place; Otro at the second alone.
insert into public.member_location (member_id, location_id, workspace_id)
select m.id, case when m.user_id = :cook then :'loc'::uuid else :'loc2'::uuid end, m.workspace_id
  from public.workspace_member m where m.workspace_id = :'ws' and m.user_id in (:cook, :otro);

insert into public.listing (id, workspace_id, location_id, pickup_start, pickup_end, created_by)
values (:lis, :'ws', :'loc', now() - interval '1 hour', now() + interval '2 hours', :mari);
insert into public.listing_line (id, listing_id, workspace_id, location_id, line_no, name, unit_price, quantity)
values ('0155cccc-0000-4000-8000-000000000001', :lis, :'ws', :'loc', 1, 'Mole con arroz', 65, 50);
-- Seven of Ana's and one of Beto's (8), who has no phone; 9 is tomorrow's.
insert into public.reservation (id, workspace_id, location_id, listing_id, buyer_id, code, pickup_at, pickup_day, held_until, payment, eat)
select public._r(n), :'ws', :'loc', :lis, case when n = 8 then :beto::uuid else :ana::uuid end, 100 + n,
       now() + interval '30 minutes', (now() at time zone l.timezone)::date + case when n = 9 then 1 else 0 end, now() + interval '2 hours', 'efectivo', 'llevar'
  from generate_series(1, 9) n, public.location l where l.id = :'loc';
insert into public.reservation_line (reservation_id, listing_line_id, workspace_id, location_id, line_no, quantity, unit_price)
select public._r(n), '0155cccc-0000-4000-8000-000000000001', :'ws', :'loc', 1, 1, 65 from generate_series(1, 9) n;
select public._as(:ana, $$select public.register_push_token(p_app => 'itacate', p_token => 'ExponentPushToken[ana]', p_platform => 'android',
  p_allowed => true, p_channels => '{apartados,cocinas}')$$);


-- ---- 1. off ----------------------------------------------------------------------------
select public.chk('1.1 it is born off: not offered, not marked, and not among her switches',
  public._list(:mari, :'ws') = '{"offered": false, "ready": []}' and public._ready(:mari, 1) = 'ERR:TD024'
  and public._as(:ana, $$select public.my_notification_kinds('itacate')$$) not like '%listo%', public._ready(:mari, 1));
update servicio.notification_kind set is_on = true where kind = 'listo';
select public.chk('1.2 on, it is offered to the kitchen, and hers to turn off, on the channel of her reminders',
  public._list(:mari, :'ws') = '{"offered": true, "ready": []}'
  and public._as(:ana, $$select k from jsonb_array_elements(public.my_notification_kinds('itacate')) k where k ->> 'kind' = 'listo'$$)::jsonb
      @> '{"channel": "apartados", "channel_name": "Tus apartados", "is_on": true, "opens": "apartados"}');

-- ---- 2. marked and told ----------------------------------------------------------------
select public._ready(:cook, 1) as a \gset
select public.chk('2.1 the kitchen marks it: when, who, and until when it is taken back',
  (:'a'::jsonb ->> 'ready_at')::timestamptz = now() and (:'a'::jsonb ->> 'undo_until')::timestamptz = now() + interval '1 minute'
  and :'a'::jsonb ->> 'by' = 'Cook 0155' and public._list(:mari, :'ws') -> 'ready' -> 0 = :'a'::jsonb, :'a');
select servicio.send_due_notices(now() + interval '30 seconds');
select public.chk('2.2 for a minute nobody is told, her ticket neither', public._end(1) = 'pending' and public._told('ana') = ''
  and public._ticket(:ana, 1) ? 'ready_at' and public._ticket(:ana, 1) ->> 'ready_at' is null);
select public._ready(:mari, 1);
select servicio.send_due_notices(now() + interval '61 seconds');
select servicio.send_due_notices(now() + interval '2 minutes');
select public.chk('2.3 then she is told once: the kitchen, the dish and until when — the hour as her ticket writes it (`0156`) —, and nobody''s name',
  public._told('ana') = 'Tu pedido está listo|Fonda 0155 · Mole con arroz · Te lo guardan hasta '
     || 'las ' || to_char((now() + interval '2 hours') at time zone :'zona', 'FMHH24:MI') || '|apartados|apartados', public._told('ana'));
update servicio.apartado_ready set ready_at = now() - interval '5 minutes' where id = public._r(1);
select public.chk('2.4 and her ticket says since when', (public._ticket(:ana, 1) ->> 'ready_at')::timestamptz = now() - interval '5 minutes');
update servicio.notification_kind set is_on = false where kind = 'listo';
select public.chk('2.6 switched off after that, her ticket no longer says it, as the kitchen''s list (`0156`)',
  public._ticket(:ana, 1) ? 'ready_at' and public._ticket(:ana, 1) ->> 'ready_at' is null and not (public._list(:mari, :'ws') ->> 'offered')::boolean);
update servicio.notification_kind set is_on = true where kind = 'listo';
select public.chk('2.5 after the minute it is not taken back', public._ready(:cook, 1, false)::jsonb ->> 'by' = 'Cook 0155'
  and exists (select 1 from servicio.apartado_ready where id = public._r(1)));

-- ---- 3. taken back ---------------------------------------------------------------------
select public._ready(:cook, 2);
select public._ready(:cook, 2, false) as a \gset
select public.chk('3.1 within the minute it is taken back, and nobody is told',
  :'a' = 'null' and public._end(2) = 'none' and not exists (select 1 from servicio.apartado_ready where id = public._r(2)));
select public._ready(:cook, 2);
select servicio.send_due_notices(now() + interval '61 seconds');
select public.chk('3.2 marked again, she is told', public._end(2) = 'sent');

-- ---- 4. what is not told ---------------------------------------------------------------
select public._ready(:cook, 3), public._ready(:cook, 4), public._ready(:cook, 8);
select public._as(:cook, format('select public.hand_over_reservation(%L)', public._r(3)));
select public._as(:ana, format('select public.cancel_my_reservation(%L)', public._r(4)));
select servicio.send_due_notices(now() + interval '61 seconds');
select public._ready(:cook, 5);
select servicio.send_due_notices(now() + interval '3 hours');
select public.chk('4.1 handed over or cancelled within the minute, past its hour, or with no phone: nothing goes out',
  public._end(3) = 'ya_no' and public._end(4) = 'ya_no' and public._end(5) = 'vencido' and public._end(8) = 'sin_telefono',
  concat_ws(' ', public._end(3), public._end(4), public._end(5), public._end(8)));
select public._as(:ana, $$select public.set_notification_switch('listo', false)$$);
select public._ready(:cook, 6);
select servicio.send_due_notices(now() + interval '61 seconds');
select public.chk('4.2 nor to who turned it off', public._end(6) = 'su_switch', public._end(6));
select public.chk('4.3 one already handed over is not marked; tomorrow''s is refused',
  public._ready(:cook, 3) is not null and public._as(:cook, format('select public.hand_over_reservation(%L)', public._r(7))) = 'recogido'
  and public._ready(:cook, 7) = 'null' and public._ready(:cook, 9) = 'ERR:22023');

-- ---- 5. whose it is --------------------------------------------------------------------
select public.chk('5.1 another kitchen, another place, the neighbour and nobody: refused',
  public._ready(:tere, 6) = 'ERR:42501' and public._ready(:otro, 6) = 'ERR:42501' and public._ready(:ana, 6) = 'ERR:42501' and public._ready(null, 6) = 'ERR:42501'
  and public._as(:tere, format('select public.reservations_ready(%L)', :'ws')) = 'ERR:42501'
  and public._as(:ana, format('select public.reservations_ready(%L)', :'ws')) = 'ERR:42501');
select public.chk('5.2 another place''s are not listed', public._list(:otro, :'ws') = '{"offered": true, "ready": []}');
select public.chk('5.3 nothing of the neighbour is in what the kitchen reads',
  (select bool_and(e - 'id' - 'ready_at' - 'undo_until' - 'by' = '{}') from jsonb_array_elements(public._list(:mari, :'ws') -> 'ready') e));
delete from public.reservation where id = public._r(1);
select public.chk('5.4 and it goes with the reservation', not exists (select 1 from servicio.apartado_ready where id = public._r(1)));

-- ---- the report ------------------------------------------------------------------------
select n, case when passed then 'PASS' else 'FAIL' end as result, label, detail
  from public._verify order by n;

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 17 then
    raise exception 'expected 17 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
