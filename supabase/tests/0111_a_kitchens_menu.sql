-- ============================================================================
-- 0111 — a kitchen's menu: written as text by its owner or a manager, read by its
-- members and, one kitchen at a time, by a neighbour signed in (card 75).
--
-- Section 1 the shape and who may call what. Section 2 saving it: the words kept as
-- written, one kind of line break, blank removes it, 4,000 characters and one more,
-- the date in her zone, the same words again move it. Section 3 who is refused.
-- Section 4 the neighbour: Wera's switch, a shop, a kitchen switched off, no kitchen.
-- Section 5 the kitchen deleted, its menu with it.
--
-- Every save and read is made AS THE PERSON, under `set role authenticated`.
-- ⚠️ ONE TRANSACTION THAT ROLLS BACK, so `now()` is one moment throughout: a menu's
-- day is moved by hand where a check needs an older one.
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

create or replace function public._try(p_sql text)
returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate;
end;
$$;
grant execute on function public._try(text) to authenticated, anon;

create table public._answer (who text primary key, body jsonb);
grant all on public._answer to authenticated;

create function public._call_as_me(p_who text, p_sql text)
returns text language plpgsql as $$
declare v_body jsonb;
begin
  execute p_sql into v_body;
  insert into public._answer (who, body) values (p_who, v_body)
  on conflict (who) do update set body = excluded.body;
  return 'ok';
exception when others then
  return sqlstate;
end;
$$;
grant execute on function public._call_as_me(text, text) to authenticated;
create function public._es(p_who uuid)
returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_who), true);
  select null::void;
$$;
create function public._body(p_who text)
returns jsonb language sql as $$ select body from public._answer where who = p_who $$;

\set mari    '\'0111aaaa-0000-4000-8000-000000000001\''
\set gerente '\'0111aaaa-0000-4000-8000-000000000002\''
\set cook    '\'0111aaaa-0000-4000-8000-000000000003\''
\set tendera '\'0111aaaa-0000-4000-8000-000000000004\''
\set ana     '\'0111aaaa-0000-4000-8000-000000000005\''

insert into auth.users (id, email, raw_user_meta_data) values
  (:mari,    'mari.0111@example.mx',    jsonb_build_object('full_name', 'Mari 0111')),
  (:gerente, 'gerente.0111@example.mx', jsonb_build_object('full_name', 'Gerente 0111')),
  (:cook,    'cook.0111@example.mx',    jsonb_build_object('full_name', 'Cook 0111')),
  (:tendera, 'tendera.0111@example.mx', jsonb_build_object('full_name', 'Tendera 0111')),
  (:ana,     'ana.0111@example.mx',     jsonb_build_object('full_name', 'Ana 0111'));

select public._es(:mari);
set local role authenticated;
select onboard_workspace(p_display_name => 'Fonda Mari 0111', p_kind => 'cocina') as ws \gset
reset role;
insert into public.workspace_member (workspace_id, user_id, role, display_name) values
  (:'ws', :gerente, 'manager', 'Gerente 0111'), (:'ws', :cook, 'staff', 'Cook 0111');
select public._es(:tendera);
set local role authenticated;
select onboard_workspace(p_display_name => 'Abarrotes 0111') as ws_t \gset
reset role;
-- Her kitchen on Tijuana's clock, hours behind the server's.
update public.location set timezone = 'America/Tijuana' where workspace_id = :'ws';
update servicio.feature_switch set is_on = true where name = 'menu';


-- ---- 1. the shape ---------------------------------------------------------------------
select public.chk('1.1 the table sits in servicio, and no client role holds any right on it',
  to_regclass('servicio.kitchen_menu') is not null
  and not exists (select 1 from information_schema.role_table_grants g
                   where g.table_schema = 'servicio' and g.table_name = 'kitchen_menu'
                     and g.grantee in ('anon', 'authenticated', 'PUBLIC')));
select public.chk('1.2 the three functions execute for the signed-in alone, and the answer they share for nobody',
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
     from unnest(array['public.kitchen_menu(uuid)', 'public.set_kitchen_menu(uuid, text, uuid)', 'public.menu_of(uuid)']::regprocedure[]) f)
  and not has_function_privilege('authenticated', 'servicio.menu_answer(uuid)', 'execute')
  and not has_function_privilege('anon', 'servicio.menu_answer(uuid)', 'execute'));
select public._try(format('insert into servicio.kitchen_menu (workspace_id, body) values (%L, %L)', :'ws', E' \n ')) as t_blank \gset
select public._try(format('insert into servicio.kitchen_menu (workspace_id, body) values (%L, repeat(%L, 4001))', :'ws', 'a')) as t_long \gset
select public.chk('1.3 the table itself refuses a blank menu and one over 4,000', :'t_blank' = '23514' and :'t_long' = '23514',
  :'t_blank' || ' ' || :'t_long');


