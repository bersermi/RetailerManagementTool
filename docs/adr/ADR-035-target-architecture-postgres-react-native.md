# ADR-035: Target Architecture — Postgres Ledger + React Native

- **Status:** Accepted
- **Date:** 2026-08-14
- **Decision makers:** Sergio
- **Supersedes:** ADR-003, ADR-004, ADR-007, ADR-008, ADR-009, ADR-010, ADR-012, ADR-013, ADR-014, ADR-015, ADR-018, ADR-019, ADR-021, ADR-022, ADR-025, ADR-026, ADR-027, ADR-028, ADR-029, ADR-030, ADR-031, ADR-032, ADR-033, ADR-034
- **Carried forward in substance:** ADR-001, ADR-002, ADR-005, ADR-006, ADR-011, ADR-016, ADR-017, ADR-020, ADR-023, ADR-024
- **Origin:** Seven-round architecture review, 2026-08-14
- **Revised:** 2026-08-14 — client-stack review. §2.2, §2.6, §2.8, §2.10, §3, §4, §7
  and §8 amended. The client was one table cell in the first draft; this revision
  gives it the same treatment the database got. Amended in place rather than issued
  as ADR-036 because this document had not yet been committed and splitting a
  one-day-old decision across two files makes the thing juniors must read twice as
  hard to read.
- **Reviewed:** 2026-10-13 — **A LIST, NOT AN AMENDMENT. Rulings of the decision maker that
  `docs/PLAN.md` records and this document's body does not yet carry**, compiled by a review
  that read this file against the plan and the code. ⚠️ **Until a section is rewritten, the
  recorded ruling wins over the sentence it replaces**; a session that finds the two
  disagreeing follows the ruling and says so. The body below was NOT edited: each rewrite is
  the decision maker's, section by section.
  - **2026-09-21 — the app ships to both public stores** (the plan's Step 5R, opening). Stale
    here: §6's *"Android release path | iOS-first … wait until the second store's hardware is
    chosen"*, and §3's treatment of the release path as blocking nothing.
  - **2026-09-25 — ruling 24, *"Comprar should be for any role for now."*** §2.8's row was
    amended that day (below); a sentence elsewhere still says *"receiving is not a staff
    capability"*.
  - **2026-09-28 — ruling 33, *"Leave the catalog unfenced, as recommended."*** With the
    persisted cache (`6d`): `app/src/api/persist.ts` sets `CACHE_MAX_AGE = Infinity` and no
    screen draws staleness. Stale: §2.6's *"Reads serve from cache with visible staleness."*
  - **2026-09-29 — the completeness check set aside** (*"At this point my main interest is to
    improve the user experience."*); his pilot is two or three shops and engagement. Stale: §5,
    which binds *"One store. Three days physically present"* and a manual tally.
  - **2026-10-01 and 2026-10-12 — the app is Wera, its id `mx.wera.app`, its domain
    `tu-wera.com`.** This document names none of the three.
  - **2026-10-09 — a forgotten password is reset by hand over WhatsApp; email and phone
    verification are parked** (*"sometime in the future we'll need to perform verification, for
    now we're fine."*). §2.7's D7 rested on an email identifying its holder; ✅ **narrowed by
    `0055` on his ruling of 2026-10-15**, see §2.7's D7 row.
  - **2026-10-12 — engagement is counted from the server**: `docs/runbooks/engagement.sql`
    reads every shop by name as the database owner, and two more runbooks write the same way.
    §2.9's *"one deliberate door"* does not describe them.
  - **2026-10-13 — a bundle id is fixed by the first build uploaded**, not by the App Store
    record, as §2.11 still says.
  - **`CLAUDE.md`'s working agreement — merging is automated on a green run, migrations
    included.** Stale: §2.10's *"no migration merges without them reading it"*.
  - ⚠️⚠️ **Safeguards stated here in the present tense that do not exist, measured
    2026-10-13.** Point-in-time recovery and backups: the hosted project has neither, and a
    real shop has recorded since 2026-09-22 (§2.2 *"PITR required before real data"*; §8).
    ✅ **Ruled 2026-10-15:** a nightly copy of every table from the owner's Mac
    (`docs/runbooks/nightly-copy.sh`, scheduled) until the pilot's kick-off, and Supabase Pro
    — daily backups kept seven days, no point-in-time add-on — before the first real shop.
    Less than §2.2 asks, on his word.
    The nightly production check (§2.4, §2.10): no workflow has a schedule, and the one migration with
    `pg_cron` (`0078`, plan `10.5-i-b-i`, 2026-11-04) clears Google's points past 29 days — the project's first
    scheduled job; the production check still has none. Its pilot version is a read the owner runs,
    `docs/runbooks/health.sql` (plan `5P-e`, 2026-11-12: dead letters counted and priced, the §2.4 invariant per
    shop), held to the schema by `supabase/tests/runbook_health.sql`; nothing sends it daily. CODEOWNERS and
    generated TypeScript types in CI (§2.10): neither exists. Supabase Pro is the owner's step the day before the
    first real shop (the handbook's *When a shop that is not yours is live*).
  - **Internal:** §2.3 opens *"Nineteen tables"* (there are 22). §6 says `record_transfer`
    ships in `0004` (it is `0020`). §2.10 names `@rmt/money` (the package is `@tienda/money`).
    §8's checklist has every box unticked, among them the invites, built in `0027`–`0029`.
- **Revised:** 2026-12-27 — **§2.2 and §2.7: choosing when reserving is a second door that calls the first** (card
  `wera-mx/pendientes#133`, `0123`; switched off). `reserve_plate` and `publish_listing` are called by every build in the field
  and are not re-made: `reserve_plate_choosing` and `publish_listing_choosing` call them and write the choice in the same
  transaction, so the kitchen's lock, the limits and the refusals keep one home. What is left of a choice is one function
  (`servicio.choice_left`), never more than what is left of its dish. Evidence under §9:
  `supabase/tests/0123_choosing_when_reserving.sql` and, with two connections, `docs/checks/133-last-of-a-choice.sh`.
- **Revised:** 2026-12-27 — **§2.3 and §2.7: a kitchen's order is rows of its own, not a `sale`, and it holds amounts** (card
  `wera-mx/pendientes#135`, `0114`; switched off). A `sale` is written once and finished, its lines are a `product_variant` with
  units and stock, and writing it moves stock; an order lives for hours, its lines are a dish with a size, a guisado and a note,
  and it is paid later or not at all. A business is a shop or a kitchen, never both, so no report has to read two ledgers for one.
  Three tables in the closed `servicio` schema, one function per action. **An apartado stays a `reservation` and is never copied
  into an order**, so it cannot be counted twice. **An order keeps the name and the price of each thing as they were said**; its
  total is added up, never stored. ⚠️ **This is the first amount of money kept for a kitchen**, which until now kept only how it is
  paid: it stays off until the privacy notice says so, and an account, a card number or a proof of transfer is never kept. Every
  row has its login (`by_user`) and an empty place for a person with a PIN (`by_person`), since a past order could never learn
  who took it. **Nothing of an order is deleted or edited** (`wera-mx/pendientes#136`, `0116`): a line changed is cancelled and
  names the one in its place, and a trigger refuses a delete from any role while the kitchen exists. **A payment is a row never
  edited** (`wera-mx/pendientes#142`, `0117`): a mistake is a second row that gives the money back, the tip is apart from the
  amount, and money that changed hands is kept even when it is more than was owed. **An apartado's payment is written when it
  is handed over** (`wera-mx/pendientes#138`, `0119`), only at a kitchen that turned Pedidos on.
  **A person is not a login** (`wera-mx/pendientes#148`, `0120`; switched off apart, with `equipo`): a business has people, some
  with a login and some with only a PIN on its device, and who signs is written when it happens, so linking one to an account
  later rewrites nobody else's past. The device's turn travels with each write and never refuses it: with no signal the order may
  come first. **What a post may do is one table in the
  database** (`wera-mx/pendientes#152`, `0121`), asked in front of every write and read by the app: posts limit, and a turn gives
  more than its login only when the database itself checked the PIN. What needs a manager is allowed once, for one thing. Evidence under §9:
  `supabase/tests/0121_what_each_post_may_do.sql`,
  `supabase/tests/0124_the_till.sql` (the till: what should be in it is never stored, and a blind count is blind in the database),
  `supabase/tests/0120_the_people_of_a_business.sql`, `supabase/tests/0114_a_kitchens_orders.sql`, `0116_an_order_is_changed_and_cancelled.sql` and `0117_what_an_order_was_paid.sql`.
- **Revised:** 2026-12-27 — **§2.3 and §2.7: a kitchen's menu is rows of its own, not `product_*`** (card
  `wera-mx/pendientes#127`, `0113`; switched off). A dish has sizes with their own price, groups of options with a minimum and a
  maximum, and a day it is out; a `product_variant` has units, stock and a price list, and a kitchen has none of them yet. So
  six tables in the closed `servicio` schema, keyed by the kitchen and an id made on the phone, written by one function
  (`save_dishes`) that refuses an edit made from an older version instead of letting the last one win. **§2.7's rule, applied
  again**: a neighbour reads one kitchen's through one definer function (`dishes_of`), only what is on sale. `0111`'s written
  menu stays beside it. Evidence under §9: `supabase/tests/0113_a_kitchens_dishes.sql`.
- **Revised:** 2026-11-21 — **§2.9: Números' sales are read through ONE function over the ledger** (plan `12.2`, `0095`; the
  decision maker's yes to `12.1`'s option C). *"SQL views over the ledger, so reports cannot drift from transactions"* still
  holds: `daily_sales(p_workspace_id, p_since)` is SQL over the same ledger, `security invoker` (a cashier her own stores'), at
  the same daily grain (the client still rolls up), and answers exactly `product_velocity_daily`'s rows with a sale line —
  held equal to the cent by `supabase/tests/0095_sales_in_one_answer.sql`. **Why a function:** PostgREST cuts a set of rows at
  `max_rows`, so the view was read in pages, and on the demo shop's six months each page took longer than the database lets a
  phone wait (page 1 measured at 16–24 s against 8 s); one json value is one row, which nothing cuts. **The view stays** —
  *Precios* and the trailing columns read it, and every build in the field — with its `carried` step rewritten (`union all` +
  `min`, the same rows) so the planner no longer takes its spine for one row.
- **Revised:** 2026-11-21 — **§2.2's *Outbound messages* row and §2.7's *What is hers*: the services' messages are built** (plan
  `10.9h-i`, `0094`; ⚠️ built ahead of the decision maker's product analyst's answers, as the campaigns were — his ruling of
  2026-11-20). **Each moment is a row of `servicio.notification_kind`** with its own `is_on` and its timing as data (five
  columns: `hold_minutes`, `days_before`, `send_at`, `on_day`, `min_days`), the decisions block's recommendations as defaults:
  the bell (on request, held an hour so several become one, one a kitchen a day), a promotion's alert (a promotion, **dark**),
  *¡Ganaste!*, the stamps' reminder, a card closing or its kitchen leaving, and Wera Cocina's first-offer nudge. **A moment that
  writes the business's own rows only queues** (`servicio.notice`, one message owed to one person) through a trigger that
  swallows its own error, as the reservations' do; `pg_cron` runs `servicio.send_due_notices` each minute, and **what each
  message needs before it goes is read from its kind's class when it goes** — so the analyst's answers, the class included,
  are UPDATEs, never migrations; a promotion's alert shares the campaigns' limits per person per app. **§2.7's rule, applied
  again**: the notices sit in the closed `servicio` schema; the phone reaches two new functions, both keyed on the caller's
  membership of the kitchen (`promotion_alert_offered`, `alert_promotion` — the owner's), and neither ever says how many are
  told. Evidence under §9: `supabase/tests/0094_the_services_messages.sql`.
- **Revised:** 2026-11-21 — **§2.2's *Outbound messages* row and §2.7's *What is hers*: campaigns are built** (plan `10.5c-ii`,
  `0093`, on `10.5c-i`'s design; ⚠️ built ahead of the decision maker's product analyst's answers, each a setting with the
  recommended default — his ruling of 2026-11-20). **A campaign is rows he writes in SQL**, never a build or an Edge Function:
  `pg_cron` runs `servicio.send_due_campaigns` each minute — inside `servicio.notification_rule`'s hours (one row), under its
  limits per person per app, only to a person whose latest answer for `promociones` is yes, each person's group fixed by an `md5`
  of the campaign and her account, 100 messages of one app a request through `pg_net`, each carrying its send's number; Expo's
  answers are read back by `0092`'s `read-push-answers`, unchanged; counts per group are kept once a campaign's window closes
  (`campaign_count`), and the rows naming who got what go `keep_days` (30) on. **§2.7's rule, applied again**: her answers
  (`consent`, only ever added to, on words the analyst approved — `consent_words`, empty until she does), the campaigns, who was in
  each and the counts sit in the closed `servicio` schema; the phone reaches three functions keyed on `auth.uid()`
  (`set_my_consent`, `my_consent`, `count_campaign_tap`); everything he runs is granted to nobody and answers counts, never a name.
  ⚠️ **Dark until the analyst rules**: both promotion kinds are written off and no words are approved, so nobody can say yes and
  nothing is sent as a promotion; his own test accounts (`campaign_tester`) see the dark kinds and get `test_campaign`'s sends,
  counted nowhere. Evidence under §9: `supabase/tests/0093_campaigns.sql`, and `docs/checks/10.5c-ii-campaigns-contract.sh` with
  its falsifier (`db.yml`, job `campaigns`), which runs the owner's runbook (`docs/runbooks/campaigns.sql`) step by step.
- **Revised:** 2026-11-21 — **§2.2's *Outbound messages* row: the first push is built** (plan `10.5b-v-ii`, `0092`; call 14
  of 2026-11-05, on `10.5c-i`'s design, whose first question the decision maker ruled himself on 2026-11-20). A new
  reservation — a DEFERRED constraint trigger, at the commit, when its line (the dish) exists — and each cancellation (never to
  the member who made it) queue one request of up to 100 messages through `pg_net` to Expo, to every active member's live,
  allowed phone in Wera Cocina whose switch is on and, on Android, whose phone holds the kind's channel unsilenced; one row per
  message in `servicio.notification_send`. **The answer `pg_net` does not read is read by `pg_cron`**: each minute
  `servicio.read_push_answers` writes each ticket from `net._http_response` (kept 6 hours), asks Expo for the receipts of tickets
  15 minutes old (1,000 a request) and writes them, and retires a token Expo reports `DeviceNotRegistered`; every night the
  messages' rows and the retired tokens go 30 days on, and `pg_cron`'s own history 7 days on. **Expo's access token** lives only
  in the hosted Vault as `expo_push_access_token` (`docs/runbooks/set-expo-push-token.sh`), and every request to Expo carries it
  when present — ⚠️ measured 2026-11-20: Expo refuses a request carrying an invalid token even with its push security off (401
  `AUTHENTICATION_ERROR`), so the runbook asks Expo before it stores one. **§2.7's *What is hers*, built as chosen there**: the
  token sits in `servicio` — `push_token`, `notification_kind` (a kind as a row: its app, class, channel, its switch's words, what
  a tap opens), `notification_switch`, `notification_send`, `notification_tap_count` (taps per day, nobody kept) — reached only
  through five functions keyed on `auth.uid()`. Evidence under §9: `supabase/tests/0092_the_first_push.sql`, and
  `docs/checks/10.5b-v-ii-push-contract.sh` with its falsifier (`db.yml`, job `cocina-push`). Whether a message ARRIVES is
  outside §9: seen on the emulator the night it was built, and on the decision maker's phones at the final version.
- **Revised:** 2026-11-20 — **§2.7's door row: a kitchen's photo is opened outside her kitchen only while the door shows it, and
  her kitchen deletes one nothing names** (plan `10.9i-ii`, `0090`; the decision maker's D2 of 2026-11-19, *a photo stops being
  kept once it stops being shown*, the full version ruled 2026-11-20). Measured by `10.9i-i`: under `0076`'s read every signed-in
  account opened and LISTED every file in a kitchen's folder, the cover she replaced among them, and no phone could delete one.
  Now the bucket `cocina`'s read is her kitchen's members — every file in its folder — or `kitchen_picture_shown`: her cover or
  logo, a dish of an offer not withdrawn whose window has not ended, a promotion while shown; still only while the kitchen
  exists. Its first delete policy lets a member delete a file `kitchen_picture_named` says nothing names (her page, any offer's
  line, any promotion); Wera Cocina deletes the replaced cover or logo after the save and an undone promotion's photo, and
  `docs/runbooks/delete-orphan-photos.sh` lists what is left over a day. Both questions are definers answering one boolean about
  a path, as `kitchen_folder_ok` is — **not a second door**: they read no business's rows for anyone.
- **Reviewed:** 2026-11-17 — **A LIST, NOT AN AMENDMENT: the decision maker's rulings of 2026-11-16 and 17 that move the MVP
  to the family shell's stage 4** (`docs/PLAN.md`, the status entry of 2026-11-17 and rows `10.9a`–`10.9h`). Each section is amended
  by the row that builds it; until then the ruling wins over the sentence it touches.
  - **§2.7, the neighbour's rows.** Her follows, her loyalty-card stamps and rewards are rows about her in `servicio`, read and written
    only through `security definer` functions keyed on `auth.uid()` — the reservations' pattern (`0079`); no policy names her. A kitchen
    reads *how many* follow it and, of its card, counts — a name only at the moment it scans her code or hands her a reward, as at a
    handover. What she reads of a kitchen's services (which it uses, its card's terms, its promotions) comes through **the one door**,
    re-made with defaulted fields — **not a second door**: no business reads another business's rows. ✅ *Which it uses* is built by
    `0081` (`10.9a-i`, the door's row below). ✅ **Her follows are built by `0084` (`10.9d-i`)**: `servicio.follow` (her plain id, `0053`'s
    rule; following and the bell, two switches, the bell stored and rung by nothing until `10.9h`) and `servicio.kitchen_gone` (a kitchen
    she followed, once deleted: its name and the moment, 30 days — a trigger on every deletion of a kitchen, a nightly job after), read and
    written only by `set_my_follow` and `my_follows`, keyed on `auth.uid()`; a kitchen's every member reads `kitchen_followers`, a count
    and never who. ⚠️ **Chosen there:** her list reads every kitchen she follows, not only those the door sends today (a kitchen quiet for
    two weeks is still hers), with its name, trade, colonia and page — her own rows with the kitchen's public name, as `my_reservations`
    sends it — so it is not a second door.
  - **§2.7, roles in Wera Cocina.** Two roles for now: the **owner** and a **helper**, who is the database's `staff` and publishes,
    hands over and gives stamps and rewards; the functions that ask for `manager` there today are lowered to `staff` by `10.9b`'s
    migration (a rule about who may do what — ruled), and `manager` stays free for a third role he left open. Wera's matrix is
    untouched. ✅ **Built by `0082` (`10.9b-i`):** `publish_listing`, `withdraw_listing` and `set_listing_quantity` ask `staff` at a
    kitchen and `manager` anywhere else, the location wall (`my_locations()`) unchanged; `leave_kitchen` ends a helper's own
    membership (*Salir de esta cocina*), never the owner's (`TD025`). ✅ **And a photo on her dish since `0083` (`10.9b-iii`)** — the
    bucket `cocina`'s insert policy (`0076`) asked `manager` until then, found by `10.9b-ii`; it asks `staff` at that kitchen now,
    the kitchen's own fence unchanged. ✅ **Her
    screens built by `10.9b-ii`**: her role read by `my_role` and kept on the phone; the owner's *Quién trabaja aquí* reads the
    kitchen's memberships (every member may, `workspace_member_select`) on the owner's phone alone, and removes a helper with the
    table's own update of `is_active` (the owner's policy), its filter never matching an owner's row. ✅ **How a helper joins — the invitation's code — ruled by
    him 2026-11-18**: a code for one person, good for 24 hours, no address asked, joining at once. ✅ **Built by `0083`
    (`10.9b-iii`):** `workspace_invite.email` is optional for a helper's invitation alone (a CHECK keeps the null there);
    `invite_helper` — the owner's alone (G18), a kitchen's alone (`TD013` for a shop) — makes one row with no address, the
    kitchen's place and 24 hours, answering the token once; `kitchen_of_code` tells whoever holds a live code the kitchen's
    name before she joins (`TD005`/`TD003` as `redeem_invite`'s); joining is `redeem_invite`, unchanged — holding the code is
    the proof. ⚠️ **Chosen there: each ask is a new code, and an earlier one keeps its 24 hours** (one per person, as ruled).
    Wera Cocina: *Invitar a alguien* under *Quién trabaja aquí*, the first run's fork *Registrar mi cocina* / *Unirme a una
    cocina*, and a helper who joins goes to *Hoy*.
  - **§2.9's k ≥ 5 floor** is the cross-workspace analytics schema's, and **does not govern a kitchen's own numbers**, read by its
    owner alone from its own rows (`10.9f`). For those he ruled a floor of his own: figures about people (distinct neighbours, how
    many came back) only from five in the period; plates handed over and visits from the first.
  - **§2.11's *Camera* row** gains a scanning module in both sibling apps, and Wera Cocina printing and sharing; Itacate gains app
    links (an address per kitchen on tu-wera.com) — all in their first public builds (`10.9c`), pinned so Wera's runtime never moves.
  - **§2.2's notifications:** the services' messages are his product analyst's to rule (the plan's decisions block), sent from
    Postgres as the first push is — no second Edge Function.
- **Revised:** 2026-11-11 — **§2.2's `apple-revoke` row: in Wera Cocina and Itacate the database is asked before Apple is told**
  (plan `10.5b-iv-c`, the question the review of `10.5b-iii-b` left to that row): a deletion `TD014` would refuse (a plate still to hand
  over at a business that goes, `0079`) no longer takes the person off Apple's list first. One read before the sheet; the database still
  answers last. Wera's order is unchanged — its shops hold no reservations until `10.6b`.
- **Revised:** 2026-11-10 — **§2.6's *Offline*: Wera Cocina's handover works with no signal** (plan `10.5b-iv-b`, the decision
  maker's questions 7–10 of 2026-11-05, *"it works without signal (today's reservations saved on her phone)"*): her kitchen, her offers
  and her reservations kept on the phone, with visible staleness; *Entregar* and her thumb queued — one path online and offline — in a
  queue of the app's own, not Wera's outbox. The amendment is in §2.6, below the price's. §2.11's connectivity row holds for it as
  written: its one module is Wera's, copied.
- **Revised:** 2026-11-05 — **§2.2's *Address search* row: Itacate's phones ask Google too** (plan `10.5-iv-a-i`, the list of the
  kitchens near her): Geocoding from the neighbour's phone for her alone, never kept — a kitchen the door sends with no point, placed
  by its address and held in memory while the app is open, and the postal code she types when she gives no location. Each request
  names Itacate; the keys reach its bundle through the config's `extra`, out of the runtime. Her location never leaves the phone,
  which measures and orders the list (§2.7). ⚠️ Measured the same night: Google's Android key refuses Places and Geocoding for both
  apps until the owner's console step — found by this row, written in the handbook.
- **Revised:** 2026-11-04, night, last — **§2.2's *Address search* row: Wera Cocina keeps her kitchen's Google point** (plan
  `10.5-i-b-ii`), the phone half of that night's ruling: written last — after her address, which `0078`'s trigger clears it under — when
  she registers or changes her address, from the point the small map drew; never beside her own pin; drawn by her kitchen's screen from
  the stored copy, and asked of Google again only when that copy is over 7 days old or missing. ⚠️ **And a claim of the entry below
  corrected:** Google's ID for her place is kept *beside its point*, not for good — `0078` clears the two together, every night at 29
  days and under a new address (its `location_google_point_whole` keeps no ID without a point), so after 29 days without the app the
  refresh places her by her address again. Keeping the ID for good, as §3 would allow, is a migration, not ruled.
- **Revised:** 2026-11-04, night, later — **§2.2's *Address search* row and §2.7's one door: each kitchen is drawn at Google's point for
  her address, kept as a 30-day copy, and the pilot's door takes no area** (plan `10.5-i-b`), on the decision maker's ruling of that
  night (*"Yes, record it and follow your recommendation"*): Google's ID for her place kept for good (⚠️ as built, beside its point — the entry above) and its point 30 days at a time
  (Service Specific Terms §3, §14.3, §6.3.1), refreshed by her own phone while she uses Wera Cocina and cleared every night by a
  scheduled job in the database (`pg_cron`, the first); drawn on Google's map only (§14.2, §6.2; ToS 3.2.3(e)) and never filtered,
  sorted or counted on (ToS 3.2.3(c)(iv)); for the pilot every kitchen on offer reaches her phone, which works out distance and order,
  so her location never leaves it; an area filter returns, on our own data, when the zone outgrows one answer.
- **Revised:** 2026-11-04, night — **§2.4's one exception to *nothing is deleted*, and §2.7's one-login
  row: the kitchen's own deletion is built** (plan `10.5-iii-c`, `0077`), as ruled that morning:
  `delete_my_business(p_workspace_id, p_business_name)` runs `delete_my_account`'s purge for one business
  its caller is the only active owner of, after its typed name, and keeps her login. **A kitchen only** —
  a shop is refused (`TD013`) and still goes only with its owner's account, his *"Wera's shops the same
  way only if he asks"*; lifting that is one line of a `create or replace`, the same name and signature.
- **Revised:** 2026-11-04, later — **§2.7's one-login row: Itacate's *Eliminar mi cuenta* names every
  business, and one kitchen can be deleted without the login** (plans `10.5-iii-b` and `10.5-iii-c`), on
  the decision maker's rulings of that day (*"Yes to both, follow your recommendations"*): Itacate deletes
  an account as Wera and Wera Cocina do (`0073`); and a sole owner may delete one business — a kitchen, in
  Wera Cocina — and keep her login, through one function beside `delete_my_account` that runs its purge for
  that business alone. The account's deletion is unchanged.
- **Revised:** 2026-11-04 — **§2.11's *Camera* row: Wera Cocina's photos** (plan `10.5-ii`), on the
  decision maker's ruling of 2026-11-01 (proposal B, *Tomar foto* and *Elegir*): beside the camera, the
  phone's own picker, which asks no photo-library permission; any shape cut from the middle (her cover
  16:9); and a saved picture drawn by `expo-image` with her token. Wera's row is unchanged.
- **Revised:** 2026-10-29, night — **§2.7's one-login row: the deletion that names every business is
  built** (plan `10.4b-i`, `0073`): `delete_my_account` takes a typed name for each business the caller
  is the only owner of, and each business takes one, so a build that sends one name deletes at most one
  business. **And §2.3's *"Wera reads only `tienda` accounts"*, measured against the code the same
  night:** true of Wera's read of the business itself (`10.4a`), not yet of the reads beneath it —
  stores, providers, members — which rely on the walls and return a kitchen's rows to a login that
  also has one. This section is right and those reads are the bug: plan `10.4b-ii`.
- **Revised:** 2026-10-29 — **§2.3: AN ACCOUNT SAYS WHICH APP OPENS IT; §2.2 AND §2.7 FOLLOW**
  (plan `10.4a`, `0072`), on the owner's answers to the marketplace drawing's questions 1 and 2
  (2026-10-28 and 29). §2.3's open question is closed: `workspace.kind`, `tienda` or `cocina`,
  one per account and never changed; a kitchen's trade is its `giro_principal`, from a list of the
  kitchens' own that Wera never offers a shop; its branches are `location`s. §2.2: the owner's
  Discord line names a kitchen as one, and Cocina — not Itacate — is the second app to offer Sign
  in with Apple (`10.4b`). §2.7: an account that is the only owner of a shop AND a kitchen cannot be
  deleted today (`TD007` for either name, measured); what she types was ruled the same evening: every business
  named, each one's name typed (`10.4b` builds it). ⚠️ **Checked, and not a door:** Apple gives one person the same user id across
  every app of one developer team, grouped or not, so one login across the three apps needs no
  grouping in Apple's portal — only each app's id in the hosted provider's client list.
- **Revised:** 2026-10-28, late — **§2.7's door: A KITCHEN'S EXACT PIN, BEFORE A RESERVATION AS
  AFTER**, on the owner's answer to the marketplace drawing's question 4 (plan `10.3`), reversing his
  maps ruling of 2026-10-26 (*approximate until she reserves*): *"The restaurant/cocina location
  should be as precise as possible and each visible by the user before purchasing … we should aim at
  highest possible precision."* The door returns a kitchen's exact pin to any signed-in buyer, and
  still nothing to a signed-out caller; a shop's location stays on its opt-in. The blur existed for
  kitchens that are homes; a per-kitchen blur can be added later without breaking a build.
- **Revised:** 2026-10-28 — **§2.2: THE FIELD RULE GAINS ITS CHECK** (plan `10.3`), and §4's row
  on what a build in the field calls says so. `docs/checks/field-rule.sh`, in `db.yml`, holds
  everything a signed-in phone could reach before a change — functions with their argument names
  and defaults, tables and columns with their rights, the keys embeds and upserts lean on, enum
  labels, buckets — against the schema after it; a migration that removes any of it says why on a
  `-- field-rule: breaks` line. ⚠️ **Chosen here, against this document's first description of the
  check** (*each app's calls at its oldest build in use*): the outbox's argument names are built at
  run time and no record says which build each phone runs, so it holds the superset that needs
  neither. It proves a call is found, not what it does.
- **Revised:** 2026-10-27, night — **§2.7: THE WALLS MADE TO HOLD IN THE SHOP** (plan `10.1b`,
  `0071`), enforcing two walls already ruled: *nothing readable without an account*, and
  `auth_full_name` *granted to nobody*. Read first on the hosted project (catalog only): **96
  breaches** — `anon` could execute 50 of the 60 functions in `public` outside extensions and
  held every privilege on all seven views; a signed-in person could execute 18 functions CI
  never grants her and write through every view; 14 default grants opened every new function,
  table and sequence. `0071` makes what `anon` and `authenticated` hold there what they hold in
  CI, the defaults included; `service_role` and base tables are untouched. **`supabase/pgtap/
  _walls.sql` is the walls as one query** — CI asserts it (F12 of `01_rls_coverage.sql`) and
  `docs/checks/5R-f-schema-deployed.sh` runs it on the hosted project after every deploy — and
  it holds the list of functions a signed-in person may execute, so a door a client calls joins
  the list with its grant. ⚠️ **Email sign-up confirms itself, so a signed-in person is anyone
  with an email address**: that list is the surface a stranger reaches, which is why it is a
  list and not a rule. Supabase applies its new table and sequence defaults to every existing
  project on 2026-10-30; existing objects keep their grants, so the platform would have closed
  nothing that was open.
- **Revised:** 2026-10-27, evening — **§2.2, §2.3, §2.7, §2.11, §3, §4 and §6: THE NEW USERS** (plan
  `10.1`), on the decision maker's rulings of that day — his *"Yes"* to amending this document for
  Wera Cocina and Itacate, and to one repository under one rule for migrations. Four walls and two
  rules, each written into its section:
  (1) **a fonda is a workspace** — a business account like a shop, so §2.3 and §2.7 apply to it
  unchanged (§2.3);
  (2) **a buyer is a signed-in person who belongs to no workspace** — the first person this
  document admits who holds no membership (§2.7, its last block);
  (3) **she reads other businesses through ONE `security definer` door, and nothing is readable
  without an account** (§2.7);
  (4) **a push to a phone is sent from Postgres through `pg_net`, so there is no second Edge
  Function** (§2.2);
  (5) **a migration keeps every build in the field working** (§2.2's last paragraph, and §4);
  (6) **one repository, one plan in lanes, one Expo SDK for the three apps** (§2.11, §3).
  ⚠️⚠️ **MEASURED THE SAME DAY, AND IT IS WHY (3) IS A RULING AND NOT YET A FACT OF THE SHOP: on the
  hosted project `anon` may execute 27 of the 35 `security definer` functions in `public`, and
  select all seven views** (read 2026-10-27 22:02 UTC). Its default privileges grant `anon` and
  `authenticated` EXECUTE on every function a migration creates, and most migrations revoke only
  `from public`, which removes neither; **CI's database starts with other defaults, so every
  *"anon cannot call this"* assertion here is green in CI and false in the shop.** The base tables
  hold there (F9 and F10 are true on the hosted project: each migration revokes them by name).
  What a signed-out caller reaches today is small — every write checks the caller's membership
  (§2.6), and she has none; six of the views refuse at their base tables while the seventh filters
  by the caller's shop —
  but `catalog_template()` answers the whole starter catalog, and `auth_full_name(uuid)`, which
  §2.7 says is *granted to nobody*, answers a name to anyone holding a uuid. **Plan `10.1b` makes
  the shop obey (3), with a check that reads the hosted project.** No schema is applied by this
  revision; the walls bind plan rows `10.1b` to `10.8`.
- **Revised:** 2026-10-27 — **§2.8's Desperdicio and Home rows: *Te lo compro* is PAUSED** (plan
  `10.0a`), on the decision maker's ruling of that day, *"Yes to both"*: hide it with one update
  over the air, and lift Merma's address gate until *Ofrecer* exists — reversing his ruling of
  2026-10-21 (`8q`). Merma is *Tirar* for every role and asks for no address first; Inicio draws
  neither the next pickup nor *Rescatado*; the tutorial promises no pickup. **Paused, not removed:**
  one value in `@/navigation/pausa` decides it, `0058`–`0062` and `0069` are untouched, and the
  requests already made stay. No schema changed.
- **Revised:** 2026-10-22 — **§2.2 gains an *Outbound messages* row: Wera tells its owner on
  Discord** (plan `5P-f`, `0070`). His request: *"notify me on events … Such things as new people
  registering"*, and his choice of Discord the same day, over WhatsApp (a template Meta approves
  for every wording, and a second phone number) and Telegram. A new account and a new shop each
  post one line to his channel, naming nobody. ⚠️ **What this document now permits and did
  not: Postgres sending a message out**, through `pg_net`, which queues the request and sends it
  after the commit — so it holds to §6's *"never HTTP inside a transaction"*. **No second Edge
  Function**: a Discord webhook needs no signing, and a function would need a secret from the
  database to trust its caller. §8's nightly-report line is annotated, not rewritten.
