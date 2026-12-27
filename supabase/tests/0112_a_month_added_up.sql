-- ============================================================================
-- Behavioural verification for 0112 — a shop's month added up, what Wera Tienda's PDF
-- statement prints. Card wera-mx/pendientes#90.
--
--   1. `month_statement` is one function, `security invoker`, stable, with an empty
--      search_path, planned per call, returning json; anon may not run it
--   2. as the owner: each day's counts and sums, the days in the STORE's calendar
--      (a sale at 23:30 on the 31st is the 31st's), a document undone — even in a
--      later month — in neither the counts nor the money, and its mirror neither
--   3. products, deliveries and waste are this month's only; two lines of one product
--      in one sale are one sale; a delivery names its biggest products, no more than three
--   4. ⚠️ waste carries quantity and cause, and no key of money (área 9)
--   5. a manager reads what the owner reads; ⚠️⚠️ a cashier, another shop's owner, an
--      unknown shop and a NULL argument read NULL
--   6. a shop with nothing answers empty lists, not NULL
--
-- ⚠️ THE DOCUMENTS ARE INSERTED, NOT RECORDED: `record_*` refuses a day older than 72
-- hours, and a month's edges need fixed dates (`runbook_engagement.sql`'s way).
--
-- Run: docker exec -i supabase_db_<project> psql -U postgres -d postgres
--        -v ON_ERROR_STOP=1 < supabase/tests/0112_a_month_added_up.sql
-- ============================================================================
\set ON_ERROR_STOP on
\timing off

create table public._verify (n serial, label text, passed boolean, detail text);
grant all on public._verify to authenticated, anon;
grant all on sequence public._verify_n_seq to authenticated, anon;

create or replace function public.chk(p_label text, p_cond boolean, p_detail text default '')
returns void language sql as $$
  insert into public._verify (label, passed, detail) values (p_label, coalesce(p_cond, false), p_detail);
  select null::void;
$$;
grant execute on function public.chk(text, boolean, text) to authenticated, anon;

-- ---------------------------------------------------------------- fixture ----
\set owner   '''0112aaaa-0000-4000-8000-000000000001'''
\set manager '''0112aaaa-0000-4000-8000-000000000002'''
\set staff   '''0112aaaa-0000-4000-8000-000000000003'''
\set owner_b '''0112aaaa-0000-4000-8000-000000000004'''
\set jwt_owner   '''{"sub":"0112aaaa-0000-4000-8000-000000000001","role":"authenticated"}'''
\set jwt_manager '''{"sub":"0112aaaa-0000-4000-8000-000000000002","role":"authenticated"}'''
\set jwt_staff   '''{"sub":"0112aaaa-0000-4000-8000-000000000003","role":"authenticated"}'''
\set jwt_owner_b '''{"sub":"0112aaaa-0000-4000-8000-000000000004","role":"authenticated"}'''

insert into auth.users (id, email, raw_user_meta_data) values
  (:owner,   'duena.0112@example.mx',     jsonb_build_object('full_name', 'Dueña 0112')),
  (:manager, 'encargada.0112@example.mx', jsonb_build_object('full_name', 'Encargada 0112')),
  (:staff,   'cajera.0112@example.mx',    jsonb_build_object('full_name', 'Cajera 0112')),
  (:owner_b, 'otra.0112@example.mx',      jsonb_build_object('full_name', 'Otra Dueña 0112'));

select set_config('request.jwt.claims', :jwt_owner, false);
select onboard_workspace('Abarrotes 0112') as ws \gset
select set_config('request.jwt.claims', :jwt_owner_b, false);
select onboard_workspace('Otra tienda 0112') as ws_b \gset
select set_config('request.jwt.claims', null, false);

select id as loc from public.location where workspace_id = :'ws' \gset
select id as prov from public.provider where workspace_id = :'ws' and is_generic \gset
insert into public.provider (workspace_id, name) values (:'ws', 'Lácteos 0112');
select id as prov2 from public.provider where workspace_id = :'ws' and not is_generic \gset

insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :manager, 'manager', 'Encargada 0112'), (:'ws', :staff, 'staff', 'Cajera 0112');
insert into public.member_location (workspace_id, member_id, location_id)
  select :'ws', wm.id, :'loc' from public.workspace_member wm where wm.user_id in (:manager, :staff);