-- ---- 2. saving it ---------------------------------------------------------------------
select public._es(:mari);
set local role authenticated;
select public._call_as_me('none', format('select public.kitchen_menu(%L)', :'ws')) as r_none \gset
select public._call_as_me('saved', format('select public.set_kitchen_menu(%L, %L)', :'ws',
  E'\r\n  # Desayunos\r\nMolletes  $45\r\r*Café* ☕\tde olla — $20\n\n')) as r_saved \gset
select public._call_as_me('read', format('select public.kitchen_menu(%L)', :'ws')) as r_read \gset
reset role;
select public.chk('2.1 with none, both keys are there and null', :'r_none' = 'ok'
  and public._body('none') = '{"body": null, "updated_on": null}'::jsonb, public._body('none')::text);
select public.chk('2.2 what she wrote is kept: her marks, accents and inner blank line; line breaks of one kind, a tab a space, no blank ends',
  :'r_saved' = 'ok' and public._body('saved') ->> 'body' = E'# Desayunos\nMolletes  $45\n\n*Café* ☕ de olla — $20',
  coalesce(public._body('saved')::text, :'r_saved'));
select public.chk('2.3 the save answers what the read then answers', public._body('saved') = public._body('read'));
select public.chk('2.4 its day is her kitchen''s, not the server''s',
  public._body('read') ->> 'updated_on' = to_char(now() at time zone 'America/Tijuana', 'YYYY-MM-DD'), public._body('read') ->> 'updated_on');
-- 05:00 in London is the evening before in Tijuana.
update servicio.kitchen_menu set saved_at = '2026-01-13 05:00:00+00' where workspace_id = :'ws';
select public._es(:cook);
set local role authenticated;
select public._call_as_me('older', format('select public.kitchen_menu(%L)', :'ws')) as r_older \gset
reset role;
select public.chk('2.5 05:00 UTC on the 13th is the 12th at her kitchen, and her cook reads it',
  public._body('older') ->> 'updated_on' = '2026-01-12', public._body('older') ->> 'updated_on');
select public._es(:gerente);
set local role authenticated;
select public._call_as_me('again', format('select public.set_kitchen_menu(%L, %L)', :'ws', public._body('older') ->> 'body')) as r_again \gset
reset role;
select public.chk('2.6 a manager saves the same words again: the day moves to today',
  :'r_again' = 'ok' and public._body('again') = public._body('read'), coalesce(public._body('again')::text, :'r_again'));
select public._es(:mari);
set local role authenticated;
select public._try(format('select public.set_kitchen_menu(%L, repeat(%L, 4001))', :'ws', 'ñ')) as r_long \gset
select public._call_as_me('full', format('select public.set_kitchen_menu(%L, repeat(%L, 4000))', :'ws', 'ñ')) as r_full \gset
reset role;
select public.chk('2.7 4,000 characters are kept, counted as letters and not bytes; one more is refused',
  :'r_long' = '22023' and :'r_full' = 'ok' and char_length(public._body('full') ->> 'body') = 4000, :'r_long' || ' ' || :'r_full');
select public._es(:mari);
set local role authenticated;
select public._call_as_me('gone', format('select public.set_kitchen_menu(%L, %L)', :'ws', E' \n\t ')) as r_gone \gset
reset role;
select public.chk('2.8 blank removes it — no row left', :'r_gone' = 'ok'
  and public._body('gone') = '{"body": null, "updated_on": null}'::jsonb
  and not exists (select 1 from servicio.kitchen_menu where workspace_id = :'ws'), public._body('gone')::text);


-- ---- 3. who is refused ------------------------------------------------------------------
select public._es(:cook);
set local role authenticated;
select public._try(format('select public.set_kitchen_menu(%L, %L)', :'ws', 'Molletes $45')) as w_cook \gset
reset role;
select public._es(:ana);
set local role authenticated;
select public._try(format('select public.set_kitchen_menu(%L, %L)', :'ws', 'Molletes $45')) as w_ana \gset
select public._try(format('select public.kitchen_menu(%L)', :'ws')) as r_ana \gset
reset role;
select public._es(:tendera);
set local role authenticated;
select public._try(format('select public.set_kitchen_menu(%L, %L)', :'ws_t', 'Molletes $45')) as w_shop \gset
reset role;
select public.chk('3.1 her cook may not write it, nor someone outside read or write it by the kitchen''s side',
  :'w_cook' = '42501' and :'w_ana' = '42501' and :'r_ana' = '42501', concat_ws(' ', :'w_cook', :'w_ana', :'r_ana'));