- **Revised:** 2026-10-18 — **§2.9: a product's photo** (plan `8o`, `0063`), on the decision maker's
  rulings of 2026-10-17 and his approval of the change: Wera's photo of a catalog product reaches
  every shop's copy through `template_code` by a THIRD door into `catalogo`, the computed column
  `catalog_image_path`; the shop's own product may carry its own; a prebuilt product's name and
  photo are refused by a trigger. §2.8's Catálogo row and §2.11's Camera row say so.
- **Revised:** 2026-10-17, night — **§2.8's Catálogo row: Productos redrawn** (plan `8g`) on the decision
  maker's rulings of that day — the aisles across the top, list or mosaic, a page per product, a
  shorter Editar, and a catalog product's name and picture kept as Wera's.
- **Revised:** 2026-10-20 — **§2.8's Números row: a centre that says it first** (plan `8g`), on the
  decision maker's rulings of that day — *"numbers that are clean and helpful yes, but also
  appealing and that encourage users to see their numbers from the very first moment"*. The same
  Números for every role; no new rule about who sees what. Rounds 2–4 the same night added the
  quincena, the average ticket, what went up in price (off `product_purchases_daily`, readable by
  every member since `0040`), the year in squares, and *Tu semana* — offered on Home Monday to
  Wednesday, the one thing Números adds there.
- **Revised:** 2026-10-19 — **§2.6 and §2.9: a correction counts on the day of what it corrects**
  (plan `8p`, `0064`), on the decision maker's ruling of that day over the blind spot `8g`'s audit
  measured — Friday's $45 sale deleted on Monday put Monday at −$45. Every daily view reads a
  reversal on its original's day; `record_sale`, `record_purchase` and `record_waste` take
  `p_corrects`, and a re-keyed document takes the voided one's `occurred_at` when the caller is
  who voided it. The ledger's own rows and `transaction_export` keep when each void was made.
- **Revised:** 2026-10-17 — **§2.11's stack gains a *Camera* row** (plan `8m`): `expo-image-picker` and
  `expo-image-manipulator` behind one module, for *Te lo compro*'s photos — the decision maker's
  *"Do the new install"*.
- **Revised:** 2026-10-17 — **§2.8's Home row: *Rescatado* is what Wera PAID** (plan `8n`), on the
  decision maker's ruling of that day over an estimate at the shop's own price. `0062` adds
  `collection_request.wera_paid`, which he types in the dashboard and no client writes; the card
  sums it for owners and managers, beside *Ahorro en compras*.
- **Revised:** 2026-10-16, night — **§2.8's Home row, on the decision maker's ruling of that day
  (`8g`): Inicio redrawn for engagement**, from the hooks he left switched on in a playable page
  — the rolling total with the best same weekday, the streak, three coloured doors, the newest
  sales, the next pickup, and the other six rooms in *Más*. The dead-letter banner is drawn in
  the screen's flow rather than over a reserved room. *Rescatado* waits on his ruling about
  what Wera paid (plan `8n`).
- **Revised:** 2026-10-16 — **§2.8's Desperdicio row, on the decision maker's rulings of that
  day, by plan tasks `8j`–`8l`: TWO DOORS, AND TIRAR IS NO LONGER REASON-FIRST.** *Tirar* is
  the shop's own write-off, *"with some default values that can simplify the recording"* —
  `caducado` and *hoy* already chosen and drawn as chosen, each line's expiry, the day it was
  thrown away (`0057`). *Te lo compro* asks Wera to collect, owners and managers only, for a
  store whose código postal is in the service area (`0058`–`0060`): one product per request,
  one quarter of an hour. He was shown `0019`'s *"an enum with a default would quietly file
  every unlabelled loss under one cause"* and ruled the screen default anyway; **the database
  still has none** — `record_waste` refuses a line with no reason. The service area is the
  `servicio` schema, closed, read through one `security definer` function, so §2.4's RLS
  guard still sees one unscoped table.
- **Revised:** 2026-10-14 — **§2.9's prebuilt fence, on the decision maker's ruling of that
  day, by `0054`: a product that came with the app CAN be retired.** He found onboarding's
  per-product checklist on his phone and ruled giros alone; asked what then happens to the
  products a shop does not sell, he chose that they are retired later, which reverses his
  choice of 2026-10-01 (the list, over loosening `0042`). A delete and a demotion stay
  refused.
- **Revised:** 2026-10-13 — **§2.2 and §2.3, on the decision maker's rulings of 2026-10-10 and
  2026-10-13, by plan task `5R-k`: SIGN IN WITH APPLE, AND THE FIRST SERVER CODE OUTSIDE
  POSTGRES.** Apple's guideline 4.8 asks an app with Google sign-in for a login that lets a
  person keep their email private; he ruled to add Apple's on 2026-10-10. It is on iPhone only,
  through the system sheet and `signInWithIdToken`, so it needs no Services ID, no web flow and
  no secret that expires. ⚠️⚠️ **Asked on 2026-10-13, before a line was built, and ruled as
  recommended:** (1) deleting an account tells Apple, through **one Supabase Edge Function that
  stores nothing** (§2.2's new row); the alternatives were no server at all, with the person
  sent to their iPhone's settings, and a table of Apple tokens. (2) A request to join from an
  address Apple invented is headed by the person's **name**, with *Correo oculto con Apple*
  under it: the one exception to his ruling of 2026-09-19 that the email heads a request.
  (3) The aviso's change is announced by an email he sends himself. (4) The welcome screen,
  where a login with no shop lands, gains *Cerrar sesión* and *Eliminar mi cuenta*: it had
  neither, so a login made by the wrong door could not leave and could not be deleted inside
  the app, which Apple's rule 5.1.1(v) asks of every account. ⚠️ **What this document
  now permits and did not: an Edge Function.** §6 and §8 had already named one twice, for
  work nobody has started; this is the first that exists.
- **Revised:** 2026-09-28 — **§5's measurement sentence, on four rulings of the decision maker
  that day, by plan task `5P-a`, all asked before a line was built.** (42) the overlay is
  **hidden** — no capture screen changes; the owner opens a readings panel by a long press on
  Ajustes' title. (43) the readings are **sent to the server** (`0043`, `pilot_reading`) rather
  than kept on the phone — recommended against, taken. (44) a reading **names the member** who
  was signed in — recommended against, taken: it is behavioural data on a named employee, so
  **the *aviso de privacidad* (`5R-d`) must say so before a shop the owner does not run is
  instrumented.** (45) **the owner alone** reads them back. ⚠️ **What still holds of *"not with
  instrumentation shipped to production"***: only a build made with `EXPO_PUBLIC_PILOT` writes a
  reading; a store build takes none. §2.7 gains one table, owner-read, written only through a
  `security definer` function that stamps the member.
- **Revised:** 2026-09-28 — **§2.9's *How have my prices moved?* row, on the decision maker's
  ruling of the same day, by plan task `7b`: ONE CHART, BOTH LINES WITH IVA.** Asked before a line
  was built; the recommendation had been two panels, the purchase side WITHOUT IVA so it agreed with
  Comprar and `Costos`. He chose one axis, so the gap between the lines is sale less purchase per
  unit with tax on both. ⚠️ **So one delivery reads ~16% higher on `Precios` than on `Costos`**, which
  still shows the invoice net, and `Precios` says so in words. It is reached by tapping a product on
  Números; §2.7 is unchanged — the purchase side reaches staff because `0040` already does.
- **Revised:** 2026-09-28 — **§2.8's Home row: `Lo último`'s place on Inicio is RULED, no longer
  parked.** The decision maker: *"Leave Lo último on Inicio as recommended."* Nothing else moves.
- **Revised:** 2026-09-28 — **§2.11's Export row, by plan task `7d`.** It said *"`expo-file-system`
  is deliberately absent"*; the month download on Números is a CSV as well as a PDF — the decision
  maker ruled both formats — so it is now a declared dependency. ⚠️ **No native code was added**:
  `expo` already depends on it. ⚠️ **§2.7 is unchanged and the download follows it**: `0033`'s
  `transaction_export` gives staff zero rows, and the decision maker ruled the same day that the
  control is not drawn for them rather than widening the view.
- **Revised:** 2026-09-28 — **§2.8's `Números` row and its HOME row, on the decision maker's two
  rulings of the same day, by plan task `7a`.** ⚠️⚠️ **THIS DOCUMENT DISAGREED WITH ITSELF ABOUT WHO
  SEES NÚMEROS**: §2.7's role matrix says *"See quantity sold and revenue (Números) — ● assigned
  locations"* for staff, and §2.8's screen table said *"Números — Manager+"*. Asked, not decided,
  and ruled **every role** — the matrix's reading, and the one the schema already enforced:
  `product_velocity_daily` is `security_invoker` over `sale_line`, whose policy carries no
  `has_role` (`0003`), and `0031`'s header measured a cashier reading it. **So §2.8's cell was the
  stale copy** and now says so; a cashier sees her own stores' sales by RLS and the client adds no
  fence. ⚠️ **AND THE HOME ROW GAINS A SEVENTH DOOR** — Números had a row in §2.8's screen table
  and no way in, because the tab bar is capped at four and full. Ruled: a **row on Inicio, last**,
  beside Productos, `Lo último` and Proveedores. `app/test/inicio.test.ts` pinned six and said a
  seventh is a decision, which is why it was asked; it now pins seven and says an eighth is one.
- **Revised:** 2026-09-27 — **§2.7's cost paragraph, on the decision maker's ruling of the
  same day, by plan task `6a-ii-a`: *"Go with (a), and build it to my phone."*** ⚠️⚠️ **IT IS
  THE FIRST TIME THIS DOCUMENT HAS ADMITTED A VIEW THAT IS NOT `security_invoker`, AND THE
  SENTENCE IT AMENDS WAS MADE FALSE BY HIS OWN RULING RATHER THAN BY DRIFT.** The paragraph
  said *"Staff hold `select` on views only, never on the base tables carrying cost; the views
  are `security_invoker = true` so RLS still governs rows."*
  ⚠️⚠️ **THAT MECHANISM CANNOT WORK FOR `waste_line` AND THE REASON IS MEASURED.** `0003`
  fences `waste_line` at the ROW level — `waste_line_select` carries
  `has_role(…, 'manager')` where `waste_select` does not, the only asymmetric pair in this
  schema — so a `security_invoker` view over it **answers a cashier ZERO rows**, driven under
  `set role authenticated` on 2026-09-27 against a definer view's ONE. ⚠️ **And the first half
  of the sentence was never true of this schema either**: staff and managers are the same
  Postgres role (`authenticated`), `0003:620` grants it `select` on `waste_line`, and the role
  boundary lives entirely inside the RLS predicate. **There is no grant to withhold.**
  ✅ **So a staff-facing view over a ROLE-FENCED table is `security definer` and states its own
  tenancy predicate** — `0041`'s `waste_reason_line`, and it carries reason, quantity, product,
  document and date and **no money column of any kind**, so no projection of it yields a cost.
  ⚠️ `waste_line_select` is UNCHANGED and still manager-and-above: reading (a) works AROUND
  that fence rather than opening it, which is what separates it from the reading that would
  have widened the policy.
  ⚠️⚠️ **THE RULE DID NOT BECOME *any view may be definer*, AND THE BOUND IS WRITTEN INTO A
  CHECK RATHER THAN INTO A SENTENCE**: `supabase/tests/0041_waste_reason_line.sql` asserts that
  `waste_reason_line` is the **only** view in `public` that is not `security_invoker`, so a
  second one needs a ruling. **Nothing else could see it** — `supabase/pgtap/01_rls_coverage.sql`
  joins `relkind = 'r'`, so a view is invisible to the RLS guard by construction, and this
  document's rule had gone unenforced since it was written.
  ⚠️ **The precedent is not new, only the spelling is**: `my_access_requests()` (`0029`) is
  already a `security definer` function *"so the joiner can see a row no policy can ever show
  them."* ⚠️ **A one-way door in the commercial sense**, named to him before the migration was
  written: dropping the view is one more migration; what somebody has already read cannot be
  unread. What he accepted is that she can infer rough costs from quantities plus the delivery
  prices `0040` already shows her.
- **Revised:** 2026-09-26 — **§2.8's HOME row gains a SIXTH door, by plan task `5h-ii-a`, and
  this entry is the amendment being DECLARED rather than requested.** The row enumerates five —
  *"Vender, Comprar and Desperdicio as large cards, plus rows to Productos and Proveedores"*,
  bought by the 2026-09-17 amendment because *"the tab bar is capped at four by C12.1"* — and the
  app now draws a sixth: **`Lo último`, the list of recent documents.** ⚠️⚠️ **THE ADR NEITHER
  AUTHORISED NOR REFUSED IT, WHICH IS WHY THIS IS AN AMENDMENT AND NOT A CORRECTION.** The row's
  governing sentence is *"the way into every module"*, and `Lo último` is **not a module** — it is
  a LOOK, and it exists because the área 6 simulation round of 2026-09-26 found the owner reaching
  for one: *"Most likely the user will realize if he looks at his purchase history for the last
  week/couple of days."* Nothing in this app listed DOCUMENTS; `Costos` is per product and
  `Números` is not built. ⚠️ **`5h-ii-b`'s corrections are reached from nothing else**, so the door
  is what makes that row possible at all.
  ⚠️⚠️ **IT IS A DECISION TAKEN ON THE OWNER'S BEHALF AND IT IS PARKED IN THE PLAN'S
  ⛔ DECISIONS OWED, WHICH IS THE HONEST SHAPE OF IT**: a screen reached from nowhere cannot be
  judged on a phone, and §2.11 (`R9`) makes his phone the only instrument for placement — so the
  row ships to be looked at, and the question is re-offered every session until he rules.
  **Reversing it is three deletions and no migration**: a row in `app/src/navigation/inicio.ts`, a
  line in `app/test/inicio.test.ts`, and this entry.
  ⚠️ **What is unchanged is the half the 2026-09-17 amendment kept deliberately: STATE COMES
  FIRST.** The takings still sit above anything tappable, `INICIO_BLOCKS` still reads `estado`
  first, and that suite still asserts it.
  ⚠️ **And the count is now pinned at SIX in two places rather than one** — the ADR here and
  `app/test/inicio.test.ts`, which had pinned five *"because a sixth door is a decision about what
  Inicio is for, not a tidy-up"*. **That guard is what turned this from an edit into an
  amendment**, and it now says a SEVENTH is a decision.
- **Revised:** 2026-09-22 — **§2.8's HOME row, both halves, on the decision maker's
  instruction.** (1) *"Let's drop it for the pilot then."* — **Home no longer shows anything
  expiring within 48 hours.** The row had a working data path (`0018`'s tier 2 seeds a batch's
  expiry from `product_family.default_lifespan_days` with nothing typed at a counter) and the
  pilot fills none of it: `track_expiry` is `false` by default and C8.9's four-field *Agregar*
  asks for neither. **An always-empty panel above everything tappable is the app talking about
  its own plumbing**, and plan task `7e` was already rewritten on 2026-09-21 to DERIVE shelf
  life from records the shop produces anyway. ⚠️ **The cost is named rather than hidden: a
  derived answer needs weeks of records, where a typed date would have worked on day one.**
  (2) *"Let's keep it Home Only."* — **the dead-letter banner appears on Inicio and on no other
  screen**, which is neither of the two things the previous sentence allowed: it said permanent
  failures *"do not appear on Home at all"*, and `5c-iv-b` shipped a banner on EVERY screen.
  ⚠️⚠️ **THE OLD SENTENCE'S REASONING SURVIVES AND IS WHY THE AMENDMENT IS NARROW**: what it
  refused was *"a list they cannot act on"*, and C11.9's banner is a count, a value and
  *"avísanos"* — manager-and-above, no list, no `error_code`, no document named. **Home is the
  one surface that carries it, and the screens a person uses mid-sale carry none.**
  ⚠️ **What this does NOT discharge: §8's alerting destination and its owner, still due before
  the pilot ends.** A banner on Home makes a vendor-side gap feel handled; during the pilot the
  only thing standing in for it is the schema owner being in the shop (§5). ⚠️ **No schema is
  applied by this revision**; what shipped with it is one condition in `@/offline/deadLetters`
  and the four assertions that hold it.
- **Revised:** 2026-09-22 — **§2.11 gains a CONNECTIVITY row, on the decision maker's
  instruction** (*"let's follow your recommendation"*), folded into plan task `5c-ii-b-2`
  rather than given a session of its own. §2.11's stack table fixes every other app-wide
  choice — router, query layer, cart store, palette, motion — precisely so a junior cannot
  invent a second one, and **the library that answers *"am I online?"* was the only one of
  them with no row.** ⚠️⚠️ **THE ROW CARRIES THE BOUND AND NOT ONLY THE NAME.** The reading
  that chose `expo-network` (`5c-ii-b-1`, 2026-09-22) was taken on an **iOS Simulator, whose
  network is the host's**: the Mac's Wi-Fi went down, so the interface *disappeared* rather
  than losing signal, and the losing library watches reachability. **A real iPhone may not
  reproduce it.** A row stating the choice without its evidence is the stale-copy shape this
  repository has recorded ten times, and it is the shape that would let a later session
  "correct" the choice from a changelog. ⚠️ **No schema is applied by this revision and no
  migration exists anywhere in step 5**; what shipped with it is client code — one pure
  module, one native binder, and the source-tree assertion that keeps the import in one file.
- **Revised:** 2026-09-25 — **§2.11 gains an EXPORT row**, folded into plan task `5g-iii`
  rather than given a task of its own: the arrangement `5c-ii-b-2` used for the connectivity
  row, and for its reason — *a stack-table row describing a module the same sitting builds is
  a sentence somebody can check*. ⚠️⚠️ **IT ARRIVES FROM A REQUIREMENT AND NOT FROM A REVIEW.**
  The decision maker specified `Costos` on 2026-09-24 and ended the sentence with *"You can
  share the 'view' as a PDF"* — and **nothing in this app had ever produced a file**, so there
  was no row to read and no precedent to follow. §2.11's table fixes every other app-wide
  choice precisely so a junior cannot invent a second one; this was the last capability with
  none.
  ⚠️⚠️ **THE ROW CARRIES ITS BOUND AND THE BOUND IS THE HARSHEST IN THAT TABLE: NO WORKFLOW IN
  THIS REPOSITORY COMPILES THIS APP.** `app/ios/` is gitignored and generated, `app.yml` is a
  typecheck plus a Vitest suite plus the document guards, so **a native dependency can be added
  and every check stays green** — which is not a hypothetical: `5c-ii-b-2`'s library swap left a
  Pods target pointing at a deleted file and the next device build failed on source nobody had
  edited. A row stating a choice without its evidence is the stale-copy shape this repository
  has recorded ten times.
  ⚠️ **What this revision buys back, and it is most of the feature:** the DOCUMENT was split
  from the SHARING. `@/export/costsPdf` is pure and returns an HTML string, so
  `app/test/costs-pdf.test.ts` asserts every figure, every date, every provider name, the HTML
  escaping of a name a shopkeeper actually types, and — the one that matters — that the cheapest
  delivery is drawn **lowest**, because a flipped axis is the only geometry bug that still looks
  like a working chart. **Only two native calls are outside**, in `@/export/share`.
  ⚠️ **No schema is applied by this revision.** What shipped with it is client code: one data
  module, one pure document builder, one native binder, a screen, 80 new assertions, and a live
  contract check. ⚠️ **What is NOT discharged: a device build.** The row's evidence is an `R9`
  reading on the decision maker's own phone, and until one is taken this row states a choice
  whose native half has been compiled by nobody.
- **Revised:** 2026-09-25 — **§2.11's EXPORT row, hours after it was added, on the decision maker's
  instruction.** *"The Chart doesn't survive the Web view. Let's turn the PDF export into a nice
  tabular view. A chart in PDF doesn't make a lot of sense."* **The document is a TABLE.** The row's
  first version said the file carried the same chart as the screen; it does not, and the sentence is
  corrected here rather than left to be discovered — the stale-copy defect this repository has recorded
  ten times, caught inside a day this once.
  ⚠️⚠️ **IT IS THE CLEANEST VINDICATION OF `R9` THIS DOCUMENT HAS: TWENTY-TWO ASSERTIONS PROVED THE PDF
  CORRECT AND THE PDF WAS STILL WRONG.** Every figure, every date, every provider name, the HTML
  escaping of a name a shopkeeper really types, and the one that mattered — that the cheapest delivery
  was drawn lowest. **Nothing in it was false. It was not what a PDF is for.** §2.11 fences rendering
  out of this repository precisely because a suite cannot hold that distinction, and this row's bound
  was written as *an `R9` reading on a real device* before anybody had looked. **A check that had
  claimed otherwise would have been the expensive kind of green.**
  ⚠️ **The generalisable half, worth keeping for the next export anybody adds:** a chart earns its place
  through interactions — hover, tap, zoom, re-scale — and **a printed or forwarded page has none of
  them**, so the rows underneath are the thing a person actually checks a notebook against.
  ⚠️ **`plotted` does not move.** The geometry stays in `@/api/costs` and keeps serving the screen, which
  the decision maker confirmed in the same message reads fine. **No schema is applied by this revision
  and no dependency changes**; the plan's `5g-iii-a` owns the code.
- **Revised:** 2026-09-19 — **§2.3 amended**, by the migration that gave one of its
  sentences a mechanism: `0035`, plan task `5b.8-iii-a`, `set_my_display_name(uuid, text)`.
  ⚠️ **Nothing in §2.3 became FALSE, which is why this entry is one sentence and not a
  strikethrough.** The 2026-09-18 amendment above already said the write rule exists *"so
  a re-invite never overwrites a correction a person made about themselves"* — and named
  no way for her to make one. From `5b.8-ii` that gap was live on a screen: a Google
  account that arrived as one word was on the roster in front of the whole shop, and
  `workspace_member_update` (`0001:532`) is owner-only, so a manager or a cashier could
  not repair the row describing her. §2.3 now names the function that does it, and says
  in one line why it is a `security definer` RPC rather than the policy anybody would
  reach for first — **RLS filters rows, not columns**, so *"you may update your own row"*
  also hands every cashier her own `role`, which is the argument §2.7 already makes about
  `cost` on `purchase_line`. ⚠️ **It is workspace-scoped, and that is a decision taken on
  the decision maker's behalf** — recorded in `docs/PLAN.md` `5b.8-iii-a`, in `0035`'s
  header, and measured by check 3.5 of its suite. **The schema change is `0035` and its
  evidence is `supabase/tests/0035_set_my_display_name.sql` — 38 behavioural checks,
  sixteen falsifications, fifteen of them red.**
- **Revised:** 2026-09-18 (second entry this date) — **§2.3 and §2.7 amended**, by the
  migration that made three of their sentences false: `0034`, plan task `5b.8-i`, which
  adds `workspace_member.display_name` and fills it from all four applied membership
  writers. ⚠️ **The paperwork was amended in the same pass as the schema, not after
  it**, which is §9's rule pointed at this document rather than at a migration.
  **§2.3** gains the column on its data-model row and the paragraph that says what it is
  for, that it is nullable, and what the write rule is. **§2.7** loses two sentences to
  strikethrough: *"under normal RLS"* about `create_invite`, which has been `security
  definer` with a manager fence in its body since `0028` and was **never** true of the
  applied schema; and *"`auth.users` is never exposed to anyone"*, which is still true
  of every client role and is no longer true as an absolute — four definer bodies now
  read one field of it and copy that field onto a table members can select.
  ⚠️⚠️ **THE PLAN AND THIS DOCUMENT DISAGREED ABOUT WHERE ONE OF THESE LIVED, AND THE
  ADR WON.** `docs/PLAN.md`'s `5b.8` row said §2.7 *"describes `workspace_member`'s
  columns"*. It does not — §2.7 describes `workspace_invite`'s; `workspace_member`'s are
  in §2.3's table. Nothing about what was built changed, because the same three
  sentences are amended either way; the plan row was corrected rather than followed.
  **The schema change is `0034` and its evidence is `supabase/tests/0034_member_display_name.sql`
  — 28 behavioural checks, thirteen falsifications, twelve of them red.**
- **Revised:** 2026-09-18 — **§3 amended, on the decision maker's instruction**
  (*"amend ADR-035 §3 to say 5h.5"*), with §2.10's one-line reference to the same
  claim brought along. ⚠️⚠️ **THE OBLIGATION DID NOT MOVE AND WAS NOT REDUCED; IT
  TAKES TWO PASSES.** §3 named the `src/api/` **and** `src/ui/` conventions together
  at `5b.5`. `5b.5` ran on 2026-09-18 and wrote the `src/api/` half — `R12` and `R13`
  in `docs/CONVENTIONS.md`, both machine-read — and **could not write the other half,
  because `app/src/ui/` did not exist**: thirty source files, and the only shared
  component among them a placeholder that says a screen is not built yet. Describing
  primitives nobody has drawn is the exact thing the decision maker refused on
  2026-09-13. So the `src/ui/` half is now **`5h.5`**, after the last task that builds
  a primitive and **before step 6**, which is the only ordering §2.10 ever claimed
  (*"about ORDER RELATIVE TO STEP 6, not about the letter"*).
  ⚠️ **This closes a disagreement between this document and `docs/PLAN.md` that the
  plan opened first**, and it is recorded that way deliberately: the plan made the
  split on 2026-09-18 and flagged it as owed here, rather than letting §3 quietly read
  as though a closed task still owed something it had not delivered. **CLAUDE.md says
  the ADR wins — so a session reading §3 literally would have concluded the plan was
  the bug, and un-split it.**
  ⚠️ `docs/CONVENTIONS.md`, `docs/PLAN.md` and this document are three copies of one
  deferral, and `docs/checks/conventions-gate.sh` reads all three: the page names the
  task in its own heading, the plan row names the page, and assertion 0c asserts THIS
  file still names the task the page defers to. **No copy of it is trusted.**
  **No schema change, no app code, and nothing here was built against the old wording.**
- **Revised:** 2026-09-14 — **§2.7 and §2.9 amended, on the decision maker's instruction**,
  after the **área 9 interview** he called for. ⚠️⚠️ **§2.9's FIRST QUESTION IS RETIRED, NOT
  RE-MEASURED.** *"What made me money?"* was *gross margin by product*, and the ruling is
  *"we won't derive the profit so let's ignore margins for now — I'd rather just show total
  revenue."* **Three things forced it and only the first is a preference:** under **C8.6** the
  app cannot attribute a piece's cost to the bird it came from, so per-piece profit is **not
  derivable from anything the ledger stores**; `product_margin_daily` (`0009`) therefore
  returns **100 % margin** on a despiece line today; and the owner does not want the number
  anyway. **The measure that replaces it is quantity and GROSS revenue**, per variant and per
  family. ⚠️ **Revenue is gross of IVA by ruling** — `prices_include_tax` defaults true, so the
  shelf label already includes the tax and gross is the number the shopkeeper reconciles
  against the till; net stays available beside it. ⚠️ **A cashier may see revenue** — ruled
  explicitly rather than inherited, because they already could: `product_velocity_daily`
  carries no cost and is readable by `staff`, which was **measured against the seed**, not
  assumed. §2.7's capability table now says so in a row of its own. ⚠️ **No schema is applied
  by this revision**; plan task `4.6c` was re-scoped and split three ways (`0031`–`0033`) the
  same day, before a line of it was written. ⚠️ **Two older sentences now point at a question
  that no longer exists and are NOT rewritten**: §2.5's reason for a per-line net cites
  margin-by-product — the requirement stands, the example does not — and §3 step 2's gate text
  describes a step that **closed in August**, so it is left as the record of what was actually
  done. **§2.9's waste question is kept and carries a new warning**: its cost half is broken
  under C8.6 in exactly the way the margin question was, and **nobody had written that down
  until 2026-09-13**.
- **Revised:** 2026-09-17 — **§2.8 and §2.11 amended, on the decision maker's instruction**,
  after the **aesthetic round** he called for on 2026-09-15 (plan task *área 13*). The client
  had reached `5b-i` with **no palette, no motion rule and no colour anywhere in twenty-nine
  source files** — §2.11 had settled navigation, server state, money and strings and had never
  settled what the app LOOKS like, and nothing in this document had either. ⚠️⚠️ **§2.8's Home
  row is the one that CHANGES rather than gains**: it said *"No nav panel here — redundant"*
  and Inicio now carries the three work modules as large cards plus rows to Productos and
  Proveedores. **The sentence's intent survives and is restated** — state before doors, the
  day's takings and the 48-hour expiries stay above the modules — but the prohibition does not,
  and it is amended rather than reinterpreted. ⚠️ **§2.11 gains two rows, palette and motion**,
  and the motion row is a performance constraint before it is a taste one: two of the pilot's
  four phones are low-end Android. ⚠️ **No schema, and no app code by this revision** — the
  palette is plan task `5b.6`, which is where `R11` enforces it.
- **Revised:** 2026-09-13 (third entry this date) — **§2.7 and §8 amended, on the
  decision maker's instruction**, because **one sentence of the second entry's own
  amendment went stale within hours of being written.** §2.7 said register #9's eight
  rulings *"freeze when `0027` merges"*. Plan task `4.6a` was then sized `L` and **split
  three ways** — `4.6a-i` / `4.6a-ii` / `4.6a-iii` over **`0027`–`0029`** — so each
  ruling freezes when **its own** migration merges, and `D6`/`D7`/`D8` stay revisable for
  two migrations longer than `D1`–`D5`. ⚠️ **The claim was right and the number was one of
  three**, which is the kind of error that reads as correct forever: nothing in the
  sentence looks wrong unless you know how many files the task became. **It was named in
  `docs/PLAN.md` rather than edited here**, because this document is amended by decision
  and a sizing session is not one; the decision maker then instructed the amendment.
  ⚠️ **No schema is applied by this revision**, and the eight rulings are unchanged — only
  where each of them becomes append-only. The three-file guard over it
  (`4.6a-split-coverage.sh`) was retired by the owner 2026-09-29, with `4.6a` closed.
- **Revised:** 2026-09-13 (second entry this date) — **§2.7 and decision register
  #9 amended, on the decision maker's instruction**, to carry **C11.5 / C11.6**: the
  joiner enters a **workspace code**, **requests** access, and is **approved**, and an
  owner's invite counts as *a request that arrives pre-approved*. **Both paths, one
  table.** This closes the last of the four plan-vs-ADR disagreements the UI/UX
  grill-me of 2026-09-07 opened, and it is the one that had been **blocking plan task
  `4.6a`** — a migration, so a session obeying *"the ADR wins"* literally would have
  written the inverse flow and merged it automatically. Eight sub-decisions were put to
  the decision maker as yes/no rulings and all eight were taken; they are recorded in
  §2.7 below and in `docs/PLAN.md`. ⚠️ **No schema is applied by this revision** —
  `create_invite` and `redeem_invite` were assigned to `0005` and never written, so
  §2.7 has always described functions that do not exist. `4.6a` builds them — ⚠️ **as
  `4.6a-i`–`4.6a-iii` over `0027`–`0029`** since the third revision of this date.
- **Revised:** 2026-08-22 — §2.7 and §2.10 amended, on the decision maker's
  instruction, to close a disagreement between this document and the applied
  schema that plan task 3.1 found. The ADR named a policy `tenant_isolation`;
  no policy in the database is called that, and forty are named `<table>_<verb>`.
  The convention wins and the ADR is the file that moved — the alternative was a
  `drop policy` / `create policy` migration touching every RLS object in the repo
  to buy a word. No schema change. The §2.7 example is also corrected to carry
  `for select` and `to authenticated`, which the applied policies do and the
  example did not.
- **Revised:** 2026-08-26 — §2.5 amended, on the decision maker's instruction, to
  close an ambiguity that plan task 3.5 found and could not settle for itself.
  Rule 2 said the gross unit price is authoritative when `prices_include_tax`,
  which is a property of the WORKSPACE, so read literally it governed deliveries
  as well as sales — while the sentence above it says supplier invoices break tax
  out, and the seed had accordingly been computing purchase lines net-first since
  1.6a. **The decision maker took the third of three readings: direction follows
  the document, and tax stays the residual on both.** Rule 4 therefore keeps its
  universal form and rule 2 gains a scope. No schema change and no seed change —
  all 1 048 seeded delivery lines already satisfy it, because on a net-first line
  the residual and `round(net × rate)` are provably the same number (§2.5, and
  `07_money_and_units.sql` F17).
- **Revised:** 2026-09-03 — §2.6's `record_sale` row gains its FIFTH ARGUMENT,
  `recorded_offline`, written while implementing it as `0016` (plan task 4b-i).
  ⚠️ **This closes an under-specification, not a contradiction**: `sale.recorded_
  offline` is `not null` and this section is the only thing that writes it, the
  offline paragraph below already requires the flag to reach the function, and it
  is what 4c's dormant enforcement path will read to skip a check. The server
  cannot infer it — the same paragraph says an ONLINE call may pass an
  `occurred_at` and have it overridden, so "the client sent a time" means nothing.
  The parameter defaults to false, so the four-argument call this row used to show
  still works verbatim. No schema change: the column has existed since `0003`.

- **Revised:** 2026-09-03 — §2.6's availability paragraph gains the two columns it
  resolves through and the SQLSTATE it raises, written while implementing it as
  `0017` (plan task 4c-i). ⚠️ **`TD002` IS A CLIENT CONTRACT AND IT IS CHEAP TO
  CHANGE ONLY UNTIL A TILL BRANCHES ON IT** — recorded here for the same reason
  `TD001` was. The paragraph already said "built, dormant" and "v1 ships with no
  toggle and open mode always on"; what it did not say is *which* switch, and the
  schema has carried two of them since `0001` and `0002`
  (`workspace_setting.enforce_stock_default`, `product_variant.enforce_stock`).
  **No behaviour change and no schema change**: both resolve to open, so `0017` is
  invisible to every caller — proved over the seed in
  `supabase/checks/0017_enforcement_is_dormant.sql`.
- **Revised:** 2026-09-03 — §2.6 amended, on the decision maker's instruction, to
  close a disagreement THIS DOCUMENT HAD WITH ITSELF, found while splitting build
  step 4 in `docs/PLAN.md` and before any of that step was written. §2.6 counts
  `adjust_stock_delta` among the ten functions of the write surface, which reads as a
  step-4 deliverable; §3 step 4.5 names it, by name, as one of the failure path's.
  **The build-order section wins a build-order question** — it ships in 4.5 — and
  §2.6 is the file that moved, because §2.6 is where the counting happens and a
  reader of its table would otherwise count ten functions in step 4 and find nine.
  No schema change, no renumbering: nothing here has been written yet.
- **Revised:** 2026-09-04 — §2.6 and §2.7 amended, on the decision maker's
  instruction, to settle **what the 15-minute void window measures from on an
  OFFLINE write**, asked while sizing `void_transaction` as `0021` (plan task
  4e-ii) and before any of it was written. §2.6 said the window reads
  `occurred_at`, full stop. On a queued offline sale `occurred_at` is the client's
  time, clamped to `[now() − 72h, now()]`, so **a sale rung up at 09:00 with no
  signal and flushed at 14:00 arrives five hours past its own window** — the
  cashier's fifteen minutes expire before the server ever hears about it, and
  fixing their own slip needs a manager. ⚠️ **The decision maker reports the pilot
  store is offline A LOT**, which turns that from an edge case into the normal
  path and reinstates exactly the friction §2.7 spends a paragraph refusing:
  *"friction here converts into staff quietly not recording things."*
  **The window therefore reads `recorded_at` when `recorded_offline`, and
  `occurred_at` otherwise.** ⚠️ **This changes NOTHING for an online write** —
  §2.6 already overrides `occurred_at` with `now()` there, so the two columns are
  set in the same statement and carry the same instant. **No schema change**: both
  columns have existed since `0003`. ⚠️ **Daily totals are NOT touched and still
  read `occurred_at`** — the amendment splits one sentence that had bound them
  together, and a sale must count on the day it was made whatever the clock did.
  The 15-minute window remains listed **Reversible** in §4.
- **Revised:** 2026-09-05 — §2.6's *Rejected writes* amended **TWICE**, on the
  decision maker's instruction, while build step 4.5b was being sized.
  **(1) THE DOWNGRADE LINK IS REVERSED.** Step 3 said the `failed_write` row stores
  `adjustment_movement_id`, singular. **A downgrade is not singular and cannot be
  made so**: `adjust_stock_delta` takes one `variant_id`, a rejected sale has lines,
  and one line spanning two lots writes two movements by itself. Since this
  document's own next sentence says the link *"is not optional… without it the
  downgrade and any later replay would each remove the same units"*, the link has to
  be COMPLETE rather than representative — a row naming only the first movement is
  one `replay_failed_write` will silently under-compensate. **`stock_movement`
  therefore carries `failed_write_id`**, a real foreign key, and the group is the
  dead letter itself. An `adjustment_group_id` on both tables was weighed and
  refused: it is two columns instead of one, and only the FK can make *"not
  optional"* a CONSTRAINT —
  `check ((adjustment_reason is not distinct from 'failed_write_downgrade') =
  (failed_write_id is not null))`. ⚠️ **Schema change, applied in `0024`**, and
  `0004:320`'s comment asserting the other direction is now wrong and cannot be
  edited (append-only); the column comment says so.
  **(2) ONLY `sale` AND `waste` ARE DOWNGRADED.** This section described the failure
  path entirely through the rejected sale and never said what the other three kinds
  do. They are not the same case. A rejected sale or write-off leaves stock GONE and
  **nobody will re-enter it**, so the downgrade is the only thing that will ever fix
  the ledger. A rejected purchase leaves stock **PRESENT**, with a manager holding
  the delivery note (§2.7 — receiving is not a staff capability) who will re-enter it
  through Comprar: an auto-upgrade would open a **zero-cost lot** and then **double
  the shelf**. A rejected transfer spans two stores, has no document (§2.4), and its
  idempotency already rests on an advisory lock rather than a key. The rule is
  therefore one sentence — **downgrade the kinds where the stock is gone and nobody
  will re-enter it** — and both other kinds still dead-letter in full. ⚠️ **No schema
  change; a function body, so §4's "Reversible" deadline applies unchanged.**
- **Revised:** 2026-09-04 — §2.6's replay caveat CLOSED, on the decision maker's
  instruction, in the same session that opened it. **A replayed write is exempt from
  the offline basis**: its void window is measured from `occurred_at`, so a replayed
  sale never carries a fresh staff self-service window. ⚠️ **Decided on the principle
  the decision maker gave — "whatever implies less responsibility to the owner or
  personnel, if it can be addressed purely on our side"** — and the exemption is the
  side of it that adds no step for anybody: the only person realistically standing
  over a freshly replayed sale is the manager or owner who just replayed it, and they
  are unfenced anyway. The alternative would let a cashier reverse a reconciliation
  unreviewed and move a historical daily total. **No schema change here, but step 4.5
  OWES A MARKER** — nothing distinguishes a replayed document today, so
  `void_transaction` cannot enforce this yet and does not pretend to.
- **Revised:** 2026-09-25 — **§2.7's capability matrix and its cost paragraph, on the
  decision maker's instruction**, and it is the first ruling ever to reverse a row of
  that matrix: *"Empleada should be able to see the both the purchase records and the
  prices."* ⚠️ **`See cost and margin` split in two.** The cost of a DELIVERY is now
  member-level at a member's own locations (`0040` drops the role gate from
  `purchase_select` and `purchase_line_select`, keeping `my_locations()`); the cost of
  stock (`stock_batch`, `stock_movement`), the cost of waste (`waste_line`) and margin
  reporting (`product_margin_daily`) are unchanged and still manager-and-above.
  ⚠️⚠️ **The original paragraph is kept and is still correct** — it argues about the
  cost of adding the separation later, not about removing one — and **the one-way
  door was named to him before the migration was written**: the policies can be
  re-narrowed, what somebody has already read cannot be unread.