insert into public.product_family (workspace_id, name) values (:'ws', 'Todo 0112');
select id as fam from public.product_family where workspace_id = :'ws' \gset
insert into public.product_variant (workspace_id, family_id, name, base_unit_code,
       purchase_unit_code, sell_unit_code, price_unit_code, tax_rate) values
  (:'ws', :'fam', 'Queso 0112',  'g',   'kg',  'kg',  'kg',  0.1600),
  (:'ws', :'fam', 'Huevo 0112',  'pza', 'pza', 'pza', 'pza', 0.0000),
  (:'ws', :'fam', 'Pan 0112',    'pza', 'pza', 'pza', 'pza', 0.0000),
  (:'ws', :'fam', 'Atole 0112',  'pza', 'pza', 'pza', 'pza', 0.0000);

-- A document and its lines: `[["Queso 0112", qty_base, net, tax], …]`. A mirror
-- (`p_undoes`) is handed the same lines and writes them negated, as `0021` does.
create or replace function public._doc12(p_kind text, p_id uuid, p_at timestamptz, p_lines jsonb,
                                         p_provider uuid default null, p_undoes uuid default null,
                                         p_reason text default 'caducado')
returns void language plpgsql as $$
declare
  v_ws uuid; v_loc uuid; v_sign integer := case when p_undoes is null then 1 else -1 end;
  v_net numeric; v_tax numeric;
begin
  select w.id, l.id into v_ws, v_loc
    from public.workspace w join public.location l on l.workspace_id = w.id
   where w.display_name = 'Abarrotes 0112';
  select v_sign * sum((x->>2)::numeric), v_sign * sum((x->>3)::numeric) into v_net, v_tax
    from jsonb_array_elements(p_lines) x;
  if p_kind = 'purchase' then
    insert into public.purchase (id, workspace_id, location_id, provider_id, occurred_at, total_net, total_tax,
                                 reversal_of, created_by, payload_hash)
    values (p_id, v_ws, v_loc, p_provider, p_at, v_net, v_tax, p_undoes, '0112aaaa-0000-4000-8000-000000000001', p_id::text);
  else
    execute format('insert into public.%I (id, workspace_id, location_id, occurred_at, total_net, total_tax,
                                 reversal_of, created_by, payload_hash)
    values ($1, $2, $3, $4, $5, $6, $7, ''0112aaaa-0000-4000-8000-000000000001'', $1::text)', p_kind)
    using p_id, v_ws, v_loc, p_at, v_net, v_tax, p_undoes;
  end if;
  execute format(
    'insert into public.%1$I (workspace_id, location_id, %2$I, variant_id, qty_base, qty_display, qty_display_unit,
                              unit_price_net_per_base, line_net, tax_amount, tax_rate%3$s)
     select $1, $2, $3, v.id, $4 * (x->>1)::numeric, $4 * (x->>1)::numeric, v.base_unit_code,
            1, $4 * (x->>2)::numeric, $4 * (x->>3)::numeric, v.tax_rate%4$s
       from jsonb_array_elements($5) x
       join public.product_variant v on v.workspace_id = $1 and v.name = x->>0',
    p_kind || '_line', p_kind || '_id',
    case p_kind when 'waste' then ', reason, unit_cost_net_per_base' else '' end,
    case p_kind when 'waste' then format(', %L::public.waste_reason, 1', p_reason) else '' end)
  using v_ws, v_loc, p_id, v_sign, p_lines;
end;
$$;

-- The store is Mexico City's, six hours behind UTC in March and in February.
\set at '::timestamp at time zone ''America/Mexico_City'''
select timezone as tz from public.location where id = :'loc' \gset

-- FEBRUARY: one sale at 23:30 on the 28th, which is already March in UTC, and a write-off.
select public._doc12('sale', '0112cccc-0000-4000-8000-000000000001', '2026-02-28 23:30':at,
                     '[["Huevo 0112", 10, 30.00, 0]]');
select public._doc12('waste', '0112dddd-0000-4000-8000-000000000001', '2026-02-10 12:00':at,
                     '[["Huevo 0112", 9, 27.00, 0]]');
-- MARCH: 1.5 kg of queso on two lines of ONE sale, and eggs; another sale of queso that day.
select public._doc12('sale', '0112cccc-0000-4000-8000-000000000002', '2026-03-01 00:10':at,
                     '[["Queso 0112", 1000, 100.00, 16.00], ["Queso 0112", 500, 50.00, 8.00], ["Huevo 0112", 2, 6.00, 0]]');
select public._doc12('sale', '0112cccc-0000-4000-8000-000000000003', '2026-03-01 18:00':at,
                     '[["Queso 0112", 250, 25.00, 4.00]]');
-- The last half hour of the month: April in UTC.
select public._doc12('sale', '0112cccc-0000-4000-8000-000000000004', '2026-03-31 23:30':at,
                     '[["Huevo 0112", 1, 3.00, 0]]');
