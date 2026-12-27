-- ============================================================================
-- Behavioural verification for 0122 — an Empleado reads what she recorded
-- ============================================================================
-- Card wera-mx/pendientes#51. Every read runs as `authenticated`: as `postgres` all of it would
-- pass without the migration. One shop with two stores; Ana and Beto work the first, Caro the
-- second; Dora is the owner and Erika another shop's.
--
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/_cleanup.sql
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/0122_an_empleado_reads_what_she_recorded.sql
-- ============================================================================
\set ON_ERROR_STOP on
\timing off

create table public._verify (n serial, label text, passed boolean, detail text);
grant all on public._verify to authenticated;
grant all on sequence public._verify_n_seq to authenticated;
create or replace function public.chk(p_label text, p_cond boolean, p_detail text default '')
returns void language sql as $$
  insert into public._verify (label, passed, detail) values (p_label, p_cond, p_detail);
  select null::void;
$$;
grant execute on function public.chk(text, boolean, text) to authenticated;

\set ana   '''0112aaaa-0000-4000-8000-000000000001'''
\set beto  '''0112aaaa-0000-4000-8000-000000000002'''
\set caro  '''0112aaaa-0000-4000-8000-000000000003'''
\set dora  '''0112aaaa-0000-4000-8000-000000000004'''
\set erika '''0112aaaa-0000-4000-8000-000000000005'''
insert into auth.users (id, email) values
  (:ana, 'ana.0112@example.mx'), (:beto, 'beto.0112@example.mx'), (:caro, 'caro.0112@example.mx'),
  (:dora, 'dora.0112@example.mx'), (:erika, 'erika.0112@example.mx');

insert into public.workspace (display_name, code) values ('Tienda 0122', 'V0122XYZ'), ('Ajena 0122', 'V0122ABC');
select id as ws from public.workspace where code = 'V0122XYZ' \gset
select id as ws_b from public.workspace where code = 'V0122ABC' \gset
insert into public.location (workspace_id, name) values (:'ws', 'Centro'), (:'ws', 'Norte'), (:'ws_b', 'Ajena');
select id as l1 from public.location where workspace_id = :'ws' and name = 'Centro' \gset
select id as l2 from public.location where workspace_id = :'ws' and name = 'Norte' \gset
insert into public.workspace_member (workspace_id, user_id, role) values
  (:'ws', :ana, 'staff'), (:'ws', :beto, 'staff'), (:'ws', :caro, 'staff'), (:'ws', :dora, 'owner'),
  (:'ws_b', :erika, 'owner');
insert into public.member_location (workspace_id, member_id, location_id)
select :'ws', wm.id, case when wm.user_id = :caro then :'l2'::uuid else :'l1'::uuid end
  from public.workspace_member wm where wm.workspace_id = :'ws' and wm.role = 'staff';

insert into public.provider (workspace_id, name) values (:'ws', 'Bodega 0122');
select id as prov from public.provider where workspace_id = :'ws' and name = 'Bodega 0122' \gset
insert into public.product_family (workspace_id, name) values (:'ws', 'Fruta 0122');
select id as fam from public.product_family where workspace_id = :'ws' and name = 'Fruta 0122' \gset
insert into public.product_variant
  (workspace_id, family_id, name, base_unit_code, purchase_unit_code, sell_unit_code, price_unit_code)
values (:'ws', :'fam', 'Manzana', 'g', 'kg', 'kg', 'kg'), (:'ws', :'fam', 'Pera', 'g', 'kg', 'kg', 'kg');
select id as manzana from public.product_variant where workspace_id = :'ws' and name = 'Manzana' \gset
select id as pera from public.product_variant where workspace_id = :'ws' and name = 'Pera' \gset

-- One document and its line. `p_undoes` makes it the reversal of another, with the signs turned.
create function public._doc(p_kind text, p_n int, p_who uuid, p_loc uuid, p_var uuid, p_kilos numeric,
                            p_peso_kilo numeric, p_ago interval, p_undoes int default null)