- **Revised:** 2026-09-25 — **§2.8's Comprar row, on the decision maker's instruction.** The
  phrase *optional expiry* is marked **LATENT** rather than struck: *"We'll leave the expiry input
  latent until we have some feedback from the pilot."* ⚠️ **It is an annotation and not a
  withdrawal**, and the distinction is his: the 2026-09-21 ruling (*"we will not capture expiry
  date for now"*) stopped the CONTROL being built, and this one keeps the intention alive without
  a date on it. ⚠️⚠️ **The cell had lagged that ruling for four days** — the Home row above was
  struck for the same ruling's sibling on 2026-09-22 and this one was missed — **which is why the
  annotation is long: a reader who builds the date box has followed this document correctly, and
  that is the failure mode the amendment exists to close.**
- **Revised:** 2026-09-24 — **§2.8's *Unit-aware input* row and §2.11's `QtyInput`
  primitive, on the decision maker's instruction, and it is a REVERSAL.** *"Amend it to
  say both, this should be easily switchable and configurable. The step for the stepper
  and essentially any product qty can be set by keypad. If a user wants to sell 15
  manojos of cilantro, he shouldn't have to click the stepper 14 times."* Both sections
  said the quantity control was a **switch** — stepper for counts, keypad for weight,
  *"never the same control for both"*. **It is not a switch: every product carries both,
  one tap apart.** ⚠️⚠️ **THE AMENDMENT WAS RAISED BY A PLAN SIZING RATHER THAN BY A
  SCREEN**, and that is why it is here before any of Vender was drawn: C3.8 and the
  decision maker's own specification of 2026-09-23 had contradicted this sentence for
  weeks, in a document the plan is required to lose arguments to, and nothing had looked.
  ⚠️⚠️ **AND HIS EXAMPLE REVERSED THE RECOMMENDATION'S OWN SAFE HALF.** The brief put to
  him said *nothing is lost — a discrete unit gets no keypad, because there is no 288th
  of a `pza`*. **A keypad is not about precision, it is about magnitude**: fifteen
  manojos of cilantro is fifteen taps, and the tap budget §2.8 exists to protect is spent
  on the product shape the brief had reasoned its way past. ⚠️ **No code was written
  against the wrong sentence** — `5f-ii` was gated on this amendment and `5f-i`'s
  arithmetic never depended on it, which is the seam the split was drawn for.
- **Revised:** 2026-09-20 — §2.6's outbox sentence corrected from step `5a` to step
  **`5c`**. ⚠️ **NOT A NEW DECISION, AND DELIBERATELY NOT TREATED AS ONE.** The ruling
  is the decision maker's of 2026-09-13, recorded in the entry directly below this one;
  §3 was rewritten that day and §2.6's one-line restatement of the same claim was
  missed. ⚠️⚠️ **It mattered more than a typo because of `CLAUDE.md`'s own rule** —
  *"if anything disagrees with the ADR, the ADR wins"* — so for seven days this
  document told a cleared session to build the outbox inside a step that closed on
  2026-09-12, and the plan, which was right, would have read as the bug. Found while
  sizing `5c` on 2026-09-20. **No schema change, no deliverable moved, and nothing
  already shipped becomes non-conforming.** ⚠️ It is the ninth stale copy of one claim
  recorded in this repository and the first inside this file, which is the one every
  other file defers to.
- **Revised:** 2026-09-13 — §3's build-order step `5a` and §2.10's closing paragraph
  amended, on the decision maker's instruction (*"do the second pass after 5b"*,
  2026-09-13, and the amendment itself instructed the same day). This closes the **fourth**
  and last of the plan-vs-ADR disagreements found while sizing `5a` on 2026-09-07.
  §3 listed `src/api/`, the `src/ui/` primitives and the `expo-sqlite` outbox as step
  `5a` deliverables; `docs/PLAN.md` had spread the first two across `5d`–`5h` and the
  outbox into `5c`, **and neither file had recorded a decision to do that.**
  ⚠️ **THE RULING IS NOT "THE PLAN WON."** §3's reason for naming them — *"step 6's
  four screens are supposed to arrive to a pattern"* — is accepted in full. What the
  owner rejected is discharging it by building ten primitives against screens nobody
  has drawn. The obligation moves to **`5b.5`**, a new interstitial step in the shape
  of `4.5`/`4.6`, which writes the conventions once `5b` has produced a real pattern
  and **still lands before step 6**, which is all §2.10 ever asked for.
  ⚠️ Two items were struck rather than moved: *"session persistence on a shared till
  device"* and *"how the client resolves its `location_id`"* rest on a shared till,
  and **C1.5/C1.1 established the pilot has none — the staff use personal phones.**
  A deliverable whose premise is false is not deferred; it is withdrawn.
  ⚠️ `docs/PLAN.md` and `docs/CONVENTIONS.md` both assert `5b.5` exists, and
  `docs/checks/conventions-gate.sh` fails if the page and the plan's `5b.5` row stop
  agreeing. **A deferral is the most perishable claim in this repository** — it has
  six recorded stale copies to prove it — so this one is guarded rather than trusted.

- **Revised:** 2026-09-07 — §2.10 and §2.11 amended, on the decision maker's
  instruction, to close a disagreement between this document and `docs/PLAN.md` found
  while sizing build step `5a` and **before a line of app code was written**. §2.11's
  stack table said client tests are *"Skipped, except `packages/money`"*; the plan's
  definition of done for `5a` requires `.github/workflows/app.yml` to run **typecheck
  and unit tests** over the app workspace, and the section that wrote that requirement
  never cited §2.11. ⚠️ **The plan noticed the real problem and this document is the
  file that moved.** §2.10's prose already said *"**broad** client-side testing is
  skipped"* and gave the reason — *"a suite over a thin UI is a poor use of a small
  team's attention when correctness sits one layer below it"* — which is an argument
  against breadth, not against arithmetic. §2.11's one-word summary of that prose lost
  the qualifier, and a table row that contradicts the paragraph it cites is the kind of
  drift §9 exists to catch. **The exception is now stated as a rule with a boundary
  rather than as a single named package**: a unit test is allowed where it asserts a
  value a customer sees or the ledger stores, and is still refused over rendering,
  navigation and layout. ⚠️ **`packages/money` remains not negotiable** and is untouched.
  **No schema change, no test deleted, and nothing already shipped becomes
  non-conforming** — there is no client code yet, which is exactly why it was cheap to
  settle today. The alternative was an `app.yml` whose green meant only *"it compiled"*,
  on the one workspace where §9's *"a file is not evidence"* had never yet applied.
- **Revised:** 2026-08-14 — open-questions review. All thirteen §8 open questions
  answered and moved to settled. Region taken without measurement; provider pricing
  clarified by the decision maker, which removed `price_list.provider_id` rather than
  adding to it.

---

## 1. Context / Problem

The Power Platform alpha existed to validate a data model. It did not.

One of seven modules shipped. Review of that module found it writing `StockBatch`
rows with a blank `QuantityRemaining`, no `ReceivedDateTime` and no `ExpiryDate`;
never populating `Purchase.TotalAmount`; and depending on a `ProviderProductPrice`
table that was never created. Four accepted ADRs described schema with no deployed
counterpart:

| ADR | Claimed | Reality |
|-----|---------|---------|
| ADR-034 | `ProviderProductPrice` table, "Go-Live Ready: Yes" | Not in the solution |
| ADR-023 | Alternate keys on six tables | Zero `EntityKey` definitions |
| ADR-002 | `Role` choice on `WorkspaceMember` | Column absent |
| ADR-011 | `QtyReceived = QtyRemaining = line qty` | Violated on every write |

That gap — decisions recorded as fact and never reconciled against reality — is the
failure this ADR is structured to prevent.

### Decisive facts

| Fact | Consequence |
|------|-------------|
| No operator is using the app today | No migration, no cutover, no compatibility burden |
| All existing Dataverse data is disposable | Seed data regenerated by script, not ETL |
| Target users are Mexico-based small retailers | LFPDPPP not GDPR; IVA is real; CFDI out of scope |
| Selling is dominant, buying is episodic | Tap budget spent on the sell path first |
| Inventory control is irregular in practice | Stock is recorded, not enforced; opening balances need an entry path |

---

## 2. Decision

Rebuild on **PostgreSQL (Supabase) + React Native (Expo)**. The Power Platform
alpha is cancelled — not paused — with nothing carried forward but domain
understanding.

### 2.1 Principles

1. **The database is the application.** Allocation, enforcement, idempotency, tax
   and unit conversion live in Postgres. The client is a thin window. Correctness
   is testable without a UI.
2. **Movements are the truth; balances are projections.** Nothing is updated in
   place. Every quantity change is an append-only row. Any balance can be rebuilt
   from the log and verified against it.
3. **Record everything; block almost nothing.** A system that refuses a real sale
   gets abandoned. Guardrails warn, they do not stop.
4. **Taps are the scarce resource.** Every interaction on the sell path is paid
   hundreds of times a week.
5. **Isolation is enforced by the database, never the client.** App-level filtering
   is UX. RLS is the wall, with no exceptions.
6. **Correctness that cannot be observed does not exist.** Invariants get automated
   tests and a nightly production check, or they are assumptions.

### 2.2 Platform

| Choice | Value | Note |
|--------|-------|------|
| Database | Supabase Cloud, Pro tier | PITR required before real data |
| Region | **`us-west-2` (Oregon) — AMENDED 2026-10-12.** ~~`us-east-1`~~ | ⚠️ **The hosted project was created in `us-west-2`, and this row said `us-east-1` for two months.** Measured by `5R-d-i` on 2026-10-12 two ways: the database host resolves into AWS's published `us-west-2` range, and the session pooler is `aws-0-us-west-2`. **The owner ruled to keep it** (2026-10-12): moving means a new project, the data copied, every person signing in again and Google's redirect settings redone, and the argument below holds for either coast. **Settled 2026-08-14 without measurement.** Mexican ISP traffic overwhelmingly transits Dallas and Miami eastward, so network proximity and map proximity diverge — `us-west-1` was the map answer. The cost of being wrong is tens of milliseconds on RPC round-trip, which §2.6 already absorbs by computing the customer-facing total on the device: region latency lands on the confirmation, never on the sale. That is what made this cheap enough to decide rather than test |
| Residency | Cross-border permitted under LFPDPPP | Disclosed in the *aviso de privacidad* |
| Client | React Native (Expo) | iOS first — the pilot store's device. Android follows |
| Client detail | See §2.11 | Router, data layer, state, components, release path |
| Schema changes | Reviewed migration files only | No change reaches production by hand. ⚠️ **And none breaks a build in the field** — ruled 2026-10-27 (`10.1`); see the last paragraph of this section |
| Server code outside Postgres | **One Edge Function, `apple-revoke` — ADDED 2026-10-13** (plan task `5R-k`, the decision maker's ruling of that day) | ⚠️⚠️ **The only code in this system that runs on a server and is not SQL, and it exists for one reason: Apple's revoke call is signed with a private key, and a key cannot ship inside an app.** When a person who signed in with Apple deletes their account, the phone asks Apple's sheet for a fresh code and hands it to the function, which trades it and revokes, then the app calls `delete_my_account` as before. **It stores nothing and holds no database credential**: it asks the auth server who the caller is, with the caller's own token. A deletion never waits on it: unreachable, unconfigured or refused, the account is still deleted. ⚠️ **It is a second deploy surface.** `supabase db push` does not carry it; `supabase functions deploy apple-revoke` does, and `docs/checks/5R-k-function-deployed.sh` reads the hosted project for the build and for whether the three secrets are set. Its evidence under §9 is `db.yml`'s job that serves it in the real edge runtime against a stand-in for Apple. **A second function needs a ruling**, as a second `security definer` view does (§2.7). To undo this one: delete the function and the key; no data is held anywhere. ⚠️ **AMENDED 2026-10-27 (`10.1`): push is not a reason for a second one** — the decision maker ruled that a push is sent from Postgres (*Outbound messages*, below). ⚠️ **And this function holds the owner's apps, each by its client id** — until its build 2 one app (`APPLE_CLIENT_ID`, defaulting to `mx.wera.app`); a second app that offers Sign in with Apple is learned by this function — a `BUILD` bump and its deploy — rather than a second function being written. ⚠️ **AMENDED 2026-10-31 (`10.4b-iii-c`, build 2): Wera and Wera Cocina.** Apple issues a code to the app whose sheet asked and refuses a trade naming another, so the body's `client_id` says which: `mx.wera.app` or `mx.wera.cocina`, a body without it is Wera's (every Wera build sends the code alone), and any other id is refused before anything reaches Apple — the function signs with the owner's key for his apps and nobody else's. The one key covers both because Cocina is grouped under Wera's App ID in Apple's portal (the decision maker, 2026-10-30), which only a real deletion from an iPhone proves. ⚠️ **AMENDED 2026-11-04 (`10.5-iii-b`, build 3): and Itacate**, `mx.wera.vecino`, for its *Eliminar mi cuenta* — learned the same way, no second function; the one key covers it once the decision maker groups Itacate under Wera's App ID too, which, as for Cocina, only a real deletion from an iPhone build proves, and Itacate has none yet. ⚠️ **AMENDED 2026-11-11 (`10.5b-iv-c`): in Wera Cocina and Itacate the database is asked first.** Apple is told while the login still exists — the function asks the auth server who is calling — so it was told before `delete_my_account`, and a deletion the database then refused (`TD014`, `0079`: a plate still to hand over at a business that goes) had already taken the person off Apple's list. Those two apps now read, before the sheet opens, whether such a plate exists (`reservation_state`'s `apartado` as four filters on `reservation`, under the owner's own walls); one does, and the person is told why with no sheet. A read that fails says nothing, and the database still answers last. Wera's order is unchanged: its shops hold no reservations until `10.6b`, whose session asks the same read of Wera |
| Outbound messages | **Postgres posts to the owner's Discord — ADDED 2026-10-22** (plan task `5P-f`, `0070`, his request and his choice of channel that day) | `servicio.avisar_a_wera(text)` queues one message through **`pg_net`**, which sends it **after the commit** — a rolled-back write sends nothing and a slow Discord holds no lock. Two triggers call it: a new row in `auth.users` and in `public.workspace`. **The message names nobody** (how the account was made, and a count): the *aviso* lists who receives a person's data, and Discord is not on it, so a name in a message is an aviso change first. **The webhook is a secret held only in the hosted project's Vault** (`discord_avisos_webhook`, set by `docs/runbooks/set-discord-webhook.sh`) — with none, nothing is sent, which is what CI and every local database are. Every function swallows its own error into a warning: **a lost alert is a missed message; a lost signup is a lost customer.** Evidence under §9: `supabase/tests/0070_wera_avisa_en_discord.sql`, and every contract check that signs up through the real auth server, which fires the trigger as `supabase_auth_admin`. To undo: drop the two triggers; the webhook can be deleted in Discord at any time. ⚠️ **AMENDED 2026-10-27 (`10.1`) — A PUSH TO A PHONE GOES THE SAME WAY**, on the decision maker's ruling of that day: Postgres posts to Expo's push service through `pg_net`, after the commit, and **no Edge Function sends it**. It is built by the first row that sends one; Cocina and Itacate carry `expo-notifications` from their first builds (`10.2`), and Wera waits for its native update (`10.8`). Three bounds for that row: **a push token identifies a device, and the message passes through Expo and then Apple or Google**, so each app's section of the aviso (`10.4`, `10.5`) names them before its first push; a token secret, if Expo's push security is switched on, lives in the Vault as the webhook does; and **`pg_net` sends without reading the answer**, so retiring a token Expo reports dead is that row's to design. ✅ **Built by `0092` (plan `10.5b-v-ii`, 2026-11-21)** — a fonda's reservations to her kitchen's phones; the token retired at *Cerrar sesión*, when another login takes the phone, or when Expo's ticket or receipt — read back each minute by `pg_cron` from `net._http_response` — says `DeviceNotRegistered`; Expo's access token in the Vault as `expo_push_access_token`, carried whenever present (the revision of 2026-11-21, above). ✅ **And campaigns, by `0093` (plan `10.5c-ii`, 2026-11-21)** — the same way, on a schedule: `pg_cron` each minute sends what is due inside the hours, under every limit, only to a person whose latest answer is yes; Expo's answers read back by the same job (the second revision of 2026-11-21, above). ✅ **And `0094` (plan `10.9h-i`, 2026-11-21)** — the services' messages: each moment a kind with its timing as data, queued by the moment that makes it and sent by `pg_cron` each minute once its class allows (the first revision of 2026-11-21, above). ⚠️ **These two lines will mislabel the new users**: a buyer's sign-up posts *Nueva cuenta en Wera*, and a fonda's account *Nueva tienda en Wera*. The rows that first create them (`10.4`, `10.5`) change the wording — still naming nobody. ✅ **`0072` (`10.4a`): a kitchen's account posts *🍲 Nueva cocina en Wera Cocina. Ya son N cocinas.*, and each kind is counted apart**; ✅ **`0076` (`10.5-i-a`): the account line names no app** — *👤 Nueva cuenta (con Google). Ya son N cuentas.* — one login opens all three, and the database cannot tell which made it |
| Address search | **Google — Places API (New) and Geocoding — called from Wera Cocina's phones, AMENDED 2026-11-03** (plan task `10.4g-i`, the decision maker's ruling that day); **LocationIQ from 2026-10-31** (plan task `10.4c`) until then | Her map's search box and the search that opens it near her kitchen ask **LocationIQ's autocomplete** (OpenStreetMap's data, Unwired Labs (India) Pvt Ltd, a processor by its published DPA — so a *remisión* under the LFPDPPP) straight from the phone, with **an API token made to ship inside an app** (`EXPO_PUBLIC_LOCATIONIQ_TOKEN`, the app's EAS variable, on the update runbook's list). No server holds it — **a second Edge Function needs a ruling**, and nothing here needs one: a stolen token can only spend the free plan's 5,000 a day, after which the box says it cannot search and she taps her kitchen on the map. ⚠️⚠️ **An answer only moves the map; what is stored is what she typed and her pin — never a provider's point or text**: Apple's licence and Google's terms forbid keeping theirs, LocationIQ's allow it and it is still not kept, so the rule holds if the provider changes (`cocina/test/buscar.test.ts` reads the map for it). Her pin was where she tapped until `10.4e`; ⚠️ **AMENDED 2026-11-02 (plan `10.4e`, the decision maker's ruling that night, as Uber does it): the pin is fixed in the middle of the map and she moves the map under it; what is stored is the middle, and only once her own hand has moved the map after a flight to an answer** — a drag, a pinch, a double tap or her tap, which brings the point she tapped to the middle (`cocina/src/lib/mapa.ts`'s `alLlegar`, pinned by `cocina/test/mapa.test.ts`; an iPhone's map never flags a gesture, so a middle that moved while no move of the app's was under way counts as hers). *¿Es aquí?* asks the phone's own geocoder (`addressForCoordinate`) and keeps nothing. **Measured before it was built** (status log, 2026-10-31): in Mexico City LocationIQ finds streets and almost never house numbers, and needs the colonia — the reason the box adds hers. Its free plan requires a visible *Search by LocationIQ.com* link, drawn under the box with OpenStreetMap's credit. ⚠️ **From Wera Cocina's release build (`10.4d`, ruled 2026-11-01, built 2026-11-02) the phone's own geocoder answers the search that opens the map and the keyboard's search key, first; LocationIQ keeps the suggestions, and answers when the phone finds nothing** — Google's geocoder on Android, Apple's on an iPhone, through Wera Cocina's own module (`cocina/modules/geocodificador`, §2.11's amendment of 2026-11-02), which needs no permission. **Measured first** (status log, 2026-11-02; the same twenty addresses as `10.4c`, asked as the app asks): on her block Google 13 of 20 (11 of the 12 credible), Apple 10 (9 of 12), LocationIQ's first suggestion 6 (5). Its answers only move the map, as LocationIQ's. ⚠️ **From `10.4e` (the same ruling) the phone is also asked as she types, once she has typed the number, and its doors top the list, LocationIQ's streets below** — measured first (status log, 2026-11-02; the twenty addresses typed as she types them): with the number, the phone's first answer was a door 18 times in 20 and on her block 12 (Google) and 11 (Apple), LocationIQ's list 6 and never on a door; before the number the phone did no better, so it is not asked then, which also spares Apple's geocoder, rate-limited per app. On Android that sends what she types to Google and on an iPhone to Apple — a *transferencia* (each a controller by its own terms), which the aviso's section 6 states with its clause (LFPDPPP art. 36, fracción VII). To undo: drop the box (one component) and the token from EAS and the runbook; the aviso's section 3 and 6 name it, so they change first. The phone's search: `@/lib/telefono` stops asking the module, over the air; the module itself leaves only with a build. `10.4e`'s door in the list and the pin in the middle: both over the air, `usePuertas` and `@/ui/MapaPunto`. ⚠️ **AMENDED 2026-11-02 (plan `10.4f`, the decision maker's ruling that night): the search covers Mexico City and the State of Mexico** — a box on INEGI's extremes of the state, `ZONA_DE_BUSQUEDA`, which takes in the edges of the states around; until then the Valle de México alone — **and the box's question carries her city as well as her colonia**: measured first, across a state a street and number with no colonia name a dozen towns (on eleven municipal seats, the Android list within 300 m for 1 without the city, 7 with it), and Mexico City's twenty lost nothing. The other states come as an update, his word. ⚠️⚠️ **AMENDED 2026-11-03 (plan `10.4g-i`, the decision maker's ruling that day: Wera Cocina on Google on both phones): Google answers the whole search, on Android and on an iPhone, and LocationIQ and the phones' own geocoders are out of it.** Google's map on both phones — its terms let its search be shown only with its own map (3.2.3(e)), and Apple's answers may be shown only on Apple's; Places API (New) Autocomplete as she types — in the map's box, and in *Busca tu dirección* above the address form's five boxes (his answer the same day: under the street box, the form's first, Google would not know her colonia yet; the form brings that box to its top so the list shows above the keyboard) — **one session per search, ended by Place Details Essentials**, so at most its first 12 requests are billed; a pick in the form fills her five boxes (on the map a pick only moves the map) — Google lets the address an end user picks be hers (*Autocomplete for end user addresses*, its Places policies, read 2026-11-03), never the list — and every box stays hers to change; Geocoding for the map's opening and the keyboard's search key; and the card over the map names **her** address and **warns only when Google names another street under her pin** (`cocina/src/lib/google.ts`'s `otraCalle`). Google's point still only moves the map, and what Google names is shown, never kept. **The keys are each phone's own and locked to the app** (`GOOGLE_MAPS_ANDROID_API_KEY`, `GOOGLE_MAPS_IOS_API_KEY`: the organization's EAS variables, read through the config's `extra`, out of the runtime, on the update runbook's list) — Google says such a lock can be copied, so what bounds a copied key is the project's daily limits and budget alert. **No server holds them: still no second Edge Function.** **Measured first** (status log, 2026-11-03; the same twenty addresses at the four moments of her typing): with her number, colonia and alcaldía Google's first suggestion was on her block for 12 (11 of the 12 credible), Apple's own search for 8; the opening 13 (11 of 12), the iPhone's geocoder 11; at her own door Google named her street for 14 (11 of 12). What Google receives is a *transferencia* (the aviso's sections 3 and 6, emailed to every account before it applies), and the terms page carries the notice Google's terms ask (3.2.2(a)(i)). The native geocoder (`cocina/modules/geocodificador`) stays in the build, asked by nothing, and leaves with a build that has another reason. To undo: an earlier provider's code over the air reaches only builds with Google's map on an iPhone, where its answers may not be shown — so a new build. ⚠️⚠️ **AMENDED 2026-11-03, evening (plan `10.4h`, the decision maker's ruling that evening: address first — *"The pin is only indicative"*): her own point is optional.** She registers with her address on a screen of its own; every map that draws her kitchen asks Google where her address is — the point of the suggestion she picked while her boxes still read as it filled them, else her four parts to Geocoding — **live, each phone for its own person, and keeps nothing** (Geocoding's caching rule, Service Specific Terms §6.3.2; Places §14.3; terms last modified 2026-10-28). **A pin is stored only when she sets her own point** — the map above, renamed *Ajusta el punto*, opened only by a tap on the small map or *Ajustar punto*, the middle hers only once her own hand moved it — and **a new street or number clears it** (`clear_store_pin`, `0075`), so the map follows the new address; her line of directions is saved without a pin (`set_store_directions`, `0075`), both the owner's alone, as `set_store_pin` is. No pin nudged off Google's point is ever kept — content made from Google's (ToS §3.2.3(c)). What the server needs a point for — slice 2's *what is near me* — uses her own point or, without one, her postal code's centre from open data (`10.5-i`; the decisions block). To undo: the pin made required again is an update, and the kitchens that registered without one meanwhile would each be asked for it. ✅ **AMENDED 2026-11-04, night (the decision maker's ruling; plan `10.5-i-b`): Google's point for her address IS kept — as a 30-day copy** (Service Specific Terms §14.3 for Places, §6.3.1 for Geocoding), with Google's ID for her place kept for good (§3; ⚠️ as built, kept beside its point and cleared with it — the end of this row): written when she registers or changes her address, refreshed by Wera Cocina when it opens and the point is over 7 days old, cleared every night by the database (`pg_cron`); her own pin, when she sets one, wins. ⚠️ **Drawn only**, on Google's map (§14.2, §6.2; ToS 3.2.3(e)) — never a filter, a sort or a count on the server (ToS 3.2.3(c)(iv), *point-in-polygon analysis*): *what is near me* uses her own point or, once the zone outgrows one answer, open data; for the pilot, no area at all (§2.7). ✅ **The database half is built by `0078` (plan `10.5-i-b-i`)**: `location.google_place_id`, `google_lat`, `google_lng`, `google_at`, written only by `set_google_point` (her kitchen's owner) — a trigger refuses every other write and clears them when her address changes — and cleared nightly by `forget_old_google_points()` under `pg_cron`. ✅ **The phone half by plan `10.5-i-b-ii`**: Wera Cocina writes it LAST — after her address, which clears it — when she registers or changes her address, from what the small map drew (her pick's point and its place's ID, or Geocoding's point for her boxes with none), never beside her own pin, and a failure never fails her save; her kitchen's screen draws the stored copy, so it no longer asks Google each time it runs, and asks again only when the copy is over 7 days old or missing — one Place Details call for the ID (`id` and `location`, Essentials; a lost ID falls back to Geocoding) or Geocoding for her address — keeping the answer in the same step that asked; *Ajustar punto* and *Cambiar dirección* open on it. ⚠️ The ID is kept only beside its point: `0078` clears both together, so after 29 days without the app the refresh asks Geocoding for her address. ✅ **AMENDED 2026-11-05 (plan `10.5-iv-a-i`, the list of the kitchens near her): Itacate's phones ask Google too** — Geocoding only, from the neighbour's phone for her alone, never kept: a kitchen the door sends with no point is placed by her address (Service Specific Terms §6.3.2), asked once while the app is open and held in memory; and the postal code she types when she gives no location is placed for the list to measure from. Each request names Itacate (`mx.wera.vecino`, its test builds' signature on Android), with the keys through the config's `extra` as Wera Cocina's — no server holds them, still no second Edge Function. The phone measures and orders by each kitchen's point, Google's copy included (§2.7: never a filter, a sort or a count on the server); the hard cut-offs wait for Google's written answer (the plan's decisions block). ⚠️ **Measured that night: the Android key's list of services lacks Places and Geocoding** (`API_KEY_SERVICE_BLOCKED`, for Wera Cocina too) — the owner's console step, in the handbook; the iPhone key answers both apps |