-- A sale of March undone in APRIL, and one of FEBRUARY undone in MARCH: neither stands.
select public._doc12('sale', '0112cccc-0000-4000-8000-000000000005', '2026-03-10 12:00':at,
                     '[["Pan 0112", 4, 20.00, 0]]');
select public._doc12('sale', '0112cccc-0000-4000-8000-000000000006', '2026-04-02 12:00':at,
                     '[["Pan 0112", 4, 20.00, 0]]', null, '0112cccc-0000-4000-8000-000000000005');
select public._doc12('sale', '0112cccc-0000-4000-8000-000000000007', '2026-02-27 12:00':at,
                     '[["Pan 0112", 7, 35.00, 0]]');
select public._doc12('sale', '0112cccc-0000-4000-8000-000000000008', '2026-03-05 12:00':at,
                     '[["Pan 0112", 7, 35.00, 0]]', null, '0112cccc-0000-4000-8000-000000000007');
-- Two deliveries — four products from the supplier, one bought direct — and one undone.
select public._doc12('purchase', '0112bbbb-0000-4000-8000-000000000001', '2026-03-02 09:00':at,
                     '[["Huevo 0112", 60, 120.00, 0], ["Queso 0112", 5000, 400.00, 64.00], ["Pan 0112", 10, 10.00, 0], ["Atole 0112", 5, 5.00, 0]]', :'prov2');
select public._doc12('purchase', '0112bbbb-0000-4000-8000-000000000002', '2026-03-02 11:00':at,
                     '[["Huevo 0112", 12, 30.00, 0]]', :'prov');
select public._doc12('purchase', '0112bbbb-0000-4000-8000-000000000003', '2026-03-03 11:00':at,
                     '[["Huevo 0112", 12, 30.00, 0]]', :'prov');
select public._doc12('purchase', '0112bbbb-0000-4000-8000-000000000004', '2026-03-03 11:05':at,
                     '[["Huevo 0112", 12, 30.00, 0]]', :'prov', '0112bbbb-0000-4000-8000-000000000003');
-- Two write-offs of the same product for two causes, and one undone.
select public._doc12('waste', '0112dddd-0000-4000-8000-000000000002', '2026-03-04 12:00':at,
                     '[["Queso 0112", 300, 24.00, 0]]');
select public._doc12('waste', '0112dddd-0000-4000-8000-000000000003', '2026-03-05 12:00':at,
                     '[["Queso 0112", 200, 16.00, 0]]', null, null, 'dañado');
select public._doc12('waste', '0112dddd-0000-4000-8000-000000000004', '2026-03-06 12:00':at,
                     '[["Pan 0112", 3, 3.00, 0]]');
select public._doc12('waste', '0112dddd-0000-4000-8000-000000000005', '2026-03-06 12:01':at,
                     '[["Pan 0112", 3, 3.00, 0]]', null, '0112dddd-0000-4000-8000-000000000004');

-- ======================================================= 1. the function ====
select public.chk('1.1 exactly ONE month_statement: (p_workspace_id uuid, p_month date) returning json',
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'month_statement') = 1
  and (select pg_get_function_identity_arguments(oid) = 'p_workspace_id uuid, p_month date'
              and prorettype = 'json'::regtype
         from pg_proc where pronamespace = 'public'::regnamespace and proname = 'month_statement'));
select public.chk('1.2 security invoker, stable, an empty search_path, planned per call',
  (select not prosecdef and provolatile = 's' and proconfig @> array['search_path=""', 'plan_cache_mode=force_custom_plan']
     from pg_proc where pronamespace = 'public'::regnamespace and proname = 'month_statement'),
  (select proconfig::text from pg_proc where pronamespace = 'public'::regnamespace and proname = 'month_statement'));
select public.chk('1.3 a signed-in person may run it; anon may not',
  has_function_privilege('authenticated', 'public.month_statement(uuid, date)', 'execute')
  and not has_function_privilege('anon', 'public.month_statement(uuid, date)', 'execute'));
select public.chk('1.4 the fixture''s store is Mexico City''s', :'tz' = 'America/Mexico_City', :'tz');

-- ==================================================== 2-4. the owner's month ====
select set_config('request.jwt.claims', :jwt_owner, false);
set role authenticated;
create temp table st as select public.month_statement(:'ws', '2026-03-17') as j;

select public.chk('2.1 the six parts and no other',
  (select array_agg(k order by k) from st, json_object_keys(j) k)
    = array['days','deliveries','first_sale_day','products','stores','waste']);