returns uuid language plpgsql as $$
declare
  v_ws uuid := (select workspace_id from public.location where id = p_loc);
  v_id uuid := ('0112dddd-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid;
  v_of uuid := ('0112dddd-0000-4000-8000-' || lpad(p_undoes::text, 12, '0'))::uuid;
  v_s  int  := case when p_undoes is null then 1 else -1 end;
  v_net numeric := p_kilos * p_peso_kilo * v_s;
begin
  execute format('insert into public.%I (id, workspace_id, location_id, occurred_at, total_net, total_tax, reversal_of, '
                 'reversal_reason, created_by, payload_hash%s) values ($1,$2,$3,now()-$4,$5,0,$6,$7,$8,$9%s)', p_kind,
                 case when p_kind = 'purchase' then ', provider_id' else '' end,
                 case when p_kind = 'purchase' then ', (select id from public.provider where name = ''Bodega 0122'')' else '' end)
    using v_id, v_ws, p_loc, p_ago, v_net, v_of, case when p_undoes is null then null else 'error' end, p_who, 'h' || p_n;
  execute format('insert into public.%I (workspace_id, location_id, %I, variant_id, qty_base, qty_display, qty_display_unit, '
                 'unit_price_net_per_base, line_net, tax_amount, tax_rate%s) values ($1,$2,$3,$4,$5,$6,''kg'',$7,$8,0,0%s)',
                 p_kind || '_line', p_kind || '_id',
                 case when p_kind = 'waste' then ', reason, unit_cost_net_per_base' else '' end,
                 case when p_kind = 'waste' then ', ''caducado'', 0.01' else '' end)
    using v_ws, p_loc, v_id, p_var, p_kilos * 1000 * v_s, p_kilos * v_s, p_peso_kilo / 1000, v_net;
  return v_id;
end $$;

-- Sales at Centro: Ana's 2 kg of apples and her 1 kg that Dora cancelled; Beto's three of pears.
select public._doc('sale', 1, :ana,  :'l1', :'manzana', 2, 40, '1 hour'),
       public._doc('sale', 2, :ana,  :'l1', :'manzana', 1, 40, '50 minutes'),
       public._doc('sale', 3, :dora, :'l1', :'manzana', 1, 40, '40 minutes', 2),
       public._doc('sale', 4, :beto, :'l1', :'pera', 1, 30, '30 minutes'),
       public._doc('sale', 5, :beto, :'l1', :'pera', 1, 30, '20 minutes'),
       public._doc('sale', 6, :beto, :'l1', :'pera', 1, 30, '10 minutes'),
       public._doc('sale', 7, :caro, :'l2', :'pera', 9, 30, '10 minutes');
-- Deliveries: apples at Centro at 10, 12 and 20 kg, one of 90 cancelled, one at Norte.
select public._doc('purchase', 11, :dora, :'l1', :'manzana', 10, 20, '4 days'),
       public._doc('purchase', 12, :beto, :'l1', :'manzana', 12, 22, '3 days'),
       public._doc('purchase', 13, :ana,  :'l1', :'manzana', 20, 21, '2 days'),
       public._doc('purchase', 14, :dora, :'l1', :'manzana', 90, 99, '1 day'),
       public._doc('purchase', 15, :dora, :'l1', :'manzana', 90, 99, '23 hours', 14),
       public._doc('purchase', 16, :caro, :'l2', :'manzana', 50, 50, '1 hour');
select public._doc('waste', 21, :ana, :'l1', :'manzana', 1, 40, '1 hour'),
       public._doc('waste', 22, :beto, :'l1', :'pera', 1, 30, '1 hour'),
       public._doc('waste', 23, :dora, :'l1', :'manzana', 1, 40, '30 minutes', 21);

-- What the caller reads of a table, as the numbers of its documents.
create function public._lee(p_table text, p_col text) returns text language plpgsql as $$
declare v text;
begin
  execute format('select string_agg(distinct right(%I::text, 2), '','' order by right(%I::text, 2)) from public.%I', p_col, p_col, p_table) into v;
  return coalesce(v, '');
end $$;
grant execute on function public._lee(text, text) to authenticated;

-- ============================================================ 1. an Empleado
select set_config('request.jwt.claims', json_build_object('sub', :ana, 'role', 'authenticated')::text, false) \g /dev/null
set role authenticated;
select public.chk('1.1 ⚠️ her sales, and the one that cancels hers though Dora made it', public._lee('sale', 'id') = '01,02,03', public._lee('sale', 'id'));
select public.chk('1.2 …and their lines', public._lee('sale_line', 'sale_id') = '01,02,03', public._lee('sale_line', 'sale_id'));
select public.chk('1.3 her delivery alone', public._lee('purchase', 'id') = '13', public._lee('purchase', 'id'));
select public.chk('1.4 …and its line', public._lee('purchase_line', 'purchase_id') = '13', public._lee('purchase_line', 'purchase_id'));
select public.chk('1.5 her write-off and what cancels it', public._lee('waste', 'id') = '21,23', public._lee('waste', 'id'));
select public.chk('1.6 …with their causes, through the view', public._lee('waste_reason_line', 'waste_id') = '21,23', public._lee('waste_reason_line', 'waste_id'));
select public.chk('1.7 and still no cost of a write-off', (select count(*) from public.waste_line) = 0);

-- ================================== 2. what her counter still needs of the shop
-- ⚠️ Added up over the days: run near midnight in Mexico, these documents fall on two of them.
select public.chk('2.1 ⚠️ Vender''s order is the shop''s: pears three times, apples once',
  (select string_agg(p || ' ' || n, ', ' order by p) from (
     select e->>'variant_name' as p, sum((e->>'times_sold')::int) as n
       from json_array_elements(public.daily_sales(:'ws', current_date - 28)) e group by 1) x) = 'Manzana 1, Pera 3',
  public.daily_sales(:'ws', current_date - 28)::text);
select public.chk('2.2 ⚠️⚠️ and the pesos beside it are hers: 80.00 of apples, nothing of Beto''s pears',
  (select string_agg(q || ' ' || r, ', ' order by p) from (
     select e->>'variant_name' as p, sum((e->>'qty_base_sold')::numeric) as q, sum((e->>'revenue_gross')::numeric) as r
       from json_array_elements(public.daily_sales(:'ws', current_date - 28)) e group by 1) x) = '2000.000 80.00, 0.000 0.00',
  public.daily_sales(:'ws', current_date - 28)::text);
select public.chk('2.3 the remembered cost is the last delivery that stands at her store: her own 21 a kilo, not the cancelled 99 nor Norte''s 50',
  (select string_agg(e->>'unit_price_net_per_base', ',') from json_array_elements(public.remembered_costs(:'ws', :'prov')) e) = '0.021000',
  public.remembered_costs(:'ws', :'prov')::text);
select public.chk('2.4 the usual delivery is the median of the three that stand: 12 kg at 21',
  (select string_agg(concat_ws(' ', e->>'qty_base', e->>'unit_price_net_per_base', e->>'deliveries'), ',')
     from json_array_elements(public.usual_purchases(:'ws')) e) = '12000.000 0.021000 3',
  public.usual_purchases(:'ws')::text);
select public.chk('2.5 no answer names a document or a person',
  concat(public.daily_sales(:'ws', current_date - 28), public.remembered_costs(:'ws', :'prov'), public.usual_purchases(:'ws')) !~ '0122(dddd|aaaa)');
reset role;

-- ================================================ 3. the other store's Empleado
select set_config('request.jwt.claims', json_build_object('sub', :caro, 'role', 'authenticated')::text, false) \g /dev/null
set role authenticated;
select public.chk('3.1 Caro reads her own sale and nothing of Centro', public._lee('sale', 'id') = '07', public._lee('sale', 'id'));
select public.chk('3.2 …and the order and the costs of her own store',
  json_array_length(public.daily_sales(:'ws', current_date - 28)) = 1
  and (public.remembered_costs(:'ws', :'prov')->0->>'unit_price_net_per_base') = '0.050000');
reset role;

-- ====================================================== 4. the owner loses nothing
select set_config('request.jwt.claims', json_build_object('sub', :dora, 'role', 'authenticated')::text, false) \g /dev/null
set role authenticated;
select public.chk('4.1 Dora reads every sale and every line',
  public._lee('sale', 'id') = '01,02,03,04,05,06,07' and public._lee('sale_line', 'sale_id') = '01,02,03,04,05,06,07');
select public.chk('4.2 …every delivery and every write-off',
  public._lee('purchase', 'id') = '11,12,13,14,15,16' and public._lee('purchase_line', 'purchase_id') = '11,12,13,14,15,16'
  and public._lee('waste', 'id') = '21,22,23' and public._lee('waste_reason_line', 'waste_id') = '21,22,23');
select public.chk('4.3 ⚠️ and every peso in daily_sales: 80.00 and 360.00',
  (select sum((e->>'revenue_gross')::numeric) from json_array_elements(public.daily_sales(:'ws', current_date - 28)) e) = 440.00,
  public.daily_sales(:'ws', current_date - 28)::text);
select public.chk('4.4 remembered_costs answers her what the view does', 
  (select string_agg(e->>'unit_price_net_per_base', ',') from json_array_elements(public.remembered_costs(:'ws', :'prov')) e)
  = (select string_agg(unit_price_net_per_base::text, ',') from public.provider_price_memory where provider_id = :'prov'));
reset role;

-- ============================================================= 5. another shop
select set_config('request.jwt.claims', json_build_object('sub', :erika, 'role', 'authenticated')::text, false) \g /dev/null
set role authenticated;
select public.chk('5.1 ⚠️ another shop''s owner, naming this one, gets nothing from any of the three',
  concat(public.daily_sales(:'ws', current_date - 28), public.remembered_costs(:'ws', :'prov'), public.usual_purchases(:'ws')) = '[][][]');
reset role;
select set_config('request.jwt.claims', json_build_object('sub', :beto, 'role', 'authenticated')::text, false) \g /dev/null
update public.workspace_member set is_active = false where user_id = :beto;
set role authenticated;
select public.chk('5.2 and who no longer works there reads not even what she recorded',
  public._lee('sale', 'id') = '' and public.daily_sales(:'ws', current_date - 28)::text = '[]');
reset role;

-- ================================================================== 6. the walls
select public.chk('6.1 with no account none of the four new functions can be called',
  not exists (select 1 from unnest(array['my_managed_workspaces()', 'my_recorded(text)', 'remembered_costs(uuid, uuid)', 'usual_purchases(uuid)']) f
               where has_function_privilege('anon', 'public.' || f, 'execute')));
select public.chk('6.2 every one of them, and daily_sales, fixes its search_path',
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef and 'search_path=""' = any (proconfig)
      and proname in ('my_managed_workspaces', 'my_recorded', 'remembered_costs', 'usual_purchases', 'daily_sales')) = 5);

drop function public._lee(text, text);
drop function public._doc(text, int, uuid, uuid, uuid, numeric, numeric, interval, int);
select n, case when passed then 'PASS' else 'FAIL' end as result, label, detail from public._verify order by n;
do $$
declare v_failed integer;
begin
  select count(*) into v_failed from public._verify where passed is not true;
  if v_failed > 0 then raise exception '% behavioural check(s) FAILED — see the table above', v_failed; end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;