select public.chk('3.2 a shop has no menu', :'w_shop' = 'TD013', :'w_shop');
select set_config('request.jwt.claims', '', true) as nobody \gset
select public._try(format('select public.menu_of(%L)', :'ws')) as n_of \gset
select public._try(format('select public.kitchen_menu(%L)', :'ws')) as n_read \gset
select public._try(format('select public.set_kitchen_menu(%L, %L)', :'ws', 'x')) as n_set \gset
select public.chk('3.3 nobody signed in: all three refuse', :'n_of' = '42501' and :'n_read' = '42501' and :'n_set' = '42501',
  concat_ws(' ', :'n_of', :'n_read', :'n_set'));


-- ---- 4. the neighbour ---------------------------------------------------------------------
select public._es(:mari);
set local role authenticated;
select public._call_as_me('m', format('select public.set_kitchen_menu(%L, %L)', :'ws', E'# Desayunos\nMolletes $45')) as r_m \gset
reset role;
select public._es(:ana);
set local role authenticated;
select public._call_as_me('ana', format('select public.menu_of(%L)', :'ws')) as a1 \gset
select public._call_as_me('ana-shop', format('select public.menu_of(%L)', :'ws_t')) as a2 \gset
select public._call_as_me('ana-none', format('select public.menu_of(%L)', gen_random_uuid())) as a3 \gset
select public._call_as_me('ana-null', 'select public.menu_of(null)') as a4 \gset
reset role;
select public.chk('4.1 a neighbour reads the menu, and nothing else: two keys', public._body('ana') = public._body('m')
  and (select count(*) from jsonb_object_keys(public._body('ana'))) = 2, coalesce(public._body('ana')::text, :'a1'));
select public.chk('4.2 a shop, an id of nothing and no id answer the same empty menu, never a refusal',
  public._body('ana-shop') = '{"body": null, "updated_on": null}'::jsonb and public._body('ana-none') = public._body('ana-shop')
  and public._body('ana-null') = public._body('ana-shop'), concat_ws(' ', :'a2', :'a3', :'a4'));
update public.workspace set is_active = false where id = :'ws';
select public._es(:ana);
set local role authenticated;
select public._call_as_me('ana-inactive', format('select public.menu_of(%L)', :'ws')) as a5 \gset
reset role;
update public.workspace set is_active = true where id = :'ws';
select public.chk('4.3 a kitchen that is not active shows none', public._body('ana-inactive') = public._body('ana-none'), :'a5');

update servicio.feature_switch set is_on = false where name = 'menu';
select public._es(:ana);
set local role authenticated;
select public._call_as_me('ana-off', format('select public.menu_of(%L)', :'ws')) as a6 \gset
reset role;
select public._es(:mari);
set local role authenticated;
select public._call_as_me('mari-off', format('select public.kitchen_menu(%L)', :'ws')) as m_off \gset
select public._try(format('select public.set_kitchen_menu(%L, %L)', :'ws', 'Molletes $50')) as w_off \gset
select public._try(format('select public.set_kitchen_menu(%L, %L)', :'ws', '')) as d_off \gset
reset role;
select public.chk('4.4 Wera''s switch off: no neighbour sees it, she still reads hers, a save is refused and removing it is not',
  public._body('ana-off') = public._body('ana-none') and public._body('mari-off') = public._body('m')
  and :'w_off' = 'TD024' and :'d_off' = 'ok'
  and not exists (select 1 from servicio.kitchen_menu where workspace_id = :'ws'), concat_ws(' ', :'a6', :'m_off', :'w_off', :'d_off'));


-- ---- 5. the kitchen deleted --------------------------------------------------------------
update servicio.feature_switch set is_on = true where name = 'menu';
select public._es(:mari);
set local role authenticated;
select public._try(format('select public.set_kitchen_menu(%L, %L)', :'ws', 'Molletes $45')) as w_last \gset
select public._try(format('select public.delete_my_business(%L, %L)', :'ws', 'Fonda Mari 0111')) as del \gset
reset role;
select public.chk('5.1 the kitchen deleted by its owner takes its menu with it', :'w_last' = 'ok' and :'del' = 'ok'
  and not exists (select 1 from public.workspace where id = :'ws')
  and not exists (select 1 from servicio.kitchen_menu where workspace_id = :'ws'), :'w_last' || ' ' || :'del');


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
  if (select count(*) from public._verify) <> 19 then
    raise exception 'expected 19 checks, % recorded — one was lost, not passed',
      (select count(*) from public._verify);
  end if;
  raise notice 'all % checks passed', (select count(*) from public._verify);
end;
$$;

rollback;