select public.chk('2.2 the days: the store''s own calendar, the month before too, nothing undone',
  (select string_agg(concat_ws(' ', d->>'day', d->>'sales', d->>'sold_net', d->>'sold_tax',
                               d->>'deliveries', d->>'bought_net', d->>'bought_tax'), ' | ')
     from st, json_array_elements(j->'days') d)
  = '2026-02-28 1 30.00 0.00 0 0.00 0.00 | 2026-03-01 2 181.00 28.00 0 0.00 0.00 '
    || '| 2026-03-02 0 0.00 0.00 2 565.00 64.00 | 2026-03-31 1 3.00 0.00 0 0.00 0.00',
  (select j->>'days' from st));
select public.chk('2.3 figures are text, counts are numbers',
  (select bool_and(json_typeof(d->'sold_net') = 'string' and json_typeof(d->'sales') = 'number')
     from st, json_array_elements(j->'days') d));
select public.chk('2.4 the shop''s first sale, and its stores',
  (select j->>'first_sale_day' = '2026-02-27' and json_array_length(j->'stores') = 1 from st),
  (select j->>'first_sale_day' from st));
select public.chk('3.1 products: this month''s, the most pesos first, two lines of one sale one sale',
  (select string_agg(concat_ws(' ', p->>'name', p->>'qty_base', p->>'sales', p->>'gross'), ' | ')
     from st, json_array_elements(j->'products') p)
  = 'Queso 0112 1750.000 2 203.00 | Huevo 0112 3.000 2 9.00',
  (select j->>'products' from st));
select public.chk('3.2 deliveries: the supplier''s biggest three of four, the direct one marked, the undone one out',
  (select string_agg(concat_ws(' ', d->>'day', d->>'is_generic', d->>'products',
                               (select string_agg(b, ',') from json_array_elements_text(d->'biggest') b), d->>'gross'), ' | ')
     from st, json_array_elements(j->'deliveries') d)
  = '2026-03-02 false 4 Queso 0112,Huevo 0112,Pan 0112 599.00 | 2026-03-02 true 1 Huevo 0112 30.00',
  (select j->>'deliveries' from st));
select public.chk('4.1 waste: a row per product and cause, this month''s only, the undone one out',
  (select string_agg(concat_ws(' ', w->>'name', w->>'reason', w->>'qty_base'), ' | ' order by w->>'reason')
     from st, json_array_elements(j->'waste') w)
  = 'Queso 0112 caducado 300.000 | Queso 0112 dañado 200.000',
  (select j->>'waste' from st));
select public.chk('4.2 and it carries no key of money',
  (select array_agg(distinct k order by k) from st, json_array_elements(j->'waste') w, json_object_keys(w) k)
    = array['base_unit_code','name','qty_base','reason','sell_unit_code']);
select public.chk('4.3 any day of the month asks for the same month',
  (select j::text from st) = public.month_statement(:'ws', '2026-03-01')::text);

-- =========================================================== 5. who may ask ====
select public.chk('5.1 a NULL month, a NULL shop and an unknown shop are NULL',
  public.month_statement(:'ws', null) is null and public.month_statement(null, '2026-03-01') is null
  and public.month_statement('0112eeee-0000-4000-8000-000000000001', '2026-03-01') is null);
select set_config('request.jwt.claims', :jwt_manager, false);
select public.chk('5.2 a manager reads what the owner reads',
  public.month_statement(:'ws', '2026-03-01')::text = (select j::text from st));
select set_config('request.jwt.claims', :jwt_staff, false);
select public.chk('5.3 a cashier at that store reads NULL here',
  -- Since `0115` she reads no sale but her own, so it is her store that shows she is in the shop.
  exists (select 1 from public.location l where l.workspace_id = :'ws' and l.id in (select public.my_locations()))
  and public.month_statement(:'ws', '2026-03-01') is null);
select set_config('request.jwt.claims', :jwt_owner_b, false);
select public.chk('5.4 another shop''s owner reads NULL',
  public.month_statement(:'ws', '2026-03-01') is null);
select public.chk('6.1 and her own empty month is empty lists',
  (select j->>'first_sale_day' is null and json_array_length(j->'days') = 0 and json_array_length(j->'products') = 0
          and json_array_length(j->'deliveries') = 0 and json_array_length(j->'waste') = 0
     from (select public.month_statement(:'ws_b', '2026-03-01') as j) x));
reset role;
select set_config('request.jwt.claims', null, false);

-- ---------------------------------------------------------------- verdict ---
select n, case when passed then 'PASS' else 'FAIL' end as result, label, detail
  from public._verify order by n;

drop function public._doc12(text, uuid, timestamptz, jsonb, uuid, uuid, text);

do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then
    raise exception '% behavioural check(s) FAILED — see the table above', v_failed;
  end if;
  if (select count(*) from public._verify) <> 18 then
    raise exception 'expected 18 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;
