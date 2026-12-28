-- ============================================================================
-- _walls.sql — THE WALLS, AS ONE QUERY THAT TWO INSTRUMENTS RUN (plan `10.1b`)
--
-- One row per breach, plus ONE `examined` row saying how much it read: every
-- wall holds when that row is the only one. ⚠️ The `examined` row is there
-- because over the hosted path `supabase db query -o csv` prints a zero-row
-- result as one blank line with no header (measured 2026-10-28, CLI 2.114.0;
-- the local path prints the header) — and an empty answer must never read as a
-- clean one. It is read by:
--   * `01_rls_coverage.sql` (F12), in CI's database, after every migration; and
--   * `docs/checks/5R-f-schema-deployed.sh` (group 7), on the HOSTED project,
--     after every deploy.
-- One file, because the two databases started from different default
-- privileges: on 2026-10-27 `anon` could execute 50 of the 60 functions here on
-- the hosted project while every suite in CI said it could not (`0071`). A wall
-- written twice can be fixed in one place and not the other.
--
-- THE WALLS (ADR-035 §2.7):
--   * nothing is readable without an account — `anon` executes no function and
--     holds no read or write on any table or view in `public`;
--   * a signed-in person executes exactly the functions in `signed_in` below.
--     ⚠️ Email sign-up confirms itself, so a signed-in person is anyone with an
--     email address, and every name below is a door she can try. A migration
--     that grants a function to `authenticated` adds its name here in the same
--     pull request, with the reason; a helper that only runs inside a
--     `security definer` function is granted to nobody and is not listed;
--   * no signed-in person writes through a view (a `security definer` view
--     reads past the row policies of the tables under it);
--   * no two functions share a name — ADR-035 §2.2: a signature changes by drop
--     and re-create, never by an overload — which is also what lets the list
--     name functions without their arguments;
--   * new objects `postgres` creates in `public` are born granting `anon` and
--     `authenticated` nothing that executes, reads or writes. This is the cause
--     of 2026-10-27, and the row that goes red if a default comes back.
--
-- NOT HERE: extension functions (they read no table: `citext`, `btree_gist`);
-- `service_role`, the admin key, which never reaches a phone (§2.7); schemas
-- other than `public`, which the client roles cannot use (`catalogo`,
-- `servicio`) or which are Supabase's (`storage`, `graphql_public`).
--
-- ⚠️ ONE STATEMENT, NO TRAILING SEMICOLON, AND IT NEVER ENDS WITH A COMMENT:
-- `supabase db query -f` runs exactly one statement, and F12 wraps this text in
-- `select * from ( … ) w`, where a last-line comment would swallow the `)`.
-- ============================================================================
with own_fn as (
  select p.oid, p.proname,
         p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as sig
    from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and not exists (select 1 from pg_depend d
                      where d.classid = 'pg_proc'::regclass
                        and d.objid = p.oid and d.deptype = 'e')
),
signed_in (proname) as (values
  -- the doors the apps call
  ('adjust_stock'), ('approve_request'), ('cancel_collection_request'),
  ('catalog_template'), ('collection_reaches'), ('create_invite'),
  ('delete_my_account'), ('import_catalog'), ('my_access_requests'),
  ('onboard_workspace'), ('pending_access_requests'), ('record_failed_write'),
  ('record_pilot_readings'), ('record_purchase'), ('record_sale'),
  ('record_transfer'), ('record_waste'), ('redeem_invite'),
  ('replay_failed_write'), ('request_access'), ('request_collection'),
  ('set_my_display_name'), ('set_shelf_price'), ('set_store_address'),
  ('void_transaction'),
  -- a kitchen's (`0072`, plan `10.4a`): the trades she picks from before she
  -- belongs to anything, her pin, and publishing and withdrawing what she offers
  ('kitchen_giros'), ('publish_listing'), ('set_store_pin'), ('withdraw_listing'),
  -- her address first (`0075`, plan `10.4h`): her line of directions with no
  -- pin, and her own pin cleared — the owner's alone, as her pin is
  ('set_store_directions'), ('clear_store_pin'),
  -- a kitchen's own page (`0076`, plan `10.5-i-a`): the owner or a manager
  -- changes the fields she sends
  ('set_kitchen_page'),
  -- a kitchen deleted alone (`0077`, plan `10.5-iii-c`): its only owner, after
  -- its name, her login kept
  ('delete_my_business'),
  -- the one door, and the point each kitchen is drawn at (`0078`, plan `10.5-i-b-i`):
  -- every kitchen a neighbour may see; Google's point written by her kitchen's owner
  ('on_offer_now'), ('set_google_point'),
  -- reserving and collecting (`0079`, plan `10.5b-i`): the neighbour's four, keyed
  -- on her own id, and the kitchen's two — handing over, and − and +
  ('reserve_plate'), ('my_reservations'), ('cancel_my_reservation'), ('confirm_my_pickup'),
  ('hand_over_reservation'), ('set_listing_quantity'),
  -- names, scores and stars (`0080`, plan `10.5b-ii-b`): the kitchen's four — what it
  -- sees of each neighbour on its orders, its thumb, its own stars, and its cancel
  -- (refused for everyone while switched off) — and her three, keyed on her own id
  ('reservation_neighbours'), ('rate_neighbour'), ('my_kitchen_ratings'),
  ('cancel_reservation_as_kitchen'), ('give_my_yes'), ('my_standing'), ('rate_kitchen'),
  -- what a kitchen uses (`0081`, plan `10.9a-i`): every member reads her kitchen's
  -- choices; its owner alone writes them and what she tells Wera about the menu
  ('my_kitchen_features'), ('set_kitchen_features'), ('send_menu_request'),
  -- helpers (`0082`, plan `10.9b-i`): a helper ends her own membership of a kitchen
  ('leave_kitchen'),
  -- a helper joins by a code (`0083`, plan `10.9b-iii`): its owner asks for one, and
  -- whoever holds a live one is told the kitchen's name before she joins
  ('invite_helper'), ('kitchen_of_code'),
  -- following (`0084`, plan `10.9d-i`): her two, keyed on her own id — following and
  -- the bell, and her list — and the kitchen's count, read by every member, never who
  ('set_my_follow'), ('my_follows'), ('kitchen_followers'),
  -- the loyalty card (`0085`, plan `10.9e-i`): the kitchen's seven — its terms and closing
  -- the owner's, its counts, a phone's key, a neighbour's code read, a stamp and a reward
  -- given any member's — and her four, keyed on her own id (a kitchen's terms reach her through
  -- the door, `on_offer_now`, already on this list)
  ('set_card_terms'), ('close_card'), ('kitchen_card'), ('register_kitchen_key'),
  ('card_of_code'), ('give_stamp'), ('give_reward'),
  ('register_my_key'), ('my_cards'), ('stamp_with_code'), ('claim_with_code'),
  -- her numbers (`0086`, plan `10.9f`): the owner's counts of what passed through Itacate
  -- at her kitchen — never a name, an id or an order
  ('kitchen_numbers'),
  -- promotions (`0087`, plan `10.9g-i`): her kitchen's, read by every member (a helper
  -- publishes, and *Publicar* asks which runs), made, ended and undone by the owner; a
  -- neighbour reads them through the door, `on_offer_now`, and an offer joins one through
  -- `publish_listing`, both already on this list
  ('kitchen_promotions'), ('create_promotion'), ('end_promotion'), ('undo_promotion'),
  -- the handover with no signal (`0088`, plan `10.9j-ii-a`): the kitchen's sealing
  -- secrets, read by every member's phone to check a neighbour's ticket with no signal
  -- (J2); her side — the seal on her reservations, *Ya lo tengo* with its minute — is
  -- `reserve_plate`, `my_reservations` and `confirm_my_pickup`, already on this list
  ('kitchen_seal_keys'),
  -- the first push (`0092`, plan `10.5b-v-ii`): her five, keyed on her own id — this
  -- phone's token sent and retired, the kinds and her switch for each, a tap counted
  -- with nobody kept; the tokens and the messages sit in `servicio`, read by no client
  ('register_push_token'), ('retire_push_token'), ('my_notification_kinds'),
  ('set_notification_switch'), ('count_notification_tap'),
  -- campaigns (`0093`, plan `10.5c-ii`): her three, keyed on her own id — her yes or no on
  -- words the analyst approved, her answers read back, a tap on a campaign's message kept
  -- only on her own while she is counted; campaigns, her answers and who got what sit in
  -- `servicio`, read by no client
  ('set_my_consent'), ('my_consent'), ('count_campaign_tap'),
  -- the services' messages (`0094`, plan `10.9h-i`): a kitchen's owner announcing her
  -- promotion to those who follow it, and whether that is offered — both keyed on her
  -- membership; what each neighbour is owed sits in `servicio.notice`, read by no client
  ('promotion_alert_offered'), ('alert_promotion'),
  -- Números' sales in one answer (`0095`, plan `12.2`): every product's sales per store
  -- per day since a date, one json value — security invoker, so what it reads is
  -- `sale_line`'s policy's: a cashier her own stores', nobody another shop's
  ('daily_sales'),
  -- a shop's month added up for its statement (`0112`): security invoker, and NULL to
  -- anyone below manager — `transaction_export`'s fence
  ('month_statement'),
  -- a kitchen's menu (`0111`): read by every member and written by its owner or a manager;
  -- a neighbour reads one kitchen's as its page opens, while Wera has menus switched on
  ('kitchen_menu'), ('set_kitchen_menu'), ('menu_of'),
  -- a kitchen's dishes (`0113`): read and marked out by every member, saved by its owner or a
  -- manager; a neighbour reads one kitchen's as its page opens, while Wera's switch `platillos` is on
  ('kitchen_dishes'), ('save_dishes'), ('set_dish_out'), ('dishes_of'),
  -- a kitchen's orders (`0114`): taken, moved and read by every member at the places she works at;
  -- none is taken while Wera's switch `pedidos` is off
  ('take_order'), ('set_order_state'), ('kitchen_orders'),
  -- and changed or cancelled by them, never deleted (`0116`)
  ('change_order'), ('cancel_order'),
  -- and charged, given back and discounted by them (`0117`)
  ('pay_order'), ('refund_payment'), ('discount_order'),
  -- what is still owed of any day, and an order's name, note and hour (`0118`)
  ('kitchen_orders_owed'), ('describe_order'),
  -- orders and apartados in one list (`0119`)
  ('kitchen_day'),
  -- an apartado marked ready, and what is marked (`0155`): any member's who works at its place
  ('mark_reservation_ready'), ('reservations_ready'),
  -- the people of a business (`0120`): read by every member, added and changed by its owner or a
  -- manager (never a manager by a manager); a turn is opened by any member with that person's PIN
  ('my_team'), ('save_person'), ('remove_person'), ('set_person_pin'), ('link_person'),
  ('open_turn'), ('close_turn'),
  -- what each post may do (`0121`): read by every member; the owner alone lets her manager; a
  -- permission is given by any member's device with the PIN of whoever runs the kitchen
  ('my_powers'), ('set_manager_rules'), ('allow_once'),
  -- the sales that arrived already made by who may not make them: whoever runs the kitchen
  ('done_against_post'),
  -- what an Empleado reads of the shop (`0122`, card 51): the two sets her policies ask, both
  -- keyed on her membership, and two answers in place of the rows she no longer reads — what a
  -- supplier last charged, and what a product usually arrives as. `daily_sales` is security
  -- definer since then: its order is the shop's, its pesos her own
  ('my_managed_workspaces'), ('my_recorded'), ('remembered_costs'), ('usual_purchases'),
  -- the till (`0124`): any member of the kitchen, and each asks what her post may; what should be
  -- in it is answered only to whoever runs the kitchen
  ('open_till'), ('move_till'), ('count_till'), ('my_tills'), ('join_tills'), ('split_tills'), ('offer_dishes'),
  -- who did what with the money (`0125`): whoever runs the kitchen
  ('kitchen_history'),
  -- what was charged, by whom and how (`0126`): whoever may see what should be in a till
  ('kitchen_sales'), ('till_sheet'),
  -- and when, how many and what (`0130`)
  ('kitchen_sales_detail'),
  -- a kitchen's supplies (`0131`): any member reads and marks them where she works; the list and
  -- what was said are whoever runs the kitchen's
  ('kitchen_supplies'), ('save_supplies'), ('mark_supply'), ('supply_marks'),
  -- what each dish takes of them (`0137`): whoever runs the kitchen
  ('kitchen_recipes'), ('save_recipes'),
  -- what a kitchen buys (`0141`): any member reads what was bought where she works, as her post may she
  -- writes it, and the amounts are told to the numbers' readers and to who wrote it, that day
  ('kitchen_purchases'), ('save_purchase'), ('cancel_purchase'), ('save_supplier'),
  -- what a kitchen throws away (`0142`): any member writes it where she works and reads her own of that
  -- day; whoever runs the kitchen, all of it
  ('kitchen_waste'), ('save_waste'), ('cancel_waste'),
  -- the places of a kitchen (`0144`): any member reads where she works; the owner alone makes and closes one
  ('kitchen_places'), ('save_place'),
  -- the menu of each place (`0145`): the owner and a manager put its prices
  ('save_place_prices'),
  -- what a dish costs and leaves (`0143`): the numbers' readers alone
  ('supply_prices'), ('kitchen_margin'),
  -- promotions that take money off, and what an app keeps (`0127`): any member reads the first and
  -- takes one off an order; whoever runs the kitchen makes them; the numbers' readers, the rest
  ('kitchen_promos'), ('save_promo'), ('end_promo'), ('promo_on_order'),
  ('app_fees'), ('set_app_commission'), ('correct_app_fee'),
  -- choosing when reserving (`0123`): any member publishes with choices and reads what was chosen at
  -- her kitchen; a neighbour reads one offer's choices as she opens it, reserves with one, and reads her own
  ('publish_listing_choosing'), ('kitchen_choices'), ('offer_choices'), ('reserve_plate_choosing'), ('my_choices'),
  -- the tables (`0133`): any member reads and seats, as her post may; the plan is of whoever runs the kitchen
  ('kitchen_tables'), ('open_sitting'), ('change_sitting'), ('save_tables'),
  -- the bill of a table (`0134`): any member, as her post may
  ('kitchen_sitting'), ('seat_order'),
  -- the kitchen's screen (`0136`): any member reads it and marks, as her post may; the stations are of whoever runs the kitchen
  ('kitchen_tickets'), ('mark_lines'), ('save_stations'),
  -- accounts with no data (`0138`, card wera-mx/pendientes#12): an anonymous sign-in IS a
  -- signed-in person here, and every name on this list was read for what one may do with it
  -- (that file's header) — refused inside `onboard_workspace` and `reserve_plate`, and by the
  -- membership trigger for every other way into a business. Her three, keyed on her own id:
  -- the wall's days, a one-time token of an account with no data, and that account joined
  -- into the saved one that holds the token
  ('my_wall'), ('make_join_token'), ('join_my_account'),
  -- the counter's computer (`0139`, card wera-mx/pendientes#50): the first two keyed on the
  -- computer's own id; the other three ask `has_role(…, 'manager')`
  ('ask_counter_number'), ('my_counter'), ('open_counter'), ('counters_of'), ('close_counter'),
  -- what it costs to deliver (`0152`): any member reads it and says an order's, as her post may; how it charges is of whoever runs the kitchen
  ('kitchen_delivery'), ('set_order_delivery'), ('save_delivery'),
  -- what a policy, a check or a computed column runs as the caller
  ('catalog_image_path'), ('has_role'), ('merma_path_ok'), ('my_locations'),
  ('my_role'), ('my_workspaces'), ('normalize_name'), ('photo_folder_ok'),
  -- the bucket `cocina`'s fence (`0076`): Storage runs its policies as the
  -- caller, and it answers whether a path's first folder is a kitchen that exists;
  -- and since `0090` (plan `10.9i-ii`) the read's and the delete's two questions —
  -- whether a file is a picture the door shows now, and whether anything names it
  ('kitchen_folder_ok'), ('kitchen_picture_shown'), ('kitchen_picture_named'),
  -- what a trigger runs as the writer: `purging_workspace` is called inside
  -- three trigger functions, so a manager's own product or supplier edit
  -- needs it; the other two are trigger functions that were never revoked
  -- from PUBLIC, so a signed-in person always held them (`0071` names her)
  ('purging_workspace'), ('location_timezone_is_known'),
  ('workspace_member_stamp_left')
),
rel as (
  select c.oid, c.relname, c.relkind
    from pg_class c
   where c.relnamespace = 'public'::regnamespace
     and c.relkind in ('r', 'p', 'v', 'm', 'f')
)
select 'anon may execute' as wall, f.sig as object
  from own_fn f
 where has_function_privilege('anon', f.oid, 'EXECUTE')
union all
select 'anon may read or write', r.relname
  from rel r
 where has_table_privilege('anon', r.oid, 'SELECT, INSERT, UPDATE, DELETE')
union all
select 'a signed-in person may execute it, and the list does not name it', f.sig
  from own_fn f
 where has_function_privilege('authenticated', f.oid, 'EXECUTE')
   and f.proname not in (select s.proname from signed_in s)
union all
select 'the list names it, and a signed-in person may not execute it', s.proname
  from signed_in s
 where not exists (select 1 from own_fn f
                    where f.proname = s.proname
                      and has_function_privilege('authenticated', f.oid, 'EXECUTE'))
union all
select 'a signed-in person may write through a view', r.relname
  from rel r
 where r.relkind in ('v', 'm')
   and has_table_privilege('authenticated', r.oid, 'INSERT, UPDATE, DELETE')
union all
select 'two functions share a name', f.proname
  from own_fn f
 group by f.proname
having count(*) > 1
union all
select 'new objects are born granting it',
       case d.defaclobjtype when 'f' then 'functions' when 'r' then 'tables'
                            when 'S' then 'sequences' else d.defaclobjtype::text end
       || ': ' || a.privilege_type || ' to ' || pg_get_userbyid(a.grantee)
  from pg_default_acl d
 cross join lateral aclexplode(d.defaclacl) a
 where d.defaclrole = 'postgres'::regrole
   and d.defaclnamespace in (0, 'public'::regnamespace)
   and a.grantee in ('anon'::regrole, 'authenticated'::regrole)
   and (   (d.defaclobjtype = 'f' and a.privilege_type = 'EXECUTE')
        or (d.defaclobjtype = 'r' and a.privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE'))
        or (d.defaclobjtype = 'S' and a.privilege_type in ('SELECT', 'USAGE')))
union all
select 'examined',
       format('%s functions, %s tables and views, %s names on the list',
              (select count(*) from own_fn), (select count(*) from rel),
              (select count(*) from signed_in))
order by 1, 2