**Why native rather than a web app.** The pilot runs on one fixed counter with
measured, stable wifi, and v1 ships no scanner (§6) — so nothing about the *screens*
requires native. The queue does. Safari has no Background Sync API, which means a
PWA can flush the outbox only while its tab is foregrounded; on a till device that
sleeps between customers, that is the queue failing precisely when §2.6 needs it.
`expo-sqlite` on disk has neither constraint. The pilot store is iOS, so this is
decisive rather than theoretical — on an Android-only pilot the argument would not
have held, and a PWA would have been the cheaper answer (§7).

⚠️ **AMENDED 2026-12-26 (`16.3`, on the decision maker's rulings of 2026-12-25): the two business apps are
ALSO pages on a computer, and the phone stays native.** The paragraph above still decides the phone. On a computer:
a tab stops when there is no internet, because a queue that only sends while its tab is open must not promise more;
the same app installed by the browser keeps what was done and sends it when the internet returns. Its queue is
IndexedDB with `strict` durability (`src/lib/gaveta.ts`): measured 2026-12-25, a browser killed after a write lost
`localStorage` 8 times of 8 and IndexedDB none of 20. *Registrada* is said once the disk has it, and in a tab once the
database has. The files that open it with no internet are kept by a service worker built with the export
(`scripts/web/sw.js`); it never keeps an answer of the database. Wera Cocina's queue is one text, so one window holds it.
The database, its walls and its functions are the phones' own: nothing was added for the computer.

**A migration keeps every build in the field working** — ruled 2026-10-27 (plan `10.1`), as
one database begins to serve three apps. A phone can run one build for a long time: a store
install runs the bundle it shipped with until it has fetched an update with signal and been
opened again (§2.11), a phone that never updates runs it for good, and a phone offline for days
flushes its outbox with the calls it made then (§2.6). So a migration **adds** — a table, a
nullable or defaulted column, a function, an argument with a default — and **never drops or
renames what a build still in use calls or reads, nor makes a call that used to succeed fail.**
A signature changes by drop and re-create with the new argument defaulted, never by an overload
beside the old one, which PostgREST can find ambiguous: `0064`'s shape for `record_sale`,
`record_purchase` and `record_waste`. Something leaves only once no build in use calls it.
~~No check holds this rule yet.~~ ✅ **AMENDED 2026-10-28 (plan `10.3`) — THE RULE HAS A CHECK,
AND IT HOLDS EVERYTHING A SIGNED-IN PHONE CAN REACH RATHER THAN EACH APP'S CALLS — chosen here.**
This paragraph first named the check as *each app's calls at its oldest build in use, run against
the newest schema*. Measured that day, neither half can be read from the repository: the outbox
builds its argument names at run time (`p_` + the payload's own keys, `@/api/flush`), so no
reading of the source finds them, and which build each phone still runs is written down nowhere.
So **`docs/checks/field-rule.sh`** (its own job in `db.yml`) holds a superset that needs neither.
It builds the schema before a change from the base commit's migrations, reads everything a
signed-in phone could reach in it — each function with its argument names, types and defaults and
what it returns; each table and view with its columns, types and rights; the foreign keys an embed
follows, the keys an upsert names, the enum labels, the buckets (`docs/checks/lib/field-surface.sql`)
— applies the change's new migrations on top as `supabase db push` would, reads again, and goes red
when any of it is gone or changed (`docs/checks/lib/field-compare.py`, whose header lists every
rule). **Something leaves only when the migration that removes it says why**, on a line of its own:
`-- field-rule: breaks <kind> <key> — <why no build in use calls it>`. It also refuses an applied
migration edited and a new one numbered out of order — the append-only rule, unchecked until then.
Its falsifier breaks each rule with real DDL (32 fixtures). ⚠️ **Its bound: a call is still FOUND,
with the same names and types, and the right to make it is still held — not what the call DOES.**
A row policy, a CHECK, a trigger or a function body can still make an old call fail or answer
less; that half stays the session's, and today's app's stays the contract checks'. ⚠️ **It reads
CI's database**, whose grants the hosted project has matched only since `0071` (`_walls.sql` holds
that in the shop). **Read once against the oldest build EAS holds** (2026-10-10, through `0053`):
of everything a signed-in phone could reach then, what has left is sixteen rights no version of the
app ever used — inserting and deleting invitations and deleting members directly, which `0055`
closed on purpose.

### 2.3 Data model

Nineteen tables. Every business table carries `workspace_id`; every table on the
ledger additionally carries `location_id`.

**Tenancy**

`workspace` is the **tenant** — one business, one owner, one RLS boundary.
`location` is the **store**. In the first draft these were the same row; they are
separated because a second store for the same owner is expected within roughly six
months (confirmed 2026-08-14) and `location_id` on the ledger is a one-way door
(§4).

| Table | Columns of note | Constraints |
|-------|-----------------|-------------|
| `workspace` | `display_name`, `prices_include_tax`, `currency` (MXN), `is_active` | — |
| `location` | `workspace_id`, `name`, `is_active` | unique (workspace, lower(name)); unique (id, workspace) for composite FKs |
| `workspace_member` | `user_id` (a login's uuid — **no foreign key since `0053`**, see below), `role` (staff/manager/owner), `is_active`, **`display_name`**, **`left_at`** | unique (workspace, user); unique (id, workspace); `display_name` not blank when present |
| `member_location` | `workspace_id`, `member_id`, `location_id` | pk (member, location); **composite** FKs on (id, workspace) both sides |
| `workspace_setting` | `use_last_sell_price`, `void_window_minutes` (15), `enforce_stock_default` (false) | unique (workspace) |

Membership resolves on `auth.uid()`. The prior design matched on user display name
(`prov-V1-BUILD-LOG.md` D-06), which is neither unique nor immutable.

⚠️ **AMENDED 2026-10-27 (plan `10.1`) — A FONDA IS A WORKSPACE TOO**, on the decision maker's
ruling of that day. Wera Cocina's business is a `workspace` exactly as a shop is: its kitchen a
`location`, its people members in the same three roles, under the same two policy shapes and
fences (§2.7). **No new kind of tenant and no new principal**: this section and §2.7 apply to it
unchanged, and a person who runs a shop and a fonda holds two memberships, which §2.7 has
supported from day one. ~~⚠️ **What the ruling leaves open — a one-way door for plan `10.3`:
nothing in the schema tells a fonda's account from a shop's.** `giro_principal` (`0056`) is not
that: it is nullable, the owner changes it in Ajustes, and it picks a drawing. The question is
in the plan's ⛔ DECISIONS OWED.~~ ✅ **CLOSED 2026-10-29 (`0072`, plan `10.4a`), on the decision
maker's answer to the drawing's question 1: `workspace.kind`** — `tienda` or `cocina`, one per
account, set by `onboard_workspace` (its `p_kind` defaults to `tienda`, so every Wera build makes
a shop) and refused any change by a trigger. Wera reads only `tienda` accounts and Cocina only
`cocina` ones — ✅ Cocina's read keeps it from its first (`cocina/src/api/kitchen.ts`, plan `10.4b-iii-a`,
held by `docs/checks/10.4b-iii-a-cocina-contract.sh`: a shop's owner who signs in there reads no business). ⚠️ **Measured 2026-10-29 (`10.4b-i`): Wera's read of the business itself keeps this
(`10.4a`); the reads beneath it — stores, providers, members, settings — rely on the walls, which let a
login read every business it belongs to, so a login with a kitchen too sees the kitchen's rows in Wera.
Plan `10.4b-ii` scopes them to the shop open in it.** ✅ **Scoped 2026-10-29 (`10.4b-ii`): every Wera read of a business's rows starts at one helper in `app/src/api/calls.ts` that filters on the shop open in it, and its cache is keyed on that shop; `app/test/api-shop-scope.test.ts` and `docs/checks/10.4b-ii-shop-scope-contract.sh` hold it. The rule this section states was right; those reads were the bug.** Three things are kept apart (proposal B, 2026-10-29): **the kind says which app,
the trade is the `giro_principal`** — a kitchen's from a list of the kitchens' own, which Wera's
door never returns and a trigger refuses to a shop — **and the branches are `location`s**, so a
restaurant or a chain is a `cocina` with its giro and its kitchens, not a new kind. ⚠️ **A buyer is no workspace's member**, so she is not in this
section at all — §2.7, its last block.

⚠️ **AMENDED 2026-09-18 — `workspace_member` CARRIES A PERSON'S NAME (`0034`, plan
task `5b.8-i`).** `display_name` is **not** how membership resolves and never will
be; that is still `auth.uid()`, and the sentence above is the reason. It is a
**copy**, written at the moment a membership is written, of
`auth.users.raw_user_meta_data ->> 'full_name'` — the key Google's provider uses and
the key the email sign-up writes (`5b.7`). It exists because §2.7 does not expose
`auth.users` and a roster still has to be drawable: without it, a shop of four people
is four uuids.

⚠️ **It is nullable, and that is the floor rather than an oversight.** An account
whose provider returned no name is still admitted, and the client falls back to the
role. What the column may not hold is the blank — a name that is present and renders
as a gap — which is a CHECK.

⚠️ **The write rule is the decision maker's, taken 2026-09-18: *"keep what they
typed."*** All four membership writers set it on `insert`, and on `update` only where
the stored value is null, so a re-invite never overwrites a correction a person made
about themselves. ⚠️ **`workspace.display_name` is the SHOP's name and is a different
column on a different table** — the two sit three lines apart inside
`onboard_workspace`, which is why that function names its local for the person.

⚠️ **AMENDED 2026-09-19 — THE CORRECTION ABOVE HAS A MECHANISM, AND IT IS A FUNCTION
RATHER THAN A POLICY (`0035`, plan task `5b.8-iii-a`).** `set_my_display_name(uuid,
text)` is a `security definer` RPC that writes this one column on the caller's own
active membership in the workspace she names, and nothing else: no argument can name
another person, and `role` is not in its `set` list. It is the **fifth** writer of the
column and the **only** one permitted to overwrite a non-null name, because the caller
is the person the name is about and she asked for it — which is the 2026-09-18 ruling
being honoured rather than bent.

⚠️⚠️ **The obvious alternative is refused by name: a policy letting a person update her
own `workspace_member` row.** RLS filters **rows, not columns** — the sentence §2.7
already spends a paragraph on about `cost` on `purchase_line` — so that policy also
lets a cashier set her own `role`. `workspace_member_update` (`0001:532`) stays
owner-only and `0035` moves no policy at all. ⚠️ **The call is workspace-scoped**: it
fixes the name in ONE shop, because `my_workspaces()` is set-returning and an unscoped
write would cross the tenant boundary this schema spends all its effort not crossing. A
scoped call can later fan out; an unscoped write that has already run cannot be un-run.

`member_location` is a join table rather than a `location_id` column on
`workspace_member` because the owner will move a cashier between stores to cover a
shift, and that must not be a role change. Its FKs are composite — carrying
`workspace_id` and referencing `(id, workspace_id)` on both sides — so the database
refuses a member/location pair drawn from two different tenants. Two plain FKs
would accept it.

Catalog, providers and price lists stay workspace-level: **one catalog, separate
shelves**. Stock, movements and documents are location-level.

One location is seeded by `onboard_workspace()`, named after the business unless
the caller overrides it. v1 renders no location picker and costs no extra tap; a
single-store owner is never asked to name a concept that does not yet exist for
them.

**Reference (global, not workspace-scoped)**

```sql
create table unit (
  code            text primary key,        -- 'g','kg','ml','l','pza'
  dimension       text not null,           -- mass | volume | count
  base_code       text not null references unit(code),
  factor_to_base  numeric(14,6) not null   -- kg -> g = 1000
);
```

Conversion factors are physics. Users select; they never define.

**Catalog**

| Table | Columns of note | Constraints |
|-------|-----------------|-------------|
| `product_family` | `name`, `normalized_name`, `default_lifespan_days`, `track_expiry` | unique (workspace, normalized_name) |
| `product_variant` | `base_unit_code`, `purchase_unit_code`, `sell_unit_code`, `price_unit_code`, `pack_size`, `tax_rate` (0), `enforce_stock` (null → workspace default) | unique (workspace, normalized_name) |
| `provider` | `name`, `normalized_name`, `contact_name`, `phone`, `address_line1` | unique (workspace, normalized_name) |
| `price_list` | `variant_id`, `location_id` (null = workspace default), `price_per_base`, `effective_from`, `effective_to` | **Sell prices only.** No overlapping ranges per key — see the exclusion constraint below |

Uniqueness is enforced by constraint, not convention (fulfils ADR-023, which was
never implemented).

**Transactions** — three document pairs of identical shape: `purchase`/`purchase_line`,
`sale`/`sale_line`, `waste`/`waste_line`.

```
id                uuid primary key   -- generated by the CLIENT at cart open
workspace_id      uuid not null
location_id       uuid not null      -- which store; see §2.3
occurred_at       timestamptz not null
total_net         numeric(12,2) not null
total_tax         numeric(12,2) not null
reversal_of       uuid null references <same table>(id)
created_by        uuid not null
recorded_offline  boolean not null default false
```

The client-generated `id` is the idempotency key. A retried request with the same id
returns the existing document rather than erroring or duplicating — the exact
semantics are specified in §2.6, because "a no-op at the database level" was not one:
a duplicate primary key is an error, not a no-op.

Lines carry `qty_base` alongside `qty_display` and `qty_display_unit`, plus
`unit_price_net_per_base`, `tax_amount` and `line_net`. Waste lines additionally
carry `reason` and a cost snapshot.

⚠️⚠️ **AMENDED 2026-10-09 — THE ACTOR IS A UUID, NOT A CONSTRAINT (`0053`, plan task
`5R-c`, the decision maker's rulings of that day).** `created_by` on every document,
lot and movement, `failed_write.reported_by`/`replayed_by`, the three actor columns of
`workspace_invite`, and `workspace_member.user_id` **no longer reference
`auth.users`.** A person may delete their account: the LOGIN goes (email, password,
Google and Apple links, sessions — and Apple is told, §2.2, *Server code outside
Postgres*, 2026-10-13), and the shop keeps a **former member** — the
`workspace_member` row with `is_active` false, `left_at` stamped, and `display_name`
and `role` kept — so every row they wrote still names them, as *"María
(ex-miembro)"*. The shop is the data controller of its own staff records (LFPDPPP),
and the books are the merchant's. **No ledger row is rewritten**: the uuid stays and
the membership turns it into a name. ⚠️ **This is a one-way door**: after the first
real deletion the constraints can never return, because the ids they would point at
are gone. The half of `user_id`'s key worth keeping — a NEW membership must name a
living login — is a trigger, because an access token outlives its deleted account by
up to an hour. A former member passes no fence: every fence already reads
`is_active`.

**Inventory**

| Table | Role |
|-------|------|
| `stock_batch` | One per purchase line. `location_id`, `qty_received_base`, `unit_cost_net_per_base`, `received_at`, `expiry_date`, `provider_id` |
| `stock_movement` | Append-only, signed `qty_base`, `batch_id`, `location_id`, `reason`, source FK, cost snapshot. **The system of record** |
| `batch_balance` | Trigger-maintained projection. `location_id`, `remaining_base`, `expiry_date`. Partial index `(location_id, variant_id, expiry_date) where remaining_base > 0` |

A batch is physically somewhere, so `location_id` sits on the batch and every
movement inherits it. Without that, store A sells store B's inventory and the
ledger is arithmetically perfect and physically false.

**Deleted from the old model:** `StockBatch.QuantityRemaining` as a hand-written
column (never written by any code path); `ProductVariant.LastSellUnitPrice` (a
shared mutable global — one discount became every future prefill);
`ProviderProductPrice` as a cache (derivable from `purchase_line`); `InventoryEvent`
as a separate mechanism (had no quantity column and therefore could not perform the
adjustments ADR-014 promised).

**Two kinds of price, two different mechanisms** (settled 2026-08-14). Conflating
them is what produced `price_list.provider_id` and, with it, the NULL that defeated
the overlap constraint.

| | Sell price | Purchase price |
|---|---|---|
| Nature | **Curated.** Someone decides it | **Remembered.** It is whatever you last paid |
| Home | `price_list` | Derived from `purchase_line` — no table |
| Scope | Per location, `location_id` null = workspace default | Per `(provider, variant)`, workspace-wide |
| Changes | Rarely. Largely static between deliberate revisions | Every purchase, silently |
| Fallback | Workspace default when no location row | **None.** See below |

The purchase side needs no storage because it is already stored: §2.3 deletes
`ProviderProductPrice` "as a cache (derivable from `purchase_line`)", and this is
that derivation made explicit rather than reintroduced. A view over the last purchase
line for a `(provider, variant)` pair cannot drift from what was actually paid, has
no write path anyone can forget, and self-corrects after a void — which a maintained
table does not, since nothing would think to roll back a cached price when its
purchase is reversed. **The view must exclude both reversal documents and the
documents they reverse**, or a voided delivery keeps prefilling its price forever.
Index `(workspace_id, provider_id, variant_id, occurred_at desc)`.

**No fallback across providers.** A price learned from one provider never prefills
another's. Buying the same product from someone new is a blank, required field, and
Comprar renders that as a distinct state (§2.8) rather than an empty box. The reason
is that a supplier price is a fact about a relationship, not about a product;
carrying it across is how the old model's `LastSellUnitPrice` turned one discount
into every future prefill.

**The generic provider.** One per workspace, created by `onboard_workspace`, flagged
`is_generic` and not deletable. It behaves exactly like any other provider — it
accumulates its own per-product price memory, and a product bought generically
prefills nothing for a named provider. It exists so that "I bought this at the market
this morning" is a two-tap purchase rather than a reason to create a fake provider
record, which is what operators do otherwise and what pollutes the directory.

**The overlap constraint** (settled 2026-08-14). With provider prices out of
`price_list`, sell prices are the only rows in it, so the NULL that made an exclusion
constraint silently inert is gone. What remains is the nullable `location_id`, handled
by coalescing to a sentinel:

```sql
EXCLUDE USING gist (
  workspace_id WITH =,
  variant_id   WITH =,
  coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid) WITH =,
  valid_period WITH &&
)
```

Requires `btree_gist`. A sentinel rather than a real placeholder row, so there is
nothing to maintain and nothing anyone can delete.

### 2.4 The ledger

One append-only table absorbs purchases, sales, waste, corrections and stock counts.

- A purchase writes positive movements against new batches.
- A sale, waste event or downward count writes negative movements allocated across
  existing batches.
- A void writes compensating movements referencing the original. Nothing is mutated.

**Allocation is server-side and invisible.** The cashier picks a product, a quantity
and — for waste — a reason. They never see a batch. The RPC allocates against
**FEFO** (first-expiring-first-out), which is what perishable retail rotates on;
receipt order is only a tiebreak.

**Allocation is scoped to one location.** The candidate set is
`where location_id = $location and remaining_base > 0`, never workspace-wide.

**Transfers between stores** are a paired movement, not a mutation. Moving stock
writes negative FEFO-allocated movements at the origin and creates **new batches at
the destination carrying `unit_cost_net_per_base` and `expiry_date` forward**, with
positive movements against them. `stock_batch.location_id` is never updated —
mutating it would rewrite history and break the append-only principle. Carrying
cost forward is what keeps store B's margin honest; carrying expiry forward is what
keeps store B's FEFO ordering meaningful. The screen ships later (§6), but the
movement shape is fixed in migration `0004`, because getting it wrong is the same
class of problem as omitting `location_id` in the first place.

This resolves the tension that blocked the waste module: batch selection was dropped
because the *interaction* was too complex, which forfeited batch-level truth.
Allocation being a server concern means the simple interaction and the precise data
are not in conflict.

**The invariant**

```sql
-- must hold for every batch, at all times
select sum(qty_base) from stock_movement where batch_id = $1
  = (select remaining_base from batch_balance where batch_id = $1)
```

Property-tested in CI against randomised sequences, re-checked nightly in production.
The projection is disposable and rebuildable from the ledger.

⚠️ **ONE EXCEPTION TO "NOTHING IS DELETED", AMENDED 2026-10-09 (`0053`, `5R-c`).** A
shop's **only owner** deleting their account deletes the shop with everything in it,
ledger included — the decision maker's ruling: *nothing is kept, not even
aggregates*. It happens only inside `delete_my_account()` — ✅ **and, since 2026-11-04
(`0077`, `10.5-iii-c`), `delete_my_business()`: one kitchen its only owner deletes while
she keeps her login, the same purge; a shop is refused and goes only with the account** —
after the business's name is typed and compared on the server, for one workspace at a
time, behind a transaction-local setting the three delete-refusing triggers consult. No client can
set it, and no client holds a DELETE grant on the ledger, so a correction is still
only ever a reversal.

**Opening balances.** `adjust_stock` lets a manager count real shelf stock and write
the difference as adjustment movements. Without it every batch figure in the first
month is fiction and a correct model looks broken.

### 2.5 Units and money

Supersedes ADR-008 (one unit per variant), which made buying a case and selling
singles unrepresentable.

1. **One variant = one substance = one base unit**, always the smallest practical
   denomination (gram, millilitre, piece). The ledger stores `numeric(14,3)` in that
   unit and nothing else. With kilograms as base, buying 1 kg and selling 100 g ten
   times would never quite close; in grams it closes exactly.
2. **Denominations come from the static `unit` table.**
3. **Measurement and pricing denominations are separate.** A customer asks for a
   quarter kilo, the scale reads 250 g, the price is quoted per 100 g. All three
   recorded.
4. **Display values stored alongside normalised ones.**

```
quantity_display    250        qty_display_unit    'g'
price_display      2.00        price_display_unit  '100g'
------------------------------------------------------------
quantity_base       250        (g)
price_per_base     0.02        numeric(14,6)
line_net           5.00        numeric(12,2)
```

**Tap cost**

| Case | Interface | Extra taps |
|------|-----------|-----------:|
| Count items (cans, pieces) | Stepper only; no denomination control renders | 0 |
| Weighed, usual denomination | Variant remembers kg for buying, 100 g for selling | 0 |
| Weighed, switching | Chip row `kg · ¼kg · 100g · g`; converts the number already typed | 1 |
| Case of 24 | Optional `pack_size` renders a `×24` chip; absent if unset. ⚠️ **Built 2026-11-28 (`14.5`) as Comprar's pad: *Caja · Piezas*, *Llegaron 2 cajas · Trae cada caja 24 pza*, absent on a loose product** — `pack_word` names the pack, `pack_size` what one holds in the SELL unit, and the phone sends base units | 1 |

The pack chip exists because the alternative is a mental multiplication repeated at
every delivery, where a dropped factor is a 24× stock error too plausible for any
magnitude check to flag.

**IVA.** Shelf prices in Mexican retail include IVA; supplier invoices break it out.
Capturing both raw overstates margin by up to the tax rate — consistently, plausibly,
invisibly — and the error varies by product, since most unprocessed food is
zero-rated while general goods sit at 16%. That corrupts the ranking in the one
report the business case rests on.

The fix costs nothing at the counter: ~~**one question at workspace setup**
(*¿Tus precios ya incluyen IVA?*)~~ **the shop's own setting, `prices_include_tax`** — since
2026-10-21 not asked at setup (the owner, `8g`: *"we'll assume Sí, ya lo incluyen for everyone,
changeable in the settings"*): every shop starts at the column's default, `true`, and its owner
changes it in Ajustes — and **one optional field per product** (`tax_rate`, default 0). The RPC
splits net and tax on write. ⚠️ A change re-reads every stored price under the new answer (a
price row is kept gross while the setting is true, net while false); at 0%, which is every
starter-catalog product, the two are the same number.

**Rounding** (settled 2026-08-14 — this is the content of `cases.json`, §2.10):

1. Integer centavos at every layer. No floating point anywhere in the money path.
2. **Direction follows the document.** With `prices_include_tax = true` the
   **gross unit price is authoritative on a SALE** — that is the shelf price, and
   the shelf price is what the customer agreed to. On a **PURCHASE the net is
   authoritative**, because a supplier invoice breaks the tax out and the net is
   the figure printed on it. (Settled 2026-08-26. `prices_include_tax` is a
   workspace flag, so the earlier wording read as though it governed deliveries
   too; it does not.)
3. **Per line**, and which of net or gross is the input is what rule 2 decides:

   | | anchor | derived | tax |
   |---|---|---|---|
   | **sale** | `line_gross = round(unit_gross × qty)` | `line_net = round(line_gross / (1 + rate))` | `line_gross − line_net` |
   | **purchase** | `line_net = round(unit_net × qty)` | `line_gross = round(line_net × (1 + rate))` | `line_gross − line_net` |

   The tax column is the same expression on both rows. That is rule 4, and it is
   what rule 2's scope is arranged to preserve.
4. **Tax is always the residual**, never rounded on its own. That is what makes
   `net + tax = gross` hold exactly, on every line, permanently.

   ⚠️ On a **purchase** this rule costs nothing and forbids nothing: `line_net` is
   already an exact multiple of a centavo, so `round(net × (1 + rate)) − net` and
   `round(net × rate)` are the same number for every net and every rate. The rule
   has teeth exactly where the authoritative figure is the gross and the net is
   reached by **division** — the sell side. Asserted by exhaustion and over the
   seed in `07_money_and_units.sql` F17.
5. **Document total = sum of rounded lines.** The document is never rounded
   independently of its lines.
6. **Half-up, away from zero.** Banker's rounding is defensible statistically and
   surprises every person who checks the arithmetic by hand — which, in a shop, is
   the person who matters.

Per line rather than per document because the line is what the customer sees on the
§2.8 review screen, and a document-level split makes the displayed lines fail to sum
to the displayed total. Per-product reporting (§2.9) also needs a per-line net; deriving
one from a document-level split means re-allocating, which reintroduces exactly the
rounding just performed. ⚠️ **This clause said *margin-by-product* until 2026-09-14**, when
§2.9's margin question was retired. **The requirement is unchanged and the example moved**:
the per-line net is what lets revenue be shown net beside gross, and it is already applied.

`cases.json` seeds with: the three cases named in §2.10, a half-centavo boundary per
tax rate, one multi-line document where per-line and per-document disagree, one
zero-rated line, and one weighed line with a decimal quantity.

⚠️ **The half-centavo boundary goes on `round(unit_price × qty)`, and it cannot go
anywhere else** (found in plan task 3.5, 2026-08-26). Neither tax step can produce a
tie at the two rates this schema carries: no integer-centavo gross divides by 1.16
onto a half-centavo — `50G = 29(2m+1)` has no solution — and no integer-centavo net
multiplied by 0.16 lands on one either, since `8N = 25(2m+1)` has none. At rate 0
there is no rounding at all. Both proved by exhaustion in `07_money_and_units.sql`
F9 and F18. A `cases.json` that puts its boundary in the tax split will contain a
case that discriminates nothing and looks correct.

⚠️ **And it needs a REVERSAL of a boundary case on each side.** Half-up *away from
zero* and half-up *toward positive infinity* — which is what `Math.round` does, and
`packages/money` is JavaScript — agree on every positive number. The sign is the only
place they can be told apart, and the tax steps cannot tie, so the discriminating
shape is a negative line whose `unit_price × qty` lands on a half-centavo. `M8` and
`B6` in the pgTAP suite are those two cases; falsification S23 confirms they are the
only two of twenty that catch it.

### 2.6 The write path

Clients never insert. Ten functions are the entire write surface — seven for the
happy path, one for physical counts in delta form, and two for the failure path
added in the 2026-08-14 client review.

⚠️ **Three of the ten ship in build step 4.5, not step 4** (settled 2026-09-03, and
§3 is the section that says so): `record_failed_write`, `replay_failed_write`, and
**`adjust_stock_delta`**, which exists for `record_failed_write` to call. This table
is the write surface, not the build order: of its ten rows, three are step 4.5's and
`onboard_workspace` has been applied since `0001`, which leaves **six for step 4**.

| Function | Does |
|----------|------|
| `record_sale(id, location_id, lines, occurred_at, recorded_offline)` | Header, lines, FEFO allocation within the location, movements, tax split, balance update — one transaction |
| `record_purchase(id, location_id, provider_id, lines)` | Header, lines, batches with expiry per ADR-017 policy, positive movements |
| `record_waste(id, location_id, lines)` | Header, lines with reason and cost snapshot, negative movements |
| `record_transfer(id, from_location, to_location, lines)` | Negative movements at origin, new batches at destination carrying cost and expiry (§2.4). Screen deferred; shape fixed in `0004` |
| `void_transaction(kind, id, reason)` | Compensating document with `reversal_of` set; never mutates the original |
| `adjust_stock(location_id, variant_id, counted_base, note)` | Opening balances and physical counts. **Absolute** — the counted figure wins |
| `adjust_stock_delta(location_id, variant_id, delta_base, reason, note)` | **Relative.** Moves the balance by a signed amount without reading it first. Required by the failure path below; an absolute count would race any concurrent sale and write a number that was already wrong. ⚠️ **Ships in build step 4.5 with the failure path it serves**, not with `adjust_stock` in step 4 — §3, and the note above this table |
| `onboard_workspace(name, prices_include_tax, location_name)` | `security definer`; workspace, owner membership, settings and first location, atomically |
| `record_failed_write(id, kind, payload, error_code, error_detail)` | Dead-letters a permanently rejected client write and downgrades it, atomically. See **Rejected writes** below |
| `replay_failed_write(failed_write_id)` | Compensates the downgrade and re-runs the original call under its original id, in one transaction |

**Every RPC validates its location as its first statement.**

```sql
if p_location_id is null
   or p_location_id not in (select public.my_locations()) then
  raise exception 'location not accessible' using errcode = '42501';
end if;
```

These functions are `security definer`, which means they are on the far side of the
wall principle 5 describes: **RLS will not catch a bad `location_id` here, because
RLS is not running.** An explicit `workspace_id` parameter is validated the same
way. This is the single most important line in `record_sale`, and it is on the §2.10
review checklist for that reason.

Where a transaction spans locations — only `record_transfer` — *both* are checked,
and both must resolve to the same workspace.

**The one deliberate exception.** `record_failed_write` validates *workspace* and not
location, because the commonest reason a write is permanently rejected is that the
caller's location access was wrong — and a function that refuses the report for the
same reason it refused the write would lose exactly the events it exists to capture.
This asymmetry is intentional, it is the only one in the write surface, and it sits
on the §2.10 review checklist beside the location statement. Anyone reviewing this
function checks that it writes to `failed_write` and to the ledger via
`adjust_stock_delta` and to nothing else.

**What this replaces.** The Canvas purchase flow ran a client-side loop: one lookup
and two writes per line, no transaction. A twelve-line purchase was 37 sequential
round trips. A connection drop at line seven committed a header, seven lines and
seven batches, then reported success. No idempotency key existed, so a retry
produced a duplicate purchase indistinguishable from a real one.

**Availability check — built, dormant.** The RPC contains the enforcement path: lock
the open batches for the variant, evaluate availability, then insert or raise. This
is the irreversible half and it is ~20 lines. **v1 ships with no toggle and open mode
always on.** The pilot decides whether oversales are a real problem before paying for
the UI, the override role and the offline degradation path. Because the check locks
only rows `where remaining_base > 0` — typically one to three batches — its cost is
constant regardless of history size.

It resolves **per line and per variant**, `product_variant.enforce_stock` over
`workspace_setting.enforce_stock_default`, coalescing to **false**: the variant's
explicit `false` is an opinion that beats an enforcing workspace, and a workspace
with no settings row fails OPEN. Both ship open, which is what "dormant" means here
— shipping the path changes nothing a caller can observe. A refusal raises
**`TD002`**, which is neither `22023` (the code every bad *payload* raises — the
payload is fine, the shelf is empty) nor `23514` (Postgres's own, which a client
branching on it would catch from anywhere in the schema). ⚠️ Like `TD001`, it is a
**client contract**, cheap to change until a till branches on it and a coordinated
release afterwards.

⚠️ **Enforcement makes two of `allocate_fefo()`'s three shortfall branches
unreachable** — there is no shortfall left to absorb — so a store that opts in never
re-opens a closed lot and never invents an `adjustment` one. The offline path keeps
all three, which is the point of the sentence below.

**Idempotency semantics** (settled 2026-08-14). Every `record_*` function inserts its
header with `on conflict (id) do nothing`, then checks whether the insert happened.

| Situation | Behaviour |
|-----------|-----------|
| New id | Normal path |
| Id already committed, **same payload** | Return the existing document's summary with `already_recorded: true`. A success, not an error |
| First attempt **still in flight** | The second call blocks on the row lock until the first commits or aborts, then either sees the row or inserts. Stock Postgres behaviour, and the correct outcome — no extra machinery |
| Same id, **different lines** | **Raise, and dead-letter it** |

The header carries `payload_hash` over the normalised lines so the third and fourth
rows can be told apart. The last one is deliberately loud: accepting the first
version silently hides a client bug, accepting the second silently rewrites a
committed sale, and this is precisely the situation `failed_write` exists for.

**Timestamps** (settled 2026-08-14). Two columns, because "when did it happen" and
"when did we find out" are different questions and daily totals need the first while
audit needs the second.

- `recorded_at` — server-set `now()`, non-nullable, never client-supplied.
- `occurred_at` — server **overrides** with `now()` when the write is not
  `recorded_offline`. A till's clock is not worth trusting online and the difference
  is seconds.
- When `recorded_offline`, the client value is accepted but **clamped to
  `[now() − 72h, now()]`**. This rejects nothing and stops a wrong device clock filing
  a sale in 1970.
- `replay_failed_write` is **exempt**: it preserves the `occurred_at` already stored
  on the `failed_write` row, which was clamped at capture. Without this exemption
  every recovered sale is silently re-dated to the moment of recovery, which is the
  precise harm manual replay was chosen to avoid.
- ⚠️ **A correction takes its original's `occurred_at`** (amended 2026-10-19, `0064`, on
  the decision maker's ruling: *a correction counts on the day of what it corrects*).
  `Corregir` voids a document and re-keys it; the re-keyed one is sent with
  `p_corrects` naming the voided one, and when that names a document of the same
  store which stands reversed **by the same caller**, the new document is stamped
  with that document's `occurred_at` — read from the ledger, never from the client,
  at any age. The fence is `void_transaction`'s, carried over: nobody can place a
  document anywhere they could not already have undone one. A link that does not
  match falls through to the rules above, silently — the shopkeeper did nothing
  wrong.

Daily totals read `occurred_at`, always — a sale counts on the day it was made. ⚠️ **A
reversal counts on the day of the document it reverses** (amended 2026-10-19, `0064`):
every daily view joins it to its original. Its own `occurred_at` stays the moment of
the void, and `transaction_export` files it there — the real timeline is ours, the
shop's days are the shopkeeper's.

**The 15-minute void window reads `occurred_at`, EXCEPT on a write flagged
`recorded_offline`, where it reads `recorded_at`** (settled 2026-09-04, on the
decision maker's instruction; §2.7 is where the window's purpose is stated). The
two are the same instant on an online write, because `occurred_at` is overridden
with `now()` there. They are not the same on a queued one: `occurred_at` is the
client's clamped time, so a sale rung up at 09:00 without signal and flushed at
14:00 would otherwise land five hours past a fifteen-minute window and be
un-correctable by the person who made the error. **The window measures the chance
to notice, not the moment of the sale**, and nobody can notice a write the server
has not yet received. The pilot store is offline often enough that this is the
normal path rather than an edge case.

✅ **`replay_failed_write` IS EXEMPT FROM THE OFFLINE BASIS** (settled 2026-09-04, on
the decision maker's instruction). A replayed write preserves its original
`occurred_at` while taking a fresh `recorded_at` at the moment of recovery, so the
rule above, applied blindly, would hand a two-day-old replayed sale a brand-new
fifteen minutes of staff self-service void. **It does not get one: a replayed write's
window is measured from `occurred_at`, exactly as if the amendment did not exist**,
which puts it outside any sane window and therefore in manager territory.

**The reason is that this costs nobody anything, and the alternative costs the owner
attention.** The 15-minute window exists for THE COUNTER — someone scanned twice and
the customer is standing there. A replayed sale is never that: it is two days old,
nobody is waiting, and a manager or owner has already reviewed the dead-letter row and
decided deliberately that it should go back in the books. Replay is manual and
operator-triggered (below), and the dead-letter pile is denominated in unrecorded
REVENUE, which §2.7 puts behind the manager role — **so the only person realistically
standing over a freshly replayed sale is already someone who can void it unfenced.**
The exemption therefore adds no step for anyone, while the alternative would let a
cashier silently reverse a reconciliation nobody asked them to review, and quietly
move a historical daily total — the precise harm manual replay exists to prevent.

⚠️ **THIS IS BINDING ON STEP 4.5 AND IT OWES A MARKER.** Nothing in the schema
currently distinguishes a replayed document from an ordinary offline one — the replay
re-runs the original call under the original id — so `void_transaction` CANNOT enforce
this today and does not try. **`replay_failed_write` must carry that marker when it
ships**, and step 4.5 must enforce the exemption at the same time. Until then no
replayed document exists, so nothing is unenforced in practice.

**Offline.** Queued writes, not offline-first. The client generates the id, writes to
a local queue, renders optimistically, flushes on reconnect; retries are free because
the id makes them idempotent. Reads serve from cache with visible staleness.
Transactions recorded offline set `recorded_offline` and skip enforcement — losing
enforcement is the acceptable cost, losing the sale is not.

The pilot store's connectivity was measured before this was settled (2026-08-14):
stable wifi at seconds-level cadence, with mobile data as a fallback whose **1–2
minute figure is background flush cadence, not single-write latency**. That closes
the question a sync engine would have answered — `expo-sqlite` plus an outbox table
is sufficient, and §6's deferral of offline-first stands.

⚠️ **AMENDED 2026-11-01 (plan `8i`, the decision maker's ruling that day): A SHELF PRICE
IS A QUEUED WRITE TOO.** The owner or a manager sets or changes a price with or without
signal: the phone keeps it in a table of its own beside the outbox (`queued_price`, in the
same SQLite file), shows it at once on every screen, and sends it when it can — the
outbox's shape, one path online and offline (C10.3). It is sent to **`set_shelf_price`**
(`0074`), which closes the price in force on her day and opens hers in **one transaction**,
so a change can no longer half-happen (two PostgREST writes left a product with no price
when only the first landed). **A price is not a document**: the sale it was set for carries
its own price (§2.5 rule 2; `record_sale` never reads `price_list`), so the queue holds no
ledger kind. **Concurrency is compare-and-set:** the phone sends the price it showed, and
the function applies hers only while the price in force on her day is that one and nothing
changed after that day; otherwise it is *superseded* — the other price stays and hers is
dropped, and nobody is told. Builds from before keep writing `price_list` directly, which
its policies still allow (§2.2's field rule).

⚠️ **AMENDED 2026-11-10 (plan `10.5b-iv-b`, the decision maker's questions 7–10 of 2026-11-05: *"it works without signal"*):
WERA COCINA'S HANDOVER IS A QUEUED WRITE TOO, AND ITS READS SERVE FROM THE PHONE.** The same principles — queued, rendered at once,
flushed on reconnect, a retry free — with three differences, each for a reason: (1) **its queue is not this outbox.** A handover and a
fonda's thumb are not documents and touch no ledger, so nothing dead-letters them (`record_failed_write` is the ledger's); the queue
is one key in the phone's store (`cocina/src/api/cola.ts`), sent in the order made — a thumb never ahead of its order's handover,
which `rate_neighbour` would refuse — and idempotent by the functions themselves: `hand_over_reservation` and `rate_neighbour` take
the phone's moment (`p_at`, kept between the order's making and now) and keep the first handover. (2) **A refusal that is final is
drawn on its order and leaves the queue**: `22023`, `TD022`, and a `42501` that is the functions' own — never the `42501` the client
roles answer when a call arrives with no session (the client sends the publishable key when it could not renew the sign-in), which
waits like a lost link; `docs/checks/10.5b-iv-a-handover-contract.sh` holds the distinction to a real PostgREST. (3) **The queue is
per login and outlives a sign-out**, sent only while that login is in. Its reads — her kitchens, her offers, her reservations and who
reserved each — are kept on the phone with *"Sin señal. Lo que ves se leyó a las 13:05."* drawn while there is no signal: the
visible staleness this paragraph asks for (`cocina/src/api/persist.ts`).

The outbox has three states — `pending`, `flushing`, `dead` — and it is a named
deliverable of build step **`5c`**, not something a screen acquires along the way.
⚠️ **This sentence said `5a` until 2026-09-20 and that was a stale copy, not a
second opinion** — §3's step `5a` was amended on 2026-09-13, on the decision
maker's instruction, and the outbox moved to `5c` in that pass. Nothing was
re-decided here; the sentence was simply missed. See the revision entry of
2026-09-13 for the ruling, and the one of 2026-09-20 for this correction.

**Rejected writes.** Idempotency makes *retries* free. It does nothing for
*rejection*, and the first draft of this ADR did not distinguish them:

| Class | Example | Handled by |
|-------|---------|------------|
| Transient | Connection dropped mid-flush | Retry. The client uuid makes it safe |
| **Permanent** | `42501 location not accessible` after a membership change; a constraint; a variant deleted between capture and flush | Nothing, until this revision |

A permanently rejected sale already happened in the physical world — cash in the
drawer, goods off the shelf — and no retry will ever record it. The failure is
invisible to §2.10's nightly invariant, because `sum(movements) = batch_balance`
still holds perfectly: the ledger stays internally consistent and externally wrong.
That is the most dangerous shape a defect can take in this system.

The client therefore calls `record_failed_write`, which in one transaction:

1. writes a `failed_write` row — client uuid, workspace, location, kind, the original
   payload as `jsonb`, error code and detail, `failed_at`;
2. **auto-downgrades** via `adjust_stock_delta`, so the stock balance matches the
   shelf within seconds rather than at the next physical count;
3. links every movement it wrote back to that row.

Step 3 is what makes step 2 recoverable, and it is not optional. Without the link,
the downgrade and any later replay would each remove the same units and the ledger
would be short by exactly one sale.

⚠️ **AMENDED 2026-09-05 — THE LINK LIVES ON THE MOVEMENT, NOT ON THE ROW.** This
step read *"stores the resulting `adjustment_movement_id` on the `failed_write`
row"*, and **singular was wrong**: `adjust_stock_delta` takes one `variant_id`, a
rejected sale has lines, and a single line spanning two lots writes two movements
on its own. A row naming only the first is one `replay_failed_write` will
under-compensate — the exact arithmetic the paragraph above forbids. So
**`stock_movement.failed_write_id`** (`0024`), a foreign key, with the group being
the dead letter itself. An `adjustment_group_id` on both tables was weighed and
refused: two columns instead of one, and no constraint could hold it up. The FK
can, and does:

```sql
check ((adjustment_reason is not distinct from 'failed_write_downgrade')
       = (failed_write_id is not null))
```

A downgrade movement must name its dead letter and nothing else may carry one.
⚠️ `is not distinct from` and not `=`: a plain `=` against a NULL
`adjustment_reason` yields NULL, and **a NULL check constraint passes**.

⚠️ **AMENDED 2026-09-05 — STEP 2 RUNS FOR `sale` AND `waste` ONLY.** This section
describes the failure path entirely through the rejected sale, and the other three
kinds are not the same case:

| Rejected | The stock is | Who is standing there | So |
|---|---|---|---|
| `sale`, `waste` | **gone** — in the drawer or the bin | nobody who will ever re-enter it | **downgrade** |
| `purchase` | **on the shelf** | a manager with the delivery note (§2.7) | **dead-letter only** — Comprar records it properly, and an auto-upgrade would open a zero-cost lot and then DOUBLE the shelf |
| `transfer` | moved between two stores | — | **dead-letter only** — no document (§2.4), and its idempotency rests on an advisory lock rather than a key |

The rule is one sentence: **downgrade the kinds where the stock is gone and nobody
will re-enter it.** Both other kinds still dead-letter in full, so §2.10's nightly
check still sees them and `replay_failed_write` can still replay them.

⚠️ **AMENDED 2026-11-01 (plan `8i`): A PRICE IS NEVER DEAD-LETTERED.** It is not one of
`failed_write_kind_known`'s four, and nothing on a shelf moved: a price refused for good
(the outbox's own list of permanent codes — she may no longer price, as a rule) **leaves
the phone**, and the shop keeps the price it has. A refused report would stop the drain
(above), which is why a price waits in its own table rather than as a fifth kind: a sale
never waits behind a price.

⚠️ **AND `record_failed_write` NEVER RAISES FOR A BAD PAYLOAD** (`0024`). A
malformed payload, a deleted variant, a line whose unit no longer resolves — every
one of those IS a permanent failure, which is to say it is what this table exists
to capture. Raising would lose the event for the same reason the write was lost,
which is the location exception above applied one level in. The row lands, the
downgrade is best-effort per line, and the return value reports how much of it
happened. The workspace check is the only refusal in the body.

**A downgrade is lossy in the dimension §2.9 cares about.** It reconciles quantity.
It carries no revenue, no tax split and no FEFO batch attribution, therefore no cost
basis — so a downgraded sale disappears from *what made me money*. Stock stays true;
margin goes quiet.

**Replay.** Dead letters land with the vendor, not the merchant (§2.8), which is what
makes recovery possible at all: the operator cannot diagnose a `42501`, but whoever
caused it can. Once the root cause is fixed, `replay_failed_write` runs as one
transaction — compensate `adjustment_movement_id`, then re-run the original call
under its original client uuid — so either the real sale lands with its full revenue
and batch attribution, or nothing moves. If replay never happens the adjustment
simply stands, and the loss is bounded at the margin attribution rather than the
stock position.

**Replay is manual, never automatic** (settled 2026-08-14). One row at a time,
triggered by an operator who has seen the peso figure first. A fixed root cause does
not imply the sale should be re-recorded: the write carries its original
`occurred_at`, so an automatic replay three days later silently changes a historical
daily total that someone has already read in Números. Note the objection precisely:
replay *always* rewrites a historical total — that is what recovering the sale means,
and it is correct. What is not acceptable is it happening without a person deciding
to. A number that moves unattended is worse than a number that was always missing,
because only one of the two gets noticed. Two consequences fall out of this and are
deliberate:

- A replayed sale can land already outside the 15-minute void window, since that
  window is measured from `occurred_at`. Correcting a replayed sale therefore means
  `void_transaction`'s compensating-document path, not the fast void — which is the
  correct outcome for a transaction that has already been reconciled once.
- `occurred_at` trust (§8) and replay are the same question wearing two hats. Whatever
  rule the server adopts for overriding client timestamps must leave replayed writes
  alone, or replay silently re-dates every recovered sale to the moment of recovery.

**Monitoring is a number, not an intention.** §2.10's nightly production check reports
dead-letter count *and unrecorded revenue in pesos*, computed from the stored payload
by the same module in §2.11 that priced it on the device. A threshold alerts. The
distinction matters because "we will watch for margin risk" is precisely the class of
statement §1 of this document exists to distrust — a `failed_write` table nobody
queries is the original silent drop with a longer paper trail.

**The number shown to the customer is computed on the device, always, and never
waits for the network.** A cashier cannot stand at the counter while a total
resolves. This is a real concession against principle 1: unit conversion, tax split
and line total exist twice, once in PL/pgSQL and once in TypeScript. The concession
is bounded by making drift a test failure — one shared case table, run against both
implementations, asserting equality to the centavo (§2.10). The TypeScript half lives
in `packages/money`, **outside `app/**` and outside junior ownership**, for the
reason §2.10 gives. The device computes what
is *displayed*; the database remains the only thing that decides what is *stored*.
Sync state is never rendered as confirmed until the RPC returns; an unsynced count
is shown instead.

### 2.7 Access

Supersedes ADR-022 (app-level scoping).

```sql
create function my_workspaces() returns setof uuid
  language sql stable security definer as $$
    select workspace_id from workspace_member
     where user_id = auth.uid() and is_active
  $$;

create policy price_list_select on price_list         -- workspace-level shape
  for select to authenticated
  using (workspace_id in (select my_workspaces()));

create policy sale_line_select on sale_line           -- ledger shape
  for select to authenticated
  using (workspace_id in (select my_workspaces())
     and location_id  in (select my_locations()));
```

Two shapes, and every business table uses exactly one of them. The workspace
predicate in the second is redundant — `my_locations()` already implies
membership — and is kept anyway: it is indexed, it is cheap, and one uniform prefix
is what makes the shape safe to copy without thinking about it. Both are written as
`in (select fn())` rather than a bare call so the planner evaluates them once per
query rather than once per row.

**Policies are named `<table>_<verb>`, not `tenant_isolation`** (settled
2026-08-22). The first draft of this section called both example policies
`tenant_isolation`, and §2.10's coverage row then asked a test suite to look for
that name. `0001`–`0004` had already applied forty policies under the four-verb
convention — `sale_line_select`, `provider_update`, `workspace_member_delete` — so
read literally the ADR's own suite failed on all twenty tables while the schema was
entirely correct. Plan task 3.1 found it; the convention wins because a verb in the
policy name is what makes a Postgres error message say which operation was refused,
and forty policies sharing one name cannot. §2.10 now states the structural
requirement instead, which is what the suite actually asserts.

⚠️ **`for select` and `to authenticated` are part of the shape, not decoration.** A
policy created without a verb defaults to `ALL`, and one created without `TO`
targets `PUBLIC` — which on this schema would hand the predicate to `anon` as well.
`01_rls_coverage.sql` asserts both.

**Staff belong to a location, not to a workspace** (decided 2026-08-14).

```sql
create function my_locations() returns setof uuid
  language sql stable security definer set search_path = '' as $$
    select l.id
      from public.location l
      join public.workspace_member wm on wm.workspace_id = l.workspace_id
     where wm.user_id = auth.uid() and wm.is_active and l.is_active
       and ( wm.role >= 'manager'                    -- every location, by role
          or exists (select 1 from public.member_location ml
                      where ml.member_id = wm.id and ml.location_id = l.id) )
  $$;
```

**Fail-closed, by role — never by absence of rows.** The tempting rule is "a member
with no `member_location` rows sees every location," and it fails in the wrong
direction: one forgotten insert silently shows a cashier the other store's takings,
and nobody reports it. Under the rule above the identical mistake locks someone out
of their own store, which is a support ticket within five minutes. Managers and
owners are granted every location by role, so the join table carries staff rows
only.

Deliberately **not** a JWT claim. A claim is a snapshot: revoke someone's membership
and their existing token keeps working until it expires — full write access to a
workspace they were removed from, for exactly the person you most want cut off. A
live membership read takes effect on the next query.

The policy is set membership, so **many workspaces per user works from day one** even
though every real user has one. Retrofitting that later would touch every screen.

**Roles** — three, not the four in ADR-002. Nobody in a small store has read-only
access to their own operation; *Viewer* would be null forever.

| Capability | Staff | Manager | Owner |
|------------|:-----:|:-------:|:-----:|
| Record sale, purchase, waste | ● assigned locations | ● all | ● all |
| Void own transaction < 15 min | ● | ● | ● |
| Void any transaction, any time | — | ● | ● |
| Edit catalog and prices | — | ● | ● |
| ~~See cost and margin~~ **See MARGIN, and the cost of stock and waste** | — | ● | ● |
| **See what a DELIVERY cost** — ⚠️⚠️ **AMENDED 2026-09-25** | **● assigned locations** | ● all | ● all |
| See quantity sold and revenue (Números) | ● assigned locations | ● all | ● all |
| Stock counts and adjustments | — | ● | ● |
| Transfer stock between locations | — | ● | ● |
| Members, settings, roles, locations | — | — | ● |

Cost visibility is a real commercial exposure in small retail, and separating it
after the fact means rewriting every query.

⚠️⚠️ **AMENDED 2026-09-25 ON THE DECISION MAKER'S INSTRUCTION, AND IT IS THE FIRST
TIME A RULING HAS REVERSED A ROW OF THE MATRIX ABOVE.** His words: ***"Empleada
should be able to see the both the purchase records and the prices."*** Asked
whether he meant the Comprar prefill only or the delivery documents as well, he
answered the wide reading. **`0040` drops `has_role(workspace_id, 'manager')` from
`purchase_select` and `purchase_line_select` and keeps the location wall**, so a
cashier reads the deliveries at **her own stores** and the price memory Comprar
prefills from.

⚠️⚠️ **AMENDED AGAIN 2026-12-26, ON THE DECISION MAKER'S YES (`0122`, card wera-mx/pendientes#51): the
database answers an Empleado only the sales, purchases and write-offs she recorded**, and whatever cancels one of
them, whoever did. It reverses, for that role, *a cashier may see revenue* (2026-09-14) and the paragraph above. The
reason is the computer: in a browser anyone reads what the server answered, and until here only the screens hid it.
What her counter needs of the shop reaches her as an answer and not as rows: Vender's order (`daily_sales`' `times_sold`;
the pesos beside it are her own), Comprar's remembered costs (`remembered_costs`) and the usual delivery
(`usual_purchases`, two medians). An Encargado and the Dueño read what they read.

⚠️ **THE PARAGRAPH ABOVE IS NOT WITHDRAWN AND IS NOT WRONG.** *"Separating it after
the fact means rewriting every query"* is an argument about the cost of ADDING the
separation later; it says nothing about removing one that is already there, which is
two `alter policy` statements. **What he traded is the exposure itself**, and that is
a judgement about the people in his shop rather than about the schema.

⚠️⚠️ **WHAT DID NOT MOVE, because the matrix row above now needs reading carefully:**
`stock_batch` and `stock_movement` keep their `has_role` from `0004`, so **cost on
the shelf is still manager-and-above**; `waste_line` keeps its gate from `0003`, so
**the cost of what was thrown away is too**; and `product_margin_daily` states its own
predicate inside the view (`0009`), so **margin reporting is untouched**. Only the
cost of a delivery moved.

⚠️⚠️ **AND IT IS A ONE-WAY DOOR IN THE COMMERCIAL SENSE RATHER THAN THE TECHNICAL
ONE.** Re-narrowing the two policies is one more migration; what cannot be undone is
that somebody has already read the numbers. **That was put to him in those words
before `0040` was written**, and he ruled anyway — which is his to do and is recorded
here so nobody re-litigates it as an oversight.

⚠️ **The claim is now measured in three places rather than asserted here**:
`supabase/tests/0040_…` under `set role authenticated`,
`supabase/tests/0003_transactions.sql`'s inverted RLS block, and
`docs/checks/5g-i-purchase-contract.sh` assertion 10, which drives a real cashier
over HTTP.

**How cost is actually hidden** (settled 2026-08-14; ⚠️ **the mechanism sentence
amended 2026-09-27 — see the revision log**). Not column `GRANT`s — **manager-only
views**. ~~Staff hold `select` on views only, never on the base tables carrying cost;
the views are `security_invoker = true` so RLS still governs rows.~~

⚠️⚠️ **THAT SENTENCE DESCRIBED A MECHANISM THIS SCHEMA DOES NOT HAVE, AND IT WAS
MEASURED WRONG ON BOTH HALVES, SO IT IS REPLACED RATHER THAN QUALIFIED.** Staff and
managers are **the same Postgres role** — `authenticated` — and `0003:620` grants it
`select` on `waste_line`. There is no grant to withhold from staff and never was; the
role boundary lives entirely inside the RLS predicate.

**The two shapes this schema actually uses, and which one applies is decided by WHERE
the fence is:**

| The fence on the base table | The view | Why |
|---|---|---|
| **Columns only** — the policy admits every member and the view simply omits what they may not see | `security_invoker = true`, and it may state a `has_role` FLOOR of its own | RLS still governs rows; the floor exists only because inheritance across a mixed-visibility join produces a **wrong number** rather than no rows (`product_margin_daily`, `0009`) |
| **A ROW-level role gate** — `has_role(…, 'manager')` in the policy itself | ⚠️ **`security definer`, stating its own tenancy predicate** | An invoker view is fenced by **every** table it joins, so one over a role-gated table is **empty for the person it exists for** — measured 2026-09-27: zero rows for a cashier against a definer view's one |

⚠️ **Only `waste_line` is in the second row today**, and only `waste_reason_line`
(`0041`) is a definer view. **The bound is a check and not a sentence**:
`supabase/tests/0041_waste_reason_line.sql` asserts that it is the ONLY view in
`public` that is not `security_invoker`, so a second one has to be ruled on.
⚠️⚠️ **That check exists because nothing else can see this**:
`supabase/pgtap/01_rls_coverage.sql` joins `relkind = 'r'`, so a view is invisible to
the RLS guard by construction — which is why the original sentence went unenforced
from the day it was written.

⚠️ **A definer view is not a new trust level here.** It is owned by `postgres` and
bypasses RLS exactly as every `security definer` RPC in this schema does, and
`my_access_requests()` (`0029`) already exists for this precise shape of problem —
*"so the joiner can see a row no policy can ever show them."* What is new is the
spelling.

RLS filters rows, not columns, so "gated on `has_role`" was never a thing Postgres
does. Column grants are the closest built-in, and they fail here for a specific
reason: `supabase gen types typescript` would still emit the hidden columns, so a
staff-role read of `cost` compiles clean and fails at runtime, in front of a
customer. With views the generated type surface genuinely differs and the build
catches it — which is the same argument that put the types in CI (§2.10).

**Adding a second user** (settled 2026-08-14). `workspace_member.user_id` references
`auth.users`, which an owner cannot read, so as originally specified inviting anyone
was impossible.

`workspace_invite` — `workspace_id`, `email` (citext), `role`, `location_ids`,
~~`invited_by`~~ **`decided_by`** (renamed by `0027`, D4), `token_hash`, `expires_at`
(7 days), `accepted_at`, `accepted_by`. An owner or manager calls
`create_invite(...)` ~~under normal RLS~~ and receives a single-use token. The
recipient signs up through ordinary Supabase auth, then calls `redeem_invite(token)`
— `security definer` — which verifies hash and expiry, writes the `workspace_member`
and `member_location` rows, and marks the invite accepted. ~~`auth.users` is never
exposed to anyone.~~

⚠️ **AMENDED 2026-09-18 — TWO SENTENCES ABOVE WERE FALSE OF THE APPLIED SCHEMA, AND
BOTH ARE STRUCK RATHER THAN DELETED.**

**1. `create_invite` is NOT "under normal RLS."** It is `security definer` with the
manager fence written into its own body (`0028`), and it has been since the day it
was written — `0028`'s own header says so, and `supabase/tests/0028` section 4 is the
measurement. The struck phrase describes a design that was never built: `create_invite`
must read and write `workspace_invite` rows for a workspace the CALLER may be a manager
of rather than an owner, and no policy expressible on that table gives the right answer
for both paths in.

**2. `auth.users` is never exposed to anyone — CORRECT ABOUT THE CLIENT, WRONG AS AN
ABSOLUTE, AND `0034` IS WHY IT HAD TO BE RESTATED.** No client role can read
`auth.users`, then or now, and nothing in `0034` changes that: `auth_full_name(uuid)`
is `security definer` over that table and is granted to **nobody** — `revoke ... from
public`, asserted from `pg_proc.proacl`. What is now true is that **four definer
bodies read one field of it** — `raw_user_meta_data ->> 'full_name'` — and **copy that
one field onto `workspace_member.display_name`**, a column every member of the same
shop can already select. So the guarantee v1 makes is narrower and should be read as
written here rather than inferred from the struck sentence: *a client may never read
`auth.users`; a person's chosen name reaches other members of their own shop, and
nothing else about their account does.*

✅ **AMENDED 2026-11-10 BY THE OWNER'S RULING (plan `10.5b-ii`, Q1 and Q2): A NEIGHBOUR'S NAME ALSO REACHES THE KITCHEN
SHE RESERVED AT** — her first name and the first letter of her last name, on that reservation, on the day she collects
it and never after, with her pickups at that kitchen, through a `security definer` function keyed on the kitchen's
members; `reservation.buyer_id` itself stays granted to nobody, and nothing else about her account travels. Built by
`10.5b-ii-b`.

✅ **AND HIS FINAL DESIGN THE SAME NIGHT (plan `10.5b-ii`, the status entry):** the name stays on an order until it is rated, at
most 24 hours after its window; in place of her pickups, **her score** — the share of thumbs up kitchens gave her among her
last 20 — is read by every kitchen she reserves at, after her express yes before her first reservation; she reads her own,
never who gave which. A kitchen may admit only neighbours above a score it picks. All through `security definer` functions:
the thumbs, like `buyer_id`, are granted to nobody. Built by `10.5b-ii-b`. ✅ **Built by `0080`:** `reservation_neighbours(p_workspace_id)` gives a kitchen's members, on each order of its last 30 days, her short name and her score while the order is pending or waits for its thumb — ⚠️ **chosen there: the name is cut from the one name her account keeps** (`auth_full_name`): its first word and the first letter of the second, since the sign-up joins the two boxes into one string and Spanish names do not split on a space, so *Ana María* reads *Ana M.*.

⚠️⚠️ **AMENDED 2026-10-27 (plan `10.1`) — *GRANTED TO NOBODY* IS TRUE IN CI AND FALSE ON THE
HOSTED PROJECT.** There, default privileges grant `anon` and `authenticated` EXECUTE on every
function a migration creates, and `0034`'s `revoke all … from public` removes neither: read
that day, the hosted `auth_full_name(uuid)` may be executed by both, and its body answers the
name of any login whose uuid the caller holds. **CI cannot see this** — its database starts
with other defaults, so `supabase/tests/0034` and `docs/checks/5b-iii-d-1-approvals-contract.sh`
are green over a guarantee the shop does not keep. Today a uuid rarely leaves its own shop; a
reservation will put a buyer's in front of a fonda. **Plan `10.1b` revokes it in the shop**, with
the rest of what the hosted defaults granted (the revision entry of this date). ✅ **Done the
same night by `0071`**: `auth_full_name` is granted to nobody there too, and `_walls.sql` —
asserted in CI, run on the hosted project by `5R-f` — goes red if a signed-in person can
execute it again.

✅✅ **AND THAT NARROWER GUARANTEE IS RULED, NOT INHERITED — 2026-09-18.** The name is
**member-level**, deliberately. ⚠️ **The screen and the policy are fenced differently, and
they always were**: `workspace_member_select` (`0001:532`) admits **any active member**,
while the roster SHEET is manager-and-above by the ruling of the same date, enforced in
`canSeeRoster`. Before `0034` that gap was harmless because the rows were uuids; after it,
the same read carries names. **The gap did not move — what travels through it did.**
⚠️ **Measured, not argued**: under `set role authenticated`, a cashier reads every name in
her own shop, **and zero rows from any other** (`supabase/tests/0034` 7.1 and 7.2).

⚠️ **It was not fenced because there is no cheap fence.** Postgres has no column-level
RLS, so the three available moves are a **column GRANT** — which this very section argues
against by name, since `supabase gen types typescript` still emits the column and a staff
read then compiles clean and fails at runtime in front of a customer — a **second view**,
which is a second copy of the roster, or **narrowing `workspace_member_select`**, which is
the read behind every member's own role lookup. All three are a migration with blast
radius, bought to hide a coworker's first name from somebody standing at the same counter.
**The boundary that carries the weight is the tenant one, and it holds.**

**Delivery is out of band for v1:** the owner sends the code over WhatsApp. That is
one fewer piece of infrastructure standing between here and the pilot, and it is how
a shop with three staff would do it anyway.

⚠️⚠️ **AMENDED 2026-09-13 — THERE ARE TWO WAYS IN, NOT ONE, AND THE ONE ABOVE IS THE
LESS IMPORTANT OF THEM (C11.5 / C11.6).** The paragraphs above describe an
owner-initiated **push**. The decision maker asked for the **pull** as well: the joiner
is given a **workspace code**, enters it, and **requests** access, which the owner
approves. **An invite is simply a request that arrives pre-approved** — so it is one
table and one lifecycle, not two.

**The eight rulings, taken 2026-09-13, all as recommended:**

| | Ruling |
|---|---|
| **D1** | `workspace_invite` gains **`source`** (`'invite'` \| `'request'`); `invited_by` becomes **nullable**, with a CHECK that it is present exactly when `source = 'invite'`. The invariant is the database's, not a rule the app remembers |
| **D2** | **`token_hash` nullable** under the same CHECK. A self-request has no token *as a matter of concept, not of timing*; a dummy would be a unique, never-redeemable secret stored for nothing |
| **D3** | **The 7-day expiry is kept for both paths.** ⚠️ **And the creating RPC must SUPERSEDE any expired pending row** for that `(workspace_id, email)` — because `workspace_invite_one_pending_idx` is partial on `accepted_at is null`, so an expired row **still occupies the slot** and blocks re-asking forever. It cannot be fixed in the index: `now()` is not `immutable` and may not appear in an index predicate |
| **D4** | ⚠️⚠️ **`invited_by` is renamed `decided_by`** — nullable, set at creation for an invite and at approval for a request — and **`accepted_by` keeps its one meaning: who actually joined.** As written, `accepted_by` meant the **invitee** on one path and the **owner** on the other: a semantic overload that reads as correct until someone asks who approved a membership, and then the answer is not in the schema |
| **D5** | The join code is **8 characters, Crockford base32** (no `I`, `L`, `O`, `U`), normalised case-insensitively, `unique`, generated with retry-on-collision. It is read aloud over WhatsApp and typed by someone standing up |
| **D6** | A code is resolved by a **`security definer` RPC taking the WHOLE code**, and **no policy permits a scan** (C11.6 — workspaces are never listed). ⚠️ Such an RPC is an **enumeration oracle by construction**; 8 Crockford characters are what make guessing impractical, and that — not aesthetics — is the reason for the length |
| **D7** | **The two paths may collide on one person**, and the request path **absorbs the invite rather than erroring**: if a pending invite exists for that email, entering the code **accepts it**. An invite is a pre-approved request, so someone already invited who then types the code is simply let in, and is told none of it. ⚠️⚠️ **AMENDED 2026-10-15 (`0055`, the decision maker's ruling of that day): only when Google or Apple verified the address.** An email sign-up needs no confirmation on the live project, so anybody who knew the code and an invited person's address could take the invitation; an email-and-password login now has the invite superseded and files an ordinary request, which the owner approves by name. Redeeming the invite's own token is unchanged |
| **D8** | ⚠️⚠️ **The approval RPC takes `location_ids` and refuses an empty array for `role = 'staff'`.** Staff write only where `member_location` puts them and **RLS enforces it silently** — an approved joiner with no locations opens the app and every write is refused with no message, which looks exactly like the app being broken |

⚠️ **`workspace` gains the join code**; it has no such column today and no migration
adds one. ⚠️⚠️ **AMENDED 2026-09-13 (third entry this date): IT FREEZES ACROSS
`0027`–`0029`, NOT AT `0027`.** Plan task `4.6a` was sized `L` and split three ways on
the day of this ruling, before a line of it was written, and the eight rows above do not
all land in one migration:

| Migration | Plan task | Which of the eight |
|---|---|---|
| `0027` | `4.6a-i` | **`D1`**, **`D2`**, **`D4`**, **`D5`**, and **`D3′`**'s helper — the table, the column and the shared functions |
| `0028` | `4.6a-ii` | The push path: `create_invite` / `redeem_invite`, which call `D3′`'s helper |
| `0029` | `4.6a-iii` | **`D6`**, **`D7`**, **`D8`** — the pull path, its approval, and the joiner's status read `my_access_requests()`, ruled in 2026-09-13 |

**Each row above freezes when ITS migration merges**, and each merges on its own green
run. ⚠️ **So `D6`, `D7` and `D8` stay cheap for two migrations longer than the rest** —
which is worth knowing, and the opposite of what a single number implied.

⚠️ **On an offline write the window is measured from `recorded_at`, not
`occurred_at`** (settled 2026-09-04 — §2.6 carries the rule and the reasoning).
Without that, a shop with poor connectivity has a self-service void that is expired
on arrival, and the row above this one grants a capability nobody can ever exercise.

Corrections are self-service inside the window because the person who made the error
is the only one who reliably knows the right number, and knows it now. Voiding must
be fast and blameless: friction here converts into staff quietly not recording
things, which is the failure mode that destroys the dataset. Reversed lines are
excluded from derived prices and from reports, and remain visible in the audit view.

**A person who belongs to no workspace — the buyer** (ruled 2026-10-27, plan `10.1`; built from
`10.3`). Itacate's neighbour signs in and is a member of nothing. Until this ruling a login with
no membership could only make a shop or ask to join one; she is the first person this document
lets in to stay that way. Each row is the decision maker's ruling or follows from it and from the
sections above; where this revision chose, the row says so.

| | Ruled |
|---|---|
| **Who she is** | A row in `auth.users` and nothing more — Apple, Google or email (plan `10.5`). With no membership, `my_workspaces()` and `my_locations()` return nothing for her, so **every policy in this schema already denies her**, and none is ever written that names her: the two shapes at the top of this section stay the only two |
| **Nothing without an account** | Every door below is granted to `authenticated` and revoked from `public` **and** `anon` — both, because the hosted project hands `anon` EXECUTE by default (the revision entry of this date). Itacate shows nothing before sign-in. In CI this sits beside F9 (no base table) and F11 (no policy to `PUBLIC`) as F12; in the shop, `5R-f`'s seventh group holds it — both run `supabase/pgtap/_walls.sql` (`0071`, plan `10.1b`), whose list names every function a signed-in person may execute, the buyers' door included when it is built |
| **The one door** | What she reads of any business — what is on offer — reaches her through **one `security definer` function** stating its own predicate: only what is on offer now, only what a buyer is shown, ~~**a pin approximate until she reserves and the exact spot only after** (the ruling on maps, 2026-10-26)~~ ✅ **a kitchen's exact pin, before she reserves as after** (RULED 2026-10-28 by the owner, reversing 2026-10-26 — see the revision entry) — a shop's only on its opt-in (ruled for *Ofrecer*, 2026-10-27) — and never a cost, a member or a ledger row. ⚠️ **A function, not a view — chosen here**: it takes her place as arguments, and `0041`'s *only one definer view* stays true. A second read across businesses needs a ruling, as a second definer view does; whether a fonda reads shops' offers through this door is one of the doors plan `10.6` waits on. ✅ **RULED 2026-11-01 by the owner (questions 5 and 6, plan `10.5`): her place is the ~2.2 km square she is in, snapped on her phone, so her exact position never leaves it; the door answers with what is on offer around that square and her phone works out distance and order; a neighbour who declines the permission gives her colonia instead. And the door shows a kitchen's own page — its sentence, colour, cover, logo and dish photos (proposal B), the photos in a private bucket read by nobody signed out — ~~by anyone signed in~~ and, since `0090` (revised 2026-11-20), outside her kitchen only while the door shows them. ✅ **Built by `0076` (plan `10.5-i-a`), before the door:** `kitchen_page`, read by the kitchen's own members and written by `set_kitchen_page` (owner or manager); a photo on each `listing_line`; the bucket `cocina`, written by a kitchen's owner and managers in its own folder (and since `0083` by its helper too). ⚠️ **Chosen there: anyone signed in reads a photo only while the folder names a kitchen that exists** (✅ **narrowed by `0090`, `10.9i-ii`:** outside her kitchen, only while the door shows it — her cover or logo, an open offer's dish, a promotion while shown — and her kitchen deletes a photo nothing names) — so a deleted kitchen's photos leave everyone's reach at once, as a deleted shop's do (`producto`'s read asks for a membership the purge removes) — through `kitchen_folder_ok`, a definer that answers one boolean about a path's first folder and reads no business's rows for anyone; pictures only, 2 MB a file. ✅ **And (ruled 2026-11-01, late) a kitchen that published in the last 14 days with nothing on offer now, with a summary of when and what it usually publishes — never its raw history; after 14 silent days the door no longer returns it.** ✅ **RULED 2026-11-04, night: for the pilot the door takes no area** — every kitchen on offer in the zone reaches her phone, each with the point to draw (her own pin, else Google's 30-day copy, §2.2's *Address search* row), and the phone works out distance and order, so her location — not even her square — leaves it; an area argument returns, defaulted and filtered on our own data, when the zone outgrows one answer. ⚠️ The door never filters, sorts or counts on Google's points (ToS 3.2.3(c)(iv)). ✅ **Built by `0078` (plan `10.5-i-b-i`): `on_offer_now()`**, the name `0072` promised — every active kitchen on offer now or published in the last 14 days, with what it offers line by line (money and quantities as decimal strings), a four-week summary and the point to draw; a census in CI holds Google's point to the one place the door hands it out. ✅ **And `0079` (plan `10.5b-i`)**: on offer means with something left; each line's `quantity` is what is LEFT, a line with nothing left not sent (every Itacate build draws it as *Quedan N*), with how it may be eaten; each offer's *desechable*; each kitchen's methods and ways — never who reserved. ✅ **And `0081` (plan `10.9a-i`): which services a kitchen uses** (the decision maker's rulings of 2026-11-16 and 17) — the door re-made with one key more, `features`, **not a second door**: its loyalty card and its promotions while it turned them on and Wera has them switched on for everyone (`servicio.feature_switch`), never a choice of *off* or *Me interesa*. ⚠️ **Chosen there: never her numbers** — a kitchen's own figures are its owner's alone, so the door never says it reads them. Its choices themselves sit in the closed `servicio` schema (`kitchen_feature`), read by every member (`my_kitchen_features`) and written by its owner (`set_kitchen_features`), beside what it tells Wera about its menu (`menu_request`, `send_menu_request`) — read by Wera alone and sent nowhere |
| **What is hers** | A reservation she made, and its code, reach her through functions keyed on her own `auth.uid()` — the shape `my_access_requests()` (`0029`) already has, *"so the joiner can see a row no policy can ever show them"* — which is no door into anyone else's data. ⚠️ **Chosen here:** a table that belongs to a person and to no workspace (a phone's push token) is not a business table; it sits outside `public` in a closed schema, as `catalogo` and `servicio` do, read and written only through such functions — so `01_rls_coverage.sql` needs no third policy shape. ✅ **Built by `0079` (plan `10.5b-i`)**: `my_reservations()` — the ones still to collect and her last 30 days, keyed on `auth.uid()`, with the kitchen's name, address and page but never a point. ⚠️ **Chosen there: who reserved (`reservation.buyer_id`, a plain id) is granted to nobody** — the kitchen's members read every other column — until the owner rules what each side sees of the other (plan `10.5b-ii`, opened 2026-11-10; drawn the same night with five questions to him, and built by `10.5b-ii-b` as he rules) — ✅ **ruled 2026-11-10 (Q1–Q2): the kitchen she reserved at sees her first name and initial and her pickups there, on the day she collects only, through a function — `buyer_id` stays granted to nobody** (the amendment under the name guarantee, above); ✅ **his final design the same night: the name until the order is rated, and her score — the share of thumbs up kitchens gave her — in place of her pickups, read by every kitchen she reserves at after her express yes, and by her, never who gave which** — ✅ **built by `0080` (plan `10.5b-ii-b`)**: `my_standing()` and `give_my_yes()`, keyed on her id. ✅ **And the push token, built by `0092` (plan `10.5b-v-ii`)**: `servicio.push_token` with the kinds, her switches, each message and the taps' counts beside it, reached only through `register_push_token`, `retire_push_token`, `my_notification_kinds`, `set_notification_switch` and `count_notification_tap`, keyed on her id. ✅ **And her answers to promotions, built by `0093` (plan `10.5c-ii`)**: `servicio.consent` (each yes and each no, only ever added to) and her place in each campaign, reached only through `set_my_consent`, `my_consent` and `count_campaign_tap`, keyed on her id. ⚠️ **Chosen there: the rule above reaches four tables no client reads** — her express yes, the fonda's thumbs, her stars and Wera's own switches sit in the closed `servicio` schema, read and written only through functions, so neither `01_rls_coverage.sql` nor the isolation suites needed a policy that admits nobody |
| **What she writes** | Reserving, cancelling, *Recogí*, a rating: `security definer` RPCs that check the caller, as `request_access` does for a joiner. The seller's side of a reservation belongs to the seller's workspace, under its ordinary policies. ✅ **Built by `0079` (plan `10.5b-i`)**: `reserve_plate`, `cancel_my_reservation`, `confirm_my_pickup` — up to three still to collect (the owner, 2026-11-10); the seller's side is `reservation` and `reservation_line` under `listing`'s walls (`my_locations()`), handed over by any member (`hand_over_reservation`), with − and + by the owner or a manager (`set_listing_quantity`) — and since `0082` (`10.9b-i`) by a kitchen's helper too. ✅ **The rating, ruled 2026-11-10 (plan `10.5b-ii`, Q3): one to five stars, tags from a closed list and a note only Wera reads, written through one function after a pickup; the kitchen reads its own through one function — from five, the day after, never who. Built by `10.5b-ii-b`**. ✅ **And the seller's side, his final design the same night:** a thumb with labels from a closed list on each order, by any member, through one function; a kitchen's setting admitting only neighbours above 75, 80 or 85%, refused in `reserve_plate`; one reservation until her first pickup (trust that grows); **the kitchen's cancel built and refused for everyone while a switch kept outside the apps is off** — its window and its penalty after the pilot's numbers — ✅ **built by `0080` (plan `10.5b-ii-b`)**: `rate_kitchen`, `my_kitchen_ratings` (from five, the day after, never who) and the door's stars from five, counted the day after too; `rate_neighbour` (each label only where it can be true; a plate that *se liberó* and goes 24 hours unrated counts as *No se presentó*, read at count time); `kitchen_page.min_score` and `reserve_plate`'s `TD020`, its express-yes refusal `TD021` and its limit of one or three; `cancel_reservation_as_kitchen`, `TD023` while `servicio.feature_switch`'s `kitchen_cancel` is off; and `servicio.apartados_por_semana()`, his analytics, granted to nobody |
| **One login, three apps** | Supabase links one email to one `auth.users` row, so a shopkeeper who reserves an itacate is one login, not two. **Deleting it in any app deletes it in all** — and a sole owner's shop or fonda with it, which `delete_my_account` refuses without that business's typed name (`TD007`, `0053`). ⚠️ **Measured 2026-10-29 (`10.4a`): it checks every business she is the only owner of against ONE typed name, so with a shop and a kitchen no name matches both — `TD007` every way, and the login stays.** ✅ **RULED 2026-10-29 by the decision maker: the screen names every business that goes with the account, and she types each one's name** — ✅ **built by `0073` (plan `10.4b-i`)**: `delete_my_account(p_shop_name, p_business_names)`, and each business she is the only owner of takes one typed name, so a build that sends one name deletes at most one business and a one-shop account is deleted as before; Wera's Ajustes and welcome screen name every business that goes. ✅ **RULED 2026-11-04 by the decision maker: Itacate's *Eliminar mi cuenta* names every business the same way** (plan `10.5-iii-b`); **and one kitchen can be deleted without the login** — *Eliminar esta cocina* in Wera Cocina, one function beside `delete_my_account` that runs its purge for that business alone, after its typed name (plan `10.5-iii-c`) — ✅ **built by `0077`: `delete_my_business(p_workspace_id, p_business_name)`, a kitchen only (a shop is refused `TD013`), `TD012` for a business not hers alone, `TD007` for a name that does not match; by email, `docs/runbooks/delete-a-kitchen.sh`**. The account's deletion is unchanged: a business cannot outlive the only login that owns it |

### 2.8 Screens

Three capture screens that *feel* like distinct modes, sharing one engine underneath.

| Surface | Job | Notes |
|---------|-----|-------|
| **Home** | Today's sales total and count, ~~anything expiring within 48h~~, **and the way into every module** — plus **the dead-letter banner, and it is the only screen that carries it** | ⚠️ **Since 2026-10-27 (`10.0a`) the next pickup and *Rescatado* are not drawn: *Te lo compro* is paused — see the revision entry.** ⚠️⚠️ **REDRAWN 2026-10-16 ON THE DECISION MAKER'S RULING (`8g`) — see the revision entry.** *"I need to increase the engagement with the app … make my Inicio screen more 'adictive'"*: the takings ROLL as a sale lands, with the best day of the same weekday and a streak of days selling; Vender, Comprar and Desperdicio as three coloured doors; the three newest sales; the next Te lo compro pickup; savings (*Ahorro en compras*, *Rescatado*) as they become readable; and every other room — Productos, Proveedores, Números, Lo último, Solicitudes, Ajustes — in a grid, *Más*. **State still comes first.** The banner now draws IN the screen and pushes it down, only when there is one, instead of floating over a reserved room. Nine doors, pinned by `app/test/inicio.test.ts`. ⚠️⚠️ **AMENDED AGAIN 2026-09-22, BOTH HALVES, ON THE DECISION MAKER'S INSTRUCTION — see the revision entry.** The 48-hour expiry block is **withdrawn for the pilot** (*"let's drop it for the pilot then"*): nothing fills it, because expiry dates are not captured and no family carries a lifespan. And the sentence at the end of this cell reversed: *"deliberately not a place where sync failures surface"* became **Home only** (*"let's keep it Home Only"*), which is where C11.9's banner now draws and the only place it does. ⚠️ **AMENDED 2026-09-17.** Was *"Shows state, not just doors. No nav panel here — redundant."* **State still comes first and that half is unchanged** — the takings and the expiries sit above anything tappable. What changed is the prohibition: Inicio carries **Vender, Comprar and Desperdicio as large cards**, plus rows to **Productos and Proveedores**, because the tab bar is capped at four by C12.1 (icon *and* word, and five Spanish words do not fit 390 px). The redundancy the original sentence feared is real and is paid for on purpose: it buys a fifth and sixth destination that otherwise have no home. ⚠️⚠️ **AMENDED AGAIN 2026-09-26 — THERE IS A SIXTH DOOR AND IT IS NOT A MODULE: `Lo último`, the list of recent documents (`5h-ii-a`), drawn as a THIRD ROW between Productos and Proveedores.** It is how `5h-ii-b`'s `Corregir` and `Eliminar` are reached at all, and it came out of the área 6 round rather than out of this document — *"Most likely the user will realize if he looks at his purchase history for the last week/couple of days."* ⚠️ **This sentence's own claim still governs and is why the door is legitimate: *the way into every module* is a FLOOR and not a ceiling.** ⚠️ ~~The placement is a decision taken on the owner's behalf and is parked in the plan's ⛔ DECISIONS OWED~~ ✅ **RULED 2026-09-28 by the decision maker — *"Leave Lo último on Inicio as recommended."*** See the revision entry, and `app/test/inicio.test.ts`, which pins the count at six and says a seventh is a decision. ⚠️⚠️ **AMENDED AGAIN 2026-09-28 — A SEVENTH DOOR, `Números`, a row drawn LAST**, on the decision maker's ruling of that day: §2.8's own table lists Números as a screen and it had no way in. The suite now pins seven and says an EIGHTH is a decision. ~~Deliberately *not* a place where sync failures surface~~ — **reversed 2026-09-22; see below** |
| **Vender** | The dominant loop; persistent primary action, thumb-reachable everywhere | One tap from cold open; two taps to a committed single-item sale |
| **Comprar** | Provider context, price prefill from history, **optional expiry — ⚠️⚠️ LATENT, NOT BUILT, ON THE DECISION MAKER'S INSTRUCTION OF 2026-09-25** | Episodic — not tap-optimised. ⚠️⚠️ **THE EXPIRY INPUT IS DELIBERATELY UNBUILT AND THIS CELL IS WHAT STOPS THE NEXT READER BUILDING IT.** His words, 2026-09-25: ***"We'll leave the expiry input latent until we have some feedback from the pilot."*** ⚠️ **He was asked whether to STRIKE the phrase and said neither** — not struck, not deferred to a date, **latent pending an event**, which is the shape `Costos` carried (*"we will need to understand the interactions"*). The ruling behind it is 2026-09-21's: *"we will not capture expiry date for now"*, because shelf life is to be DERIVED — see the plan's `7e`. ⚠️⚠️ **NOTHING IS BROKEN AND NOTHING IS MISSING DOWNSTREAM: `purchase_line.expiry_date` is applied (`0003:197`) and `record_purchase` carries ADR-017's three tiers (`0018:112`), so a delivery that sends no date still gets one wherever a family has a lifespan.** Tier 1 — the date read off the box by a person — is the only tier that needs a control, and it is the one that is latent. ⚠️ **This cell lagged that ruling for four days** while the Home row above was struck for its sibling on 2026-09-22, and `5g-ii` found it by reading rather than by any check — **the tenth stale-copy defect in this repository and the first in this file** |
| **Desperdicio** | ~~Reason-first waste entry~~ **Two doors: *Tirar*, the shop's own write-off, and *Te lo compro*, a request for Wera to collect** | Feeds the analytics asset. ⚠️⚠️ **PAUSED 2026-10-27 (`10.0a`) — see the revision entry: *Te lo compro* is not drawn, so the screen is *Tirar* for every role, and no address is asked first.** ⚠️⚠️ **AMENDED 2026-10-16 ON THE DECISION MAKER'S RULINGS — see the revision entry.** Tirar opens on the catalog with `caducado` and *hoy* already chosen and shown on the bar, a per-line expiry, and the day (`0057`); the cause is no longer asked first, and `record_waste` still refuses a line without one. *Te lo compro* is owners and managers only, inside the service area (`0058`–`0060`) |
| **Catálogo** | Product create/edit; units ~~and pack size~~ set once here. ⚠️⚠️ **AMENDED 2026-10-17 ON THE DECISION MAKER'S RULINGS (`8g`)**: *Productos* shows the shop's families as AISLES across the top (in the starter catalog a family is a category — *Refrescos*, 126 products), in a list or a mosaic each phone remembers, and a tap opens the **product's page** (price, *Te cuesta*, *Ganas*, the week, the rest of its aisle) — La Familia is gone. *Editar* carries the name and the aisle of the shop's OWN product only; **a product from Wera's catalog keeps its name and its picture** and offers *Ya no lo vendo* instead. No IVA and no pack size on any form (*"We will not use IVA input for now"*; the stored figures are untouched). ⚠️ **AMENDED 2026-11-28 ON THE DECISION MAKER'S RULING OF 2026-11-27 (Step 14, call 10; plan `14.5`): how a product ARRIVES is on its page** — *Te llega · En caja de 13 kg*, changed by the owner or a manager in the counter's own pad — and asked at every delivery in Comprar's pad, where it happens (*Llegaron 2 cajas*). It is `0101`'s `pack_word` beside `pack_size`, re-read as how many of the product's SELL units one pack holds; `record_purchase` is unchanged and the phone multiplies. Still no *Piezas por paquete* box on Editar's form. The price is changed on the page, with what it would earn. ✅ **Photos since `8o` (2026-10-18)**: Wera's on every catalog product, the shop's own optional on Crear and Editar (*Tomar foto*, *Quitar foto*), its initials otherwise (C8.14); 160 px in every list, 720 px on the page and in the mosaic, each downloaded once and kept on the phone; an aisle wears one of its products' photos | Manager+ |
| **Proveedores** | Provider directory | Own screen |
| **Números** | Three questions (§2.9). ⚠️ **Since 2026-10-20 (`8g`) it opens on a CENTRE**, on the decision maker's rulings of that day: *Tu mes* — sold, bought and thrown away in the three counters' colours, against last month in pesos and words (the month under way against the same days of the last), never a percentage; a new shop's first week; *Descubre*, discoveries from the shop's own data, each with one line of what it is for and never a tip about a supplier or an order quantity; and what opens as the shop's history grows. *Vendiste* opens the per-period bars and table. **On Mondays to Wednesdays, *Tu semana*** — last week as four cards, offered from Home until the phone opens it | ~~Manager+~~ ⚠️⚠️ **EVERY ROLE — AMENDED 2026-09-28 ON THE DECISION MAKER'S RULING**, because this cell disagreed with §2.7's matrix (*"● assigned locations"* for staff) and the schema sided with the matrix: a cashier reads her own stores' sales by RLS. Reached by a **seventh row on Inicio** — see the revision entry |
| **Ajustes** | Workspace settings | Sheet, not a screen |

**Comprar has three price states, and they must look different** (settled
2026-08-14, from §2.3's provider pricing model):

| State | Renders as |
|-------|-----------|
| This provider has sold you this product before | Prefilled with the last price paid, editable |
| **New pairing** — you have bought this product, but never from this provider | **Empty and required**, visibly distinct from a prefill. Never the other provider's price |
| Brand-new product | Empty and required, same treatment |

The middle state is the one that matters. A supplier price is a fact about a
relationship, not about a product, so prefilling across providers would be a guess
presented as a memory — and the operator would accept it, because it looks exactly
like the case where the system knows. An empty required field asks a question; a
wrong prefill answers one nobody asked.

**Error prevention.** In open mode with prefilled prices, a cashier meaning 1.5 kg
who types 15 produces a transaction that is syntactically perfect, prices plausibly,
and silently corrupts stock, margin and waste analytics. Three guards, none blocking:

- **Magnitude warning** — flag any quantity or unit price beyond ~3× the trailing
  median for that product. Seeded from *purchase* history rather than sales, so it
  works from day one.
- **Unit-aware input** — ⚠️⚠️ **AMENDED 2026-09-24 ON THE DECISION MAKER'S
  INSTRUCTION, AND IT IS A REVERSAL RATHER THAN A WIDENING.** ~~stepper for discrete
  units, decimal keypad for weight and volume. Never the same control for both.~~
  **EVERY product carries BOTH, and switching between them is one tap.** His words:
  *"Amend it to say both, this should be easily switchable and configurable. The step
  for the stepper and essentially any product qty can be set by keypad. If a user
  wants to sell 15 manojos of cilantro, he shouldn't have to click the stepper 14
  times."* ⚠️ **The unit is still rendered large beside the field**, which is the half
  of this sentence that was never in question.
  ⚠️⚠️ **THE EXAMPLE IS A DISCRETE UNIT, AND THAT IS THE WHOLE POINT.** The original
  sentence reserved the keypad for weight and volume on the assumption that a count
  needs no fractions — true, and irrelevant. **A keypad is not about precision, it is
  about MAGNITUDE**: there is no half a manojo, and there are fifteen of them.
  Fourteen taps at a counter is the tap budget this section exists to protect, spent
  on the one product shape nobody thought to check.
  ⚠️ **What survives of the original rule is the reason it was written**: the two
  controls are for two different acts — the stepper for *one more of the usual
  amount*, the keypad for *this exact number* — so they must be distinguishable and
  reachable, not a single box that behaves differently depending on the product.
  ⚠️⚠️ **AND THE STEP ITSELF IS CONFIGURABLE ALREADY, THROUGH THE PRICE UNIT.** The
  step is `unit.factor_to_base` for the variant's `price_unit_code` (C3.8), and a
  shopkeeper chooses that unit when creating or editing the product — so *"the step
  can be set"* needs no new affordance: pricing *por cuarto* makes the step 250 g and
  pricing *por kilo* makes it a kilo. **A step set independently of the price unit
  would be a different thing and is NOT read into this amendment** — see the plan's
  `5f-ii` row, which records that reading and does not build it.
- **Review before commit** — the commit gesture confirms a line list with totals, not
  a bare number.

Deliberately excluded: confirmation dialogs on every entry. Dismissed reflexively
within a day, then provide only the appearance of a check.

**Where failures surface — the vendor, not the merchant.** The device shows one thing
about sync and one only: an *unsynced count*, never a confirmation the database has
not given (§2.6). ~~Permanent failures do not appear on Home at all.~~ ⚠️⚠️ **AMENDED 2026-09-22: permanent failures appear on HOME AND NOWHERE ELSE**, as C11.9's dead-letter banner — a count, a value and *"avísanos"*, manager-and-above, **never a list and never an `error_code`**. The reasoning below is why the amendment is that narrow rather than a reversal: what this paragraph refused is a PILE the merchant cannot act on, and a receipt saying *tell us* is not one. Home is the screen somebody opens between customers; Vender, Comprar and Desperdicio are the ones in use mid-sale, and they carry nothing. The merchant did
not cause a `42501`, cannot diagnose it, and cannot act on it — a list they cannot
act on becomes furniture within a week, which is the same failure as the confirmation
dialogs rejected above, relocated. Dead letters go to the operator of this system via
§2.10's nightly check, and Home stays single-purpose: today's takings and what is
about to expire.

The corollary is an obligation, not a saving. "It lands on our side" is only true if
someone is on that side. The alerting destination and its owner are §8 follow-ups,
due before the pilot ends — during the pilot the schema owner is standing in the
shop (§5), which conceals the gap for exactly three days.

### 2.9 Analytics

⚠️⚠️ **AMENDED 2026-09-14 on the decision maker's instruction, after the área 9 interview.
THE FIRST QUESTION IS RETIRED RATHER THAN RE-MEASURED**, and the three below are the ones he
asked for in his own words: *"Números is charts and tables about their transactions … it
doesn't have to be very robust nor sophisticated for now."*

| Question | Measure | Why this one |
|----------|---------|--------------|
| What am I selling, and what did it bring in? | **Quantity sold** in the variant's own unit, and **GROSS revenue**, per **variant** and per **family**, daily | The two numbers he named first. Quantity is the one measure C8.6 cannot corrupt: it has no cost in it |
| How have my prices moved? | **Purchase and sale unit price over time, per variant**, with a **% change** card over the current month, 1, 3, 6, 9 months and **YTD**. ⚠️ **Both sides WITH IVA on one chart** — ruled 2026-09-28 (`7b`); the price is the last one typed on each day, not the day's average | Both sides of the price, because a shop this size negotiates its purchases and re-marks its shelf in the same week. Read from the **ledger**, not from `price_list` — that table holds the *intended* price |
| What am I throwing away? | Waste **quantity** by product. ⚠️⚠️ **Its COST half is broken under C8.6** — see the warning below | The reorder-quantity signal. Kept as a question, and it gets **its own visual** rather than being folded into any other number |
| ~~What made me money?~~ | ~~Gross margin by product, net of tax~~ | ⚠️⚠️ **RETIRED 2026-09-14.** *"We won't derive the profit so let's ignore margins for now."* Not a preference alone: **under C8.6 the app cannot attribute a piece's cost to the whole item it was cut from**, so per-piece profit is **not derivable from anything the ledger stores**, and `product_margin_daily` (`0009`) returns **100 % margin** on a despiece line while the whole item's cost never enters COGS at all |
| ~~What stopped selling?~~ | ~~Velocity vs trailing average~~ | **Not retired — absorbed.** `product_velocity_daily` (`0013`/`0014`) is the view behind row 1, and its trailing columns still answer this. It survived C8.6 for the reason row 1 does: *"there is no cost column for it to fail open on"* |

⚠️⚠️ **THE WASTE MEASURE IS BROKEN THE SAME WAY THE MARGIN ONE WAS, AND NOBODY HAD WRITTEN IT
DOWN UNTIL 2026-09-13.** *"Waste cost as % of purchases, by product"* fails twice over on a
despiece: the numerator reads `unit_cost_net_per_base` off the movement, which for a shortfall
lot is **zero**, so throwing away a cut piece costs **$0**; and the denominator is purchases
**of that product**, which is also zero, because the shop buys whole items. **The headline is
0 over 0.** The quantity half is sound and is what the visual shows until a decision is taken
about the rest.

**Revenue is GROSS of IVA** (ruled 2026-09-14). `workspace.prices_include_tax` defaults true,
so the price typed into the catalog already contains the tax and gross is the number that
reconciles against the cash in the till. Net stays available beside it — the ledger stores the
per-line split (§2.5), so this is a presentation choice and not a loss of information.

**The grain is DAILY and the client rolls it up** to the Daily / Weekly / Monthly switch he
asked for, and computes the % windows. A period baked into a view is a migration every time
he wants a different card, and *"make a good guess for this initial version, we will improve
it afterwards"* is precisely the answer that changes after a pilot.

**Números also hands over the raw rows.** A download of the transactions breakdown — every
transaction **and the waste** for a given month — is part of the screen, not a later feature:
it is what an owner who has always used a notebook checks the app against.


SQL views over the ledger, so reports cannot drift from transactions. Nightly
materialised rollups per workspace and product, with the current partial day unioned
live. Totals remain as a header strip for reassurance; they are not the product.

**Scope: consolidated by default, with a location filter** (settled 2026-08-14).
These are business questions and the owner owns both stores, so the consolidated view
is the answer to the question actually being asked; per location is the drill-down. A
manager scoped to one location sees only theirs, by RLS rather than by a setting.

**One catalog per workspace, shared across locations** (settled 2026-08-14). Two
stores under one owner carrying different goods is a merchandising difference, not a
catalog difference — and stock is already per location, which covers "we don't carry
that here" without splitting anything. Splitting the catalog would double the owner's
maintenance to express something the ledger already expresses.

**A shop STARTS from a catalog we maintain, and its rows are not the shop's to
delete** (settled 2026-09-23, on the owner's ruling). A workspace is seeded from a
prebuilt catalog rather than opening empty; the merchant adds families and variants of
his own on top, and **deletes only what he made** — which removes it from the catalog
and leaves it in the transactions and every historical read, because that is what
`is_active` already does and neither catalog table has a delete policy. **A prebuilt
row offers no delete at all**, and no disable either: it is the same fence
`canWriteCatalog` applies to a role, applied to a row.

⚠️ **This is still ONE CATALOG PER WORKSPACE and it does not reopen the paragraph
above.** The prebuilt rows are COPIED INTO the workspace, not referenced across
tenants: every line table's composite foreign key is `(id, workspace_id)` and every
policy is `workspace_id`-scoped, so shared rows owned by nobody are not representable
here and are not what this means. The catalog still belongs to the merchant.

✅✅ **THE MARKER AND THE FENCE ARE APPLIED AS OF `0042`, 2026-09-27** —
`product_family.is_prebuilt` and `product_variant.is_prebuilt`, both `not null`,
defaulting to **false** so every row the app inserts is the shop's without the app
saying so. ⚠️ **A BOOLEAN AND NOT AN `origin` ENUM**, ruled by the owner that day: an
enum crossing the wire as a label rather than a member is a bug no typecheck can see,
and this matches `provider.is_generic`, the schema's existing answer to the same
question. The seed is still a later job — `docs/PLAN.md` `6c` shipped the marker, the
fence and the restored delete, and named the onboarding as out of scope.

⚠️⚠️ **AMENDED 2026-10-14 (`0054`, the decision maker's ruling of that day): A PREBUILT
ROW CAN BE RETIRED.** Onboarding stopped offering a per-product list (*"just let the
user pick one giro or more"*), so a shop brings every product of a giro and retires
what it does not sell afterwards, as it retires its own. The marker still refuses a
DELETE and a demotion to the shop's; the retire branch below is struck.

⚠️⚠️ **THE FENCE IS A TRIGGER ON A TRANSITION AND NOT A POLICY PREDICATE ON A ROW, AND
THAT IS THE LOAD-BEARING SENTENCE OF THIS SECTION.** `catalog_prebuilt_stays()` ~~refuses
`is_active` going **true→false** on a prebuilt row, and~~ refuses the marker being handed
back to the shop. It does **not** touch anything else, so a prebuilt product is renamed
and repriced freely — which is the whole reason for importing one. ⚠️ Putting
`is_prebuilt = false` into `product_variant_update`'s `using` clause reads correctly,
refuses the retire, and also stops the shopkeeper pricing an imported product —
**silently, as a 200 with an empty array**, because a `using` clause makes the row
invisible rather than refusing the write. **No policy in this schema changed for this.**

⚠️ **The refusal is `restrict_violation` — SQLSTATE 23001, an HTTP 400 over PostgREST**,
neither a 403 nor a 409. ⚠️ **And the fence is one-directional**: prebuilt→shop is
refused, shop→prebuilt is allowed, because nothing can mark a row prebuilt except an
insert that says so or that update — fencing both ways leaves a future import no way
in. `provider_protect_generic`'s own asymmetry, for the same reason.

⚠️⚠️ **THE MARKER WENT IN BEFORE ANY SEED, WHICH IS THE SAFE ORDER AND NOT THE ONE THIS
PARAGRAPH USED TO REQUIRE.** ~~The marker and the fence go in **with the migration that
first seeds a catalog, never after it**~~ — the stated reason was that *a shop seeded
before the marker exists has rows that can never be told apart again*, which forbids
marker-AFTER-seed and says nothing against marker-BEFORE-seed. The literal wording was
stricter than its own reason and would have read as forbidding `6c`; **corrected
2026-09-27 by the row the sentence itself named as the owner.**

⚠️ **What the existing rows became is the owner's ruling of 2026-09-24, not an
inference:** *everything present when the marker ships is NOT the shopkeeper's;
everything created through `Agregar` afterwards is.* `0042` writes no `update` to
achieve it — an `update` would stamp `updated_at` on every row in every shop — so
`pg_attribute.attmissingval` is the only record that a row predating the column is ours.
⚠️ **It means nothing already in the pilot shop can be retired from the app**, which he
accepted on the ground that those rows are *"merely indicative"*.

✅ **THE CATALOG WE MAINTAIN LIVES IN ITS OWN SCHEMA, `catalogo`, AS OF `0044`, 2026-10-01**
(`docs/PLAN.md` Step 9). Four tables: `tag` (a **giro** or a **categoria**), `family`,
`product`, `product_tag`. **A giro is a tag, not a table**, because the giros overlap: *Huevo* is
one product tagged Abarrotes, Cremería and Pollería, never three rows that drift apart.
⚠️ **The schema is outside `public` on purpose**: the template belongs to no workspace, and the
RLS guard admits exactly one unscoped table in `public` (`unit`). `catalogo` is not exposed to
PostgREST, and no client role holds USAGE on it. Its only doors are three `security definer`
functions: **`catalog_template()`**, which reads the whole template as one JSON object for the
phone to persist; **`import_catalog(workspace, tags, exclude)`**, which is fenced at manager and
copies rows in with `is_prebuilt = true`; and, since `0063` (plan `8o`), **`catalog_image_path(
product_variant)`**, a PostgREST computed column that hands one imported row the path of Wera's
photo of its template product — one text, for a code the caller's own row already carries. **Copied, never referenced, still**: nothing in
`public` holds a key into `catalogo`. An imported product records only
**`product_variant.template_code`**, a code that is set once. That code is how a picture
assigned later (C8.14) finds its way to every shop's copy — and since `0063` it does: Wera's photo
is `catalogo.product.image_path`, two files in the private bucket `catalogo` that every signed-in
person reads and only the service role writes (`docs/runbooks/catalog-photos.sh`), reached by
every shop that imported the product on its next catalog read. **Nothing is copied.** A product
the SHOP made may carry its own photo, `product_variant.image_path`, in the bucket `producto`
under the shop's own folder (members read, owners and managers write). ⚠️ **A prebuilt row keeps
Wera's name and Wera's photo** — `product_variant_wera_keeps`, a trigger, because a policy sees a
row and not a transition — while its price, IVA, aisle and retirement stay the shop's. A product the shop already has by name,
or whose family there holds another dimension, is **skipped and counted, never merged**.
**The template carries no price.** The template enforces two rules the shop's own tables cannot:
**one dimension per family (C8.5)**, and **a base unit that is a base**.

**Cross-workspace benchmarking.** The eventual insight product needs to read across
tenants, which is what RLS forbids. Resolution is one deliberate door, never a
weakened policy: a scheduled `service_role` job writes de-identified aggregates into
a separate `analytics` schema — salted surrogate workspace keys, no provider names,
no absolute prices, ratios and medians only. Application clients never touch it. A
**k ≥ 5 floor** applies to every published aggregate; without it the first three
customers can each derive the other two. **Nothing here is built in v1** — what *is*
done now is the one-paragraph data-use clause in the terms.

### 2.10 Tests

| Suite | Asserts | Where |
|-------|---------|-------|
| **RLS coverage** | Structural: every table in `public` has RLS enabled and at least one policy whose predicate is scoped by a tenancy helper (§2.7). Fails the build on a table shipped without one. **The requirement is the structure, not a policy name** — see the naming note in §2.7 | pgTAP |
| RLS isolation | For every table: a user in workspace A reading or writing workspace B gets zero rows and a rejection | pgTAP |
| **Location isolation** | Staff assigned to location A see zero rows from location B; a staff `record_sale` against an unassigned location is rejected; a manager sees both | pgTAP |
| Ledger invariant | `sum(movements) = batch_balance` across randomised purchase/sale/waste/transfer/reversal sequences, per location | pgTAP + nightly prod |
| Money and units | 1 kg in, 100 g × 10 out → exactly 0. Case of 24 at $12 → $0.50/can. 16% inclusive → net to the centavo | pgTAP |
| **Paired arithmetic** | `packages/money/cases.json` — **one data file**, read by both the pgTAP suite and Vitest, asserting equality to the centavo. Not two copies of the same expectations | pgTAP + Vitest |
| **Failure path** | A rejected sale yields exactly one `failed_write` row, one linked compensating movement, and a balance matching the shelf | pgTAP |
| **Replay** | Dead-letter → downgrade → replay produces net movement exactly equal to the original sale, with full revenue and batch attribution, and `sum(movements) = batch_balance` still holding. The replayed row keeps its **original `occurred_at`**, not the replay time — so the recovery lands in the period the sale actually happened | pgTAP |
| Concurrency | Two sessions, last unit, enforcement on → exactly one succeeds. Two identical calls, same id → exactly one row | TypeScript, two connections |

The RLS-coverage suite is structural on purpose: it is ten lines, it needs no
knowledge of the domain, and it catches the single likeliest defect a new
contributor introduces — a table shipped without a policy — without anyone having to
notice it in review.

Broad client-side testing is skipped for v1: a suite over a thin UI is a poor use of
a small team's attention when correctness sits one layer below it. **`packages/money`
is the exception and is not negotiable** — it is not UI, it decides what a customer
is charged, and it is half of the only duplicated logic in the system.

⚠️ **The word doing the work in that sentence is *broad*, and §2.11's table lost it
until 2026-09-07.** The line is not between `packages/money` and everything else; it is
between **a test that pins a value** and **a test that pins a layout**. A unit test is
in scope where it asserts something a customer sees or the ledger stores — the money
formatter and its centavo-hiding rule, unit conversion, the offline outbox's three
states. It stays out of scope over rendering, navigation and appearance, which is where
a UI suite spends the most and earns the least.

**Why the boundary is drawn there rather than at a package name.** `app/**` is the one
workspace §9's rule — *a file is not evidence; a green CI run is* — has never reached,
because neither existing workflow watches it. The workflow that closes that gap ships in
build step `5a`, and **a typecheck alone cannot fail on an app that charges the wrong
amount**: it asks whether the code makes sense to the compiler, not whether it is right.
A green that can only ever mean *"it compiled"* is the shape of reassurance this
architecture was written to distrust.

The case table is a *data file* rather than two test suites that happen to agree.
Duplicated expectations drift silently and each copy looks correct on its own; a
single `cases.json` read by both sides makes drift structurally impossible instead of
merely tested for.

**Review discipline.** One named person owns the schema, and no migration merges
without them reading it. The seven one-way doors (§4) get disproportionate scrutiny;
everything else ships on available confidence. Every RPC review checks the
location-validation statement in §2.6 first.

**When the owner is away** (settled 2026-08-14). There is no second reviewer, and
naming one would be theatre. **If the owner is unavailable beyond 48 hours,
migrations do not merge — the branch waits.** A junior is explicitly *not* the
backup: making them one dissolves the seam the whole structure rests on, and it does
so at the exact moment nobody is watching.

This is affordable because CI is the substantive gate — RLS coverage, isolation,
invariants and `db reset` on every PR — and because migrations are small. The
residual risk is onboarding time for a future second reviewer, mitigated by recording
a 20-minute walkthrough of `0001`–`0004` while the reasoning is still fresh. Revisit
once a junior has six months.

**Team shape** (settled 2026-08-14, revised the same day). One developer, joined by
two juniors hired no earlier than the completion of build-order step **5a**, so they
arrive to a working RPC surface *and an established client pattern* rather than to an
empty repository where the only way to be useful is to invent writes. The original
gate was step 4, which would have delivered the RPCs but left the conventions to be
invented four times in parallel. The
seam is structural, not cultural — juniors cannot be expected to know which files
are dangerous:

| Path | Owner | Contents |
|------|-------|----------|
| `supabase/**` | Schema owner | Migrations, RPCs, policies |
| **`packages/money/**`** | **Schema owner** | The TypeScript half of §2.6, and `cases.json` |
| `app/**` | Juniors | Screens, components, navigation |

**Why `packages/money` is a third line and not part of `app/`.** The seam exists
because juniors cannot be expected to know which files are dangerous — and under a
two-line split, the most dangerous file in the repository sat on their side. A junior
fixing a formatting bug in a money module would land beside the rounding rule, and
the two failing cases that resulted would most naturally be *fixed by updating the
expectations*. The device would then charge one number while Postgres stored another,
in a direction nothing logs — and the mechanism built to detect the drift would have
been edited in the same commit as the drift. Moving it out means the junior opens
`@rmt/money`, finds a package they do not own, and the review routes to the person
who wrote the SQL. The seam stops depending on anyone recognising danger, which was
the entire point of making it structural.

Generating the TypeScript from the PL/pgSQL was considered and rejected: a week of
build tooling to guard ~150 lines that change twice a year, producing a generator
that then needs its own tests.

Enforced by CODEOWNERS as a merge block, with generated TypeScript types
(`supabase gen types typescript`) committed in CI so a schema change breaks the
build rather than the pilot. The owner writes the **foundation and Vender** (steps
5a–5b) as the reference implementation; step 6's four screens are then independent,
pattern-following work. Note that a screen is not a pattern — if step 5 ships only a
screen, step 6 is four copy-pastes of it and step 7 inherits four dialects. What
makes step 6 parallel is `src/ui`, `src/api` and one page of written conventions,
which is why §3 names them as deliverables. ⚠️ **Amended 2026-09-13: the three are
still required and the STEP THEY LAND IN CHANGED.** `src/ui` and `src/api` are built
across `5d`–`5h` against screens that exist, and the conventions describing them are
written at **`5b.5`** (`src/api`, done 2026-09-18) and **`5h.5`** (`src/ui`, once
primitives exist) — both before step 6, which is what this paragraph actually
requires. ⚠️ **Amended 2026-09-18**, and the sentence it replaced named only `5b.5`:
see §3 and the revision entry.
The claim here is about ORDER RELATIVE TO STEP 6, not about the letter `5a`. If a junior ever needs to write a
migration, that is a missing RPC — a design bug, not a permissions problem.

### 2.11 Client architecture

The first draft specified the client as one word. That is how you get four screens in
four dialects and a junior inventing a cache. Settled 2026-08-14:

| Layer | Choice | Why this one |
|-------|--------|--------------|
| Navigation | **Expo Router** | File-based. A junior maps screen to file without a routing lesson |
| Server state | **TanStack Query, exclusively** | Staleness, refetching and invalidation are exactly what hand-rolled fetching gets wrong. §2.6 already requires reads served from cache with *visible* staleness; this provides that flag rather than reinventing it |
| Write path | **`src/api/` — one wrapper per RPC** | Juniors never call `supabase.rpc` directly. The typed client, the outbox enqueue and `record_failed_write` all live behind this boundary |
| Local state | **Zustand, cart only**, persisted to `expo-sqlite` | Survives the app being backgrounded mid-sale. One rule: **if it came from Postgres it lives in Query; if it is not committed yet it lives in the cart store.** Nothing lives in both |
| Components | **~10 hand-rolled primitives in `src/ui/`** | No Tamagui, no gluestack. The unit-aware input and the tap budget in §2.8 are idiosyncratic requirements; a general kit is fought, then worked around, then partially abandoned |
| Strings | **Hardcoded Spanish, centralised in one file** | No i18n runtime in v1. Centralising costs nothing now and makes a second language a refactor instead of an excavation |
| **Palette** | **One file of named ROLES, `src/theme/palette.ts`** — added 2026-09-17 | The twin of C3.18's density scale, and it arrives for the same reason that one did: retrofitting colour onto finished screens is an audit of every file, and the ones it misses are the states nobody looks at. A role has **one job** (`atención` is the unpriced row and nothing else), which is what lets someone who is not a designer add a screen without inventing anything. ⚠️ **No state is ever announced by colour ALONE** — always colour *and* a word, or colour *and* a border: the users are old, the shop is bright, and a hue on its own is not a signal to them. Enforced by `R11` in `docs/checks/conventions-gate.sh`, the shape `R6` already has for sizes |
| **Motion** | **One staggered entrance per screen; `transform` and `opacity` only** — added 2026-09-17 | It is a performance rule before it is a taste one. C1.1 puts **two low-end Androids** among the pilot's four phones; transform and opacity run on the compositor, while animating layout, colour, shadow or blur does not. One orchestrated reveal also beats scattered micro-interactions on a screen someone opens four hundred times a day |
| **Connectivity** | **`expo-network`, read through ONE module** — added 2026-09-22 | It is the fact the whole app acts on when it is offline: the outbox's flush-on-reconnect and C10.1's *"Sin conexión a internet"* are the same signal, so two subscriptions is a drain and a banner that can disagree, with nothing in this repository able to see them disagree. **One module holds the import; everything else reads the signal.** ⚠️⚠️ **CHOSEN BY MEASUREMENT AND BOUNDED BY IT.** Both candidates were armed in one process on 2026-09-22: on the **iOS Simulator** `@react-native-community/netinfo` went offline and **never recovered** — twelve consecutive polls, fifty-five seconds after the link returned, still `none/false/false` — while `expo-network` read correctly within five seconds. ⚠️ **That is a SIMULATOR finding** (its network is the host's, so the interface vanished rather than losing signal) and **a real iPhone may not reproduce it**; it is enough to choose on because the other library did not do it under the identical event, and it is not a general claim about either library. ⚠️ **The signal is a listener PLUS a poll PLUS the app-state wake** — the winner's listener announced the reconnect in one iOS run of two and missed it in the other, while its read was right in both. ⚠️ **What this costs: `isConnectionExpensive`**, which only the loser carries. A pilot complaint about mobile data reopens the library choice, not a branch: **the cadence does not vary by connection type** (§2.6 says flush on reconnect without qualification, and no instrument here can exercise a second path) |
| **Export** | **`expo-print` + `expo-sharing`, read through ONE module** — added 2026-09-25 | It is the first thing this app produces that LEAVES the phone, and the only stack row whose correctness no workflow here can check. ⚠️⚠️ **THE BOUND FIRST, BECAUSE IT IS WHAT MAKES THIS ROW HONEST: nothing in CI compiles this app.** `app.yml` is a typecheck, a Vitest suite and the document guards; `app/ios/` is generated by `expo prebuild` and is not committed. So **a native dependency can be added and every check stays green** — which `5c-ii-b-2` proved when the netinfo → `expo-network` swap left a Pods target pointing at a deleted path and the next device build failed on a file nobody had touched. **`pod install` before `xcodebuild`, and the row's evidence is a device build rather than a green tick.** ⚠️⚠️ **AND THE DOCUMENT IS A TABLE, NOT A CHART — AMENDED 2026-09-25 ON THE DECISION MAKER'S INSTRUCTION, HOURS AFTER THIS ROW WAS WRITTEN.** His words, from his own phone: *"The Chart doesn't survive the Web view. Let's turn the PDF export into a nice tabular view. A chart in PDF doesn't make a lot of sense."* ⚠️ **THIS ROW'S FIRST VERSION SAID THE FILE CARRIED THE SAME CHART AS THE SCREEN, AND IT NO LONGER DOES.** The geometry (`plotted` in `@/api/costs`) stays where it is and keeps serving the screen, which he confirmed reads fine; what leaves the document is the renderer over it. ⚠️⚠️ **THE REASON IS THE INTERESTING PART AND IT GENERALISES: a chart earns its place through interactions a printed or forwarded page does not have**, and the rows underneath are what a person checks a notebook against. **`5g-iii-a` SHIPPED IT the same day** — the renderer, the legend and the axis column are gone, the document is provider rows against day columns, and `app/test/costs-pdf.test.ts` now asserts that **not one `SERIE` hex appears in the file at all**, which is the claim that would catch a chart coming back. ⚠️⚠️ **AND IT MEASURED THE PAGE, WHICH NOBODY HAD: `printToFileAsync` defaults to `width: 612, height: 792` — US Letter at 72 PPI — and this app passes neither.** `5g-iii` had sized its plot at 660 px against a comment claiming A4 at 96 dpi, so the chart was about 130 px wider than the page it was printed on; *"doesn't survive the Web view"* may well have been arithmetic rather than taste. **The drawable width is 564 px**, which is why the table cuts its days into blocks of six rather than running off the page — a matrix is one column per delivery day, and a product bought weekly for three months has twelve of them. ⚠️⚠️ **AND THIS IS THE CLEANEST VINDICATION OF `R9` IN THIS DOCUMENT: TWENTY-TWO ASSERTIONS PROVED THE DOCUMENT CORRECT AND THE DOCUMENT WAS STILL WRONG.** Nothing in it was false — it was not what a PDF is for. **A check that had claimed otherwise would have been the expensive kind of green**, which is why this row's bound was written as an `R9` reading before anyone had looked. ⚠️ **What a suite here CAN prove, and does: the DOCUMENT.** `@/export/costsPdf` is pure and returns an HTML string — `app/test/costs-pdf.test.ts` reads every figure, every provider name, the escaping of a shopkeeper-typed `Ferretería "El Águila" & Hijos`, and (while the chart was in it) that the cheapest delivery was drawn LOWEST — a flipped axis being the one geometry bug that still looks like a working chart. **What is left outside is two native calls** in `@/export/share`, which is §2.11's connectivity arrangement applied again: one module holds the import, everything else asks it. ⚠️ **Why these two and not one:** `expo-print`'s `printToFileAsync` is the only thing in the Expo SDK that makes a PDF at all, and React Native's built-in `Share` takes a `url` on iOS and a `message` only on Android — so a shopkeeper on either of C1.1's two low-end Androids would get a link she cannot open. Both are first-party Expo modules on the same `~57.0.x` line as every other dependency here; the third-party alternatives are unmaintained on this RN version. ⚠️ **No file is persisted**: `printToFileAsync` writes to the CACHE, the document is derived from the ledger on every tap, and a stale copy is worse than no copy. ~~`expo-file-system` is deliberately absent~~ — ⚠️⚠️ **AMENDED 2026-09-28 BY PLAN TASK `7d`: it is a declared dependency now, because the month download is ALSO a CSV** (the decision maker's ruling: both formats), and text needs a file to be shared as one. **It writes into the same cache, under a readable name, and adds no native code** — `expo` itself depends on it, so `ExpoFileSystem` was already in the iOS `Podfile.lock`. The bound above is unchanged: a device build is the evidence, not a green tick. ⚠️ **A cancelled share sheet is indistinguishable from a sent one on both platforms**, so the module reports `shared` for both rather than claiming a confirmation the OS never gave — §2.6's rule about never showing a confirmation the source did not give, pointed at a share sheet |
| **Camera** | **`expo-image-picker` + `expo-image-manipulator`, read through ONE module (`src/capture/photo.ts`)** — added 2026-10-17 (`8m`) | *Te lo compro*'s photos of a product, the decision maker's *"Do the new install"* — and since `8o` the photo of a product the shop creates, cut square in the middle and saved at 720 and 160 px, into `0063`'s bucket `producto`. The camera only, never the gallery (`app.json` switches the photo library and the microphone off), and **every photo is re-encoded at most 1,280 px across before it leaves the phone**, which also drops the file's metadata — on Android the system camera can write where a photo was taken into it, and the aviso says Wera does not ask for a location. Uploaded into `0060`'s private bucket `merma` at `<shop>/<request>/<file>` before the request is sent. ⚠️ **The Export row's bound holds here too**: no workflow compiles the app, so a device build on both platforms is the evidence, and **no over-the-air update reaches a phone without that build**. ⚠️ **AMENDED 2026-11-04 (plan `10.5-ii`) — WERA COCINA DIFFERS, BY THE DECISION MAKER'S RULING OF 2026-11-01** (proposal B: *Tomar foto* and *Elegir*): its one module is `cocina/src/lib/foto.ts`; **it opens the gallery too, through the phone's own picker** — Apple's PHPicker, Android's photo picker — which hands over the one photo she picks and **asks for no photo-library permission** (`photosPermission` stays `false` in `cocina/app.json`; measured on the Android emulator, the iPhone the decision maker's look); it cuts any shape from the middle — her cover 16:9, her logo and a dish square — into two JPEGs named by the shorter side (`720.jpg`, `160.jpg`) in `0076`'s bucket `cocina` at `<kitchen>/<uuid>/`; the bytes come from the manipulator's base64 (`expo-file-system` is only `expo`'s dependency there); and **a saved picture is drawn by `expo-image` with her token in a header**, its disk cache never stale because a path is never reused — where Wera keeps its own files (`@/lib/photoStore`) for a shop that is offline a lot. Its builds carried every module before this row, so it shipped over the air. ⚠️ **AMENDED 2026-11-18 (plan `10.9c`, G16) — BOTH SIBLINGS SCAN A CODE: `expo-camera` (57.0.6, pinned so Wera's runtime never moves) in Wera Cocina and Itacate**, its `CameraView` reading QR codes alone, asked for the first time she taps *Escanear* and never the microphone (`recordAudioAndroid` and `microphonePermission` off); **nothing it sees is kept or sent** — only the text of the code it reads goes to the screen. Wera Cocina's one camera sentence names both uses (`cocina/test/identity.test.ts` holds the two plugins that write it to one string). **A QR is drawn with no native module** (`cocina/src/lib/qr.ts`: `qrcode-generator`'s grid, drawn as `View`s; read back by a real decoder in its suite). Wera Cocina also carries `expo-print` and `expo-sharing` for the counter poster (`10.9e`), at Wera's own ranges — the *Export* row's modules. Itacate carries **app links**: `applinks:tu-wera.com` and a verified Android filter on `/cocina/`, with `site/.well-known/`'s two files — a kitchen's address opens her page, nothing on the site readable without an account |
| Money on screen | `Intl.NumberFormat('es-MX')` for **rendering only** | Arithmetic is integer centavos in `packages/money`, always. A formatter never touches a value that will be compared against Postgres |
| Client tests | **Narrow, and bounded by what they assert.** Allowed where a test pins a value a customer sees or the ledger stores — the money formatter, unit conversion, the outbox state machine. Refused over rendering, navigation and layout. `packages/money` is not negotiable | Per §2.10, amended 2026-09-07. A suite over a thin UI is still a poor use of a small team; four assertions over a pure function that decides a displayed price are not that suite, and they are what makes `app.yml`'s green mean something other than *"it compiled"* |

The primitives, roughly: `Screen`, `Field`, `QtyInput` (⚠️ **AMENDED 2026-09-24 with
§2.8's *Unit-aware input* row and by the same instruction:** ~~the stepper/keypad
switch~~ — **it is not a switch. Every product carries a stepper AND a keypad**, and
the primitive's job is to make both reachable in one tap rather than to choose between
them), `Money`, `LineList`, `PrimaryAction`, `Sheet`, `ListRow`, `Empty`,
`Banner`. Ten is a target, not a budget; the point is that they exist before step 6
rather than being extracted from Vender afterwards by someone who did not write it.

**The release path is part of the architecture.** Choosing iOS put App Store review
between the team and a fix. §5 commits the schema owner to three days physically
present in the shop watching for errors — a 48-hour turnaround wastes that window,
which is the most expensive observation time in the project. So: Apple Developer
enrolment, EAS Build, TestFlight onto the store's actual device, and an EAS Update
channel **proven end-to-end before pilot day**, with a JS-only fix shipped in under
an hour as the acceptance test. Discovering provisioning friction during the pilot
burns the one thing §5 cannot buy again.

⚠️ **AMENDED 2026-10-10 — WHICH BUILD AN UPDATE REACHES (`expo-updates`, plan task `5R-b-i`).**
The runtime is a **fingerprint** of everything native, never a version string: a version
does not change when a native module is added, so an update needing that module would
land on a build without it, and no workflow compiles this app to notice. ⚠️ **The hash
must come out the same on the Mac that runs `eas` as on EAS's fresh install** — the cloud
build fails when they differ, and an update computed wrong publishes to a runtime no phone
has while reporting success. Measured that day: version numbers, a manifest a local
Android build rewrites inside `node_modules`, and Kotlin's `.kotlin/` session files each
moved it, and `app/fingerprint.config.js` skips or ignores exactly those three. Two
channels, `preview` (installed from a link) and `production` (the stores), each bundled
from the EAS environment of the same name. **An update is shipped only by
`docs/runbooks/ship-an-update.sh`**, which refuses one that would reach no phone. A phone
runs an update on its second cold start after publishing, and never waits for the network
to open (`EXUpdatesLaunchWaitMs` 0), which is what a shop that is often offline needs.
✅ **The acceptance test passed 2026-10-10 (`5R-b-ii`)**, on a pilot member's Android with an
EAS-built `preview` APK: **merge → seen in 4 min 43 s**, and `update:roll-back-to-embedded`
→ seen in 1 min 55 s. **iOS joined the same day (`5R-b-iii`)**: an EAS ad hoc build on the
decision maker's iPhone took a test update and its rollback. The pilot's iPhones are **ad hoc**
(his ruling), each registered once. TestFlight waits for the listing, because it creates the
App Store record that fixes the bundle id. ⚠️ **The first iOS signing setup needs an interactive
terminal**, so it is the one step the decision maker runs by hand.

⚠️ **AMENDED 2026-10-27 (plan `10.1`) — THREE APPS IN ONE REPOSITORY**, on the decision maker's
ruling of that day. Wera Cocina and Itacate are sibling folders of `app/`, each its own Expo app
with its own `CLAUDE.md`, store records and EAS project (plan `10.2`). **`app/` does not move**:
moving it changes Wera's runtime fingerprint, which only a new store build could carry (measured
on SDK 57). **One React Native per workspace means one Expo SDK for all three**, and it stays SDK
57 through the pilot: features ship over the air, and anything native waits for one major update
of the three apps together (`10.8`). So each new app's first build carries every native module it
will need — maps and notifications, and location for Itacate. They start from this section's
table; a row that differs for them is an amendment here, as it would be for Wera.

⚠️ **AMENDED 2026-10-27 (plan `10.2a`) — WHAT THE TWO SKELETONS CARRY, AND THE CONSTRAINT ONE
`node_modules` PUTS ON EVERY INSTALL.** `cocina/` and `itacate/` are npm workspaces beside `app/`.
**The rows added for them:** *Maps* — `react-native-maps` in both: Apple's map on iOS with no key,
Google's on Android with a key; *Push* — `expo-notifications` in both, and on Android Firebase's
`google-services.json` inside the build; *Location* — `expo-location` in Itacate only, while the
app is open, never in the background; *Camera* — Cocina only (a fonda's photos), as Wera's row
above. Cocina blocks the location permissions; Itacate carries no camera. ⚠️ **AMENDED 2026-11-01 (plan `10.4d`, the decision maker's ruling that day): Wera Cocina's release build adds `expo-location` for its geocoder alone** — the phone's own search, which `10.4c` measured landing on her block about twice as often as LocationIQ — and still blocks the location permissions: it never reads her position, and a geocoder that needed a permission would come back to him. Its answers, like LocationIQ's, only move the map. ⚠️ **AMENDED AGAIN 2026-11-02 (plan `10.4d`, built): not `expo-location`, whose Android geocoder refuses without the foreground location permission** (`LocationModule.kt`'s `geocode()`, 57.0.20, read that day) — **Wera Cocina carries its own Expo module instead, `cocina/modules/geocodificador`** (autolinked from the app's `modules/` folder, so no package, no lockfile entry, and no other app's runtime moves), one function calling Android's `Geocoder` and Apple's `CLGeocoder`, neither of which needs a permission: measured, Google's answered sixty questions in a build of Wera Cocina that declares no location permission. It is the first native code of the repository's own: **no workflow compiles it** (a device build is its check), its rules live in the app's pure `@/lib/buscar` and its suite reads the two native files for the ones that matter (no permission, no position, one name), and it moves with the SDK at `10.8` — Apple deprecated `CLGeocoder` in iOS 26 for MapKit's `MKGeocodingRequest`. ⚠️ **AMENDED 2026-11-03 (plan `10.4g-i`, the decision maker's ruling that day): Wera Cocina draws Google's map on an iPhone too, with an iPhone key** — compiled in by `react-native-maps`' plugin, the key's presence adding Google's map to the build — **and its search is Google's over HTTP; the module stays in the build, asked by nothing** (*Address search* in §2.2). Itacate keeps Apple's map on iOS until its own map (`10.5-iv`). **The secrets — the
Android map key, Wera Cocina's iPhone map key since `10.4g-i`, and `google-services.json` — come
from EAS's environment and never enter the runtime** (each app's `fingerprint.config.js`: the iPhone
key's value masked, its presence kept, because the presence is native), because they exist on EAS
and not on the Mac that computes an update's runtime; each app's suite computes the runtime both ways. ⚠️⚠️ **Measured
that day: a plain install of `expo-notifications` 57.0.24 upgraded `expo-constants`, a module Wera
uses, and moved Wera's runtime on both platforms with every check green** — no update would have
reached a pilot phone until new store builds. So **a sibling's dependency never moves a version
Wera uses**: shared modules take Wera's exact range, a new native module is pinned to the newest
patch Wera's installed tree already satisfies, and `docs/checks/wera-runtime.sh` (in `app.yml`)
holds Wera's runtime to the one its builds in the field carry, read from EAS.

⚠️ **AMENDED 2026-10-30 (plan `10.4b-iii-a`) — A SIBLING'S DATA LAYER IS ITS OWN COPY OF WERA'S.**
Each app's `@/` resolves to its own `src/`, so Cocina cannot import Wera's modules: its client, its
sign-in and its rules (`cocina/src/lib/`, `cocina/src/auth/`) are copies that name their twins, and
what must not drift between them — the sign-in sentences and the key a name is stored under, one login
being used in both apps — is read out of Wera's files by Cocina's suite. The same five client decisions
hold: the session in `expo-sqlite`, PKCE, no session read from a URL, a time limit on every request, and
the refresh loop only while the app is in front. **Cocina keeps no query cache on the phone yet** —
nothing in it works offline — so a read's key carries the login instead. `supabase-js`, TanStack Query
and the URL polyfill joined it over the air at Wera's versions, and neither app's runtime moved. Its
`src/api/` is a claim about the schema as Wera's is: `db.yml` fires on it and asks a real PostgREST.
A shared package for both copies stays possible, and is a refactor of Wera's sign-in that waits for a
row of its own. ⚠️ **Money is never copied (2026-10-31, plan `10.4b-iv-a`):** the money row above holds for
every app, so Cocina reads and writes a price through `packages/money` — its one workspace package, which
moved neither app's runtime — and only the formatter that draws one is a copy, which its suite runs beside
Wera's file. ⚠️ **Itacate's is the third copy (2026-11-04, plan `10.5-iii-a`)**, made from Wera Cocina's and
held to Wera's files the same way: the same five client decisions, no query cache, the same three packages
at Wera's versions (no runtime moved), and nothing read from the database until her way out and the door —
so its `src/api/` holds the query layer alone, and `db.yml` fires on it from the start.

---

## 3. Build order

Pace-independent. Each step gates the next; step 2 is the design gate.

0. **A Postgres you can actually run.** OrbStack plus the Supabase CLI locally;
   `supabase/setup-cli` and `supabase db reset` on every PR in CI. Nothing below
   this line is real until a migration has been applied by a machine (§9).
1. **Migrations and seed script** — schema, RLS, unit table, `location` and
   `member_location`. A seeded fake workspace with **two locations**: a few hundred
   products, three months of purchases, sales, waste, transfers and reversals,
   mixed units, mixed tax rates, packs and weighed items. No app.
2. **The three Insight queries — the gate.** Write §2.9's queries against seeded
   data, **per location and consolidated across locations**. If margin-by-product
   needs a five-way join and a CTE to survive reversals, unit conversion and a
   location rollup, the schema is wrong — known in week two, before any screen.
3. **Test suites** — pgTAP for RLS coverage, RLS isolation, location isolation,
   invariants and money; Vitest for concurrency and paired arithmetic.
   Do not build screens before this passes.
4. **RPCs** — the ten functions in §2.6, including the dormant availability check and
   the location-validation statement in each.
4.5 **The failure path** — `failed_write`, `adjust_stock_delta`,
   `record_failed_write`, `replay_failed_write`, and the pgTAP suites that cover
   them. Before any screen exists, deliberately: a screen written against a write
   path that has no failure path bakes in the assumption that writes succeed, and
   that assumption is invisible until the day it is wrong.
5a. **Foundation** (schema owner). `packages/money` with `cases.json` wired into both
   suites; the Expo Router shell and Supabase session persistence. Plus
   **`CONVENTIONS.md` — one page**. Hiring gates on that file existing, because a
   junior arriving before it does will write the conventions themselves, by accident,
   in four places.

   ⚠️ **Amended 2026-09-13 — three things left this step, and one of them is the
   reason the step exists.** `src/api/` and `src/ui/` move to `5d`–`5h`, and **`5b.5`
   carries the obligation they were here to discharge**: see the revision entry, and
   `docs/PLAN.md`. ⚠️ **Amended again 2026-09-18: that obligation takes TWO passes —
   `5b.5` for `src/api/`, `5h.5` for `src/ui/`** — for the reason written under those
   two entries below. The `expo-sqlite` **outbox moves to `5c`**. *"Session persistence
   on a shared till device"* is struck as a premise, not deferred — **C1.5/C1.1
   established there is no shared till; the pilot uses personal phones** — and *"how
   the client resolves its `location_id`"* went with it, since a phone belonging to
   one person resolves it from membership.

5b.5. **`CONVENTIONS.md`, second pass** — the **`src/api/`** conventions, written once
   `5b` has produced a real pattern. ⚠️ **Done 2026-09-18**: `R12` and `R13` on that
   page, read by `docs/checks/conventions-gate.sh`.

   ⚠️ **Amended 2026-09-18 — THE OBLIGATION IS ONE THING AND IT TAKES TWO PASSES,
   BECAUSE THE TWO DIRECTORIES ARE NOT BUILT AT THE SAME TIME.** This entry named
   `src/api/` and `src/ui/` together at `5b.5`, and on the day `5b.5` ran there was
   no `app/src/ui/` — the client was thirty source files and the only shared
   component in it was a placeholder saying a screen was not built yet. Writing
   primitive conventions there would have been the very thing the decision maker
   refused on 2026-09-13, *"rather than ten primitives guessed at against screens
   nobody has drawn"*, arriving one step later wearing this document's authority.
   **So the `src/ui/` half is `5h.5`, below**, and this paragraph is the amendment
   rather than the plan being the bug — see the revision entry of 2026-09-18.

5h.5. **`CONVENTIONS.md`, third pass** — the **`src/ui/`** conventions, written once
   `5d`–`5h` have produced real primitives, and **before step 6**. ⚠️ **This, with
   `5b.5`, is where step 5a's *"arrive to a pattern"* requirement is actually
   discharged**, and both are load-bearing rather than tidy-ups: skip either and
   step 6's four screens arrive to half a pattern or none, which is the outcome
   §2.10 and this section were both written to prevent. ⚠️ **The claim this section
   makes is ORDER RELATIVE TO STEP 6** (§2.10 says so in its own words), which is
   why moving the pass down the build order upholds it and skipping it does not.
5b. **Vender and Home** — ship the dominant loop, put it in front of a real cashier.
   Written by the schema owner as the reference implementation.
6. **Comprar, Desperdicio, Catálogo, Proveedores.** Four independent screens over an
   established pattern — where the juniors start.
7. **Números.**

Running in parallel from 5a: the release path in §2.11. It is not a step because it
blocks nothing, and it is written down because it is the kind of work that gets done
the week it is needed rather than the week before.

Steps 0–4.5 are the whole system; 5–7 are windows onto it.

Seeding two locations from day one is deliberate: with one, every location bug is
invisible until the second store opens, which is the week it is most expensive.

⚠️ **AMENDED 2026-10-27 (plan `10.1`) — FROM STEP 10 THE BUILD RUNS IN LANES.** `docs/PLAN.md`'s
Step 10 adds Wera Cocina and Itacate beside Wera in four lanes — Wera, Backend, Cocina, Itacate —
under the one plan and its one next task. The sentence above still holds: the two apps are two
more windows, and what they add to the system is the Backend lane's — the marketplace tables and
the one door (§2.7).

---

## 4. Risk register

**One-way doors** — change later and you rewrite history or migrate data:

| Decision | Why irreversible |
|----------|------------------|
| Base unit = smallest denomination | Every ledger row is denominated in it |
| Ledger as source of truth | Retrofitting onto stored balances means reconstructing the past |
| Tax stored as net + tax | The split cannot be recovered from a blended historical amount |
| RLS via function, not JWT claim | Touches every table and every query |
| Region | Fixed at project creation. **`us-west-2`** — the project as created; amended 2026-10-12 from `us-east-1` (§2.2) |
| Client-UUID idempotency | The identity of every transaction |
| **`location_id` on the ledger** | Backfilling it means inventing a historical value that is genuinely unknowable |

The seventh door was missing from the first draft of this register, and was the one
the design was actually about to walk through. It is listed here because the answer
to "is a second store realistic?" turned out to be yes, within six months — and
because `0001` had never been executed, which made the fix free. Adding
`location_id` to `stock_movement` after a month of trading would not have been.

**Near-one-way, added 2026-08-14.** Not history-rewriting like the seven above, but
expensive enough after trading starts to belong here:

| Decision | Why it hardens |
|----------|----------------|
| `adjust_stock_delta` as a relative operation | Its callers assume they never read a balance first. Converting to absolute later means auditing every call site for a race |
| **`stock_movement.failed_write_id`** — the downgrade link (amended 2026-09-05; was `failed_write.adjustment_movement_id`) | The link is what makes a downgrade reversible. Movements written without it can never be replayed, because nothing records what to compensate — and a movement is append-only, so a link omitted at insert can never be added |
| `record_failed_write` validating workspace but not location | The exception is the point (§2.6). Tightening it later silently drops the failures it exists to catch |
| **What a build in the field calls** — added 2026-10-27 (`10.1`) | Under §2.2's field rule, a function, argument or column a shipped build calls can be dropped or renamed only once no build in use calls it. So every door the new apps call — the buyers' door above all (§2.7) — hardens with its app's first store build. Held since `10.3` by `docs/checks/field-rule.sh` (§2.2): a removal needs its migration to say why |

**Reversible:** FEFO vs FIFO ordering, enforcement default, the 15-minute void
window, magnitude thresholds, the analytics layer (views), every screen decision, and
the client stack in §2.11 — router, query library and state store are all replaceable
per-screen, which is precisely why they were worth choosing once rather than four
times.

### Weakest points in this specification

Named deliberately — a spec that does not identify its own soft spots is a longer way
of being wrong.

- **FEFO on approximate balances.** Inventory control is irregular in practice. If
  opening counts are poor, allocation is precise arithmetic over imprecise inputs.
  Mitigated by `adjust_stock`, not solved by it.
- **Magnitude warnings in week one.** Purchase-history seeding makes them functional
  from day one, but weakly. The pilot is when errors are most likely and the guard is
  thinnest.
- **The three Insight questions are a hypothesis.** They are what an owner *should*
  want. Pilot rule 4 tests that rather than assuming it.
- **No payment method.** Deferred deliberately (§5). The cost is that the till cannot
  serve as an independent completeness check, which is why pilot rule 1 uses a manual
  tally instead.
- **Display arithmetic exists twice.** §2.6 requires the device to compute the
  customer-facing total without waiting for the network, so unit conversion and the
  tax split are implemented in both PL/pgSQL and TypeScript. The paired test suite
  turns drift into a build failure, which is containment, not a fix. The honest
  version: principle 1 holds for what is *stored*, not for what is *shown*. The
  2026-08-14 revision moved the TypeScript half out of junior ownership and collapsed
  the two case tables into one data file — both narrow how drift can start, neither
  removes the duplication.
- **The failure path is the least-exercised code in the system.** `record_failed_write`
  and `replay_failed_write` run only when something else has already gone wrong,
  which is the definition of code that is broken when it is finally needed. pgTAP
  covers it; production will not, for months. Deliberate exposure during the pilot —
  revoking a location assignment mid-shift on purpose and watching the whole path
  run — is worth more than another test.
- **A downgrade with no replay is a permanent margin loss.** Replay is only possible
  because dead letters land with the vendor (§2.8), and it only happens if someone
  reads the nightly number. The mechanism produces pesos; the mechanism for *looking*
  is a person, unnamed until the §8 follow-up is closed. Until then this is a paper
  guarantee, and it is the weakest link added by this revision.
- ~~**Three open location questions.**~~ **Closed 2026-08-14.** Per-location sell
  pricing ships as a nullable `price_list.location_id` with no UI (§2.3); the catalog
  is shared workspace-wide (§2.9); Números is consolidated by default with a location
  filter (§2.9). All three were closed while they were still free — the point of
  having listed them.

---

## 5. Pilot rules

Written before the pilot starts, and binding. Otherwise the observation gets
explained away.

One store. Three days physically present — not supporting, watching. The measure is
not satisfaction: it is **completeness**, because every product designed here assumes
the data is whole. Keep a manual tally of real transactions and compare against what
reached the ledger. Instrument RPC latency, taps per transaction, and **abandonment**
(capture screens opened with no commit following) — the silent non-use detector.

| If | Then |
|----|------|
| Completeness below 95% on any pilot day | Stop all feature work. The capture flow is wrong and nothing downstream matters |
| Median taps per sale above 5 | The unit/denomination design failed its central claim. Fix before a second store |
| Oversales exceed ~5% of lines | Enable enforcement for the worst offenders; the dormant check earns its place |
| Owner doesn't open Números unprompted in week two | The three questions are the wrong three. Ask what they checked instead |
| Staff stop recording during rush hours | Latency or tap count on the sell path — not a training problem |

**Latency, defined** (settled 2026-08-14). Rule 5 blamed latency without naming a
number, which makes it unfalsifiable:

| Measure | Budget |
|---------|-------:|
| p95 commit gesture → on-screen confirmation | **300 ms** |
| p95 `record_sale` round trip on wifi | **1 s** |
| p95 cold open → **Vender** interactive | **2 s** |

The first is a render budget, not a network one — §2.6 computes the customer-facing
total on the device, so nothing about the confirmation waits on Postgres. The third
is new and is the one most likely to fail on modest hardware: §2.8 promises "one tap
from cold open", and a tap you wait three seconds to make is not one tap.

~~Measured with a dev-build overlay during the pilot, not with instrumentation shipped
to production.~~ ⚠️ **AMENDED 2026-09-28 by the decision maker's rulings 42–45 (see the revision
entry):** measured by a **pilot build** — one made with `EXPO_PUBLIC_PILOT`, because the pilot's
phones run Release builds and a `__DEV__` overlay would be absent from all of them — which files
each reading to `pilot_reading` (`0043`), naming the member, for **the owner alone** to read back
on a hidden panel. A build made without the flag takes no reading at all.

**Success, defined in advance:** five consecutive days where recorded transactions
match the independent tally within 5%, with no intervention.

---

## 6. Deferred

| Item | Reason | Cost to add later |
|------|--------|-------------------|
| Barcode scanning | Irregular inventory control; catalog not predominantly barcoded | Low — additive `variant_barcode` table |
| Payment methods and *fiado* | Not a cash-flow tool at this stage | Low — nullable column; history cannot be backfilled |
| Customer entity | Follows payment methods | Low |
| Strict-mode UI and toggle | Enforcement path exists dormant; demand unproven | Low |
| Cross-workspace analytics schema | No customers to anonymise yet; terms clause written now | Medium |
| Collection-partner notifications | When built: ~~`outbox` + Edge Function drain~~ **sent from Postgres through `pg_net` after the commit — ruled 2026-10-27 (`10.1`, §2.2), no Edge Function**; no external auth, never HTTP inside a transaction | Low |
| Price-list management UI | Seed by SQL until someone asks | Low |
| Transfer screen | `record_transfer` and its movement shape ship in `0004`; the UI waits for the second store | Low — the irreversible half is already built |
| Location picker in the UI | One location until the second store opens; zero taps until then | Low |
| Per-location pricing **UI** | Settled: the column ships now, nullable, null = workspace default (§2.3). Only the UI waits | Low now, medium after trading |
| Android release path | iOS-first (§2.2). Play Console, a second EAS profile and a test device wait until the second store's hardware is chosen (~Nov 2026) | Low — Expo makes the port a build target, not a rewrite |
| CFDI / SAT invoicing | A different product; would consume this one | High — by design |
| Offline-first sync with conflict resolution | Queued writes cover the real connectivity case | High — a quarter of engineering |

---

## 7. Alternatives considered

- **Finish the Canvas alpha, then migrate.** Rejected. Its claimed value was a
  validated data model; the one shipped module demonstrably did not validate it. Six
  more screens of Power Fx would be discarded at the UI layer while validating no
  better. With no live operator, there is nothing to preserve.
- **Stored balance as source of truth.** Rejected. A stored balance with no writer is
  worse than none — it looks authoritative. The ledger-plus-projection pattern keeps
  the audit trail and makes the balance rebuildable and verifiable.
- **JWT `workspace_id` claim** (as proposed in `MIGRATION-BRIEF.md`). Rejected —
  membership revocation does not take effect until token expiry.
- **Strict stock validation as a shipped v1 feature.** Deferred. The irreversible
  half (the in-transaction check) is built; the reversible half (UI, override role,
  offline degradation) waits for evidence that oversales are real.
- **Self-hosted Postgres.** Rejected. Upgrades, pooling, TLS and pager duty are a
  permanent tax on a team whose product is retail insight.
- **A PWA on the till device instead of a native app.** Rejected on one fact, not on
  preference. Nothing in §2.8 needs native — one fixed counter, measured wifi, no
  scanner in v1 — and a PWA would have avoided developer enrolment, provisioning and
  App Store review between a bug and its fix. But the pilot store runs iOS, Safari
  has no Background Sync API, and a queue that can only flush while the tab is
  foregrounded fails on a device that sleeps between customers. Worth recording that
  on an Android-only pilot this decision would have gone the other way.
  ⚠️ **On a computer it was taken, 2026-12-25** — beside the native app, never instead of it (§2.2).
- **Surfacing sync failures to the merchant.** Rejected (§2.8). It also turns out to
  be the choice that makes `replay_failed_write` possible at all — merchant-side
  resolution could only ever have re-keyed the sale by hand, losing its original id
  and its idempotency.

---

## 8. Follow-ups

- [x] Write this ADR
- [x] Migration `0001` — tenancy, locations, units, RLS foundation *(written, **never executed**)*
- [ ] **Run `0001`.** OrbStack + Supabase CLI locally, `supabase db reset` in CI (§3 step 0)
- [ ] Migrations `0002+` — catalog, transactions, ledger, projections, all location-aware
- [ ] Seed script for a realistic fake workspace **with two locations**
- [ ] The three Insight queries, per location and consolidated (the §3 step-2 gate)
- [ ] pgTAP suites, starting with the structural RLS-coverage test
- [ ] CODEOWNERS on `supabase/**` **and `packages/money/**`**; `supabase gen types typescript` in CI; `CONTRIBUTING.md` — all before the juniors arrive
- [ ] `failed_write` table and the three failure-path functions (§3 step 4.5)
- [ ] `packages/money` + `cases.json`, read by both the pgTAP and Vitest suites
- [ ] Nightly check extended to report dead-letter count **and unrecorded revenue in pesos**, with a threshold
- [ ] `CONVENTIONS.md` — the one page step 6 depends on. Blocks hiring, not just merging
- [ ] Apple Developer enrolment, EAS Build, TestFlight onto the pilot device
- [ ] EAS Update channel proven end-to-end — a JS-only fix shipped in under an hour, before pilot day
- [ ] Add ⛔ superseded banner to the ADRs listed in the header
- [ ] Rewrite `docs/alpha/ALPHA-SCOPE.md` exit criteria (currently describes cancelled work)
- [ ] Data-use clause in terms, before first onboarding
- [ ] Rehearse a PITR restore before real data exists
- [ ] Enable PITR **at the first real operator transaction**, not before — seed data needs no protection
- [ ] `btree_gist`, and the `price_list` exclusion constraint with the coalesced `location_id` sentinel
- [ ] Provider price memory as a **view over `purchase_line`**, excluding reversals and reversed documents; index `(workspace_id, provider_id, variant_id, occurred_at desc)`
- [ ] Generic provider row created by `onboard_workspace`, `is_generic`, not deletable
- [ ] Manager-only views for cost and margin; revoke staff `select` on the base tables that carry cost
- [ ] `workspace_invite` + `create_invite` + `redeem_invite` — ⚠️ **still unbuilt; they were assigned to `0005` and never written.** Plus, from the 2026-09-13 amendment: `workspace.code`, the request path, and its approval RPC (plan `4.6a`, split three ways 2026-09-13: `4.6a-i` / `0027`, `4.6a-ii` / `0028`, `4.6a-iii` / `0029`)
- [ ] `payload_hash` on every transaction header
- [ ] Nightly report pipe: `pg_cron` → Edge Function → WhatsApp/Telegram, sending **daily including green** — ⚠️ **2026-10-22: the sender exists and needs no Edge Function** (§2.2's *Outbound messages* row, `0070`); what is missing is `pg_cron` and the report. His alert channel is Discord
- [ ] Record the 20-minute walkthrough of `0001`–`0004`
- [ ] Android emulator smoke test at the end of step 5a

**Decisions settled 2026-08-14.** This section previously listed thirteen open
questions. All thirteen were answered in the open-questions review; each is specified
in the section named, and is repeated here only so the list of what *was* undecided
survives. An unnamed open question becomes an accidental decision — a named and
answered one is just a decision.

| # | Question | Settled as | Where |
|---|----------|-----------|-------|
| 1 | Region | **`us-west-2`**, as the project was created (measured and kept by the owner 2026-10-12; this row said `us-east-1`), **without measurement** of latency. Mexican traffic transits Dallas and Miami eastward; being wrong costs tens of ms on a path the device never waits on | §2.2 |
| 2 | PITR cost | Enable at shortest retention, **on the first real operator transaction** — not before. Everything prior is regenerable seed data. Fallback if prohibitive: daily `pg_dump` to object storage | §8 checklist |
| 3 | Rounding | Integer centavos; gross authoritative; **per line**; tax as residual; document = sum of rounded lines; **half-up** | §2.5 |
| 4 | `price_list` overlap | Dissolved rather than fixed: provider prices left `price_list` entirely, so the NULL that made the constraint inert is gone. Remaining nullable `location_id` coalesced to a sentinel in a `btree_gist` exclusion | §2.3 |
| 5 | Column-level access | **Manager-only views**, not column `GRANT`s — because generated types would not catch a column grant, and do catch a view | §2.7 |
| 6a | Per-location pricing | Column ships now, nullable, null = workspace default. UI deferred | §2.3, §6 |
| 6b | Shared catalog | **Shared.** One catalog per workspace; stock is already per location | §2.9 |
| 6c | Números scope | **Consolidated by default**, location filter as drill-down | §2.9 |
| 7 | Idempotency semantics | `on conflict do nothing` + `payload_hash`. Same payload → `already_recorded`. In flight → block on the lock. **Different lines → raise and dead-letter** | §2.6 |
| 8 | `occurred_at` trust | Server overrides when online; clamped to `[now() − 72h, now()]` when `recorded_offline`; **`replay_failed_write` exempt**; ⚠️ **a correction (`p_corrects`, `0064`) takes its voided original's** | §2.6 |
| 9 | Staff invitation flow | ⚠️ **Amended 2026-09-13 (C11.5/C11.6): BOTH paths, one table.** The joiner enters a **workspace code**, **requests**, and is **approved**; an owner's invite is *a request that arrives pre-approved*. `source`, nullable `token_hash`, `invited_by` → **`decided_by`**, locations required at approval. Token still by WhatsApp; `auth.users` never exposed. **Eight rulings in §2.7** | §2.7 |
| 10 | Schema review continuity | **No deputy.** Beyond 48 h unavailable, migrations wait. A junior is explicitly not the backup | §2.10 |
| 11 | Who reads the nightly report | WhatsApp/Telegram to the owner's phone, **every day including green** | §2.10 |
| 12 | Latency thresholds | 300 ms confirmation · 1 s RPC · **2 s cold open → Vender** | §5 |
| 13 | Android | Defer the release path, keep the code honest. Emulator smoke test at the end of 5a | §2.2, §6 |
| — | Is replay ever automatic | **No.** Manual, per row, operator sees the peso figure first | §2.6 |

Two carry review dates rather than being finished: **Android** (revisit ~Nov 2026,
when the second store's hardware is chosen) and **schema review continuity** (revisit
once a junior has six months).

**The one that changed the schema.** Question 4 was posed as "how do we make the
exclusion constraint fire when `provider_id` is NULL". The answer was that the NULL
should not exist: sell prices are curated and purchase prices are remembered, and
putting both in one table is what created the hole. The decision maker's account of
how provider pricing actually works — memory per provider-product pair, no fallback
across providers, a generic provider that behaves like any other — removed a column
instead of adding a constraint. Worth recording as the pattern: a constraint that is
awkward to express is often a data model saying something.
---

## 9. The rule that prevents a repeat

**Every schema claim in an ADR must be traceable to a migration that CI has applied
and tested.**

The original failure was a decision record with no deployed counterpart. The first
version of this rule said "a merged migration file" — which `0001` satisfied while
having never touched a database, making it the same class of artifact as ADR-034's
`ProviderProductPrice`: a written claim with no executed counterpart. A file is not
evidence. A green CI run against a real Postgres is.
