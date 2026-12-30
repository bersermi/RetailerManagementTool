# Database

Postgres schema for Tienda. Authoritative source: [ADR-035](../docs/adr/ADR-035-target-architecture-postgres-react-native.md).

This file restates ADR-035 for someone working in this directory. Where the two
disagree, the ADR wins and this file is the bug. Every decision below was settled on
2026-08-14; the full list, with the reasoning, is the decisions table in ADR-035 §8.

**Project region is `us-west-2` (Oregon)** — fixed at creation, one-way door. This line
said `us-east-1` until 2026-10-12, when `5R-d-i` measured the hosted project and the owner
ruled to keep it rather than move (ADR-035 §2.2). Latency to either coast lands on the
confirmation, never on the sale.

## The rule

**Every schema claim in an ADR must be traceable to a migration that CI has applied
and tested.**

Not "a merged file" — that was the earlier wording, and `0001` satisfied it while
having never touched a database.

The Power Platform build failed because four accepted ADRs described tables and
constraints that were never deployed — `ProviderProductPrice`, the ADR-023 alternate
keys, the `WorkspaceMember.Role` column, the ADR-011 batch invariant. Documentation
that reads as ground truth and isn't is worse than no documentation.

Nothing reaches the database by hand. Every migration goes through a pull request
and a green CI run, and **merges automatically once that run is green**.

**Changed 2026-08-17, by the schema owner, replacing the approval gate agreed
earlier the same day.** Until then a migration needed the owner's yes at the merge.
The gate was removed deliberately and the trade was stated when it was: CI can prove
the schema is internally consistent, and it cannot prove the schema matches the
shop. Nothing replaces that judgement — it now happens *after* the merge instead of
before it, and because migrations are append-only, acting on it means a fix-forward
migration rather than an edit to an unmerged file.

So the obligation moved rather than disappeared. Claude opens the PR, reports what
CI actually said — **read from the job log by name**, since a green tick is also
what a silently skipped test step looks like — merges on green, and names every
modelling choice it made on the owner's behalf, in the PR body and in its closing
report, so that choice can still be overturned while it is cheap. The ones that stop
being cheap are the ones the seed writes data against.

What is still not allowed is merging red, or merging on the strength of the tick.

## Deploying — how the schema reaches the database a phone talks to

⚠️⚠️ **A GREEN CI RUN PROVES A MIGRATION APPLIES. IT DOES NOT APPLY IT ANYWHERE
THAT LASTS.** Every check in `docs/checks/` and every suite under this directory
builds its own Postgres, asserts against it and deletes it. That is the right
design and it is not the whole job: on **2026-09-22** the hosted project this app
signs in to was found to have **no schema at all** — every migration applied in
CI's throwaway database and nowhere else — and it was found by the owner **tapping
Productos on his phone**, not by any check.

**Deploy target — project ref:** `hweutzjhzvioswnjzqki`

That is the one database the app talks to; its region is `us-west-2`, fixed at
creation. ⚠️ **`config.toml`'s `project_id` is not this** — that names the local
stack, not the hosted project.

**How a merged migration gets there:**

```
supabase db push                       # applies what the remote is missing
bash docs/checks/5R-f-schema-deployed.sh   # proves it landed, and reads the walls there
```

Its seventh group runs `supabase/pgtap/_walls.sql` on the hosted project — the query CI
asserts as F12 — because a migration can be applied and the grants still differ: the
hosted defaults were not CI's until `0071`.

⚠️ **Linking is per-laptop and a clone does not inherit it.** `supabase/.temp/` is
gitignored, so a fresh working copy needs `supabase link --project-ref
hweutzjhzvioswnjzqki` once, and `supabase login` once per machine.

**When to run the check:** straight after a `db push`, and whenever a migration has
merged and nobody can say for certain that it was deployed. It needs **no password
and no service key** — `--linked` authenticates with the stored access token.

⚠️⚠️ **IT IS NOT IN ANY WORKFLOW, AND THAT IS DELIBERATE — `5R-f` DECIDED IT.** ~~A
Supabase access token is **account-wide**; there is no project-scoped one, so a
repository secret would hand every workflow run the whole Supabase account in order
to guard against a forgotten `db push`.~~ ⚠️ **No longer true, read in Supabase's
documentation on 2026-10-27: a token can be scoped to one project and to read access,
and tokens made in the dashboard are scoped by default** — so a secret need not hand a
workflow the whole account. What still holds is that `db push` with the database password
is limited by no token, and the reason below, which decides it. The check's answer depends on the
**world rather than on the diff**: once a migration merges it is red until a person
deploys, so in CI it would redden pull requests that neither caused it nor can fix
it. A red that is not yours is how people stop reading CI, which is the one habit
the merge agreement rests on.

⚠️ **This does not loosen the rule above.** Nothing reaches the database by hand —
`db push` applies the files in this directory and nothing else, and the check's
sixth assertion goes red if the remote ever carries a migration this repository
does not have.

## The one Edge Function — `functions/apple-revoke/`

⚠️⚠️ **The only thing under this directory that is not SQL, and `db push` does not
deploy it** (plan task `5R-k`; ADR-035 §2.2, *Server code outside Postgres*, the
owner's ruling of 2026-10-13). When a person who signed in with Apple deletes their
account, the app hands this function the code Apple's sheet just gave; it trades the
code, checks it belongs to that login's Apple account, and revokes. **It stores
nothing and has no database credential.** A second function needs a ruling — and push is
not a reason for one: the owner ruled on 2026-10-27 that a push is sent from Postgres through
`pg_net` (ADR-035 §2.2). ⚠️ It signs for the owner's apps — Wera, Wera Cocina since its build 2
(plan `10.4b-iii-c`) and Itacate since its build 3 (plan `10.5-iii-b`): the body's `client_id` says
which app's sheet issued the code, a body without it is Wera's, and any other id is refused.

**How a merged change to it gets there, and how to know it did:**

```
supabase functions deploy apple-revoke --use-api   # the code; raise BUILD in index.ts with every change
bash docs/checks/5R-k-function-deployed.sh    # the hosted build is the merged one, and it holds its key
```

⚠️ **`--use-api` is not optional on this Mac.** Without it the CLI bundles with Docker, and on
2026-10-13 that ran 28 minutes without printing a line. With it Supabase bundles, in seconds.

**Its three secrets are the owner's, set once and never committed** (the key file comes
from his Apple developer account; `docs/HANDBOOK.md`, *Turning on Entrar con Apple*):

```
supabase secrets set APPLE_TEAM_ID=<team id> APPLE_KEY_ID=<key id> \
  APPLE_PRIVATE_KEY="$(cat <path to AuthKey_….p8>)"
```

**What runs it before a person deploys it:** `db.yml`'s job *the function that tells
Apple, in the runtime it deploys to* serves it in the real edge runtime and plays
Apple with a stand-in holding the matching public key
(`docs/checks/5R-k-apple-revoke-contract.sh`). No typecheck reads the function and no
suite can load it. ⚠️ **`verify_jwt` is off for it in `config.toml`, on purpose**: it
asks the auth server who the caller is, which also refuses the token of an account
already deleted, and its `GET` has to answer the deployed check without a session.
⚠️ **What no check here can say: that Apple accepts what it sends.** The stand-in is
this repository's reading of Apple's documentation. A real deletion from an iPhone is
the instrument; the plan's row for it says what to look at.


## Migrations

**A migration keeps every build in the field working** (ADR-035 §2.2, the owner's ruling of
2026-10-27). Three apps will call this one database, and a phone may run an old build for a
long time — offline for days, it flushes its outbox with the calls it made then. So a migration
adds (a table, a nullable or defaulted column, a function, an argument with a default) and never
drops or renames what a build still in use calls or reads. A signature changes by drop and
re-create with the new argument defaulted, never by an overload — `0064` is the pattern.
**`docs/checks/field-rule.sh` holds it** (plan `10.3`, its own job in `db.yml`): in a database of its
own that it removes afterwards (`docs/checks/lib/own-db.sh`; never your local one), it builds the
schema before your change, reads everything a signed-in phone could reach in it — each function's
argument names, types and defaults and what it returns, each column and right, the foreign keys an
embed follows and the keys an upsert names, enum labels, buckets — applies your new migrations on
top, and goes red if any of it is gone or changed. It also refuses an applied migration edited, or
a new one numbered at or below the newest. When something must go — once no build in use calls it
— the migration that removes it says so on a line of its own, with the reason:

```sql
-- field-rule: breaks function old_door — no build in use calls it: <the evidence>
```

The kinds and keys are what the check prints (`function`, `argument f.p_x`, `column t.c`,
`select t.c`, `enum t.label`, …); only the change's own migrations can declare. It proves a call is
still FOUND, not what it does: a policy, a CHECK or a function body that makes an old call fail is
still yours to see. (`_walls.sql`, below, holds two more corners: no overload, and no door on its
list dropped or ungranted unseen.)

**And a new function revokes `from public, anon`**, and grants `authenticated` only what a
client calls — **naming each such function in `supabase/pgtap/_walls.sql`'s list in the same
pull request.** That file is the walls as one query: CI asserts it as F12 of
`01_rls_coverage.sql`, and `docs/checks/5R-f-schema-deployed.sh` runs it on the hosted
project after every deploy. It goes red on a function `anon` can execute (one never revoked
`from public` included), a signed-in grant its list does not name or a listed one that is
gone, a write through a view, two functions sharing a name — the field rule's *never an
overload* — and a default grant coming back. Why both places: until `0071` the hosted
project's defaults granted `anon` and `authenticated` everything a migration created and CI's
granted nothing, so on 2026-10-27 `anon` could execute 50 of the 60 functions there while
every suite here said it could not.

| File | Contents |
|------|----------|
| `0001_foundation_tenancy_and_units.sql` | Roles enum, `unit` reference table + seed, `workspace` / `location` / `workspace_member` / `member_location` / `workspace_setting`, RLS helper functions incl. `my_locations()`, `onboard_workspace()`, RLS policies, grants |
| `0002_catalog.sql` | `btree_gist` + `citext`, `normalize_name()`, `product_family`, `product_variant` (+ dimension-consistency trigger), `provider` (+ non-deletable generic), `price_list` (sell prices only, no-overlap exclusion constraint), `workspace_invite`, `onboard_workspace()` replaced to seed the generic provider, RLS policies, grants |
| `0003_transactions.sql` | `waste_reason` enum, `purchase`/`purchase_line`, `sale`/`sale_line`, `waste`/`waste_line` — all `location_id`, all carrying `payload_hash` and `reversal_of` on the header; composite header↔line FKs; one-reversal-per-document index; an append-only trigger on all six; select-only RLS and grants |
| `0004_inventory.sql` | `batch_origin` + `movement_reason` enums, `stock_batch`, `stock_movement`, `batch_balance` + the two projection triggers, `batch_balance_violations()`, `rebuild_batch_balance()`; append-only triggers on batch and movement; cost-gated RLS on batch and movement, member-level on the balance; a `unique (id, workspace_id, location_id)` added to `purchase_line` |
| `0005_allocation.sql` | `fefo_allocation` + `transfer_allocation` composite types, `allocate_fefo()`, `allocate_transfer()`. No table, no policy, no execute grant for any role |
| `0008_provider_price_memory.sql` | `provider_price_memory` — one `security_invoker` view over `purchase_line`, the last price paid per `(workspace, provider, variant)`. No table, no policy, no function |
| `0009_product_margin.sql` | `product_margin_daily` — one `security_invoker` view, gross margin by product per store per day, net of tax. Revenue from `sale_line`, cost from the `sale` movements that consumed the lots FEFO picked. No table, no policy, no function. The one view in the repo that states a `has_role` predicate of its own, because it joins member-level revenue to manager-only cost |
| `0010_allocator_time_and_price_tiebreak.sql` | Two corrections the 1.6 seed found: `allocate_fefo()` gains a **required** `p_occurred_at` and stamps its shortfall lot with it, `allocate_transfer()` stamps its destination lot with the one it already took, and `provider_price_memory` breaks its tie on price / tax rate / display unit instead of on a uuid. No table, no policy, no new grant |
| `0011_waste_share_of_purchases.sql` | `product_waste_daily` — one `security_invoker` view, waste cost against purchases by product per store per day. Numerator from the `waste` movements that consumed the lots, denominator from `purchase_line`, net of tax. **It does not divide** — the ratio belongs to the caller's window, not to a row. No table, no policy, no function, and deliberately no `has_role` predicate: both its base tables are manager-gated, so inheritance fails closed |

| `0012_location_timezone.sql` | `location.timezone` — one column, NOT NULL, defaulted to `America/Mexico_City`, plus a trigger refusing a name `pg_timezone_names` does not carry. `product_margin_daily` and `product_waste_daily` replaced to read it instead of a hardcoded literal. The default is exactly what they hardcoded, so applying it moves no bucket — asserted, not assumed |
| [`0013_velocity_vs_trailing_average.sql`](https://github.com/bersermi/RetailerManagementTool/actions/runs/32582552739) | `product_velocity_daily` — one `security_invoker` view, units and takings per store per product per day **on a generated day spine**, beside the same measures over the trailing 28 days. No table, no policy, no function, and no `has_role` predicate: every base table is member-level, so a cashier reads their own store's velocity and there is no cost column for inheritance to fail open on. ⚠️ **It does not divide** — `trailing_days` and `trailing_traded_days` are both honest denominators and they disagree by 17.9% at a store that shut for five days. ⚠️ **91% of its rows exist to say nothing happened**, which is the answer rather than waste: no ledger holds a row for a sale that did not occur |
| [`0014_velocity_spine_reads_stock.sql`](https://github.com/bersermi/RetailerManagementTool/actions/runs/32584197118) | `product_velocity_daily` — `create or replace`, one new CTE and one new column. The day spine starts at the earlier of a pair's first sale and its first **stock receipt**, read from `batch_balance`; plus `days_carried`. No table, no policy, no function, no new grant. ⚠️ **This is 2.3's finding fixed, and it needed no new table** — ADR-035 §2.9's "stock is already per location" was right. All 71 delivered-and-never-sold pairs become visible, and the spine start can only ever move EARLIER (`least`, not "instead of"), so no report can lose a row it printed yesterday. `batch_balance` and not `stock_batch` because the projection carries no cost and its RLS predicate is `sale_line`'s character for character: **a cashier reads 454 rows of the first and 0 of the second** |

| `0015_receipt_completeness.sql` | `receipt_completeness_violations(uuid)` and three **`deferrable initially deferred` constraint triggers**: a `stock_batch` with `origin in ('purchase','transfer')` must equal the sum of its live receipt movements — `reason in ('purchase','transfer_in')`, `reversal_of_movement_id is null` — **at COMMIT**. No table, no column, no policy, no client grant. ⚠️ **This is the first rule in the schema that a caller can break without any single statement being wrong**, and it is the one docs/PLAN.md task 3.4 found unenforced: a lot that opens and never receives is invisible to the §2.4 invariant, because zero equals zero. ⚠️ **A lot and its receipt must now be written in ONE transaction** — by an RPC, a seed file or a fixture; `supabase/tests/0004_inventory.sql` was corrected on the day this applied because it was not. `origin = 'adjustment'` is excluded and the reversal filter is load-bearing: without them the rule refuses 1 and 23 of the seed's own lots respectively, measured |
| `0020_record_transfer.sql` | `record_transfer(uuid, uuid, uuid, jsonb, timestamptz, boolean)` — **the only RPC that touches two stores**, and the fourth of build step 4's six. FEFO-allocated negative movements at the origin and one new `stock_batch` per ORIGIN lot at the destination, carrying cost and expiry forward. No table, no column, no policy. ⚠️⚠️ **THERE IS NO DOCUMENT** — §2.4 gives a transfer none, deliberately — and every difference in the file comes from that: no money at all (the one function on the write surface with no tax split), the **idempotency hash is RECOMPUTED from the `transfer_out` movements** rather than stored, and a re-send race is held off by `pg_advisory_xact_lock` because `transfer_group_id` is a plain column that cannot be unique. ⚠️ **The location wall is DOUBLED and the workspace is COMPARED, not derived** — 4b-i named this function in advance as the one that cannot derive it. ⚠️ **ONE VARIANT PER TRANSFER**: the ledger keeps movements per lot, so two lines for one variant are indistinguishable on the way back and the payload is refused rather than the hash silently becoming an approximation. ⚠️⚠️ **THE AVAILABILITY CHECK IS PRESENT AND DORMANT — the SALE's shape, and an OWNER DECISION (2026-09-04) that goes the OPPOSITE way to `0019`'s**: a write-off's debt stays in one store, while an unbacked transfer INVENTS A LOT AT THE DESTINATION carrying the cost and expiry of an overdrawn origin lot, which then takes a place in a second store's FEFO order. Resolved against the ORIGIN — falsification F8 pointed it at the destination and turned NOTHING red until check 6.7 existed. ⚠️ `occurred_at` stamps `received_at` on every destination lot (`0010`), so it is that store's FEFO tiebreak and not a report bucket. Default denomination `sell_unit_code`. Reuses `TD001` and `TD002`; granted to `authenticated` and to nobody else |
| `0026_replay_failed_write.sql` | `replay_failed_write(uuid)` and the replay STAMP on `failed_write` (`replayed_at`, `replayed_by`, `replay_result`) — **build step 4.5's task 4.5c-ii, and the end of the sequence as it stood on 2026-09-05 — ⚠️ **NOT the end of the database build: step 4.6 was created on 2026-09-07 and hands out `0027`–`0033`** (see the planned list below)** and the only function on the write surface that calls other RPCs. Compensates the downgrade, then re-runs the original call under its original client uuid through the path `0025` built, in ONE transaction. ⚠️⚠️ **THE COMPENSATION IS A REVERSAL MOVEMENT PER DOWNGRADE MOVEMENT, NOT A POSITIVE `adjust_stock_delta` — §2.6 names the wrong instrument and `0004` names the right one.** That function's positive branch repays lots that are NEGATIVE and opens a **zero-cost lot** for the rest, so undoing a downgrade that took a lot from 10 to 7 would invent a phantom lot at 100% margin and leave it standing beside the original: the shelf right, the cost history fiction, which is §2.6's complaint about the downgrade reintroduced by the cure. `0004`'s `reversal_of_movement_id` is pinned to the same batch and its unique index names THIS function while explaining why it exists — so "compensate exactly once" is a constraint, not a flag. ⚠️⚠️ **§2.6's "clamped at capture" IS NOT TRUE of the applied table**: `failed_write` has no `occurred_at` column, only the client's raw payload, which `record_failed_write` never validates — so a till whose clock says 2099 would have replayed a sale dated 2099. This function recomputes the timestamp the ORIGINAL CALL would have written, evaluated at `failed_at` rather than `now()`: online → `failed_at`, offline → clamped to `[failed_at − 72h, failed_at]`. Still the exemption, because nothing moves to the moment of recovery. ⚠️⚠️ **COMPENSATE THEN RE-RUN, and the order is load-bearing**: after a downgrade the shelf is short by the sale's own quantity, so `0017` would refuse the very write this recovers. ⚠️⚠️ ~~**FENCED AT `owner`, TIGHTER THAN THE MARKER'S `manager` (`0025`)**~~ **— SUPERSEDED BY `0030` ON 2026-09-14, WHICH LOOSENED IT ONE NOTCH TO `manager` (task 4.6b, grill answer C11.4).** The struck sentence was true of the applied schema from 2026-09-05 to 2026-09-14 and is kept because it is the argument `0030` had to answer: §2.6's replayer *"has already reviewed the dead-letter row"* and `0024` decision 8 makes that review owner-only, so a manager-fenced replay is a decision taken on a row the decider cannot read. ⚠️⚠️ **`0030` DID NOT ANSWER IT — IT ACCEPTED IT AND MOVED THE FENCE ANYWAY**, on the owner's ruling, and `failed_write_select` is untouched. So the sentence now describes the LIVE state of the schema rather than a refuted one: a manager may replay a row she cannot read. See `0030`'s row. ⚠️ **The dispatch reads `failed_write.kind`, never the payload** — only `kind` is constrained, and `0025` makes each recorder refuse a dead letter of the wrong kind. ⚠️ **`recorded_offline => false` on every replay call**, so enforcement APPLIES; passing `true` is `0025`'s refused shortcut and silently disables `0017`. ⚠️ **The stamp is the transfer's ONLY marker** — §2.4 gives a transfer no header, so `0025`'s column has nowhere to live, and `replay_result` carries the `transfer_id` nothing else names. ⚠️ **A second replay RETURNS `already_replayed`** rather than raising, with the row taken `for update` first. ⚠️ **The row is never deleted once replayed**: §2.10 must be able to say a dead letter was RECOVERED, and `stock_movement.failed_write_id` is `on delete restrict` in any case. Granted to `authenticated` with the fence in the body |
| `0027_membership_shape.sql` | `workspace.code` (8-character Crockford base32, `unique`, `not null`, with a shape CHECK), `generate_workspace_code()`, `normalize_workspace_code(text)` and `supersede_expired_invite(uuid, citext)`; `workspace_invite` re-shaped — `source`, nullable `token_hash`, `invited_by` → **`decided_by`** — and `onboard_workspace` replaced a THIRD time so a workspace is born with a code. **Build step 4.6's task 4.6a-i, and the first migration of step 4.6** — the step the UI/UX grill-me of 2026-09-07 created, after this file had said for two days that `0026` ended the database build. It ships NO RPC: register #9's `D6`–`D8` and all four membership functions are `0028` and `0029`. ⚠️⚠️ **THE FIRST COLUMN RENAME IN THIS SCHEMA** (`D4`), which breaks the invite fixture in pgTAP `02`, `03` and `04` — all three are re-signed in the same commit, because the rename breaks their INSERT rather than their claim and a suite that dies in setup reports zero failing tests (`4c-ii`). ⚠️⚠️ **§2.7's `D1` AND `D4` CONTRADICT EACH OTHER AND THIS MIGRATION CHOSE `D4`**: `D1` says `decided_by` is present *exactly when* `source = 'invite'`, `D4` says it is also set *at approval for a request* — so no constraint satisfies both. The CHECK reads `decided_by is not null` for an invite and `(decided_by is not null) = (accepted_at is not null)` for a request, which keeps `D1`'s reason (a self-request has nobody to put there **at creation**) and `D4`'s (*who approved this membership* must have an answer). ⚠️ **`D3′` NEEDED A COLUMN**: `superseded_at`, with `workspace_invite_one_pending_idx` re-cut to read it. The index is partial on `accepted_at is null`, an EXPIRED row still has `accepted_at is null`, and `now()` is not `immutable` so expiry cannot go in the predicate — an expired invite held the one-pending slot **forever**. The rows are kept, not deleted: `0002` calls them an audit trail. ⚠️ **The three helpers are revoked `from public`, not `from anon, authenticated`** — EXECUTE is granted to PUBLIC by default and the tighter-looking revoke leaves it standing, which `pg_proc.proacl` said and the migration text did not. ⚠️ **The backfill runs over ZERO rows in CI**, because `db reset` applies migrations before the seed; `supabase/tests/0027_membership_shape.sql` section 5 re-performs its guarantee and says so in its header. 64 behavioural checks, eleven falsifications |
| `0028_invite_path.sql` | `create_invite(uuid, citext, workspace_role, uuid[])` and `redeem_invite(text)`, plus two helpers nobody may call — `generate_invite_token()` and `hash_invite_token(text)`. **Build step 4.6's task 4.6a-ii: the PUSH path `0002:362` assigned to `0005`, which `0005` never wrote** — so ADR-035 §2.7 has described this flow since it was written and no migration had ever shipped it. It adds NO column, NO policy and NO ruling of register #9: `D1`/`D2`/`D4`/`D5` are `0027`'s columns and this writes rows under them, `D3′` is `0027`'s helper and this is its FIRST caller, and `D6`–`D8` are `0029`'s. ⚠️⚠️ **`create_invite` IS `security definer`, WHICH §2.7's PRE-AMENDMENT PROSE (*"under normal RLS"*) SAYS IT IS NOT** — `D3′` orders the creating RPC to supersede an expired pending row, that is an UPDATE, and `0002:576` says there is no update policy on `workspace_invite`. The suite performs it: under `set role authenticated` an OWNER's UPDATE is refused `42501`, because `0002:594` never granted UPDATE either — so the invoker spelling would have died on the supersede, and the obvious fix for THAT is a grant, after which the missing policy makes it a silent no-op and `D3′`'s bug returns wearing its own cure. ⚠️ **It takes `p_workspace_id`**, which the plan's sketch of the signature does not: §2.7 keeps many-workspaces-per-user working from day one and a derived spelling is that retrofit, pre-written. ⚠️ **The token is 16 Crockford characters (80 bits), the same alphabet as the join code**, and normalisation lives INSIDE `hash_invite_token` so the creating and redeeming halves cannot disagree about what a token is. ⚠️ **A staff invite must name a location** — `D8`'s ARGUMENT (RLS refuses a location-less staff member silently), applied to the path `D8` does not cover; a manager or owner invite stores `'{}'` whatever was passed. ⚠️ **A LIVE pending invite for the same address is REPLACED** and the old token dies, because *"send it again"* is what a shop does; a live pending REQUEST is refused instead, because inviting someone who has already asked is an approval and approval is `0029`'s. ⚠️ **A manager may not invite an owner.** ⚠️⚠️ **REDEMPTION DOES NOT REQUIRE THE CALLER'S EMAIL TO MATCH THE INVITE'S** — the token is the credential and a Google sign-in does not return the address the owner typed; `accepted_by` records who actually joined. ✅✅ **RULED BY THE OWNER 2026-09-13 — *"do what you recommend"* — so it is his decision and not a session's, and reversing it is his call rather than a hardening.** ⚠️ **Checks `6.9` and `6.10` are the only thing holding it**: the ruling is that redemption does NOT compare two values, and an absent comparison has no constraint, grant or policy to live in. ⚠️ **A returning member is reactivated and the invite's locations REPLACE what was there.** Idempotent for the same caller; `TD003` (reused, not minted) for expired or replaced. ⚠️⚠️ **THIS ROW SAID `42501` FOR UNKNOWN-OR-ALREADY-SPENT AND THAT IS NO LONGER TRUE: `0036` MOVED BOTH ONTO `TD005`, AND MOVED THIS FUNCTION'S ALREADY-REQUESTED REFUSAL FROM `22023` ONTO `TD004`.** Decision 11 below — *"NO SQLSTATE IS MINTED"* — was right about `4d-i`'s reuse rule and could not see that these two were being OVERLOADED rather than reused. The bodies are otherwise `0028`'s, transcribed by `create or replace`, and `0036`'s suite drives the four surviving `22023`s to say so. 77 behavioural checks, eleven falsifications |
| `0029_request_path.sql` | `request_access(text)`, `approve_request(uuid, uuid[])` and `my_access_requests()`, plus ONE column — `workspace_invite.requested_by`, with a CHECK that a `source = 'request'` row carries one and an invite row does not. **Build step 4.6's task 4.6a-iii: the PULL path C11.5 asked for**, and the last migration of `4.6a`. Register #9's `D6`, `D7` and `D8` all freeze here. ⚠️⚠️ **IT ADDS A COLUMN, THOUGH THE SPLIT CALLED `0027` *the table and the column nobody has***: `accepted_by` means *who actually joined* (`D4`), and a request row identifies its person by EMAIL — so without it, approval would resolve a string back to an account, which is a second identity mechanism for one column and fails outright if the address changed in between. ⚠️ **`request_access` takes the code and NOTHING ELSE** — no email (S4: an email argument claims somebody else's pending invite through `D7`'s absorb) and **no role**, which makes *the absorbed invite's role wins* true by construction rather than by a branch. ⚠️ **`D6`: the WHOLE code, through the definer body, with no select policy behind it** — the suite proves it under `set role authenticated`, where a non-member holding the exact code selects `workspace` and gets zero rows. ⚠️ **`D7`: a live pending invite is ACCEPTED, at the invite's role, and they are told none of it.** ⚠️ **`D8`: `approve_request` refuses an empty `location_ids` when the row's role is staff**, because RLS refuses a location-less staff member silently and the app looks broken. ⚠️ **Fenced at `owner`, asymmetric with `create_invite`'s `manager`** — this writes `workspace_member` and `member_location`, whose insert policies are both owner-only (`0001`), which is what §2.7's capability table says. ⚠️ **Approval sets `decided_by` to the APPROVER and `accepted_by` to the REQUESTER**, which is the distinction `D4` renamed the column to make and the only path in the schema where the two are different people. ⚠️ **`my_access_requests()` is keyed on `requested_by = auth.uid()`, never on the caller's email**, and closes `S3`: `workspace_invite_select` is manager-and-above and a non-member's `my_role()` is null, so no policy can ever show a requester their own request — ruled in by the owner 2026-09-13. ⚠️⚠️ **IT RE-SIGNS TWO GREEN SUITES**: `0027`'s (five request fixtures, and THREE of them were still passing on the NEW constraint rather than the one they are about) and `0028`'s (one). 67 behavioural checks, thirteen falsifications |
| `0030_replay_manager_fence.sql` | `replay_failed_write(uuid)` replaced — **ONE PREDICATE, AND NOTHING ELSE**. **Build step 4.6's task 4.6b**, and the owner's grill answer **C11.4**: *the person standing in the shop must be able to fix a failed write*. `0026` fenced this at `owner` and its own header named the exit — *"loosening this to `manager` is a `create or replace` in a new migration"* — and this is that migration. ⚠️ **ONE NOTCH IS ENOUGH BECAUSE OF C11.2**, which makes the pilot's lone employee a MANAGER: §2.6's reason for the fence is that the replayer reviews a row that can carry COST, and §2.7 puts *See cost and margin* at manager-and-above, so **a cashier still cannot call it** and the fence's argument survives the move intact. ⚠️⚠️ **`failed_write_select` IS UNTOUCHED AND STILL OWNER-ONLY (`0024` decision 8), SO A MANAGER MAY NOW REPLAY A DEAD LETTER SHE CANNOT SELECT.** That is the recorded scope and not an oversight — C11.4 ruled on who may CALL, nothing has ruled on who may READ — and it is **pinned by three checks rather than left as prose** (`0030` 2.1 and 3.3, `0026` 2.2b). ✅✅ **RULED BY THE OWNER 2026-09-14, HOURS AFTER `0030` MERGED — NEITHER OPTION WAS TAKEN, AND NO MIGRATION FOLLOWS.** `5c`'s dead-letter banner reads the **device's own outbox** and makes no server read at all: `0024` decision 7 makes `failed_write.id` BE the client uuid, so the device that failed already holds the argument `replay_failed_write` needs. **C11.4 says *fix*, not *browse*** — both parked options answered a question it never asked. ⚠️⚠️ **So `failed_write_select` stays owner-only permanently, §2.8 and C10.5 both survive, and the three checks HOLD A RULING rather than await one** — widening that policy later undoes the owner's decision of 2026-09-14 and is not a hardening. ⚠️ **`0030`'s `comment on function` still says the question is *owed to 5c*** — a function comment is APPLIED SCHEMA and migrations are append-only, so it is named here rather than edited; **fold the one-line correction into `0031`**, which `4.6c-i` ships anyway. ⚠️ **`docs/PLAN.md`'s `4.5c-ii` section predicted the opposite scope** (*"it is TWO changes"*, 2026-09-05) and is the minority copy against three later ones; it is right about the consequence, which is why the consequence is a check. ⚠️ **Nothing else moved**: `0025`'s replay MARKER was already at `manager` — the two fences are now EQUAL, which is the shape `0025` decision 3 wrote before `0026` chose to be tighter — `record_failed_write` still carries NO role fence (`0024` decision 6: the person whose write was rejected is usually the cashier), and §2.6's void exemption is untouched. ⚠️ **The ACL survived `create or replace`, asserted from `pg_proc.proacl` rather than assumed** (check 1.5): a reset ACL would restore Postgres's default EXECUTE-to-PUBLIC and hand `anon` a definer function that writes the ledger, and every behavioural check would still pass. ⚠️ **It RE-SIGNS `0026`'s 86-check suite**, whose section 2 asserted in terms that a manager was REFUSED; that section is now a four-rung ladder on one row (cashier refused → manager replays → manager still cannot read → owner reaches the idempotency branch → cashier refused again), and the last rung is new: it says the fence is evaluated ABOVE the already-replayed branch, without which a cashier would get `already_replayed: true` instead of a refusal on any recovered row. 18 behavioural checks in `supabase/tests/0030_replay_manager_fence.sql`, 88 in `0026`'s, **ten falsifications against a green control** |
| `0031_purchases_and_gross_revenue.sql` | `product_purchases_daily` — **one NEW `security_invoker` view**, how much was bought per store per product per day; `product_velocity_daily` **replaced**, gaining `tax_collected`, `revenue_gross` and `trailing_revenue_gross`; a `comment on view` on `product_margin_daily` and a `comment on function` on `replay_failed_write`. **No table, no policy, no function, no new column on any table.** **Build step 4.6's task 4.6c-i**, and área 9's rulings `N2` and `N1` of 2026-09-14. ⚠️⚠️ **THE FENCE PROBLEM THE PLAN PUT AT THE TOP OF THIS TASK DOES NOT EXIST**: `sale_line.tax_amount` is member-level and always was (`0003`), so **gross revenue reached a cashier with no policy change at all** — measured under `set role authenticated`, 1 040 lines and $4 826.96 of tax against 0 rows of `product_margin_daily`. Only 0009's COPY of that number was fenced. ⚠️ **Revenue is GROSS by the owner's ruling, net beside it**, and it lands on `product_velocity_daily` by `create or replace` rather than in a second view — ~~**a decision taken on the owner's behalf**~~ **— RULED BY HIM ON 2026-09-14, THE DAY `0031` MERGED: *"leave gross revenue on the velocity view"***. A second revenue view would be two answers to one question differing only by tax, and this repository's most-recorded defect is the second copy going stale. ⚠️⚠️ **ADR-035 §2.9's amended table had ALREADY said this** — *"`product_velocity_daily` (`0013`/`0014`) is the view behind row 1"*, row 1 being quantity and GROSS revenue — so the session re-derived an authoritative answer and reported it as a judgement call. **The call was right; reading §2.9's table would have made it free.** Still reversible by one `create or replace`; nothing here is a table, a column or a policy. ⚠️ `tax_collected` carries **0009's name for the same number at the same grain** so the two views cannot be read as different facts — asserted ROW FOR ROW. ⚠️ **`product_purchases_daily` is manager-and-above BY INHERITANCE and states no `has_role` of its own**, which `0011` can do and `0009` cannot: both base tables are manager-gated, so it fails CLOSED — a cashier reads **zero rows**, not rows summing to zero. ⚠️ **Voided deliveries are NOT excluded and do NOT cancel inside a day**: the seed's three reversals are 2, 2 and 9 days after the documents they cancel, so **23 buckets are negative** and only a period containing both nets out. Named in the view's own comment. ⚠️ **No day spine, unlike `0014`** — nothing records a delivery that was DUE and did not arrive, so every zero a spine produced would be a claim nobody can back. ⚠️ **The column names are `product_waste_daily`'s**, whose `bought` CTE computes the same aggregate as a denominator, so the two agree ROW FOR ROW by assertion rather than by hope. ⚠️ **`0009` gets a `comment on view` and NOTHING ELSE** (B1 stands): under C8.6 it reports **100% margin on a despiece** and `cost_attributed` stays TRUE while it does, because the movements exist and merely cost nothing — the seed holds exactly that bucket and the check names it. ⚠️ **`0030`'s `comment on function` is corrected here rather than edited there**, a function comment being applied schema; the fence itself did NOT move and the check says so. ⚠️ **It re-signs `0011`'s suite** (56 → 57), whose timezone guard **claimed in its own comment to catch a fourth analytics view and did not** — the count was over a hardcoded list, so `0031` applied and all eight check files passed with an unexamined view standing. The list now carries a completeness assertion discovered from the catalogue. 47 behavioural checks in `supabase/checks/0031_purchases_and_gross_revenue.sql`, **twelve falsifications against a green control** |
| `0033_transaction_export.sql` | `transaction_export` — **ONE NEW `security_invoker` view**, the month download: every sale, delivery and write-off, **one row per LINE**, three kinds in one shape. **Build step 4.6's task 4.6c-iii, and the end of the migration sequence as it stands on 2026-09-14** — dated rather than called final, because this file said `0026` was the end from 2026-09-05 to 2026-09-13 while step 4.6 already owned five numbers, and `4.6a-split-coverage.sh` refuses the undated form; área 9's `A1` and ADR-035 §2.9's *"the raw rows"*. No table, no policy, no function, no column on any table, and nothing existing replaced. ⚠️⚠️ **THE FENCE IS IN THE BODY, AND IT IS THE OPPOSITE CALL TO `0032`'S ONE MIGRATION EARLIER — DELIBERATELY.** This view reads THREE different fences: `sale`/`sale_line` and the `waste` HEADER are member-level, while `purchase`, `purchase_line` and `waste_line` are manager (the last two carry cost). Under inheritance alone a cashier's *"all transactions and waste"* download is **1 040 rows of ONE kind and $65 549.43** — **measured, by building the unfenced view inside the check file and reading it as her** — with every delivery and every write-off silently absent. **A partial export is worse than no export**: it is a document somebody reconciles against a notebook. So `0009`'s predicate, for `0009`'s reason — a member-level half left standing when the gated half disappears — and **a staff caller reads ZERO ROWS. Complete, or nothing.** `0032` went the other way because there a predicate would have hidden a number the caller can compute from two columns she is granted; here its absence **manufactures a misleading document**. ⚠️ **The grain is the LINE**, because *breakdown* means the product and a document-grain export loses it. **Document totals are NOT columns** — `sum(line_net) = total_net` exactly (`0003` rounds the lines, never the document; 0 mismatches over 1 086 documents), and a total repeated on every line is how a spreadsheet multiplies it by the line count. ⚠️ **It reconciles DAY FOR DAY against `product_velocity_daily` and `product_purchases_daily`** — 0 mismatches — so a month here is the same month those views report; the day comes from the DOCUMENT in the store's own zone (`0012`), never from the line's `created_at`. ⚠️ **No signed, normalised or totalled money column**: a delivery, a sale and a write-off are three directions, and `kind` carries it — summing across kinds would invent the accounting convention `A3` cancelled. ⚠️ **Reversals are IN and FLAGGED**, and the cross-month case is real in this seed: **one delivery reversal lands 9 days and a calendar month after the document it cancels**, so a month holding one half does not net out. ⚠️ **Not in it, and two of the three CANNOT be**: transfers and stock adjustments have **no document at all** (§2.4, `0022`, `0023`) and exist only as movements — **30 of them, measured** — and ~~**no human name for `created_by` exists anywhere in this schema**, because §2.7 never exposes `auth.users` and `workspace_member` carries no name column~~ — ⚠️⚠️ **FALSE AS OF 2026-09-18, AND THE SENTENCE IS KEPT BECAUSE OF WHAT IT COST.** `0034` added `workspace_member.display_name` (task `5b.8-i`), and **this file's prose was not the only copy of the claim: `supabase/checks/0033` check 32 asserted it over the seed and went RED on the day the column landed**, by name, in a file the sizing had not looked at. The plan's `R6` named the prose and did not know it had a machine-readable twin. ✅ **The check was RE-CUT rather than bumped** — `0032`'s lesson one migration earlier: the claim it carries is still TRUE and is now stronger, because the export names nobody while a name sits ONE JOIN AWAY, so it asserts a property of the VIEW (it reads neither `auth.users` nor `workspace_member`, and carries no person-shaped column) and goes red on exactly the change the sentence forbids. Falsified both ways: joining `workspace_member` for a name → red, and dropping `display_name` → red, because the reason must stay current. ⚠️ **It re-signs three applied check files.** `0011`'s and `0031`'s analytics-view discovery **fired for real on the first day a fifth view existed** — the guard `0031` rebuilt one migration earlier, catching exactly what it was built for, by name, before that view had been examined. ⚠️⚠️ **And `0032`'s check was RE-CUT rather than bumped: it held the owner's ruling of 2026-09-14 as a COUNT of views, and bumping 5 to 6 would have handed the ruling away** — it now asserts the ruling as a property (*the eight price-over-time columns live on those two views and no other view carries one*), which survives an unrelated view landing and goes red on exactly the change the ruling forbids. 42 behavioural checks in `supabase/checks/0033_transaction_export.sql`, **ten falsifications against a green control — one of which came back GREEN and was the most valuable of the ten**: swapping the day's source from the document's `occurred_at` to its `recorded_at` — the exact §2.6 confusion `0010` exists because of — turned NOTHING red, because `recorded_at = occurred_at` on all 3 448 seed rows and **every behavioural assertion about the day is therefore vacuous on that axis**. Closed by a structural assertion on the view body, which the pinned check now says is carrying the claim until a seed holds an offline document. ⚠️ And its own *did-not-throw-away-its-results* guard caught the first draft discarding two checks inside a `rollback` — a check whose RESULT never landed, which no assertion about the schema could ever see |
| `0034_member_display_name.sql` | `workspace_member.display_name` — **ONE NEW COLUMN, nullable, with a not-blank CHECK** — plus `auth_full_name(uuid)` and **all four applied membership writers replaced** to fill it: `onboard_workspace`, `redeem_invite`, `request_access` and `approve_request`. Plus the one-shot backfill. **Build step 5b's task `5b.8-i`**, and the FIRST migration of step 5b — the step that is otherwise entirely client code. No table, no view, no policy, no grant change. ⚠️⚠️ **THE ROW THAT SIZED THIS TASK NAMED TWO WRITERS AND THE APPLIED SCHEMA HAS FOUR.** `request_access` (`0029:256`) writes a membership inside `D7`'s fast path — somebody already invited who types the shop CODE instead of the token — and `approve_request` (`0029:455`) writes one too, and **is `5b-iii`'s own RPC**. Shipping the column with two of the four would have meant every person joining by the pull path arrives nameless and the repair is a second migration **plus a second backfill over the rows made in between**. Found by reading applied SQL rather than the plan. ⚠️⚠️ **THE NAME IS READ OFF `requested_by` IN `approve_request`, NOT OFF `auth.uid()`** — the one place in this schema where the caller and the member are different people, which is the same asymmetry `D4` renamed a column for. A version reading the caller stamps the OWNER's name onto everyone she approves, and a check that only asserted *a name is present* would not notice; check 2.5 is the one that does. ✅✅ **THE WRITE RULE IS THE OWNER'S RULING OF 2026-09-18 — *"keep what they typed"*: written on `insert`, and on `update` only where the stored value is null.** Three of the four writers take an `update` branch, and refreshing there would replace a correction a person made about herself with whatever her provider last sent, on an event she did not trigger and is not told about. ⚠️ **It is a rule inside four APPLIED functions from the moment this merges** — reversing it is a fix-forward migration, and reversing it after anyone has corrected a name cannot restore what was overwritten. ⚠️ **The column is NULLABLE**: an account whose provider returned nothing is still admitted and `5b-ii-a`'s identity ladder falls back to the role. What it may not hold is `''` — a name that is present and renders as a gap — which is the CHECK. ⚠️ **`auth_full_name(uuid)` is granted to NOBODY** (`revoke ... from public`, `0027`'s G1 spelling), so the one field of `auth.users` this reads is reachable only from the four definer bodies; ADR-035 §2.7's *"never exposed to anyone"* is amended in the same pass rather than left to read as though nothing moved, along with its `create_invite` *"under normal RLS"* spelling — **false since `0028` and never true of the applied schema** — and §2.3's `workspace_member` columns row. ⚠️ **The plan said §2.7 described those columns; §2.3 does. The ADR won and the plan row was corrected.** ⚠️ **It re-signs `supabase/checks/0033`**, whose check 32 held the now-false claim — see that row. ⚠️ **The backfill runs over ZERO rows in CI**, because `db reset` applies migrations before the seed; `supabase/tests/0034` section 5 re-performs its guarantee and says so in its header. 31 behavioural checks, **sixteen falsifications, fifteen red**. ✅✅ **AND SECTION 7 HOLDS A RULING THE MIGRATION CANNOT SHOW: THE NAME IS MEMBER-LEVEL, ON PURPOSE (2026-09-18).** `0034` moves no policy, so nothing in its diff says who the column reaches — and `workspace_member_select` (`0001:532`) admits **any active member** while the roster SHEET is manager-and-above (`canSeeRoster`). Before this column that gap was harmless because the rows were uuids. ⚠️ **Measured under `set role authenticated`: a cashier reads every name in her own shop and ZERO rows from another.** Not fenced because there is no cheap fence — a column GRANT is the thing §2.7 argues against by name, a second view is a second roster, and narrowing the policy is the read behind every member's own role lookup. Falsified three ways: narrow it → red, widen it to `true` → red, drop it → red — ⚠️ **and the thirteenth is GREEN and is recorded rather than hidden**: deleting the migration's backfill statement turns nothing red, because the suite re-performs a COPY of it and a statement over zero rows leaves no trace to assert. The `where display_name is null` half IS falsifiable (F12) and the guarantee is (5.1–5.4); what no check in this repository can see is the statement's presence in the file. ⚠️ **The falsification harness itself had this defect first**: an aborted suite printed no FAIL rows and scored GREEN, which is the same shape, one level up |
| `0035_set_my_display_name.sql` | `set_my_display_name(uuid, text)` — **ONE NEW `security definer` FUNCTION, and nothing else**: no table, no column, no view, no policy, no trigger, and nothing existing replaced. **Build step 5b's task `5b.8-iii-a`**, and the SECOND migration of step 5b. It writes `workspace_member.display_name` for the caller's own ACTIVE membership in the workspace she names — one column, one row, and the row is hers by construction rather than by a rule a client could get wrong: **there is no argument that could name anybody else.** ⚠️⚠️ **IT EXISTS BECAUSE THE OBVIOUS FIX IS THE TENANCY WALL COMING DOWN.** *"Let a person update her own `workspace_member` row"* is four lines of RLS and reads as a courtesy; **RLS FILTERS ROWS, NOT COLUMNS**, so the policy that admits her name admits the column beside it, and every cashier is one PostgREST `update` away from `owner`. That is the sentence ADR-035 §2.7 already spends a paragraph on about `cost`, and the answer is the same: when the fence is per-COLUMN the instrument is a definer function with the column list in its body. ⚠️ **Measured, not argued: under `set role authenticated` a manager moves ZERO rows updating her own `display_name` directly, and ZERO setting her own `role`** — and the SAME manager, the SAME row, through the function, is renamed. One of the two is the fence, and the pair is what says which. ⚠️⚠️ **IT IS WORKSPACE-SCOPED, AND THAT IS A DECISION TAKEN ON THE OWNER'S BEHALF** — `my_workspaces()` returns `setof uuid` and `0001:317` says many-workspaces-per-user *"works from day one"*, so the unscoped alternative rewrites every membership row the caller holds, which is a write across the tenant boundary to save one argument. The scoped form is the REVERSIBLE direction: it can later fan out, and an unscoped write that has already run cannot be un-run. **The bill it buys is measured rather than described — check 3.5: a name fixed in one shop is NOT fixed in the other, and she is not told.** ⚠️ **It is the FIFTH writer of the column and the ONE that may overwrite a non-null name**, which is the owner's ruling of 2026-09-18 — *"keep what they typed"* — being honoured rather than bent: the rule exists to protect a correction a person made about herself, and this is her making it. Check 6.2 reads the other three writers' `coalesce(display_name, …)` out of `pg_proc.prosrc` so a session that tidies one away lands red. ⚠️ **It restates `workspace_member.display_name`'s COLUMN COMMENT**, which is the only existing object it touches: `0034` wrote the write rule there as an unqualified sentence, and section 1 of this migration makes it incomplete. ⚠️ **No policy moves and no grant on any table moves.** `workspace_member_update` is still `has_role(workspace_id, 'owner')`, pinned from `pg_policies` by check 5.1. 38 behavioural checks in `supabase/tests/0035_set_my_display_name.sql`, **sixteen falsifications, fifteen red — and the sixteenth is GREEN and recorded rather than hidden**: deleting the restated column comment turns nothing red, because a comment is not reachable from a behavioural assertion. ⚠️⚠️ **TWO of the fifteen were found by the falsification round and changed the SUITE, not the migration.** Removing the `auth.uid() is null` guard was GREEN at first — an unauthenticated caller matches no row and falls out of the same `42501` — so check 4.10 now asserts the MESSAGE, which is also the difference `5b.8-iii-b` has to show a person between *"sign in again"* and *"this is not your shop"*. And the overload mutation ABORTED the file on a scalar subquery in checks 1.2 and 1.4, so 1.3 — **the check written for exactly that defect** — never recorded a FAIL; **an aborted suite prints no FAIL rows, which this repository has already recorded scoring GREEN one level up.** Both now aggregate, condition and detail alike, and the overload lands on 1.3 where it belongs. ⚠️ **It ships NO screen**: nothing calls this until `5b.8-iii-b`, which is the same half-loop `0034` merged with and for the same reason |
| `0036_invite_refusal_codes.sql` | `create_invite(uuid, citext, workspace_role, uuid[])` and `redeem_invite(text)` **replaced by `create or replace` — TWO NEW APPLICATION SQLSTATES AND NOTHING ELSE**: no table, no column, no view, no policy, no trigger, no grant, no signature. **Build step 5b's task `5b-iii-a`**, and the THIRD migration of step 5b. ⚠️⚠️ **IT EXISTS BECAUSE A MESSAGE IS NOT A CONTRACT AND TWO CLIENT MODULES WERE TREATING ONE AS IF IT WERE.** `0028` raised `22023` for FIVE different refusals in `create_invite`, and only one of them has a next step — somebody has already ASKED to join, so the answer is `approve_request` and not a second invite — so `@/api/invites` exported `ALREADY_REQUESTED_MARKER = 'already requested'` and matched a substring of the server's prose. And `@/api/redeem` mapped `42501` to *"that code is dead"* while `@/api/errors` maps the same `42501` app-wide to *"your session ended"*, a documented GUESS about who was standing at the screen. ✅ **RULED BY THE OWNER 2026-09-18 — *"put the SQLSTATE fix in 5b-iii"*** — as cheap now and dearer once a second caller depends on the prose. ⚠️ **`TD004` is the already-requested refusal; `TD005` is a token that will never work.** ⚠️⚠️ **`TD005` COVERS BOTH OF `redeem_invite`'s TOKEN REFUSALS — unknown AND spent-by-somebody-else — AND THAT IS A DECISION TAKEN ON THE OWNER'S BEHALF.** The plan row named one; minting for one alone would have left the other on `42501`, the client would still have needed `42501: 'spent'` in its table, and **the overload this task exists to retire would have survived it.** `0028`'s own decision 11 already calls the two ONE meaning — *"42501 keeps its one meaning, 'this is not yours': an unknown token, and a token somebody else has already spent"* — and the app has always given both the same sentence, because her next step is identical. ⚠️ **The `42501` on `redeem_invite`'s authentication guard is LEFT ALONE and leaving it is the point**: after this, `42501` from that function means ONE thing, *"sign in again"*, which is what the app believed it meant everywhere else. ⚠️ **The four other `22023`s KEEP `22023`** — a bad payload is one meaning reached four ways, which is `4d-i`'s reuse rule, not an overload — and the phone refuses all four locally before a call is made. ⚠️ **The MESSAGES are unchanged word for word**; only the `errcode` moves, so the contract check that drives the refusal stays a witness rather than a second thing to re-verify. ⚠️ **`0028` DECISION 11 IS NOT BEING CALLED WRONG**: reuse is one meaning reached from two places, an overload is two meanings wearing one code, and what decision 11 could not see is that these were the second. **28 behavioural checks in `supabase/tests/0036_invite_refusal_codes.sql`, THIRTEEN falsifications, thirteen red** — ⚠️ **it was 29 until 2026-09-22, when its check 7.3 (*"TD006 is still free"*) went red on a correct tree because `0038` minted that slot, and RETIRED into `supabase/tests/0038` 7.2 rather than being rewritten in place: the frontier assertion belongs to the migration that moved the frontier, and two homes for one claim is this repository's most-recorded defect** — — ⚠️⚠️ **AND THE THIRTEENTH IS THE ONE TO READ, BECAUSE THIS MIGRATION SHIPPED THAT DEFECT AND ITS OWN SUITE DID NOT SEE IT.** `create or replace` needs the whole function, so the whole function is transcribed — and `redeem_invite` had been replaced ONCE SINCE `0028`, by `0034`, which added `display_name = coalesce(display_name, auth_full_name(…))` so an invitee ARRIVES NAMED. The first writing of `0036` transcribed `0028` and **silently reverted the owner's ruling of 2026-09-18 in one of the four places it lives.** Every check in `0036` stayed green. `supabase/tests/0034` check 2.2 (*"the invitee arrives named"*) and `0035` checks 3.4/3.5 went red, one directory sweep later — **which is the whole argument for running the directory rather than the file you just touched.** ✅ Fixed by transcribing `0034`'s body, and check 2.6 now re-performs `0035` 6.2's rule inside this file so the next `create or replace` lands red in its own suite. ⚠️ **The rule it wrote down: transcribe from the latest `create or replace`, not from the migration that first created the function.** ⚠️ **TWO MORE of the thirteen changed the SUITE rather than the migration**, both shapes this repository has recorded before. Forcing the idempotent branch false made check 3.3 RAISE inside a bare statement, which **ABORTS the file under `ON_ERROR_STOP` — so the suite printed no FAIL rows at all** and the check written for exactly that defect never recorded it; it goes through a catching helper now. And the comment fixture was green for the wrong reason: **its own replacement text contained the string `TD004`**, so the assertion it was meant to break was still satisfied — a fixture that does not land the defect accuses a working check, which is the `S4` family this directory already records. ⚠️ **It ships NO screen**, but `app/src/api/invites.ts` and `app/src/api/redeem.ts` move in the same commit, and so do the two contract checks that DROVE those refusals: a marker deleted while its assertion stands leaves a check asserting a rule that is no longer true |
| `0037_pending_access_requests.sql` | `pending_access_requests(uuid)` — **ONE NEW `security definer` READ, and nothing else**: no table, no column, no view, no policy, no trigger, no grant change on any table, and nothing existing replaced. **Build step 5b's task `5b-iii-c`**, and the FOURTH migration of step 5b. It returns the LIVE PENDING access requests for one workspace — request id, email, **requester NAME**, role, requested-at and expires-at. ⚠️⚠️ **IT EXISTS BECAUSE THE EMAIL IS SELECTABLE AND THE NAME IS ON NO TABLE THE CALLER MAY READ.** The owner ruled on 2026-09-19 — *"Show the Email as a Header and the Name as a subtitle of the request"* — and a manager can already select the request row and its address (`workspace_invite_select`, `0002:563`), but the person asking has **no `workspace_member` row at all** until `approve_request` writes one (`0029:455`), so there is nothing carrying `display_name` to join to. The name exists only in `auth.users.raw_user_meta_data`, which §2.7 never exposes and which exactly one function reads — `auth_full_name(uuid)` (`0034:122`), granted to NOBODY. **This is its FIFTH caller and the first that is not a membership writer.** ⚠️ **Measured, not read: check 6.1 selects the email as a manager under `set role authenticated` and gets it; 6.2 looks for the requester's membership row and there is none — not a row she is refused, a row that does not exist; 6.3 has her refused `42501` calling `auth_full_name` directly.** ⚠️⚠️ **THE ALTERNATIVE — A `requester_name` COLUMN ON THE REQUEST ROW — IS REFUSED**, because `workspace_invite` holds both paths and the column would mean one thing for `source = 'request'` and nothing for `source = 'invite'`; **a column whose meaning depends on another column is the shape that goes wrong**, and a copied value would not follow a person who later corrects her name (check 5.1 drives that correction). Check 6.4 asserts no name-shaped column exists, so the prose has a machine-readable twin. ⚠️⚠️ **FENCED AT `owner`, IN THE BODY — A DECISION TAKEN ON THE OWNER'S BEHALF.** `approve_request` is owner-fenced (`0029` decision 6), so a manager-level read would show her a queue of strangers' names she cannot act on. It is the reversible direction: widening is one predicate, narrowing takes a feature away from somebody using it. ⚠️⚠️ **AND A NON-OWNER READS ZERO ROWS RATHER THAN BEING REFUSED**, because `42501` already carries two meanings on this path and whether to mint a SQLSTATE for the third is a question open in front of the owner right now — a read that raised would make it a fourth. ⚠️ **Zero rows is also what an empty table looks like**, which is `0035` 5.2's vacuous-green shape, so nothing asserts zero alone: 3.1 is the control (the owner reads THREE rows from the same workspace at the same moment) and 3.2–3.6 are a manager, a cashier, the requester herself, a stranger and a DEACTIVATED owner reading none. ⚠️ **Only LIVE PENDING rows come back** — `source = 'request'`, not accepted, not superseded, not expired: an expired request cannot be approved (`approve_request` raises `TD003`), so showing it would offer an action that always fails. ⚠️ **`requester_name` is NULL for an account whose provider sent no name**, which `0034` admits on purpose, and the screen renders the header with nothing under it. **38 behavioural checks in `supabase/tests/0037_pending_access_requests.sql`, EIGHTEEN falsifications, eighteen red against a green control** — ⚠️⚠️ **and TWO of them changed the SUITE rather than the migration, both shapes already on file here.** `F6` deleted `superseded_at is null` and **nothing went red**: the only superseded row in the fixture had been aged to become superseded, so `expires_at > now()` was already excluding it and the two filters were indistinguishable — a filter nothing can show doing anything. Check 4.6 now holds a row that is superseded and NOT expired, written by hand and labelled as unreachable through any applied RPC today. And `F12` made the function `security invoker`, which cannot reach `auth_full_name` and therefore RAISES — **aborting the file under `ON_ERROR_STOP` after 1.2 had already recorded its FAIL, so the report never printed**, which is the aborted-suite shape `0035` and `0036` both recorded. The four queue readers now catch and return `-1` or `<REFUSED …>`, which is neither zero nor empty. ⚠️ **It ships NO screen and nothing calls it**: `app/` is untouched in this commit, and the badge, the approval list and the location picker are `5b-iii-d`, which is blocked on this and on nothing else |
| `0038_request_refusal_code.sql` | `request_access(text)` **replaced by `create or replace` — ONE NEW APPLICATION SQLSTATE AND NOTHING ELSE**: no table, no column, no view, no policy, no trigger, no grant, no signature, and no second function. **Build step 5's task `5b.9`**, and the FOURTH migration of step 5. ⚠️⚠️ **IT EXISTS BECAUSE `0029` REFUSED AN UNKNOWN WORKSPACE CODE WITH `42501`, AND `42501` IS ALSO WHAT AN ABSENT SESSION LOOKS LIKE.** PostgREST raises it to a caller with no session and `@/api/errors` maps it app-wide to *"tu sesión se cerró"*, so the join box could not tell a mistyped code from a lapsed session and `@/api/requests` carried a documented GUESS — *"the code"*, argued from `/bienvenida` sitting behind `guard.ts`. ⚠️ **It guessed right almost always and wrong in exactly one case**: a person whose session lapsed mid-screen was told to re-read eight characters that were fine, and her next launch corrected it. **That is the whole exposure, which is why it blocked nothing for four days.** ✅ **RULED BY THE OWNER 2026-09-22 — *"let's follow your recommendation"*** — yes, mint it, **and as its own small task after `5c-iv`**, which is the recommendation in full including the ordering. ⚠️ **`TD006` is a code that resolves to no shop, and an INACTIVE workspace takes the same branch** — `0029`'s decision 4 refuses the two identically on purpose, and check 1.2 drives the second half because a migration that moved only the `not found` half would leave 1.1 green. ⚠️ **The authentication guard KEEPS `insufficient_privilege` and leaving it is the point**: after this, `42501` from this function means ONE thing, *"sign in again"*. ⚠️ **`approve_request`'s two `42501`s and this body's two `22023`s are LEFT ALONE** — a fence, a row you may not act on, and two bad payloads are one meaning reached more than one way, which is `4d-i`'s reuse rule and not an overload. ⚠️ **The message is unchanged word for word**; only the `errcode` moves. ⚠️ **`0029` DECISION 10 IS NOT BEING CALLED WRONG**, exactly as `0036` did not call `0028`'s decision 11 wrong: reuse is one meaning reached from two places, an overload is two meanings wearing one code, and what decision 10 could not see is that this was the second. ⚠️⚠️ **THE TRANSCRIPTION SOURCE IS `0034`, NOT `0029`** — the rule `0036` wrote down after getting it wrong — because `0034:409` added the `coalesce(display_name, auth_full_name(…))` that makes a `D7` joiner arrive NAMED, and transcribing `0029` would have reverted the owner's ruling of 2026-09-18 with nothing in this file's own suite going red. Check 2.5 re-performs that assertion here. **28 behavioural checks in `supabase/tests/0038_request_refusal_code.sql`.** ⚠️⚠️ **IT CLOSED BY TURNING FOUR STANDING CHECKS RED ON A CORRECT TREE, WHICH IS THE CHEAPEST EVIDENCE THERE IS THAT IT LANDED**: `supabase/tests/0029` 2.4, 2.5 and 2.8 pinned `42501` at the raise site that moved, and `supabase/tests/0036` 7.3 said *"TD006 is still free"*. All four were written to do exactly that. A fifth, `docs/checks/5b-iii-b-request-contract.sh` assertion 9, asserted the overload over real HTTP and is **replaced by its opposite** in the same commit, along with its harness's `V7`. ⚠️ **It ships NO screen**, but `app/src/api/requests.ts` moves in the same commit — the marker constant is DELETED and `REQUEST_REFUSALS` re-keyed onto `TD006` |
| `0042_catalog_origin.sql` | `product_family.is_prebuilt` and `product_variant.is_prebuilt` — **TWO NEW BOOLEAN COLUMNS plus one trigger function and two triggers.** No table, no view, no RPC, **no policy change**, and ⚠️⚠️ **NO SEEDED CATALOG, which is the row's own boundary rather than an omission**: `6c` mints the marker and the import is a later job (*"once we wrap up the full app we will polish many parts, one of them is the onboarding to import a catalog"*). **Build step 6's task `6c`**, and the last row of step 6. ⚠️⚠️ **IT EXISTS TO GIVE A CAPABILITY BACK, NOT TO ADD A FENCE.** `Editar`'s retire control was drawn on **nothing at all** from 2026-09-23 to 2026-09-27: the owner's rule is *"the user can only Retirar or Eliminar things he created"*, neither catalog table recorded where a row came from, so the screen could not tell one kind from the other and was offering the control on every product in his shop. He found it on his phone. ⚠️⚠️ **A BOOLEAN AND NOT AN `origin` ENUM — RULED BY THE OWNER 2026-09-27**, on a measured argument two days old: an enum crossing the wire as a LABEL rather than a member is a bug no typecheck and no Vitest fixture can see (`6a-ii-b`'s `reasonLabel`), and **a boolean has no label to get wrong**. It also matches `provider.is_generic` (`0002:241`), this schema's existing answer to the same question. ⚠️ **The cost, named rather than glossed**: a third provenance is a new nullable column later, not an `alter type … add value`. ⚠️⚠️ **THE DEFAULT IS WRITTEN TWICE AND THE ORDER IS THE WHOLE TRICK** — `add column … default true`, then `alter column … set default false`. That is the owner's backfill ruling of 2026-09-24 (*everything present when the marker ships is NOT the shopkeeper's; everything created through `Agregar` afterwards is*) with **no `update` statement in the file**: an `update` reaches the same state and fires `product_variant_set_updated_at` on every row in every shop, stamping `updated_at` with the migration's instant and destroying the only record of when a product was last really edited. ⚠️ **So no ROW in a fresh database witnesses the ruling** — `supabase db reset` seeds the catalog after the migrations, and all 341 seeded variants are correctly the shop's — **and `pg_attribute.attmissingval` is what records it**, which is assertable forever and is `supabase/tests/0042_catalog_origin.sql` §2. ⚠️⚠️ **THE FENCE IS ON DEACTIVATION AND NOT ON UPDATE, AND THE OBVIOUS SPELLING WOULD HAVE MERGED GREEN WHILE BREAKING THE CATALOG IT PROTECTS.** Adding `is_prebuilt = false` to `product_variant_update`'s `using` clause reads correctly and **stops the shopkeeper PRICING and RENAMING an imported product, which is the entire reason for importing one** — silently, as a 200 with an empty array, because a `using` clause makes the row invisible rather than refusing the write. A `using` clause sees a ROW and never a TRANSITION, so the rule is a trigger: the shape `product_variant_units_same_dimension_trg` (`0002:204`) and `provider_protect_generic_trg` (`0002:284`) already establish. **No policy in this schema changed.** ⚠️⚠️ **AND THE FENCE IS ONE-DIRECTIONAL, WHICH THE FIRST WRITING OF THIS FILE GOT WRONG AND A PROBE FOUND**: prebuilt→shop is refused and shop→prebuilt is allowed, exactly as `provider_protect_generic` refuses a demotion and permits a promotion. Fencing both directions made the marker **unsettable after insert** by the seed, by a fixture, by a maintenance job and by any later migration — invisible in the one case anybody tests, an import that INSERTS its rows. ⚠️ **ONE MECHANISM AND NOT TWO**: `revoke update (is_prebuilt)` would also work and is deliberately absent, because two mechanisms for one rule means two refusals with two SQLSTATEs depending on which fires first — the shape `6b` had just finished paying for on `provider`. ⚠️ **`restrict_violation` IS SQLSTATE 23001 AND AN HTTP 400 OVER POSTGREST** — not a 403 and not a 409 — which is the string `catalogEditErrorMessage` keys on, and only `docs/checks/6c-catalog-origin-contract.sh` can see it. ⚠️ **A cashier never reaches the trigger at all**: `product_variant_update` excludes her row, so her PATCH is 200 with `[]` and never `23001`. 25 behavioural checks in `supabase/tests/0042_catalog_origin.sql`, **and `docs/checks/6c-catalog-origin-contract.sh` (12 groups, live HTTP) plus its seven-fixture falsifier** — whose `D1` is the policy-predicate version of this migration, as a fixture |
| `0043_pilot_reading.sql` | `public.pilot_reading` and `public.record_pilot_readings(uuid, jsonb)` — **ONE TABLE, ONE SELECT POLICY, ONE `security definer` FUNCTION.** Plan task **`5P-a`**, ADR-035 §5. What the pilot measures: commit-to-confirmation, the `record_*` round trip, cold open to Vender, taps per transaction, and abandoned capture screens. ⚠️⚠️ **FOUR RULINGS OF THE DECISION MAKER, 2026-09-28, ALL ASKED BEFORE IT WAS WRITTEN**: the readings go to the server (43), each NAMES THE MEMBER (44 — so `5R-d`'s *aviso de privacidad* must cover it), and **the OWNER alone reads them** (45) — `pilot_reading_select` floors on `has_role(…, 'owner')`, `failed_write`'s fence. ⚠️ **The member is STAMPED off `auth.uid()`, never an argument**, so no phone can file under somebody else; the id is the client's and `on conflict do nothing` makes a re-sent batch land nothing. ⚠️ **Append-only for everybody, the owner included** — no INSERT, UPDATE or DELETE is granted on the table. ⚠️ **It moves the policy count from 41 to 42**, and four files pinned 41 (`tests/0040`, `tests/0041`, `checks/0032`, `checks/0033`) — all four re-pinned in the same commit. 31 behavioural checks in `supabase/tests/0043_pilot_reading.sql`, every one under `set role authenticated` |
| `0044_starter_catalog.sql` | **The starter catalog's home and its import.** Schema `catalogo` (`tag`, `family`, `product`, `product_tag`), not exposed to PostgREST and closed to every client role; two template triggers (one dimension per family, C8.5, and a base unit that is a base) plus the shop's own dimension trigger reused; `product_variant.template_code` (nullable, unique per workspace, set once by `product_variant_template_code_stays`); `public.catalog_template()` and `public.import_catalog(uuid, text[], text[])`, both `security definer`, the import fenced at manager. Plan task **`9a`**, ADR-035 §2.9. ⚠️ **No content** — each giro is its own later migration |
| `0045_catalogo_polleria.sql` | ⚠️ **GENERATED by `supabase/catalog/build.mjs` — never edit; edit the CSVs and regenerate.** The first starter-catalog snapshot: **Pollería**, 24 products in 2 families (*Pollo*, *Huevo*), the 7 giro tags and 4 category tags (*Pollo fresco*, *Menudencia*, *Preparados*, *Huevo*). Plan task **`9c`**, ruled row by row by the owner 2026-10-01. A snapshot of the WHOLE catalog, so the next giro's file supersedes it |
| `0046_catalogo_carniceria.sql` | ⚠️ **GENERATED by `supabase/catalog/build.mjs` — never edit; edit the CSVs and regenerate.** The second starter-catalog snapshot: **Carnicería**, 54 new products in 3 new families (*Res* 29, *Cerdo* 24 — both by the kilo — and *Tuétano* 1, by the piece, alone because C8.5 keeps one measure per family), 3 new category tags (*Cortes*, *Embutidos*, *Manteca*), and *Huevo blanco*/*Huevo rojo* newly tagged Carnicería. 78 products in all. Plan task **`9e`**, ruled row by row by the owner 2026-10-01. Supersedes `0045` |
| `0047_unit_manojo.sql` | **`manojo`, the bunch** — a count unit equal to one `pza` (display order 15), so herbs are bought, sold and priced by the manojo and stock counts bunches. Plan task **`9f`**, ruled by the owner 2026-10-02. ⚠️ `caja` was asked for in the same session and NOT added: `record_purchase` never reads `pack_size`, and the owner parked it as context |
| `0048_catalogo_verduleria.sql` | ⚠️ **GENERATED by `supabase/catalog/build.mjs` — never edit; edit the CSVs and regenerate.** The third starter-catalog snapshot: **Verdulería**, 53 new products in 4 new families (*Verduras* 29 and *Chiles* 9 by the kilo, *Verduras por pieza* 6 by the piece, *Hierbas* 9 by the manojo) and 4 new category tags (*Verduras*, *Chiles*, *Chiles secos*, *Hierbas*); the dried chiles are also tagged Abarrotes. 131 products in all. Plan task **`9f`**, ruled row by row by the owner 2026-10-02. Supersedes `0046` |
| `0049_catalogo_fruteria.sql` | ⚠️ **GENERATED by `supabase/catalog/build.mjs` — never edit; edit the CSVs and regenerate.** The fourth starter-catalog snapshot: **Frutería**, 46 new products in 2 new families (*Frutas* 37 by the kilo, *Frutas por pieza* 9 by the piece) and 1 new category tag (*Frutas*); *Limón* ×3, *Aguacate*, *Jícama* and *Pepino* newly tagged Frutería. 177 products in all. Plan task **`9g`**, ruled row by row by the owner 2026-10-02. Supersedes `0048` |
| `0050_catalogo_abarrotes.sql` | ⚠️ **GENERATED by `supabase/catalog/build.mjs` — never edit; edit the CSVs and regenerate.** The fifth starter-catalog snapshot: **Abarrotes**, 1,017 new products **with brands and presentations** in 24 new families (bulk goods by the kilo, the rest by the piece) and 22 new category tags; the eggs and 8 Verdulería staples newly tagged Abarrotes. Also the Frutería correction: *Fresa por charola* added, three berries renamed *… por charola*. 1,195 products in all. Plan task **`9h`**, the owner 2026-10-02. Supersedes `0049` |
| `0051_catalogo_cremeria.sql` | ⚠️ **GENERATED by `supabase/catalog/build.mjs` — never edit; edit the CSVs and regenerate.** The sixth starter-catalog snapshot: **Cremería**, 79 new products in 3 new families (*Quesos a granel* and *Carnes frías a granel* by the kilo, *Cremas a granel* by the litro) plus branded packaged cheese and butter, and a new category **Salsas y moles** (bulk and branded moles, table sauces) tagged Abarrotes, Cremería, Pollería and Carnicería; *Salsas y condimentos* relabeled *Condimentos y especias* (code unchanged); a new category *Quesos*. 73 existing rows newly tagged Cremería. 1,274 products in all. Plan task **`9i`**, the owner 2026-10-05. Supersedes `0050` |
| `0052_catalogo_materias_primas.sql` | ⚠️ **GENERATED by `supabase/catalog/build.mjs` — never edit; edit the CSVs and regenerate.** The seventh and last starter-catalog snapshot of Step 9: **Materias Primas** (ingredients and supplies for bakeries, fondas and home cooks), 139 new products in 4 new families (*Repostería a granel*, *Frutos secos y semillas*, *Especias a granel*, *Dulces a granel*, all by the kilo), 6 dried chiles, 8 branded baking goods and 57 desechables sold by the package; 2 new categories, *Repostería* and *Frutos secos*. 107 existing rows newly tagged Materias Primas, the whole *Salsas y moles* category among them. 1,413 products in all. Plan task **`9j`**, the owner 2026-10-09. Supersedes `0051` |
| `0053_account_deletion.sql` | **Account deletion: the login goes, the shop's records keep the name.** Plan task **`5R-c`**, the owner's rulings of 2026-10-09. Drops the **eleven foreign keys to `auth.users`** (`created_by` on `sale`, `purchase`, `waste`, `stock_batch`, `stock_movement`; `failed_write.reported_by`/`replayed_by`; `workspace_invite.requested_by`/`accepted_by`/`decided_by`; `workspace_member.user_id`, which cascaded) and **keeps every column** — no ledger row is rewritten. ⚠️ **One-way: after the first real deletion they can never return.** Adds `workspace_member.left_at`, stamped by a trigger whenever `is_active` goes false; `workspace_member_login_exists_trg`, so a NEW membership still names a living login (a deleted account's token lives up to an hour); `purging_workspace(uuid)` and a narrow exception for it in `transaction_document_is_immutable`, `provider_protect_generic` and `catalog_prebuilt_stays`; and **`delete_my_account(text)`**, `security definer`, granted to `authenticated`. A shop the caller is the **only active owner** of is deleted with everything in it, after the typed shop name matches (`normalize_name`) — **mints `TD007`** for the mismatch, and `TD008` is the next free code. Everywhere else the membership becomes a former member (inactive, `left_at`, name frozen from the login's `full_name` when it had none). Invitations carrying the caller's email are deleted; the login goes last. ⚠️ `workspace_member_delete` (an owner's hard delete) is **not** narrowed — parked for the owner. **45 behavioural checks** in `supabase/tests/0053_account_deletion.sql`; seven falsifications, and one of them found the suite's own defect (checks recorded inside a rolled-back transaction vanish; the report now refuses a short count). `docs/checks/5R-c-account-deletion-contract.sh` drives it over HTTP |
| `0054_catalog_prebuilt_can_be_retired.sql` | **A product that came with the app can be retired.** The owner's ruling of 2026-10-14, when onboarding stopped offering a per-product list: `catalog_prebuilt_stays()` loses its retire branch and keeps refusing a DELETE (except while `delete_my_account` purges the shop) and a demotion of the marker. No table, no policy, no grant. ⚠️ A retired catalog product does not come back by importing its giro again: `import_catalog` skips a code the shop holds, retired or not |
| `0055_pilot_start_doors_and_verified_join.sql` | **The pilot's start (`5P-e`): two table doors closed, and an invitation that asks for proof.** The owner's rulings of 2026-10-15. INSERT and DELETE on `workspace_invite`, and DELETE on `workspace_member`, revoked from `authenticated` with their three policies (a manager could write an owner invite past `create_invite`; an owner could erase a membership past the tombstone). `login_address_verified()` and `request_access` replaced: a pending invitation is honoured on the address only for a login whose Google or Apple identity carries it; otherwise it is superseded and an ordinary request filed. `redeem_invite`'s token path is unchanged |
| `0056_workspace_main_giro.sql` | **A shop's main giro (`8g`).** The owner's rulings of 2026-10-16: the first giro picked when a shop is created is its main one, starred, and it picks the drawing in the tab screens' band. One nullable column, `workspace.giro_principal`, a key to `catalogo.tag` (`on delete set null`) and a CHECK that it is a giro (`giro-%`). **No new rule about who may do what**: `workspace_update` (`0001`) already lets the owner and nobody else write the row; `supabase/tests/0056_workspace_main_giro.sql` drives a manager, a cashier and another shop's owner at it and each is refused |
| `0057_waste_expiry_and_day.sql` | **A write-off's expiry date, and the day she picks (`8j`).** The owner's new Desperdicio, 2026-10-16: *"pick the product(s), quantity, expiry date, throw away date"*. `waste_line.expiry_date`, nullable — what the product said on the day it went in the bin. `record_waste` replaced whole (0025's body, signature unchanged): each line may carry `expiry_date` (`YYYY-MM-DD`, else 22023), it is in the payload hash only when present so every queued write and dead letter still hashes as before, and **an online write now keeps the day she picked**, clamped to the same 72 hours an offline one always had (it was overridden to `now()`; `supabase/tests/0019_record_waste.sql` 8.1 says so). ⚠️ **And so `void_transaction`'s cashier window starts at `recorded_at` online too** (replaced whole, one line changed): it read `occurred_at` online because the two were one instant, which (2) ended for a write-off — a write-off dated *Ayer* would have landed with its fifteen minutes gone. Found by `6a-ii-a`'s contract; nothing moves for a sale or a purchase. A replay still reads `occurred_at`. No new rule about who may do what |
| `0058_store_address_and_collection_area.sql` | **The store's address, and where *Te lo compro* reaches (`8j`).** The owner, 2026-10-16: street, number, ciudad and código postal, and *"we'll use Código Postal to enable or disable the collection service … two: 06400 and 06470."* Five nullable columns on `location` (the store, not the shop), each non-blank when written, the postal code exactly five digits; *required* is the shop form's rule, because every existing store has none. The area is Wera's, not a shop's, so it lives where `0044` put the starter catalog: a schema of its own, `servicio`, closed to every client role, with one door — `public.collection_reaches(postal_code)`. `01_rls_coverage`'s single exemption (`unit`) is untouched. Adding a code is a row the owner adds in the dashboard |
| `0059_collection_request.sql` | **Te lo compro: a shop asks Wera to collect, and perhaps buy (`8j`).** One table, `collection_request` — a request, not a ledger document: it moves no stock, carries a status (`enviada` → `confirmada` / `recogida` / `cancelada`, the last three Wera's by hand), the store's address copied on, the products as a validated JSON list (name copied in; condition, packaging, keeping, expiry), photo paths, and a pickup day with a window in quarters of an hour from 7:00 to 19:00. ⚠️ **A rule about who may do what, ruled by the owner: owners and managers ask, read and cancel; a cashier does none of it.** One SELECT policy (`has_role(…,'manager')`), no write grant; written only by `request_collection` (TD008 no address, TD009 outside the area) and `cancel_collection_request` (TD010 once Wera has moved it on). `created_by` is a plain uuid (`0053`); both keys cascade, so a sole owner's purge takes it. The photo bucket arrives with the camera (`8l`) |
| `0060_collection_one_product.sql` | **Te lo compro as the owner redrew it (`8l`).** His rulings of 2026-10-16: *"only 1 product per Te lo compro entry"*, a pickup that is one quarter of an hour (*"If the user picks 9:45 then … from 9:45 to 10:00"*), and ***"Add Rechazada."*** Three tightenings of `0059`'s table — exactly one product in `lines`; `window_start` on the quarter from 7:00 to 18:45 and `window_end` fifteen minutes after; status `rechazada` (Wera's, set by hand; the shop cannot cancel it, TD010) — written when the hosted table held no rows. `request_collection` replaced with the same two refusals (22023), signature unchanged. **The photos:** a private bucket `merma` and two policies on `storage.objects` fenced by `merma_path_ok` (the first folder is a shop the caller owns or manages) — created only where Storage runs; elsewhere skipped with a notice. ⚠️ A shop's deletion leaves its photos unreachable but not deleted (Storage refuses deletes from SQL); the owner removes them by hand |
| `0061_collection_five_hours_ahead.sql` | **Te lo compro: a pickup at least five hours after the request (`8g`).** The owner's ruling of 2026-10-16: *"enforce the user to request a pick up only 5 hours apart from the moment he is recording the waste."* `request_collection` refuses a start sooner than **4 h 30 from `now()` in the store's timezone** with **`TD011`** (the half hour is her time between picking a slot and saving it, and a phone clock behind); the app offers only starts five hours out. One function replaced, signature unchanged; nothing stored is refused. Suite `supabase/tests/0061_*` (7 checks) sets the store's clock to mid-morning with an `Etc/GMT` zone so it never depends on when it runs; `docs/checks/8k-collection-contract.sh` asserts the code over PostgREST |
| `0062_collection_wera_paid.sql` | **Te lo compro: what Wera paid (`8n`).** The owner's ruling of 2026-10-17 on Inicio's *Rescatado* (*"Que la Wera te compró"*): *"What Wera paid"*, over an estimate. **One nullable column, `collection_request.wera_paid numeric(12,2)`**, never negative, typed by the owner in the dashboard when he marks a pickup `recogida`; deliberately NOT tied to the status, because the dashboard saves one cell at a time. **No client writes it** — `0059`'s SELECT-only grant is unchanged — and `collection_request_select` keeps it to owners and managers. Suite `supabase/tests/0062_*` (7 checks); `docs/checks/8k-collection-contract.sh` reads it over PostgREST as a string |
| `0063_product_photos.sql` | **Productos, part two: the photos (`8o`).** The owner's rulings of 2026-10-17 — *"We'll give the photo of existing products, whoever creates a new variant/family can provide his own photo or leave the photo with initials. Photos stablished by Wera cannot be edited"*, *"users won't be able to edit the name on default products"* — and his *"approved"* on this change. **`product_variant.image_path`**, the shop's own photo of a product it made, checked to be `<its own workspace>/<uuid>`; **`product_variant_wera_keeps`**, a trigger refusing (23001) a rename or a photo on a prebuilt row — ⚠️ **reversing `0042`'s *"a prebuilt row is still renamed freely"***; its price, IVA, aisle and retirement stay the shop's; **`catalog_image_path(product_variant)`**, a `security definer` PostgREST computed column handing each imported row Wera's photo from `catalogo.product.image_path` through `template_code` — the third door into `catalogo` (ADR-035 §2.9); **two private buckets**, `catalogo` (every signed-in person reads; only the service role writes, `docs/runbooks/catalog-photos.sh`) and `producto` (`photo_folder_ok`: members read, owners and managers write), created only where Storage runs. A path names a picture holding `160.jpg` and `720.jpg`. No aisle column: an aisle wears one of its products' photos. Suite `supabase/tests/0063_*` (17 checks); `docs/checks/8o-photos-contract.sh` drives both buckets over the real Storage API |
| `0064_correction_counts_on_its_day.sql` | **A correction counts on the day of what it corrects (`8p`).** The owner's ruling of 2026-10-19, *"Let's follow your recommendation"*, on the blind spot `8g`'s audit measured: Friday's $45 sale deleted on Monday put Monday at −$45. **`record_sale`, `record_purchase` and `record_waste` re-signed with `p_corrects uuid default null`** — dropped and created (`0025`'s decision 6), bodies copied from `0025`/`0057` with one branch added: when it names a document of this store that stands reversed **by the caller**, the new one takes that document's `occurred_at`, at any age; anything else falls through to the old rules, never an error. Grants re-issued. **All four daily views** (`product_velocity_daily`, `product_purchases_daily`, `product_margin_daily`, `product_waste_daily` — the last still inside `0040`'s fence) **count a reversal on its original's day** and order a day's last price by that time. The ledger and `transaction_export` keep when each void was made. Suite `supabase/tests/0064_*` (22 checks); `supabase/checks/0011`, `0012`, `0013`, `0031`, `0032`, `0033` restated for the seed's 23 voided delivery lines; `docs/checks/5h-ii-b-corrections-contract.sh` drives a correction of yesterday's sale over PostgREST |
| `0065_catalogo_solo_con_foto.sql` | **The default catalog keeps what has a photo** — a snapshot generated by `supabase/catalog/build.mjs` (`9b`) from the CSVs, which lost 115 rows. The owner's ruling of 2026-10-20, with his photos uploaded: *"if you don't see I added the photo, you can assume I also want to remove those products from the default catalog"* — except the aisles he left for later. Leaves **1,298 products** (1,161 with a photo; 137 in `cat-alcohol`, `cat-tabaco` and `cat-mascotas`, waiting for theirs). Like every snapshot it never writes `image_path`, so the photos survive. A shop's copies (`product_variant.template_code`, no foreign key) are untouched. Suite `supabase/tests/0065_*` (6 checks) |
| `0066_catalogo_sin_alcohol_tabaco_mascotas.sql` | **The default catalog without beer and liquor, cigarettes or pets** — a snapshot generated by `build.mjs` from the CSVs, which lost the 137 products of `cat-alcohol`, `cat-tabaco` and `cat-mascotas`, those three aisles and their three families. The owner's correction of 2026-10-20: *"I'm still seeing Mascotas, Cigarros and Bebidas alcoholicas. I instructed for us to remove them."* (`0065` had read *"I dodged … for now"* as *photos later*.) Leaves **1,161 products, every one with a photo**; `image_path` never written. Suite `supabase/tests/0066_*` (4 checks); `0065`'s suite keeps only what `0066` did not undo |
| `0067_catalog_suggested_price.sql` | **The starter catalog carries a price, and the import writes it.** `catalogo.product.suggested_price` — pesos per the product's price unit, with IVA, null for none — and `import_catalog()` (same signature) now gives every product it CREATES a `price_list` row from the shop's own today, stored as the shop keys a price: per base unit, gross where `prices_include_tax`, net where not. A skipped product keeps its own price. Its answer gains `priced`. The owner's ruling of 2026-10-20: *"You can apply them"*, with no flag between a suggested and a typed price. ⚠️ His two shops' blanks were filled once on the hosted project with his word, never here. Suite `supabase/tests/0067_*` (13 checks); `0044`'s suite reads the new answer |
| `0068_catalogo_con_precios.sql` | **The default catalog with the owner's prices** — a snapshot generated by `build.mjs` from the CSVs' new `suggested_price` column, filled from his list `productos-wera.csv` (researched 2026-10-20, nine bulk prices lowered by him the next morning). All **1,161 products priced**; nothing else changed. Suite `supabase/tests/0068_*` (5 checks) |
| `0069_store_address_by_anyone.sql` | **A store's address, given by whoever needs it first (`8q`).** The owner's ruling of 2026-10-21: no one logs merma until the store has an address with its código postal, and anyone may give it, in Merma or Ajustes. `set_store_address(uuid, text, text, text, text, text)`, `security definer`: anyone the store is visible to (`my_locations()`) may FILL an address that is not complete; changing a complete one stays the owner's. `TD012` for a store not hers or a complete address and not the owner; `22023` for a missing field. Writes the five address columns and nothing else; `location_update` (owner-only, `0001`) is untouched. Suite: `supabase/tests/0069_store_address_by_anyone.sql`, 11 checks under `set role authenticated` |
| `0070_wera_avisa_en_discord.sql` | **Wera tells its owner on Discord (`5P-f`).** His request of 2026-10-22 and his choice of Discord. `pg_net` enabled; `servicio.avisar_a_wera(text)` queues one message to the webhook in the Vault (`discord_avisos_webhook`) and does nothing without it; two `after insert` triggers — `auth.users` (*👤 Nueva cuenta en Wera (con Google). Ya son N cuentas.*) and `public.workspace` (*🏪 Nueva tienda en Wera. Ya son N tiendas.*). **No person in a message.** Every function swallows its error into a warning, so a signup never fails on Discord; all three are `security definer`, callable by no client role. ⚠️ **The webhook is set by hand** — `docs/runbooks/set-discord-webhook.sh`; `db push` does not carry it. Suite `supabase/tests/0070_*` (14 checks, in one transaction that rolls back) |
| `0071_revoke_what_the_hosted_defaults_granted.sql` | **The hosted database keeps the walls (`10.1b`).** The walls were ruled — nothing readable without an account (2026-10-27), `auth_full_name` granted to nobody (2026-09-18) — and held in CI only: the hosted defaults granted `anon` and `authenticated` everything `postgres` created in `public`. Read first on the hosted project, 96 breaches. Makes what those two roles hold there what they hold in CI: the defaults grant them nothing that executes, reads or writes; `anon` executes no function (a loop, so `rls_auto_enable` — Supabase's event trigger, made by no migration — is covered); the three functions PUBLIC carried keep `authenticated` by name (⚠️ `purging_workspace` runs inside three trigger functions as the writer, and a manager's product or supplier edit fails without it — measured); 18 helpers and trigger functions leave `authenticated`, `auth_full_name` and `adjust_stock_delta` among them; views: `anon` nothing, `authenticated` select only. Refuses to commit if a wall it claims is still open. `service_role` and base tables untouched. Checked by `supabase/pgtap/_walls.sql` (F12 in CI, group 7 of `5R-f` on the hosted project) |
| `0072_a_kitchen_publishes.sql` | **Slice 1 of the marketplace: a kitchen publishes an itacate (`10.4a`)**, from the owner's answers to the drawing's questions 1–4 (2026-10-28/29). `workspace_kind` (`tienda`, `cocina`) and `workspace.kind`, every existing account `tienda`, never changed after it is made (a trigger, `23514`). The kitchens' nine trades as `catalogo.tag` giros with `for_kind = 'cocina'`: `catalog_template()` (Wera's door, restated with one clause) returns the shops' tags alone, `kitchen_giros()` (Cocina's) the nine, and a trigger refuses a main giro of the other kind. `location.pin_lat`, `pin_lng` (six decimals, both or neither) and `directions` (one line, 140 characters), written by the owner through `set_store_pin` (`TD012`, `22023`). `listing` and `listing_line` (a dish or a surprise bag, `usual_price`, `line_no`), read at the member's own kitchens like `sale`/`sale_line`, written only by `publish_listing` (owner or manager, a kitchen only — `TD013` for a shop — the phone's id, one to ten lines) and `withdraw_listing`. `onboard_workspace` dropped and re-created with `p_kind` defaulting to `tienda`, so Wera's three-argument call is unchanged. The Discord line says *🍲 Nueva cocina en Wera Cocina* for a kitchen and counts each kind apart. Two policies (40 → 42: six suites re-pinned), four names on `_walls.sql`'s list. Suite: `supabase/tests/0072_a_kitchen_publishes.sql`, 52 checks as the kitchen and as the shop, in one transaction that rolls back |
| `0073_deleting_an_account_names_every_business.sql` | **Deleting an account names every business that goes with it (`10.4b-i`)**, the owner's ruling of 2026-10-29. `delete_my_account` dropped and re-created with `p_business_names text[]` beside `p_shop_name`, both defaulting to NULL, so every Wera build's one-argument call is unchanged. Every name typed — the list and the old argument together — is folded as `normalize_name` folds, blanks dropped, and **each business the caller is the only active owner of takes one**: `TD007`, with nothing changed, when one has none. So two businesses with one name need it typed twice, and a build that sends one name deletes at most one business. The rest of the body is `0053`'s. No table, no policy; the drop takes the grants and they are re-issued. Suite: `supabase/tests/0073_deleting_an_account_names_every_business.sql`, 21 checks as the callers, in one transaction that rolls back |
| `0074_a_price_set_without_signal.sql` | **A price set or changed without signal (`8i`)**, the owner's ruling of 2026-11-01. One function, `set_shelf_price(p_id, p_variant_id, p_price_per_base, p_day, p_location_id, p_seen_price)`, `security invoker` — so `price_list`'s own policies (owner and manager) are its fence — that closes the price in force on the phone's day (or replaces it when it started that day: `price_list_range_ordered`) and opens the phone's row in one transaction, so a change can no longer half-happen. Compare-and-set: applied only while the price in force on her day is the one she saw (NULL: none) and nothing changed after that day; otherwise `applied: false` and nothing written. A retry of `p_id` answers `already_recorded`; a price already in force writes nothing. The product's row is locked `for no key update` so two phones are judged one after the other. Refusals: `42501` (signed out, not her product, not a manager), `22023` (a missing argument, a negative price, another shop's store). No table, no policy; one name on `_walls.sql`'s list. Suite: `supabase/tests/0074_a_price_set_without_signal.sql`, 23 checks as the callers, in one transaction that rolls back |
| `0075_her_address_first.sql` | **Her address first: her line of directions without a pin, and her own pin cleared (`10.4h`)**, the owner's ruling of 2026-11-03 (*"The pin is only indicative"*) and his *"Yes"* to this migration: a kitchen registers with her address alone, and a pin is kept only when she sets her own point. Two functions beside `set_store_pin`, whose signature and checks stay as they are (it still writes the line with the pin, every call): `set_store_directions(p_location_id, p_directions)` — her one line, or none (blank = none), the pin untouched — and `clear_store_pin(p_location_id)` — both numbers gone, the line untouched; a place with no pin answers the same. Each the owner's alone, with `set_store_pin`'s refusals in its order: `42501` signed out, `TD012` a place she cannot see or does not own, `22023` a line over 140 characters or on two lines; no kind asked. The comments on `location.pin_lat` and `directions` re-worded. No table, no policy; two names on `_walls.sql`'s list. Suite: `supabase/tests/0075_her_address_first.sql`, 27 checks as the owner, a manager, a cook, a shop's owner, someone who belongs to nothing and nobody signed in, in one transaction that rolls back |
| `0076_a_kitchens_own_page.sql` | **A kitchen's own page, a photo per dish, and their bucket (`10.5-i-a`)**, the owner's ruling of 2026-11-01 on the marketplace's question 5 (proposal B, *"Good, follow your recommendations"*) and on Google (an optional *Ver en Google Maps* link). `kitchen_page` — one row per kitchen (a workspace), every column optional and NULL its slot's default, no row a page of defaults: `sentence` (one line, 100 characters), `color` (one of six codes: `chile`, `mole`, `nopal`, `talavera`, `cempasuchil`, `jamaica`), `cover_path` and `logo_path` (`<workspace_id>/<uuid>`, `0063`'s shape, in her own folder), `maps_link` (only a link that opens Google Maps: https and `maps.app.goo.gl`, `goo.gl/maps`, `g.page`, `google.com/maps` or `maps.google.com`, with `.mx` or without), `updated_at`, `updated_by` (a plain uuid). Read by her kitchen's members (`my_workspaces()`), no write grant; the key cascades with the kitchen. `set_kitchen_page(p_workspace_id, p_page jsonb)` — owner or manager: the keys sent are set (null or blank clears one), the keys left out stay, unknown keys are ignored; it answers with the page. Refusals `42501`, `TD013` (a shop), `22023`. `listing_line.image_path` (the same folder rule, a table check), read by `publish_listing` as one more key of each line — re-created with its signature unchanged, `0072`'s body plus the photo. Two rules written once and granted to nobody: `picture_in_folder(path, workspace)` and `google_maps_link_ok(link)`, asked by the table's checks and both functions. **The bucket `cocina`**: private, 2 MB a file, JPEG, PNG or WebP; `cocina_insert` (`photo_folder_ok(name, 'manager')` and `kitchen_folder_ok(name)`) and `cocina_select` (`kitchen_folder_ok(name)`), no update or delete policy. ⚠️ `kitchen_folder_ok` (definer, granted to `authenticated` because Storage runs the policy as the caller) asks that the first folder be a kitchen that exists and is active — so a deleted kitchen's photos leave everyone's reach at once, as a deleted shop's do. The Discord account line names no app (*👤 Nueva cuenta (con Google). Ya son N cuentas.*). One policy (42 → 43: four suites and two seed checks re-pinned), two names on `_walls.sql`'s list, a seventh empty tenant table for the isolation suites. Suite: `supabase/tests/0076_a_kitchens_own_page.sql`, 37 checks as the owner, a manager, a cook, a shop's owner, a neighbour, another kitchen's owner and nobody signed in, in one transaction that rolls back; the bucket's walls over the real Storage API: `docs/checks/10.5-i-a-kitchen-photos-contract.sh` (14 groups) and its falsifier (`catalog-origin`) |
| `0077_a_kitchen_deleted_alone.sql` | **A kitchen deleted alone, her login kept (`10.5-iii-c`)**, the owner's ruling of 2026-11-04 (*"Yes to both, follow your recommendations"*), after his question that morning: *Eliminar esta cocina* in Wera Cocina, the kitchen's name typed. One function beside `delete_my_account`: `delete_my_business(p_workspace_id, p_business_name)` — the caller must be the business's only active owner (`0053`'s predicate), and it runs `0073`'s purge for that business alone (the same eight statements in the same order, held equal by the suite; `tienda.purging_workspace` set and cleared); the login, her other memberships, her invitations and her Apple link are untouched, and its photos leave everyone's reach at once (`kitchen_folder_ok`), deleted by hand within 30 days (`delete-orphan-photos.sh`). Answers `{business_deleted}`. Refusals, nothing changed by any: `42501` signed out, `TD012` not hers alone (no such business, not an active owner, or another active owner — one code, so an id tells a stranger nothing), `TD013` a shop — **a kitchen only**, as ruled: a shop goes only with its owner's account, and lifting that is one `if` in a `create or replace` — and `TD007` a name that does not match (`normalize_name`). `purging_workspace`'s comment re-worded. No table, no policy; one name on `_walls.sql`'s list; one census re-cut — `0038`'s check 7.2, where `TD007` was `delete_my_account`'s alone and is now the two deletions' typed-name refusal. By email: `docs/runbooks/delete-a-kitchen.sh`, rehearsed by `10.4b-iv-b-delete-by-email-rehearsal.sh`. Suite: `supabase/tests/0077_a_kitchen_deleted_alone.sql`, 28 checks as the owner of a shop and two kitchens, a manager — of hers, and of a kitchen whose owner left — two partners, a shop's owner, another kitchen's owner, a neighbour and nobody, in one transaction that rolls back |
| `0078_the_door_and_googles_point.sql` | **The one door, and the point each kitchen is drawn at (`10.5-i-b-i`)**, the owner's ruling of 2026-11-04, night (*"Yes, record it and follow your recommendation"*): each kitchen drawn on Itacate's map at Google's point for her address, kept as a 30-day copy and used ONLY to draw; for the pilot the door takes no area. `location` gains `google_place_id` (Google's ID for her place, kept for good — Service Specific Terms §3), `google_lat`, `google_lng` and `google_at` (a 30-day copy, §14.3 / §6.3.1), point and moment together or neither. `set_google_point(p_location_id, p_lat, p_lng, p_place_id)` — her kitchen's owner, a kitchen only, stamped now: `42501` signed out, `TD012` not the owner of that place, `TD013` not a kitchen, `22023` not a point. ⚠️ `location_google_point_guard` (a trigger) refuses every other write to the four columns — `authenticated` holds UPDATE and INSERT on `location` — and clears them when her address changes; `purging_workspace`'s pattern (a transaction-local setting only the two writers set). `forget_old_google_points()` (granted to nobody) clears every point fetched more than 29 days ago, scheduled by **`pg_cron`** (`create extension … with schema pg_catalog`) as `forget-old-google-points`, 09:17 UTC daily — the project's first scheduled job. **`on_offer_now()`, the one door** (ADR-035 §2.7; the name `0072` promised): every active kitchen on offer now or published in the last 14 days, with its name, trade, address, directions, page, what it offers now line by line (money and quantities as decimal strings), a four-week summary (publications per weekday, the usual hour, the last day, up to five repeated dishes with how often and their usual price) and the point to draw — her own pin, else Google's copy while under 29 days old, else none; never a cost, a member or a ledger row. ⚠️ **Google's point is never filtered, sorted or counted on** (ToS 3.2.3(c)(iv)): the suite's census holds the four functions that may name it and the one place in the door it appears. Two names on `_walls.sql`'s list; `5R-f` gains its eighth group (the job there, nothing kept 30 days). Suite: `supabase/tests/0078_the_door_and_googles_point.sql`, 33 checks as a neighbour, a kitchen's owner and manager, another kitchen's owner, a shop's owner and nobody, in one transaction that rolls back |
| `0079_reserving_and_collecting.sql` | **Reserving and collecting: the database (`10.5b-i`)** — slice 3's design, ruled 2026-11-05 and 2026-11-06 (the family-shell page, calls 11–22, 26–28, 37), and the two questions it left open, ruled 2026-11-10 (*"I agree on your recommendations for the 2 questions"*), with up to three reservations at a time (*"perhaps 3 maximum for now"*). **The kitchen's settings on `kitchen_page`**: `accepts_card`, `accepts_transfer` (off — cash is always taken; a yes or no, never an account), `para_llevar` (on), `para_aqui` (off), at least one, and `container_price` (the *desechable*, none) — written by `set_kitchen_page`, re-created with five more keys. **The offer's**: `listing.container_price`, copied from the kitchen by `publish_listing` (re-created, two keys per line: a way sent must be one the kitchen offers, a way not sent is the kitchen's, a surprise bag is *para llevar*), `listing_line.para_llevar` and `para_aqui`; ⚠️ `listing_line.quantity` may now reach 0 (`− and +`; the check widened). **`reservation` and `reservation_line`** — a header (the phone's id, the business, its kitchen, its listing, `buyer_id` — a plain id **granted to nobody**: members read every other column —, an optional `buyer_workspace_id` for `10.6b`, the 3-digit `code` unique per business per `pickup_day`, `pickup_at`, `held_until` (the window's end), `payment`, `eat`, and the moments `created_at`, `cancelled_at`, `handed_over_at` (+ `handed_over_by`), `picked_up_at`) and its lines (a listing line, how many, its price and *desechable* as they were); `listing`'s walls (`my_locations()`), no write grant. **State is read from the moments** by `reservation_state` (recogido, cancelado, no_va, liberado, apartado) and **what is taken** by `listing_line_taken` — the two definitions, granted to nobody. **The neighbour's**, keyed on her id: `reserve_plate(p_id, p_listing_id, p_line_no, p_pickup_at, p_payment, p_eat)` (`42501`, `22023`, `TD015` not on offer or nothing left, `TD016` three already, `TD017` her own kitchen), `my_reservations()`, `cancel_my_reservation(p_id)` (cancelado or no_va; `TD018`), `confirm_my_pickup(p_id)` (*Ya lo tengo*; `TD018`). **The fonda's**: `hand_over_reservation(p_id, p_at)` — any member, always recorded, `p_at` her phone's moment kept between its making and now —, `set_listing_quantity(p_listing_id, p_line_no, p_quantity)` — owner or manager, 0 to 999, `TD019` below what is reserved. **The door** (`on_offer_now`, re-created): ⚠️ each line's `quantity` is what is **left**, a line with nothing left not sent and an offer with none not on offer (every Itacate build draws `quantity` as *Quedan N* and refuses 0); each line's ways, each offer's `container_price`, each kitchen's `payment` and `eat`. **The deletions** (re-created, purge unchanged): `TD014` while a reservation is still to hand over at a kitchen that would go — alone or with its only owner's account; a neighbour's account cancels her pending reservations and clears her id from all of hers. No rating and nothing that shows who reserved: `10.5b-ii` decides. Field rule: 6 functions, 2 tables, 33 columns added, nothing changed (`field-rule.sh`). Suite: `supabase/tests/0079_reserving_and_collecting.sql` |
| `0080_names_scores_and_stars.sql` | **Names, scores and stars: what a fonda and a neighbour see of each other, and how each rates the other (`10.5b-ii-b`)** — the owner's final design of 2026-11-10 (the page *Names, Records and Stars*, version 5). **Four tables in the closed `servicio` schema**, read and written only through functions (ADR-035 §2.7, *What is hers*): `reservation_thumb` (the fonda's thumb on an order — up or down, his five labels from a closed list, each only where it can be true), `kitchen_rating` (her stars about the fonda, one to five, tags of their band, a note only Wera reads), `neighbour_yes` (her express yes, with its moment) and `feature_switch` (`kitchen_cancel`, off). **Columns:** `reservation.cancelled_by` and `cancel_reason` (`se_acabo`, `cerramos`, `otro`) for the kitchen's cancel, granted to the kitchen's members; `kitchen_page.min_score` (NULL, 75, 80 or 85 — who may reserve). **`reservation_state`** dropped and re-created with a sixth argument, defaulted — who cancelled — so `cancelado_cocina` is read from the one definition (granted to nobody before and after). **Helpers, granted to nobody:** `neighbour_name` (*Ana R.*: the first word of `auth_full_name` and the second's initial), `neighbour_score` (her last 20 thumbs over 12 months; a plate that *se liberó* and went 24 hours unrated is a thumb down with *No se presentó*, read at count time), `neighbour_limit` (one until her first pickup, then three; two misses in her last ten back to one until she collects the next), `kitchen_ratings_counted` (the day after, in the kitchen's zone). **The kitchen's:** `reservation_neighbours(p_workspace_id)` (her name and score while the order waits — score from her third thumb, else NULL — and its thumb), `rate_neighbour(p_reservation_id, p_up, p_labels, p_at)` (`TD022`), `my_kitchen_ratings(p_workspace_id)` (from five, the day after, never who), `cancel_reservation_as_kitchen(p_id, p_reason)` (`TD023` for everyone while the switch is off). **Hers:** `give_my_yes()`, `my_standing()`, `rate_kitchen(p_reservation_id, p_stars, p_tags, p_note)` (`TD022`). **Re-created, signatures unchanged:** `reserve_plate` (`TD021` before her yes, `TD020` below the kitchen's score — strictly more, fewer than three thumbs always pass — and `TD016` at one or three), `set_kitchen_page` (`min_score`), `my_reservations` (`cancel_reason`, `my_rating`, `rate_until`), `hand_over_reservation` (*Sí pasó* clears a *No se presentó* thumb), `on_offer_now` (each kitchen's `min_score` and its `stars` from five, the day after, with three top good tags), `delete_my_account` (every thumb about her, her notes and her yes go; her stars stay pointing to nobody). **His analytics:** `servicio.apartados_por_semana()`, by week and kitchen, no person's name, granted to nobody. Field rule: 7 functions and 3 columns added, nothing changed, nothing declared (`field-rule.sh`). Suite: `supabase/tests/0080_names_scores_and_stars.sql`; `0079`'s fixture and `0037`'s census follow it |
| `0081_what_a_kitchen_uses.sql` | **What a kitchen uses: the database half of the services' frame (`10.9a-i`)** — the owner's rulings of 2026-11-16 and 17 (the MVP through the family shell's stage 4: each kitchen picks what she uses, *Hoy* grows a tile per feature). **Two tables in the closed `servicio` schema**, read and written only through functions: `kitchen_feature` (per kitchen and feature — `tarjeta`, `promociones`, `numeros`, `menu` — `on`, `off` or `interesada`, with `changed_at`, kept when a retry sends the same) and `menu_request` (what she wrote under *Cuéntanos cómo necesitas tu menú*, 1 to 500 characters, trimmed; read by Wera alone), both `on delete cascade` from the kitchen, so both deletions take them with no body changed. **`feature_switch` gains five rows, all off**: `tarjeta`, `promociones`, `numeros`, `menu` (whether each feature is offered at all) and `proximamente` (whether every *Próximamente* shows — after both stores approve). **Three functions:** `my_kitchen_features(p_workspace_id)` — any member — answering `{features: [{feature, state, since}], available, proximamente, menu_requests}`; `set_kitchen_features(p_workspace_id, p_choices)` — the owner, `{feature: state}`, every key checked before any is written (`22023` for one it does not know, never ignored), `TD024` for `on` while Wera has the feature switched off, *Me interesa* (becoming `interesada`) queuing a Discord line naming nobody (*Una cocina quiere: Tu menú*); `send_menu_request(p_workspace_id, p_text)` — the owner, a Discord line saying only that one arrived. Both writes answer the read; `TD013` for a shop. **The door re-made** (`on_offer_now`, signature unchanged): each kitchen's `features` — the card and promotions she turned on while Wera has them switched on, in that order, `[]` for every kitchen today; never her numbers, never `off` or `interesada`. New code `TD024`. Field rule: 3 functions and 2 tables added, the door one key more, nothing changed (`field-rule.sh`). Suite: `supabase/tests/0081_what_a_kitchen_uses.sql`; `0080`'s check on the one switch there was follows it |
| `0082_a_helper_publishes.sql` | **A helper publishes, and leaves her kitchen (`10.9b-i`)** — the owner's rulings G13, G18 and G36 of 2026-11-16 and 17: two roles at a kitchen, the owner and a helper (the database's `staff`; `manager` left free for a third role); a helper publishes, hands over and gives stamps and rewards, everything else is the owner's. **Three functions re-made, signatures unchanged** — `publish_listing`, `withdraw_listing` and `set_listing_quantity` ask `staff` at a kitchen and `manager` anywhere else (so a shop's Empleada is refused `42501` as before); the location wall (`my_locations()`) unchanged. Every function a kitchen's member calls was read for its role first: `hand_over_reservation` and `rate_neighbour` already took any member; `set_kitchen_page`, `cancel_reservation_as_kitchen` (switched off), `set_kitchen_features` and `send_menu_request` stay the owner's. **One function:** `leave_kitchen(p_workspace_id)` — *Salir de esta cocina*: a helper ends her own membership of a kitchen (`is_active` false, `left_at` stamped, her name kept — filled from her login if the membership had none), a retry nothing; `42501` signed out or not one of her kitchens, **`TD025`** for its owner, who deletes the kitchen instead. ⚠️ **Not here: how a helper joins** — `workspace_invite.email` is `NOT NULL` and `create_invite` asks an address, so a code with no address waits on the owner's ruling (the plan's decisions block, 2026-11-18). Removing a helper is the owner's update of `is_active` (`0001`'s policy); the deletions needed no change. Field rule: one function added, three re-made (`field-rule.sh`). Suite: `supabase/tests/0082_a_helper_publishes.sql`; `0035`, `0037`, `0072` and `0079`'s suites follow it (two censuses, and a cook who now publishes, withdraws and changes a count) |
| `0083_a_helper_joins_by_a_code.sql` | **A helper joins a kitchen by a code, and puts a photo on her dish (`10.9b-iii`)** — the owner's ruling of 2026-11-18 (*"Agree with your recommendation."*): a code for ONE person, good for 24 hours, sixteen characters in four groups (Wera's own invitation), no address asked, joining as a helper at once with no confirmation by name; G18: inviting is the owner's; G36: a helper publishes. **`workspace_invite.email` made nullable**, and a CHECK — `workspace_invite_email_or_helper_code` — keeps the null to an invitation (`source = 'invite'`) for a helper (`role = 'staff'`): a request and an invitation for a manager or an owner still carry an address; the one-pending index on `(workspace_id, email)` counts nulls as distinct, so a kitchen may hold several live codes. **Two functions:** `invite_helper(p_workspace_id)` — the kitchen's OWNER alone (`42501` for a helper, a manager or anyone else; `TD013` for a shop, whose invitations stay `create_invite`'s with an address; `22023` with no place) — writes one row: no address, `staff`, the kitchen's one place (so the location wall lets her work the moment she joins), `decided_by` the owner, expiring 24 hours on; answers `{token, expires_at}`, the token shown once (only its hash kept, `0028`'s generator and hash). ⚠️ **Each call is a new code, and an earlier one is NOT retired** — one per person. `kitchen_of_code(p_token)` — whoever holds a live helper's code is told the kitchen's name before she joins (`{kitchen_name}`), reading past both tables' policies; a shop's emailed token names nothing; its refusals are `redeem_invite`'s — `TD005` none or spent by someone else, `TD003` expired or replaced, `22023` blank, `42501` signed out; the person who joined with it may still read it. Joining is `redeem_invite`, unchanged. **The bucket `cocina`'s insert policy re-made** — `photo_folder_ok(name, 'staff')` (it asked `manager` since `0076`), the kitchen's fence unchanged, only where Storage runs. The deletions needed no change: a kitchen deleted takes its codes (`on delete cascade`), a helper's account the code she joined with (`accepted_by`). No new code (`TD003`, `TD005`, `TD013` reused). Field rule: two functions added, a column made nullable, a policy re-made, nothing removed (`field-rule.sh`). Suite: `supabase/tests/0083_a_helper_joins_by_a_code.sql` (23 checks; ten broken copies each red on its own check); `0036`'s census of `TD005` and `0076`'s policy check follow it |
| `0084_a_neighbour_follows.sql` | **A neighbour follows a kitchen (`10.9d-i`)** — the owner's rulings G19–G23 of 2026-11-17 (she follows from a kitchen's page and once after her first pickup; following and the bell apart; *Te siguen N*, never who; a kitchen that leaves reads *dejó Itacate* for 30 days). Two tables in `servicio`, no client role holding any right on either: `follow` (her plain id, `0053`'s rule; the kitchen, `on delete cascade`; `following` and `bell`, the row deleted once both are off; the bell **stored, not rung** — its message and default are the product analyst's, `10.9h`; off until she taps it) and `kitchen_gone` (a kitchen she followed, once deleted: its display name and the moment, 30 days). The trigger `kitchen_leaves` (before a kitchen's row is deleted, by any path) writes one `kitchen_gone` row per follower; the nightly job `forget-gone-kitchens` (pg_cron, 09:19 UTC) deletes each 30 days on. `set_my_follow(uuid, boolean, boolean)` — either switch or both, `null` leaving one as it is, answering `{following, bell}`; `22023` nothing to change, `TD026` (new) not a kitchen in Itacate; `my_follows()` — `{kitchens: [{id, name, giro, colonia, page, following, bell, since, last_day}], gone: [{id, name, gone_at}]}`, keyed on `auth.uid()`, `last_day` the door's own `summary.last_day`; `kitchen_followers(uuid)` — any active member, a count of followers (never a bell), `42501` anyone else, `TD013` a shop. `delete_my_account` re-made, signature and answer unchanged: her follows and kitchens gone go with her. Suite `supabase/tests/0084_a_neighbour_follows.sql`; contract `docs/checks/10.9d-i-following-contract.sh` (`db.yml`, `itacate-following`) |
| `0085_a_loyalty_card.sql` | **The loyalty card (`10.9e-i`)** — the owner's rulings G4–G19, G34 and G41 of 2026-11-16 and 17 (*Tarjeta de lealtad*; one stamp a visit, given by the kitchen, one a day, reservations and walk-ins together; the kitchen sets the reward, up to 60 characters, and 4 to 12 stamps; *Nunca*, 15, 30, 45 or 60 days without coming; a reservation stamps itself on *Entregar*, never on *Ya lo tengo* alone; codes both ways, changing every minute, a code living its minute and the one before; a reward won at the last stamp, the card back to zero, rewards adding up and never expiring while the card is on, she choosing which; new terms for new cards; closing gives 30 days; every stamp and reward records who gave it). **Eight tables in `servicio`**, no client role holding any right: `card_terms` (each version; the newest current, `closed_at` on it the card closed), `loyalty_card` (her card at a kitchen on the terms it started with, one per kitchen, deleted when it completes or loses its stamps to time), `card_stamp` (one a day per neighbour per kitchen in its zone; who gave it and how — `entrega`, `su_codigo`, `codigo_cocina`; kept for her numbers), `card_reward` (what, when, claimed when, by whom and how), `kitchen_key` and `neighbour_key` (each phone's 20-byte secret, at most three a person), `code_miss` (a day), `code_used` (a minute of her code that gave a reward: one reward a scan, 8 days). **The codes:** `servicio.hotp` — RFC 4226's HOTP over the minute (RFC 6238, 60 seconds), held to the RFC's values; a QR names its phone (`p_key`), six digits typed are tried against every phone of that side; twenty misses in ten minutes refused (`TD028`), one person's calls taking turns on an advisory lock; a code never checked in a read-only call — PostgREST's GET — (`25006`); set again more than 30 days after closing, the card's old cards and unclaimed rewards go at once. **Three triggers:** `card_stamp_on_handover` (after `handed_over_at` is set: the stamp, never failing the handover), `kitchen_keys_leave_with_member` and its `_row` twin (a membership ended or deleted takes that member's phones' codes there), `card_closes_with_feature` (the choice of `tarjeta` leaving `on` closes the card). **The nightly job** `forget-cards` (pg_cron, 09:21 UTC): cards past their days, and 30 days after closing the cards and unclaimed rewards there; misses after a day. **Eleven functions:** the kitchen's `set_card_terms(uuid, text, integer, integer)` and `close_card(uuid)` — the owner's; `kitchen_card(uuid)`, `register_kitchen_key(uuid)`, `card_of_code(uuid, text, uuid)`, `give_stamp(uuid, text, uuid, timestamptz)` and `give_reward(uuid, text, uuid, uuid, timestamptz)` — any member, a scan's moment `p_at` kept up to 7 days back; hers, keyed on `auth.uid()`: `register_my_key()`, `my_cards()`, `stamp_with_code(text, uuid, uuid)`, `claim_with_code(uuid, text, uuid)`. **The door re-made** (`on_offer_now`, signature unchanged, `0081`'s body with one key more): each kitchen's `card` — its current terms `{reward, stamps, expiry_days}` while open and switched on, else null — what she starts on before her first stamp, through the one door (ADR-035 §2.7). A scan is ANSWERED with a `result` (`primer`, `sello`, `gano`, `ya_hoy`, `cobrado`, `ya_cobrado`, `ya_usado`, `cerrada`, `propia`, `no_valido`, `repite`, `suya`), so a miss is kept; new codes `TD027` (no reward of hers there) and `TD028`. A kitchen's own people are no customers of it (`propia`). **Wera's switch `tarjeta` stays off** (`0081`): every write but closing refused `TD024`, a handover stamps nothing, until `10.9e-iii`. `delete_my_account` re-made, signature and answer unchanged: her cards, rewards still to claim, phones' secrets and misses go; her stamps and claimed rewards stay, pointing to nobody. Field rule: 8 tables, 3 triggers, 1 job, 11 functions added, two re-made (the door one key more). Suite `supabase/tests/0085_a_loyalty_card.sql`; `0081`'s check on the door's keys follows it; contract `docs/checks/10.9e-i-card-contract.sh` (`db.yml`, `loyalty-card`); `5R-f` group 10 |
| `0086_her_numbers.sql` | **Her numbers, *Tus números* (`10.9f`)** — the owner's rulings G24–G27 of 2026-11-17 (answers, not indicators, for *Día · Semana · Mes*, each against the period before; only what passes through Itacate; *platos entregados*, *visitas* — collected reservations plus walk-in stamps, one per neighbour a day — *vecinos*, *regresan*, pesos at the published price; the figures about people only from five neighbours; Mexico City's calendar, weeks from Monday; one function counting her own rows, no new table; the owner only). **No table, no trigger, no policy.** One type, `servicio.kitchen_event`, and four functions: `servicio.kitchen_events(uuid, text)` (every event counted — a reservation `recogido` by `reservation_state`, handed over or swiped, at the first of the two moments and **her swipe never later than her window's end** — Itacate asks *¿Ya lo tienes?* for 24 hours after it —, with its plates and its pesos at the reserved price and the *desechable*; or a stamp), `servicio.numbers_in(servicio.kitchen_event[], text, date, date, boolean)` (one period from her events: plates, cents, visits — one person one day, a handover and its stamp one — walk-ins, and from five neighbours `neighbours`, else null; with its last argument `returning` (null under five), visits by weekday and by hour), `servicio.kitchen_numbers_at(uuid, timestamptz)` (**her rows read once** — the review of `10.9f` measured 0.58 s for a year of a busy kitchen read thirteen times, 0.075 s once —, then today, this week, this month, each with the whole period before; her first visit) — the three granted to nobody — and **`public.kitchen_numbers(uuid)`**, the owner's (`42501` for anyone else, `TD013` a shop), not refused while Wera's switch `numeros` is off (a read of her own counts). Someone whose account is gone is a visitor still, never one of *vecinos*. Field rule: a type and 4 functions added, nothing changed. Suite `supabase/tests/0086_her_numbers.sql` (a calendar written by hand, read at a fixed moment); contract `docs/checks/10.9f-numbers-contract.sh` (`db.yml`, `cocina-numbers`) |
| `0087_promotions.sql` | **Promotions (`10.9g-i`)** — the owner's rulings of 2026-11-05 (calls 23–25: an offer and a promotion stay two records, an offer can join one and wears its mark; four kinds, days, an end date required, eight weeks at most, conditions written for her with the kitchen's name and address, *Deshacer*, *Terminarla hoy*) and G18, G28–G30, G36 and G38 of 2026-11-16 and 17 (the owner's; *Para tus clientes* only while her card is open; up to three at once; *¿Es parte de una promoción?* in *Publicar* only while one runs; a helper publishes; the door re-made). **One table, `servicio.promotion`** (the phone's id; kind `nuevo`, `temporada`, `dia`, `clientes`; what 1–40, more ≤ 80, a photo in her folder, days as ISO weekdays — all seven *Todos*, `dia` one to six —, `starts_on` the day it is made and `ends_on` at most 56 days on, in her zone; conditions 1–400, written by her phone, never rewritten; `ended_at`; no count, no price, no code, **no person's id**), and **a defaulted column on the offer, `public.listing.promotion_id`** (`on delete set null`). Five helpers granted to nobody (`servicio.kitchen_today`, `promotions_switched_on`, `kitchen_card_open`, `promotion_running`, `promotion_shown` — running, Wera's switch `promociones` and her choice on, *Para tus clientes* only with her card open and Wera's card on). **Two triggers**: her choice of promotions turned off in *Lo que usas* ends the ones running (`promotions_end_with_feature`, the card's way), and her card closing ends her running *Para tus clientes* (`client_promotions_end_with_card`); Wera's own switches only hide them, and they come back with the switch. **Four functions**: `kitchen_promotions(uuid)` (every member — a helper publishes; running first, newest first, then the last ten ended, each with `shown` and its offers on now), `create_promotion(uuid, uuid, text, text, text, text, integer[], date, text)` (the owner's; a retry is the same promotion; turns her choice `on`), `end_promotion(uuid, uuid)` (*Terminarla hoy*, at once) and `undo_promotion(uuid, uuid)` (*Deshacer*, within two minutes, deleted as if never made). **`publish_listing` dropped and made again with a sixth argument, `p_promotion_id uuid default null`** (`0064`'s way, never an overload): an offer joins one of her kitchen's shown, on one of its days by its pickup's day, else `TD031`. **The door re-made, its signature unchanged**: each kitchen's `promotions` (those shown, newest first) and each offer's `promotion_id` while its promotion is shown; a kitchen with one shown is in the door though quiet past 14 days. New codes `TD029` (a fourth running), `TD030` (*Para tus clientes* with no card), `TD031` (an offer that cannot join), `TD032` (*Deshacer* too late); `TD024` while Wera's switch is off; ending or undoing one not there answers her list (a raised `P0002` would reach the phone as a 500). The independent review's fixes: the retry looked for inside the kitchen's lock, *Para tus clientes* holding her card's row, no ending before its making, `offers_today` only while shown and picked up today, one-line fields refusing control characters. Deletions: everything cascades with the kitchen; nothing names a person. Field rule: a table, a column, 4 functions added; `publish_listing` re-signed with its new argument defaulted, every call before it still answered. Suite `supabase/tests/0087_promotions.sql`; contract `docs/checks/10.9g-i-promotions-contract.sh` (`db.yml`, `promotions`) |
| `0088_the_handover_with_no_signal.sql` | **The handover with no signal — the database half (`10.9j-ii-a`)** — the owner's J1–J4 of 2026-11-20 (*"yes to all"*, on `10.9j-i`'s drawing; his D4 of 2026-11-19: *"We need to enable both parties to do redeem offline"*). **One table, `servicio.kitchen_seal_key`** — each kitchen's 20-byte secret by version, one current (`retired_at` null, a partial unique index), granted to nobody; every kitchen that existed got version 1 in the migration, every kitchen made later gets it from a trigger on `workspace` (`kitchen_gets_a_seal_key`); **a member who stops working there renews it** (`seal_key_renews_when_a_member_leaves`, `…_goes`: `leave_kitchen`, an owner removing her, her account deleted — `0085`'s paths), the old version retired and handed out a day more for tickets already sealed, then deleted; nothing for a kitchen being deleted (its cascade — without that guard, deleting a kitchen with a helper failed: the suite's mutation). **The seal**, `servicio.reservation_seal` (granted to nobody): one line of printable ASCII, fourteen fields joined by `|` — `s1`, the reservation and its kitchen as 32 hex, the key version, the code, her hour in epoch seconds, payment, eat, quantity, unit and container price (`my_reservations`' decimal text), surprise, the dish's name percent-encoded and at most 120 characters of it (`servicio.seal_text`, `servicio.seal_name`: `qrcode-generator` writes a character as one byte and a camera guesses an encoding, so the QR's text is ASCII — and an 80-emoji name would have made a QR no camera reads), then the first 10 bytes of HMAC-SHA1 (`0085`'s arithmetic) as 20 hex; **never her name**. **`kitchen_seal_keys(p_workspace_id)`** — the current secret and any retired in the last day (`until`), for the phone of any active member, every role (42501 / TD013); named in `_walls.sql`. **Re-created, signatures unchanged:** `reserve_plate` answers `seal`; `my_reservations` sends each reservation's `seal` while it is still to collect (not handed over, confirmed or cancelled, at most a day past its window), NULL otherwise — worked out at each read, so it follows a renewed secret. **`confirm_my_pickup` dropped and re-created with `p_at timestamptz default null`** (J4, `0064`'s way): her minute, kept between the reservation's making and now, and the swipe taken when THAT minute is within a day of her window; `p_id` alone answers as before. `supabase/tests/0088_the_handover_with_no_signal.sql` (32 checks) holds every part, reading the seal as a phone does and the MAC with the secret a member is handed; `docs/checks/10.5b-iii-a-reserving-contract.sh` group 13 checks the MAC over HTTP with Python's `hmac`. Nothing removed (the field rule: one function added). |
| `0089_when_her_stamps_are_erased.sql` | **When her stamps are erased — any number of days from 14 to 365 (`10.9k`)** — the owner's rulings of 2026-11-19, late evening, after a taquero's feedback (*"better to allow an even more flexible picker"*): the card's *¿Cuándo se borran sus sellos si no vuelve?* becomes *Nunca · 2 semanas · 1 mes · 2 meses · 3 meses · Otro…*, kept as days (14, 30, 60, 90 — a month is 30 days), *Otro…* typed from 14 to 365 (*"shortest 14 days"*), replacing G15's *15, 30, 45 or 60*. **`servicio.card_terms`' `card_terms_expiry`** becomes `expiry_days between 14 and 365` (NULL still *Nunca*) — every row `0085` let in fits, so nothing is changed; **`set_card_terms` re-created, its signature unchanged**: the days are 0 (*Nunca*) or a whole number from 14 to 365, else `22023`, as before — the rest of `0085`'s body word for word. Untouched: a card keeps the terms it started on (G12), counted from her last stamp (G15) — `card_state`, `kitchen_card`, `give_card_stamp` and `forget_cards` add the days whatever the number. `supabase/tests/0089_when_her_stamps_are_erased.sql` (14 checks): the check and the function's rights; 21, 14, 365 and the chips taken, 13, 366, 7, 1, −21, 999 and none refused; the table's own check; the door's card on 21 days; a card keeping its 30 after the change; 21 days counted from the last stamp, erased by the nightly job. Nothing removed (the field rule: no function, table or column added or removed). ⚠️ An Itacate build from before `10.9k` reads a card of a day count it does not know (21) as no card before her first stamp — nothing drawn, never a crash. |
| `0090_a_photo_kept_while_shown.sql` | **A kitchen's photo kept only while it is shown (`10.9i-ii`)** — the owner's D2 of 2026-11-19 (*a photo stops being kept once it stops being shown*), the full version ruled 2026-11-20 (*"Follow your recommendation"*). Two `security definer` functions granted to `authenticated` (Storage runs the policies as the caller): `kitchen_picture_shown(name)` — a file in a picture's folder (`<kitchen>/<uuid>/<file>`) of a kitchen that exists, that picture her cover or logo, a dish of one of her offers not withdrawn whose window has not ended, or one of her promotions while `servicio.promotion_shown`; and `kitchen_picture_named(name)` — her page, any line of any offer, or any promotion holds the file's folder (a name that is no kitchen's file is answered named). The bucket `cocina`'s read **re-made** (drop and create, one transaction): every member of the kitchen opens and lists every file in its folder, anyone else only what `kitchen_picture_shown` answers — until now every signed-in person read and listed all of it (measured by `10.9i-i`). Its **first delete policy**: a member of the kitchen deletes a file nothing names; Wera Cocina deletes the old cover or logo after the save that replaced it and an undone promotion's photo after *Deshacer*. An index `listing_line_by_photo` on `image_path`. The two policies only where Storage runs (the hosted project, CI's reset job, a local stack with `storage-api`); `10.5-i-a-kitchen-photos-contract.sh` drives them, groups 5 and 13–16. `docs/runbooks/delete-orphan-photos.sh` lists a living kitchen's unnamed picture over a day old with the same function. Nothing removed or renamed. Suite: `supabase/tests/0090_a_photo_kept_while_shown.sql` |
| `0091_her_numbers_with_the_card.sql` | **Her numbers with the loyalty card (`10.9l`)** — the owner's ruling of 2026-11-19, night (*"Yes to everything"* on the drawing): *Tus números* gains *Tu tarjeta de lealtad*, six answers each against the period before. **`servicio.card_erased`** (new) — THE ONE THING KEPT: per kitchen per day, how many of its cards were erased for going their days without a stamp; a number, no person, no card; goes with the kitchen; no client role reads it. **`servicio.forget_cards` and `servicio.give_card_stamp` re-made, their signatures unchanged** — both paths that erase a card for its days count it (`servicio.count_erased`), each on the day her days ran out in the kitchen's zone; the rest of `0085`'s bodies word for word. **`servicio.kitchen_numbers_at` re-made, its signature unchanged** — `0086`'s answer with more keys, from her card's rows read once (`servicio.card_numbers_in`, `cards_going_now`, `cards_going_at`, `period_numbers`, new, granted to nobody): each period and its `prev` gain `stamps`, `rewards_won`, `cards_started` (her first stamp ever; null under five neighbours in the period), `return_days` (the median gap in days between two stamps, rounded; null under five people with a gap), `cards_erased` (with the cards past their days the job has not reached), `cards_going` (now; in `prev` one period earlier, worked out from the stamps — null under five); each period `stamps_handover`, `rewards_claimed`, `cards_one_away`; the answer `rewards_waiting`. `public.kitchen_numbers` untouched (its comment only). Not counted as erased: a card gone 30 days after a closing, with an account, or when a card reopens past 30 days. Nothing removed (the field rule: one table and five functions added in `servicio`, three re-made with their own signatures; the door's answer gains keys). Suite: `supabase/tests/0091_her_numbers_with_the_card.sql` |
| `0092_the_first_push.sql` | **The first push: a fonda's reservations on her phone (`10.5b-v-ii`)** — call 14 of 2026-11-05, on `10.5c-i`'s design, its first question ruled by the owner on 2026-11-20 (*"Yes, follow your recommendation"*). Five tables in `servicio`, no client role on any: **`notification_kind`** (a kind as a row: app, class, Android channel and its name, importance, its switch's words, default, what a tap opens, and `is_on` — Wera's own switch for it; one row, `apartados`), **`push_token`** (one login, one app, one phone: the token, platform, whether the phone allows notifications, the channels it holds and those she silenced; one live row per app and token; retired `cerro_sesion`, `telefono_ya_no`, `otra_cuenta` or `otro_token`), **`notification_switch`** (hers, every phone of hers), **`notification_send`** (one message to one phone: what it said, `pg_net`'s request and its place in it, Expo's ticket and receipt), **`notification_tap_count`** (a service kind's taps per day, nobody kept). Five doors keyed on `auth.uid()`: `register_push_token`, `retire_push_token`, `my_notification_kinds`, `set_notification_switch` (service kinds only), `count_notification_tap`. **The sender**: a DEFERRED constraint trigger on `reservation` (`push_reservation_made`, at the commit, when the dish's line exists) and `push_reservation_cancelled` (never to the member who cancelled) call `servicio.push_send` — up to 100 messages a request through `pg_net`, 10 s limit, Expo's access token from the Vault (`expo_push_access_token`) when present; every error swallowed into a warning. **The reader**: `servicio.read_push_answers` each minute (`pg_cron` `read-push-answers`) — tickets from `net._http_response`, receipts asked 15 minutes on (1,000 a request), `DeviceNotRegistered` retires the token; `forget-old-pushes` (09:25 UTC: messages and retired tokens 30 days on) and `trim-cron-history` (09:27 UTC: `cron.job_run_details` 7 days on). Nothing removed (the field rule: five tables and eighteen functions added (five in `public`, thirteen in `servicio` — counted in the database), two triggers, three jobs). Runbook: `docs/runbooks/set-expo-push-token.sh`. Suite: `supabase/tests/0092_the_first_push.sql` |
| `0093_campaigns.sql` | **Campaigns, in the database (`10.5c-ii`)** — on `10.5c-i`'s design, ⚠️ **built ahead of his product analyst's answers** (the owner's ruling of 2026-11-20, *"Yes, follow your recommendation"*): each of her questions 2 to 5 a setting with the recommended default, so her answer is an UPDATE. Nine tables in `servicio`, no client role on any: **`notification_rule`** (one row: promotions 9:00–20:00 Mexico City, 1 a day and 3 in the last seven days per person per app, every campaign together; on-request 1 a kitchen a day; `keep_days` 30), **`consent_words`** (each version of the words a person answers on — app, the purposes they name, the screen, the text; ⚠️ empty until she approves, so nobody can say yes; a version never changes), **`consent`** (each yes and each no per app and purpose — `promociones`, `medir_promociones` — with the words' version and moment; a trigger refuses an UPDATE), **`campaign_audience`** (the closed list, each fact switchable off: Itacate `todos`, `nunca_aparto`, `recogio`, `sin_apartar_7/14/30`; Wera Cocina `todos`, `publico_7`, `sin_publicar_7`, `tuvo_apartado`, `sin_apartado`), **`campaign_tester`** (his own accounts), **`campaign`**, **`campaign_variant`**, **`campaign_member`** (who was in it, her group by `md5` of the campaign and her account, whether she is counted, when sent; deleted `keep_days` on) and **`campaign_count`** (per group once its window closed; kept). `notification_send` gains `campaign_id`, `variant`, `test`, `tapped_at`. Two promotion kinds, ⚠️ **dark** (`is_on` false): `novedades` (Wera Cocina) and `ofertas` (Itacate). Three doors keyed on `auth.uid()`: `set_my_consent` (approved words only), `my_consent`, `count_campaign_tap` (her own message, while counted). What he runs, granted to nobody: `new_campaign`, `test_campaign` (every wording to his test accounts' phones, counted nowhere), `campaign_preview`, `launch_campaign` (refused until a test went out, and while the kind is dark), `stop_campaign`, `campaign_results`. **The sender**: `pg_cron` `send-campaigns` each minute (`servicio.send_due_campaigns`) — inside the hours, whoever the audience holds now, each wording to the people due under every limit and still saying yes, 100 messages a request, each carrying its send's number. **Re-made, signatures unchanged:** `servicio.kinds_of` (a promotion kind's `is_on` is her answer; his test accounts are offered dark kinds), `set_notification_switch` (a test account may switch a dark service kind), `servicio.forget_old_pushes` (`keep_days`, campaigns counted before their rows go). Nothing removed (the field rule: three functions added in `public`; in the database, 18 functions added in `servicio`, nine tables, two triggers, one job). Runbook: `docs/runbooks/campaigns.sql`, run step by step by `docs/checks/10.5c-ii-campaigns-contract.sh` (`db.yml`, job `campaigns`). Suite: `supabase/tests/0093_campaigns.sql` |
| `0094_the_services_messages.sql` | **The services' messages, in the database (`10.9h-i`)** — the decisions block's row *The services' messages*, ⚠️ **built ahead of his product analyst's answers** (the owner's ruling of 2026-11-20): each moment a row of `notification_kind` with its own `is_on` and its timing as data — five columns added (`hold_minutes`, `days_before`, `send_at`, `on_day`, `min_days`) — the recommendations as defaults. Six kinds: Itacate's `publico` (on request: a kitchen she rang the bell of publishes; held 60 minutes after her last so several become one; one a kitchen a day), `promocion_cocina` (a promotion's one alert to its kitchen's followers — written **dark**), `premio` (*¡Ganaste …!*), `sellos` (7 days before her stamps go, 11:00), `tarjeta_cambio` (a card closing, or its kitchen leaving, while she holds its stamps or rewards); Wera Cocina's `primera_oferta` (12:00 on her kitchen's second day with no offer, once). One table, **`servicio.notice`** (one message owed to one person: what makes it once, its words, when it may go, and how it ended — sent, or dropped with why), no client role on it. Queued by four triggers (a publication, a reward won, a card closed, a kitchen deleted — that one BEFORE the row goes and returning it on every path) and by the job; ⚠️ **what each needs before it goes is read from its kind's CLASS when it goes** — her switch (servicio); her switch, her bell, one a kitchen a day (a_pedido); her yes, 9:00–20:00 and the limits counted with every campaign (promocion) — so each of the analyst's answers, the class included, is an UPDATE. `pg_cron` `send-notices` each minute. Two doors, named in `_walls.sql`: `promotion_alert_offered`, `alert_promotion` (the owner's). Re-made, signatures and answers unchanged: `push_send` (Expo's priority from the kind), `set_notification_switch` and `count_notification_tap` (an on-request kind too), `send_due_campaigns` (its limits count the alerts), `forget_old_pushes` (notices `keep_days` on). Suite: `supabase/tests/0094_the_services_messages.sql` |
| `0095_sales_in_one_answer.sql` | **Números' sales in one answer, and the sales view's join repaired (`12.2`)** — the owner's yes to `12.1`'s C (2026-11-21: *"We will do C, both in 1 sit."*). `12.1` measured the hosted demo shop: the database stops a phone's statement at 8 s and page 1 of Wera's sales read took 16–24 s, most of it `product_velocity_daily`'s `spine ⟕ sold` planned as a merge on the store alone (a `coalesce` in `carried`'s `full outer join` hid the shop column from the planner), and every one of 18 pages rebuilt the shop's whole history. **`product_velocity_daily` replaced** with `carried` alone rewritten as `union all` + `min` — the same columns, rows and figures (every column of 59,022 rows of four local shops, both ways), so every build in the field stops failing. **`daily_sales(p_workspace_id uuid, p_since date) returns json`** — new: one shop's sales per store per day since a date as ONE json array in the eight keys Wera's `SALES_COLUMNS` read, figures as text; exactly the view's rows with `line_count > 0`; `security invoker` (a cashier her own stores' by `sale_line_select`), stable, empty search_path; revoked from `public, anon`, granted to `authenticated`, named in `_walls.sql`. One value, so PostgREST's `max_rows` never truncates it. Nothing removed (the field rule). Suite: `supabase/tests/0095_sales_in_one_answer.sql` (the function equal to the view to the cent as owner, cashier and stranger; the repaired view equal to `0064`'s text, frozen in it)
| `0096_sales_planned_for_the_shop.sql` | **Números' sales planned for the shop that asks, every call (`12.2`, `0095` fixed forward)** — measured on the hosted project the hour `0095` was deployed, before any phone called it: `daily_sales` took 80.5–81.1 s a call where its statement with the shop and the day written in took 0.63 s. A non-inlined `language sql` function plans with its arguments unknown (Postgres 17), so "one shop" was sized as the average business on the project (1,611 sale lines) and the demo shop's 51,468 lines met its 17,408 sales in a nested loop. **`daily_sales(uuid, date)` re-made by `create or replace`** — the same arguments, answer, statement, fence and grants — in PL/pgSQL with **`set plan_cache_mode = force_custom_plan`**: `auto` would keep the generic plan after five calls on a pooled connection, because it looks cheaper (768 against 1,326). Measured as such on hosted: 0.26–0.38 s a call, seven calls in one session. The view, paged by PostgREST on a generic plan, answers page 1 in 1.7 s, so it is untouched. Nothing removed (the field rule). Held by `supabase/tests/0095_sales_in_one_answer.sql` (1.5)
| `0098_the_shop_line_says_wera_tienda.sql` | **The owner's Discord line for a new shop says Wera Tienda (`13.3`)** — the owner's ruling of 2026-11-22 (*"Wera: tu tienda -> Wera Tienda"*). The census read every line `servicio.avisar_a_wera` sends (`0070`, `0072`, `0076`, `0081`, and the webhook runbook's test line): only a new shop's named an app by its old name — *🏪 Nueva tienda en Wera*, `servicio.aviso_tienda_nueva()` (`0072`, on the hosted project word for word). **The function re-made by `create or replace`** with *Nueva tienda en Wera Tienda* — its body otherwise `0072`'s character for character, so its grants and its trigger stay — and a comment on it. Each line still names nobody. Nothing added, renamed or removed (the field rule; no client calls it). Suite: `supabase/tests/0098_the_shop_line_says_wera_tienda.sql`; the message itself, `0070`'s (3.1) and `0072`'s (1.3) |
| `0097_the_names.sql` | **The names: the words the database gives the phones say Wera (`13.2`)** — the owner's ruling of 2026-11-22 (*"Itacate se vuelve Wera"*). The census read every migration and the hosted project: two kinds' words under her switches in *Tú → Notificaciones* named Itacate (`ofertas`, `0093`; `tarjeta_cambio`, `0094`), and the message a kitchen's leaving sends whoever holds its card (*<kitchen> dejó Itacate*, `servicio.notice_kitchen_leaves()`, `0094`); no notice, campaign text or approved consent words held the name (0 rows each). **Two `update`s** (*Ofertas y novedades de las cocinas en Wera.*, *Si una cocina cierra su tarjeta o deja Wera.*), **the function re-made by `create or replace`** with *dejó Wera* — its body otherwise `0094`'s character for character, so its grants and trigger stay — a queued notice reworded, and a guard that stops the deploy if any kind still names Itacate. The ids stay: `'itacate'` in every `app` column, the consent versions, the object names, and the comments. Nothing added, renamed or removed (the field rule). Suite: `supabase/tests/0097_the_names.sql`; the message itself, `0094`'s (7.1) |
| `0099_the_cards_condition_and_editar.sql` | **The loyalty card's condition, discreet and fully optional, and *Editar tu tarjeta* with one rule added to G12 (`10.9m`)** — the owner's approval of 2026-11-27 (*"We need this part to be discrete and fully optional make sure it is"*; then *"Approve"*). **`servicio.card_terms.conditions`** — her words (*Compra mínima de $80*), 1 to 60 characters, trimmed (a check); NULL is none, every version before. **`servicio.card_terms_easier(old, new)`** — the rule, granted to nobody: the same reward (capitals ignored), no more stamps, no fewer days (*Nunca* the most), the same condition or none. **`set_card_terms` dropped and re-made with `p_conditions text default null`** (`0064`'s way: the four arguments every build in the field sends still answer) — NULL keeps the current condition, `''` clears it, over 60 is 22023 — and on a new version **every card going there that it only makes easier moves to it the same day**, against its own version, under the stamp's own lock; one at the new number of stamps or more wins its reward then (a `card_reward` on the new version, the card deleted — `0094`'s *¡Ganaste!* follows from its trigger); a card past its days does not move. **`servicio.card_state`** (so `card_of_code`, `give_stamp`, `give_reward`, `stamp_with_code`, `claim_with_code`, `my_cards`), **`kitchen_card`**'s `terms` and **the door**'s `card` (`on_offer_now` re-made from `0087`'s body) each carry `conditions` — one key more, which builds in the field ignore. Nothing removed (the field rule). Suite: `supabase/tests/0099_the_cards_condition_and_editar.sql` — the shape, the condition's six rules and every row of the approved page's edge table (27 checks); `0085`'s (1.4, 3.4, 6.1) and `0089`'s (1.2, 4.1) read the new signature and key |
| `0100_the_counter_counts_sales.sql` | **The counter counts sales: how many times each product sold, each day (`14.2`)** — the owner's ruling of 2026-11-27 on Step 14's page, call 7: *"most sold" counts sales, not pesos*. `daily_sales` (`0095`, planned per call since `0096`) gains `times_sold` in each element: the day's sale lines less its voids' lines, so a sale and its void are 0 and a corrected sale 1 — a JSON number. ⚠️ Not the view's `line_count`, which counts a void as a line too (`0013`: a sale and its void are 2), the right count for *was anything traded* and the wrong one for *what sells most*. `create or replace` with `0096`'s signature, settings and grants: every build in the field reads its eight keys by name and passes over a ninth. Vender's tiles are ordered by it, four weeks, once a day on the phone (`@/cart/orden`). Held by `supabase/tests/0095_sales_in_one_answer.sql` (2.8 the nine keys, 2.9 and 3.1b the count, story by story) and `docs/checks/7a-sales-contract.sh` (`SALES_KEYS`). |
| `0101_how_a_product_arrives.sql` | **How a product arrives: the pack's word beside what one holds (`14.5`)** — the owner's ruling of 2026-11-27 on Step 14's page, call 10. `pack_word` on `product_variant` and `catalogo.product`, one of eight codes (`caja`, `arpilla`, `costal`, `bulto`, `reja`, `docena`, `paquete`, `manojo_grande`; the words are the app's) or null for loose; `pack_size` re-read, not altered: with a word, how many of the product's SELL units one pack holds (`0002`'s *base units per purchase unit* was a figure no code read, and on every starter row the two readings are one number). `import_catalog()` copies the word with the size and `catalog_template()` says it — each `create or replace` with its signature and grants. `record_purchase` unchanged: the phone multiplies. Held by `supabase/tests/0101_how_a_product_arrives.sql` (with `0102` and `0103`) and `docs/checks/5d-i-catalog-contract.sh` (the catalog read now carries both). |
| `0102_catalogo_con_paquetes.sql` | **The default catalog with its packs** — a snapshot generated by `build.mjs` from the CSVs' new `pack_word` column: Step 14's best guess for C (SNIIM's wholesale comparison of 2022-05-02), 23 products — jitomate a caja of ~13 kg, papa an arpilla of ~50, lechuga and elote a docena, huevo a caja of ~21.5 kg (the arithmetic of 360 eggs). No figure where the plan's table says *hers to count* (cilantro, epazote, perejil, ajo) or *check* (mango ataúlfo). Otherwise byte for byte `0068`'s rows. ⚠️ The first snapshot since `0072`: its stale-tag delete and its count are scoped to `for_kind = 'tienda'`, so Wera Cocina's nine trades stay (the unscoped draft deleted them — `supabase/tests/0101_how_a_product_arrives.sql` 2.7). |
| `0103_the_shops_take_the_packs.sql` | **The shops already open take the packs (`14.5`'s question)** — one `update`: a product a shop imported from Wera's catalog takes its template's pack when the template has one and the shop's row is as the import left it (no word, size 1). Nothing a person typed is touched (a word set on the page, or any other size); a shop's own product has no `template_code`. On a new database it writes nothing. ⚠️ The owner's answer to the row's question; `supabase/tests/0101_how_a_product_arrives.sql` section 4 replays its statement word for word. |
| `0104_catalogo_costal.sql` | **The default catalog says *costal* where it said *arpilla* (`14.6`)** — the owner's ruling of 2026-11-30. A snapshot generated by `build.mjs`; against `0102` it differs in eight cells and nothing else: the `pack_word` of tomate verde, cebolla blanca and morada, papa blanca, zanahoria, and chile serrano, jalapeño and poblano. The generator now refuses `arpilla` in a CSV (`RETIRED_PACK_WORDS`), so no later snapshot brings it back. |
| `0105_the_shops_say_costal.sql` | **The shops already open say *costal* too (`14.6`)** — one `update` of the word, never of `pack_size`, and the column's comment. Both words were among `0101`'s eight codes, so it merges two codes. ⚠️ **The two checks still take `arpilla`** (the field rule, ADR-035 §2.2): a build without `14.6`'s update still offers it on a product's page, and the app reads it as costal (`RETIRED_PACK_WORDS`, `app/src/api/catalog.ts`). Nothing removed. Held by `supabase/tests/0101_how_a_product_arrives.sql` section 6, which replays its statement word for word, and `app/test/paquete.test.ts`. |
| `0106_the_stamps_vencen_and_the_offer_is_seen_in_wera.sql` | **Two push messages reworded: the stamps *vencen*, the offer is seen in Wera** — the owner's ruling of 2026-12-02 on two of `0094`'s messages, both written by `servicio.queue_timed_notices` (no later migration re-made it): the stamps' reminder to a neighbour, *3 de 4 sellos. Vence el … si no vienes.* → ***Vencen** el …* (the verb agrees with *sellos*), and the one nudge to a kitchen with nothing published, *Publícala y tus vecinos la verán.* → ***Publícala y la verán en Wera.*** — both titles unchanged. **The function re-made by `create or replace`** with `0094`'s signature, `security definer` and empty search_path — its body `0094`'s character for character but for those two literals and the two comments that quote them — so its owner and grants (no client role) stay. No notice already written is reworded: both kinds are of the `servicio` class, sent or dropped the minute they are queued. The apps' own strings (Wera Cocina's card on *Hoy*, Itacate's *Vence el …* of the card) are each app's. Nothing added, renamed or removed (the field rule). Held by `supabase/tests/0094_the_services_messages.sql` (5.2 and 8.2 read the new words; 1.3 the grants) |
| `0107_several_stamps_a_day_and_days_from_the_first.sql` | **Several stamps a day, and her days counted from a card's first stamp** (`10.9o`, the owner's rulings of 2026-12-12). **Two defaulted columns on `servicio.card_terms`** — `per_day` (1 to 12, `null` no limit, default 1) and `from_first` (default `false`) — and two on `servicio.card_stamp`, `give_id` and `seq`. **One constraint dropped, `card_stamp_one_a_day`**; in its place a unique index for her own scan of the kitchen's code (one a day, always) and one per give (`workspace_id, give_id, seq`). `servicio.card_ends` is the one place a card's end is worked out, used by every read, the nightly erasing, the reminder and her numbers. `servicio.give_card_stamps` gives one to twelve, and `give_card_stamp` (the handover's, her scan's) is it for one. **`give_stamp` and `set_card_terms` dropped and made again with two defaulted arguments each** (`p_stamps`, `p_give`; `p_per_day`, `p_from_first`): ⚠️ **a give with no id is one a day**, so every build in the field gives exactly as before. `card_state`, `kitchen_card`, `on_offer_now`'s `card`, `card_terms_easier`, `queue_timed_notices`, `notice_still_true` and the numbers' functions re-made with them. `servicio` stays closed to every client role; no function added to `_walls.sql`'s list. Held by `supabase/tests/0107_several_stamps_a_day.sql` (37 checks) and the card's contract check. |
| `0108_a_promotion_may_have_hours.sql` | **A promotion may have hours** (card wera-mx/pendientes#80). **Two nullable columns on `servicio.promotion`**, `from_minute` and `to_minute` — minutes from midnight in the kitchen's zone, both or neither, never across midnight; `null` is the whole day, which every promotion before it reads. `create_promotion` dropped and re-created with the two **defaulted**, so the call every build makes is answered as before; `kitchen_promotions` and `on_offer_now` re-made with the two keys; `publish_listing` re-made to refuse (`TD031`) an offer whose pickup window is open for no part of the hours; `alert_promotion` re-made to say them. ⚠️ **`promotion_shown` is untouched**: the hours hide nothing. One helper added, `servicio.hours_words`, granted to nobody. Tested by `tests/0108_a_promotion_may_have_hours.sql`. |
| `0110_reserve_plate_reads_the_login.sql` | **`reserve_plate` reads the login first**, as the trigger on `workspace_member` does since `0053` (card wera-mx/pendientes#117). `0088`'s body, word for word, with one read added; the same signature, answers and grants, and `42501` when there is none. Its test: `supabase/tests/0110_reserve_plate_reads_the_login.sql`. |
| `0111_a_kitchens_menu.sql` | **A kitchen's menu, typed as she sends it on WhatsApp and read on her page** (card `wera-mx/pendientes#75`; approved by the owner on 2026-12-26; ⚠️ Wera's switch `menu`, since `0081`, is off, so nothing shows until it is turned on). **One table, `servicio.kitchen_menu`** — one row per kitchen with a menu: her text as she wrote it (1 to 4,000 characters) and when she last saved it. ⚠️ **The text is kept, never its parts**: sections, dishes and prices are read out of it by the apps. **Three doors**, signed in only: `kitchen_menu` (every member of her kitchen), `set_kitchen_menu` (the owner or a manager; blank removes it; `TD013` for a shop, `TD024` while the switch is off) and `menu_of` (a neighbour, one kitchen, as its page opens) — not in `on_offer_now`, which answers every kitchen at once. Named in `_walls.sql`. Nothing changed or dropped (the field rule). Held by `supabase/tests/0111_a_kitchens_menu.sql` (19 checks) and `docs/checks/75-menu-contract.sh`. |
| `0112_a_month_added_up.sql` | **A shop's month added up: what Wera Tienda's PDF statement prints, in one answer** (card `wera-mx/pendientes#90`; the owner's yes to the sample, 2026-12-26). One function, `month_statement(p_workspace_id, p_month)`, one json value: the stores with their addresses, this month's days and the month before's, this month's products, deliveries and waste. **Only documents that stand** — not a reversal, nor undone by one — as Números counts, so it is not `transaction_export`'s sum, which keeps both halves of a void. ⚠️ Waste carries no money. `security invoker`, planned per call (`0096`); **NULL below manager**, `0033`'s fence. Named in `_walls.sql`. Nothing changed or dropped (the field rule). Held by `supabase/tests/0112_a_month_added_up.sql` and `docs/checks/7d-month-export-contract.sh`. |
| `0113_a_kitchens_dishes.sql` | **A kitchen's dishes: its menu as rows** (card `wera-mx/pendientes#127`; ⚠️ Wera's switch `platillos`, written here, is off). **Six tables in `servicio`**: a category, a dish, its sizes, a group of options, its options, and which groups a dish uses; keyed by the kitchen and an id made on the phone. A name and a price are enough. The text of `0111` is untouched. **Four doors**, signed in only: `kitchen_dishes` (every member), `save_dishes` (the owner or a manager; everything in the save or nothing; each category, group and dish names the `version` it saw, and one changed since is `TD034`; the same again changes nothing), `set_dish_out` (every member; *Hoy ya no hay* of a dish, a size or an option, a **date** in her zone that ends by itself; the later tap wins by when it was made) and `dishes_of` (a neighbour, one kitchen, only what is on sale; never a refusal). ⚠️ **`servicio.dish_out` and `dish_sellable` are the one rule of whether a dish can be sold.** Re-makes `kitchen_picture_shown` and `kitchen_picture_named` so a dish's photo is shown and kept |
| `0114_a_kitchens_orders.sql` | **A kitchen's orders** (card `wera-mx/pendientes#135`; ⚠️ Wera's switch `pedidos`, written here, is off: none is taken, one already taken is still read and moved). **Three tables in `servicio`**: an order, its lines and what was chosen in each, keyed as the menu's, by the kitchen and an id made on the phone. ⚠️ **The names and the prices are copied as the phone sent them**; the links to the menu empty themselves when a dish is taken off. **Three doors**, signed in only, each for the places she works at: `take_order` (all or nothing; the same id again answers the order as it stands; `TD035` when something cannot be sold now, not asked of an order made with no signal), `set_order_state` (*tomado*, *preparando*, *listo*, *entregado*, forward or back; the later tap wins) and `kitchen_orders` (a day's, with those still open from before). The folio is the next number of the place and the day, or the phone's own (`B12`) with no signal. The total is added up, never stored. `by_user` signs; `by_person` waits, empty, for people with a PIN. No payment, phone or address is here. `pedidos` joins what a kitchen chooses to use (`0081`), offered while the switch is on |
| `0116_an_order_is_changed_and_cancelled.sql` | **An order changed and cancelled, and nothing of it erased** (card `wera-mx/pendientes#136`; off with `pedidos`). `change_order` adds lines (a round), cancels a line with its reason, or changes one: ⚠️ **a line is never edited**, the old one is cancelled and names the one in its place (`replaced_by`). `cancel_order` cancels the whole, with its reason: it comes to 0.00 and keeps everything. A new round reopens an order that was *listo* or *entregado*. Two phones on one line: the second is told (`TD034`) instead of both being charged; `TD036` when the order is cancelled. ⚠️ **A trigger refuses deleting an order, a line or a choice while the kitchen exists**, for every role. Re-makes `order_state`, `order_answer`, `order_add_lines`, `set_order_state` and `kitchen_orders` with what was cancelled |
| `0117_what_an_order_was_paid.sql` | **What an order was paid** (card `wera-mx/pendientes#142`; off with `pedidos`). `servicio.kitchen_payment` and `kitchen_order_discount`. `pay_order` takes one payment or several at once (*efectivo*, *tarjeta*, *transferencia*, *plataforma*), the tip apart; `refund_payment` gives back, naming the payment, never more than is left of it (`TD037`); `discount_order` takes an amount off with its reason, or takes the discount back. ⚠️ **A payment is never edited nor deleted**: a trigger refuses both, for every role. ⚠️ **Money that changed hands is never refused**: charged twice, or on an order cancelled, it is kept, and `due` (total less paid, never stored) goes below zero. ⚠️ **Never an account, a card number nor a proof of transfer**; a reason holding a number as long as a card's is refused. Re-makes `order_answer` and `order_total` |
| `0118_what_is_still_owed.sql` | **What is still owed, whatever its day** (the base under card `wera-mx/pendientes#141`; off with `pedidos`). `kitchen_orders_owed` answers every order not squared, delivered or not, with how many and how much: the newest 200, all of them counted and added in one pass. `describe_order` writes over what an order is called, its note and its hour, the later tap winning; ⚠️ never a line, an amount nor a payment |
| `0119_orders_and_apartados_in_one_list.sql` | **Orders and apartados in one list, and an apartado paid** (the base under card `wera-mx/pendientes#138`; off with `pedidos`). `kitchen_day` answers a day's rows, each with an order's keys and its `source` (*pedido*, *apartado*); an apartado is read from `reservation`, never copied, and never says who the neighbour is. ⚠️ **Re-makes `hand_over_reservation`, which every build in the field calls**: same arguments, answer and refusals, and for a kitchen that has not turned Pedidos on it writes exactly what it wrote; turned on, the first handover also writes its payment. Re-makes `refund_payment` to give that one back |
| `0120_the_people_of_a_business.sql` | **The people of a business, their PIN, and who signs each thing** (card `wera-mx/pendientes#148`; ⚠️ Wera's switch `equipo`, written here, is off: nobody is added, no PIN is set or opens anything). `servicio.person`: one per login (made by a trigger; her name and level read from `workspace_member`, never copied) and one per person with none. `person_pin` keeps a PIN mixed with a vault secret (`person_pin_key`) and hashed; no function answers it, and a wrong one is answered, not raised, so that its count stays. `person_turn`: each time one enters, its id made on the device. ⚠️ **A trigger writes who signed every order, line, discount, payment and handover when it happens**: the turn's person, else the login's; a turn not known yet refuses nothing and waits in `person_turn_missing`. ⚠️ **The seven writes of orders and `hand_over_reservation`, which every build in the field calls, take one more argument, `p_turn`, optional**; what each does moved to `servicio` unchanged. `my_team`, `save_person`, `remove_person`, `set_person_pin`, `link_person`, `open_turn`, `close_turn`. ⚠️ A new table that is signed goes in `servicio.signatures()` |
| `0121_what_each_post_may_do.sql` | **What each post may do, held by the database** (card `wera-mx/pendientes#152`; off with `equipo`: off, it refuses nothing). ⚠️ **`servicio.post_powers()` is the one place the table is written**; `servicio.must` asks it in front of every write of an order and of `set_dish_out` and `describe_order` (both gain `p_turn`, optional), and `my_powers` gives it to the app. Who has her own account and no posts is as she was. A turn gives more than its login only if this database checked its PIN, while it is open and for 16 hours. `allow_once`: the owner's or a manager's PIN for one refund, discount, cancelling or movement, up to an amount (`servicio.permit`, never deleted). `set_manager_rules`: promotions and card, numbers and team are the owner's alone until she lets her manager. ⚠️ **A sale already made is never refused**: an order, a line added or a payment that says when it happened is kept and marked in `servicio.against_post` (`done_against_post`, for whoever runs the kitchen); with no moment it is asked now, and refused. Refusals `TD040` (her post does not do it; never 42501, which a phone's queue reads as a lost sign-in), `TD038` (needs that PIN) and `TD039` (send the turn first) |
| `0122_an_empleado_reads_what_she_recorded.sql` | **An Empleado reads only what she recorded** (card wera-mx/pendientes#51): the policies of `sale`, `sale_line`, `purchase`, `purchase_line` and `waste`, and `waste_reason_line`, narrowed for that role to her own documents and what cancels them. Two sets the policies ask, `my_managed_workspaces` and `my_recorded`; two answers in place of rows, `remembered_costs` and `usual_purchases`; `daily_sales` re-made `security definer`: the shop's `times_sold`, her own pesos. Three indexes by author. ⚠️ Asked per row the fence made Números' old view 45 times slower; asked as sets it costs nothing measurable. Its test: `supabase/tests/0122_an_empleado_reads_what_she_recorded.sql`. |
| `0123_choosing_when_reserving.sql` | **A neighbour chooses her guisado when she reserves, and each runs out by itself** (card `wera-mx/pendientes#133`; ⚠️ Wera's switch `guisados`, written here, is off and apart from `platillos`). **Two tables in `servicio`**: what may be chosen of an offer's dish, each with its own count or none, and what each reservation chose, by its name then. **Five doors**, signed in only: `publish_listing_choosing` and `reserve_plate_choosing` (⚠️ each CALLS `publish_listing` or `reserve_plate` and adds the choice in the same transaction, so the two doors in use are not re-made and a build that knows nothing of this still reserves), `offer_choices` (a neighbour, one offer), `kitchen_choices` (every member) and `my_choices` (her own). ⚠️ **`servicio.choice_left` is the one rule of how many are left**: the least of the dish's and the choice's own, none while its option is *Hoy ya no hay* on the day of the pickup. The last one asked for twice at once is `TD035` for the second, proved with two connections by `docs/checks/133-last-of-a-choice.sh` |
| `0124_the_till.sql` | **The till** (card `wera-mx/pendientes#155`; off, with its own switch `caja`). `servicio.till` is one opening with its float, `till_movement` money in or out with its reason, `till_count` what somebody counted; none is edited nor deleted. ⚠️ **What should be there is added up each time from the movements (`servicio.till_expected`) and written nowhere**; a payment that arrives late moves it, and the count says `late`. ⚠️ **A blind count is held here**: `expected`, `difference` and the cash charged are in no answer to who lacks `ver_esperado`. `pay_order`, `refund_payment` and `hand_over_reservation` gain `p_till`, optional; said none, the only till open there then, else none: a sale is never refused for want of a till. ⚠️ Cash said in a till that never arrives is `outside`, as that of none; a till closed today is among today's whenever it was opened. A new signed table goes in `servicio.signatures()` |
| `0125_who_did_what_with_the_money.sql` | **The history whoever runs the kitchen reads** (card `wera-mx/pendientes#154`): what was cancelled, taken off, given back, discounted, moved in or out of a till, counted with a difference or done against a post; by whom, on whose account, why, and who allowed it. ⚠️ **It is no log beside what happened: `servicio.history_of` reads the rows that did it**, and none of them can be deleted; from here neither can `servicio.permit` once used nor `servicio.against_post`. A new thing done with money goes in `history_of`. `kitchen_history` answers by days, by person, a hundred at a time ⚠️ A line changed for another is told for what it went down, and not when it costs the same or more. Re-makes `link_person`: a permission stays with the person two were joined in |
| `0126_what_was_charged_and_how.sql` | **What was charged between two days, and the tills closed in them** (cards `E2-12` and `E3-11`). Two reads. `kitchen_sales`: a row for each person, channel and way of paying, what was given back beside what was charged, and each till as `my_tills` answers it. ⚠️ **It writes nothing and stores no total**: it adds up the payments each time. What a delivery's app charged is its own way of paying (`plataforma`), so it is never cash. `till_sheet`: one till whole, to be sent as a picture: its cash until it closed, which adds up to what the closing count was told, what was charged some other way at that place meanwhile (never in the drawer; `shared` says another till was open too) and what each person charged. ⚠️ **Two doors**: a till is read by who has `ver_esperado`; what was charged over days is `numeros`, so to a manager the owner has not let, `sales` is null and the tills are answered |
| `0127_promotions_that_discount.sql` | **A promotion that takes money off, and what a delivery's app keeps** (cards `E3-12` and `E2-12`; off with `pedidos`). ⚠️ **Not `servicio.promotion`** (`0087`), which is announced and takes nothing off: `servicio.order_promo` is the kitchen's alone (2×1, 3×2, per cent, pesos; its dishes, days, hours, last day), ended and never edited. An order holds **one**, so two never add up. ⚠️ **What it takes off is worked out, never written** (`servicio.promo_off`, inside `order_total`): each line keeps whether it counts, settled when it was added, so a line taken off a 2×1 takes its gift with it and a dish deleted later changes nothing charged. `take_order` takes `promo_id`; `promo_on_order` takes it off freely and puts one as a discount is put (`0121`'s PIN). `kitchen_promos` (any member), `save_promo`, `end_promo` (the owner, or her manager if she lets her). `servicio.app_commission`: one percentage per app, optional, copied to each order when taken; `app_fees`, `set_app_commission`, `correct_app_fee` for who may see the numbers. An estimate, never taken off what was sold. Re-makes `order_answer`, `apartado_answer`, `order_total` and `take_order` |
| `0130_the_numbers_of_some_days.sql` | **What was charged by day and by hour, how many sales, and what was sold** (card `E7-4` of Wera Cocina; `0128` and `0129` were never used). ONE NEW FUNCTION, read only, `public.kitchen_sales_detail`; no table, no column. ⚠️ Every way of adding it up comes to what `kitchen_sales` says: a refund comes off the day it was given back and off the hour of the sale it undoes. ⚠️ What was sold is in pieces, never in pesos: a line's price is before its order's discount. Asked by whoever may see the numbers, at the places where she works. 13 checks in `supabase/tests/0130_the_numbers_of_some_days.sql`. |
| `0131_what_there_is_in_the_kitchen.sql` | **A kitchen's supplies: what there is, and counting it** (card `E7-1` of Wera Cocina; off, with its own switch `insumos`). THREE NEW TABLES in `servicio`, granted to nobody: `supply` (the kitchen's list), `supply_minimum` (each place's), `supply_mark` (what somebody said: hay, poco or no hay; a count; what came in or went out), never edited nor deleted. FOUR NEW FUNCTIONS: `kitchen_supplies`, `save_supplies`, `mark_supply`, `supply_marks`. ⚠️ What there is is worked out each time and written nowhere: the last thing said decides, and below nothing it reads 0 and asks for a count. ⚠️ A moment is this database's clock less the time between the tap and the sending, both by the phone's, so a phone hours wrong still falls in its place. ⚠️ Its own list and not Wera Tienda's products; how purchases will meet it is in its header. Re-makes `servicio.signatures`, `my_kitchen_features` and `set_kitchen_features`. 21 checks in `supabase/tests/0131_what_there_is_in_the_kitchen.sql`. |
| `0133_the_tables.sql` | **The tables: the plan, and who is sitting at each** (card `wera-mx/pendientes#194`; off, with its own switch `mesas`, and it needs `pedidos`). `servicio.table_area` and `dining_table` are the plan, hidden when taken off and never deleted; `sitting` is some people at one table or several until it is freed, and `sitting_event` each thing done to it. ⚠️ **A table holds neither food nor money**: orders hang from the sitting, and moving, joining and freeing touch none. ⚠️ Two phones with no signal at one table are both kept, the second joined to the first (`joined_alone`), and separated in one call. `joined_into` is one level deep, always. What is only no longer so is answered (*ocupada, libre, sola, cambio*), never raised; `TD041` is taking a table with people off the plan. `save_tables`, `open_sitting`, `change_sitting`, `kitchen_tables`. Two more signed tables in `servicio.signatures()` |
| `0134_the_bill_of_a_table.sql` | **The bill of a table: its orders, what it owes, and who paid what** (card `wera-mx/pendientes#195`; off with `mesas`). ⚠️ **There is no bill beside the orders**: `kitchen_order.sitting_id` hangs one from its sitting, several are separate bills, and one person who pays several makes one `pay_order` for each. `take_order` takes `sitting {id, table_id, opened_at}`, optional, and the first order seats them; ⚠️ **an order is never refused for its table**. `seat_order` puts it at another. ⚠️ `servicio.kitchen_payment_line` is a note of what a payment covers, never a check; `servicio.line_covered` follows a line to the one in its place and forgets a payment given back whole. Re-makes `order_answer` and `apartado_answer` with `sitting_id`, each payment's `lines` and each line's `covered`. `kitchen_sitting`: one whole, with those joined to it |
| `0135_every_device_at_once.sql` | **Every device at once** (card `wera-mx/pendientes#172`; off with `pedidos`). After a write to a kitchen's orders, reservations, tables, tills or menu, `servicio.announce` tells its devices THAT something changed — `{"que": "pedidos"}` in the private topic `cocina:<id>` of Supabase's Realtime — and each reads again what it may. ⚠️ **No name nor amount goes through it**, so what a post sees stays decided by the reads. ⚠️ Once for each kind in a transaction; it never fails what called it. The policy `kitchen_people_hear` on `realtime.messages` lets in whoever is in the kitchen, and nobody signed in announces. |
| `0136_the_kitchen_screen.sql` | **The kitchen's screen: what is still to be made, line by line, and at which station** (card `wera-mx/pendientes#209`; off, with its own switch `comandas`, and it needs `pedidos`). `kitchen_order_line.ready_at`; `servicio.kitchen_station` and `station_category`, a category at one station. `kitchen_tickets` answers ⚠️ **no price and no total**; `mark_lines` marks lines or the whole order, made or put back, the later tap winning line by line, and the order follows: with the last one made it is *listo*. ⚠️ A dish of no station says none, and is drawn at every one. ⚠️ *Listo* said whole from the list of orders counts for every line it had by then. A line changed for the same food stays made. `save_stations` |
| `0137_what_each_dish_takes.sql` | **What each dish takes of the kitchen's supplies** (card `wera-mx/pendientes#205`; no switch of its own: it needs `insumos`, which is off). ONE NEW TABLE in `servicio`, granted to nobody: `recipe_line` (a dish, a size or an option, a supply, how much; from a moment to another, never overwritten). TWO NEW FUNCTIONS: `kitchen_recipes`, `save_recipes`, for whoever runs the kitchen. ⚠️ **Selling writes nothing about supplies**, so no recipe stops or slows a sale: what went out is worked out when asked, by the recipe there was when each was sold (`servicio.supplies_used`, one pass over the orders for the whole list). Cancelled before it was being prepared it comes back; after, it is `wasted`. New columns on the order's lines (`sold_dish`, `sold_size`, `sold_at`, `was_made`) and choices (`sold_option`) keep what was sold though it leaves the menu. `supply_now`, `supply_answer`, `kitchen_supplies` and `supply_marks` are `0131`'s with that taken off. ⚠️ An apartado takes nothing: its lines do not say which dish. Supplies and recipes are announced to her other devices as `insumos` (`0135`). ⚠️ **And a discount given from two phones at once is one** (card `wera-mx/pendientes#223`): `discount_order` is told what the phone had `seen` taken off by hand, and with more there is refused `TD044`; one given knowing of the other stands, and a build that does not say it is not asked. `pay_order` is `0134`'s with one clause: the same charge sent twice at once is no error. `supabase/tests/0137_…`, `supabase/vitest/test/order-money-race.test.ts` |
| `0138_accounts_with_no_data.sql` | **Accounts with no data** (card `wera-mx/pendientes#12`, `10.9p-i`; the owner's eight calls of 2026-12-24). ⚠️ **Supabase's anonymous sign-in, which to Postgres IS `authenticated`** — none can exist until the project's Auth setting is switched on (card 13), so the file changes nothing by itself. **What one may not do**: reserve (`reserve_plate`), open a business (`onboard_workspace`), or belong to one by any other way — a helper's code, an owner's hand — in the trigger that already asks for a living login (`0053`): `TD033`, read from `auth.users.is_anonymous` and never from the token's claim, which outlives the saving by up to an hour. **Three doors**: `my_wall()` (the wall's days, one row in `servicio.wall_rule`, seven), `make_join_token()` (one-time, hashed, ninety days: as long as the account it opens can go unused, so a signal lost between signing in and joining never strands her stamps) and `join_my_account(token)` — stamps summed per kitchen on her saved account's card, ⚠️ a day's limit held across the two, full a prize and the rest carried, follows and her phone's secret joined, the empty account deleted in the same transaction. A nightly job deletes the ones unused for 90 days, ⚠️ never one with a place in a business, open or closed: the counter's computer (card 50). `0070`'s Discord line goes when an account is saved, not on *Empezar*, and counts the saved ones. Named in `_walls.sql`. Held by `supabase/tests/0138_accounts_with_no_data.sql` (40 checks). |
| `0139_the_counters_computer.sql` | **The counter's computer, opened with a number** (card `wera-mx/pendientes#50`, drawn and approved 2026-12-26). It signs in with no data (`0138`) and shows six digits, good ten minutes and once (`ask_counter_number`, `my_counter`); an Encargado or the Dueño types them (`open_counter(store, number)`, twenty wrong in ten minutes refused) and that login gets ONE Empleado's membership at that store or kitchen (card `wera-mx/pendientes#52`), named *Ana (computadora)*. ⚠️ **So no policy and no `record_…` changed**: it may do what an Empleado may and reads what was recorded on it (`0122`). `counters_of(business)` lists the open ones, `close_counter` closes one at once. ⚠️ **One opening is one login**: closed, it never opens again, so what it sold stays under whoever opened it that time. `TD033`'s wall lets in only a login `open_counter` has just opened there, and a trigger keeps its role. Nothing by itself until the project allows anonymous sign-ins. ⚠️ **The 90-day cleaning (`0138`) never takes one a business opened**, open or closed, off for however long, nor with its membership deleted; nor can `delete_my_account` called at the counter (a trigger on `auth.users`): `servicio.is_device` answers since here, and the two cleaning functions ask it. Held by `supabase/tests/0139_the_counters_computer.sql` (44 checks). |
| `0141_what_a_kitchen_buys.sql` | **What a kitchen buys, from whom, and what it paid** (card `wera-mx/pendientes#185`; off, with a switch of Wera's own, `compras`, that no kitchen chooses: it is part of *Insumos*). TWO NEW TABLES in `servicio`, granted to nobody: `supply_purchase` and `supply_purchase_line`, cancelled and never edited nor deleted. FOUR NEW FUNCTIONS: `kitchen_purchases`, `save_purchase`, `cancel_purchase`, `save_supplier`. ⚠️ **The amounts are told to whoever may see the numbers** (the owner, and her manager if she lets her) and, that day, to who wrote them; for anybody else the keys are not in the answer. ⚠️ A supplier is Tienda's `provider` BY ITS NAME ALONE: no phone is read nor written, and a name with one in it is refused. ⚠️ The tax is what the ticket says, if she copies it; nothing works it out. What is bought says *entró* of its supply (`0131`), and taken back says *salió* at that same moment, so a count made since stands. `kitchen_supplies` is `0137`'s, saying too whether purchases are offered (`buys`). Not Tienda's `purchase`, whose prices every manager reads. `0138` to `0140` are another lane's. `supabase/tests/0141_…` ⚠️ A mark may say what it was written for (`supply_mark.because_of`): a *hay* of a purchase taken back says nothing, and what comes in when there is less than nothing is all there (`supply_now` works it out, writing nothing). `supply_marks` answers for a supply never counted, which it refused (22004). |
| `0142_what_a_kitchen_throws_away.sql` | **What a kitchen throws away, and why** (card `wera-mx/pendientes#185`; no switch of its own: it is part of *Insumos*, which is off). ONE NEW TABLE in `servicio`, granted to nobody: `waste` (a supply, or a dish already made; how much; one of four reasons), cancelled and never edited nor deleted. THREE NEW FUNCTIONS: `kitchen_waste`, `save_waste`, `cancel_waste`. It says *salió* of the supply, or of each supply the dish takes by its recipe of now (`0131`, `0137`), and taken back says *entró* at that same moment. ⚠️ An order cancelled once it was made is not written here: `0137` takes it off by itself. ⚠️ Whoever runs the kitchen reads it all; anybody else, her own of that day. No money in it. `supabase/tests/0142_…` |
| `0143_what_a_dish_costs_and_leaves.sql` | **What a dish costs, and what it leaves** (card `wera-mx/pendientes#185`; off with `compras`). ⚠️ It writes nothing and stores nothing. TWO NEW FUNCTIONS, for the numbers' readers alone: `supply_prices` (the last purchase of each supply that says how much and for how much) and `kitchen_margin` (between two days: each dish, for how much it was sold and what it cost, by the recipe there was and the price of that day; what was made and cancelled, and what was thrown away). ⚠️ With something unpriced a dish has no cost and the answer says what is missing; what a recipe only names is always said. Two helpers granted to nobody. `supabase/tests/0143_what_a_dish_costs_and_leaves.sql`, 14 checks. |
| `0144_the_places_of_a_kitchen.sql` | **The places of a kitchen: opening and closing one, and who works at which** (`E8-1`, first of four). ⚠️ BORN OFF, switch `sucursales`. FOUR TABLES in `servicio`, granted to nobody (`place_closed`, `place_lead`, `person_place`, `place_left`); TWO NEW FUNCTIONS, `kitchen_places` and `save_place`; `save_person` takes `places`. A place is a `public.location`. ⚠️⚠️ **The rule shared with Wera Tienda is not touched**: a manager of some places alone is STAFF of those for `my_locations()` and every policy, and `place_lead` gives her back what a manager does there, so what forgets to ask gives her less and never more; what is every place's is a power of its own, `de_todas`. Closing is a mark and not `is_active`: its sales stay in the numbers and one made there with no signal is written; it publishes nothing (`TD045`). What an account did at a place before she was moved is written for seven days (a sale made before she left, and its charge, whenever they arrive) (`places_to_write`), whoever moves her, an invitation too: a trigger on `member_location` and on her role says it. Twenty-nine functions are re-made from what is there, one change in each, counted. `supabase/tests/0144_…` asks EVERY read of the catalogue, before and after a second place |
| `0145_the_menu_of_each_place.sql` | **The menu of each place: its own price, and what it ran out of** (`E8-2`, on `0144`). ⚠️ BORN OFF, switch `sucursales`. ONE TABLE, `servicio.place_menu`, granted to nobody. ONE NEW FUNCTION, `save_place_prices` (owner or manager); `set_dish_out` is dropped and made again with `p_location_id` defaulted. ⚠️ THE LAST TAP WINS, the menu's and a place's alike, so a build that says it of the whole menu is still obeyed. ⚠️ `dishes_of` (the neighbour's) keeps the menu's own price and says out only what is out at every open place. `dishes_answer`, `dishes_of` and `order_add_lines` are said again as the database holds them. Its suite is `tests/0145_the_menu_of_each_place.sql`. |
| `0146_the_numbers_of_each_place.sql` | **The numbers of each place, or of all of them** (`E8-3`, on `0144`). ⚠️ BORN OFF, switch `sucursales`. NO TABLE. ONE NEW FUNCTION, `servicio.places_read`, granted to nobody. EIGHT READS TAKE `p_location_id`, defaulted: `kitchen_sales`, `kitchen_sales_detail`, `kitchen_margin`, `app_fees`, `kitchen_history`, `done_against_post`, `kitchen_purchases` and `kitchen_waste`, each dropped and made again from the text the database holds, whatever migration wrote it last. With no place each answers as it did, `kitchen_sales` saying `places` too and `app_fees` `changes`. ⚠️ A manager of one place now reads its profit and what was done there against somebody's post, which `0144` had closed until they were cut by place; what a supply costs and what an app keeps stay closed to her. Its suite is `tests/0146_the_numbers_of_each_place.sql`. `my_tills` says the cash in no till by place too (`outside_by_place`). |
| `0147_two_tills_that_were_one_drawer.sql` | **Two tills that were one drawer, read as one** (card `wera-mx/pendientes#211`; no switch of its own: it needs `caja`, which is off). ONE NEW TABLE in `servicio`, granted to nobody: `till_join` (the one that stays, the one read inside it, what the drawer started with; taken back, never edited nor deleted). TWO NEW FUNCTIONS for whoever may see what there should be: `join_tills` (with `preview`, what it would leave and nothing written) and `split_tills` (until somebody counts, and not of a till closed over seven days ago). ⚠️ **No till is written over**: charges, movements and counts keep the till they were sent to, so taking it back leaves every figure as it was, and what a phone sends late is still counted. Said again over all the tills read as one: `till_cash`, `till_answer`, `till_sheet`, `payments_of`, `move_till`, `count_till`, `my_tills`, `open_till`, `kitchen_sales`. *Quién hizo qué* says who joined them and what the float came down by. |
| `0148_what_the_apartados_take.sql` | **What is set aside takes supplies off too** (card `wera-mx/pendientes#208`; no switch of its own: it is there with `insumos`, which is off). ONE NEW TABLE in `servicio`, granted to nobody: `offer_dish` (which dish of her menu, and which size, a line of an offer is; ids and not references, because the menu changes and what was sold does not). ONE NEW COLUMN: `offer_choice.sold_option`, the menu's option as it was offered. ONE NEW FUNCTION, for any member: `offer_dishes`, of the last 31 days, for *Repetir*. ⚠️ **`publish_listing` keeps its signature**: each line may carry `dish_id` and `size_id`, and one that is not of her menu is left out, never refused. `kitchen_margin` (`0143`) counts what was handed over, by its dish and on its day. Said again: `supplies_used`, which counts what is set aside, or was handed over, from the moment it was reserved; what was cancelled or not collected in time comes back. A neighbour reads none of it, and reserves as before. |
| `0149_each_post_does_its_own.sql` | **Who publishes, and who keeps the supplies** (`E3-6`, on `0121`; off with `equipo`). ONE TABLE, `servicio.shown_change`, granted to nobody. Two powers more in `servicio.post_powers`: `publicar`, of the new post `ofertas`, and `insumos`, of `cocina` and `compras`. ⚠️ Posts add up, so the owner lets who cooks publish by giving her `ofertas` too; with no posts everything is as it was. `publish_listing`, `publish_listing_choosing`, `withdraw_listing` and `set_listing_quantity` are dropped and made again with `p_turn` defaulted: a shared device with nobody entered does not publish. `mark_supply` and `save_waste` ask too. ⚠️ What was already kept is answered before the post is asked. ⚠️ `save_dishes` and `set_kitchen_menu` take `p_turn` too, and ask the power `menu` of whoever entered with her PIN, on the owner's own device as well. **Who published, took an offer down or changed the menu is written down** (with its first dishes) and `kitchen_history` says it: `publico`, `bajo_oferta`, `menu`, this last with no place. ⚠️ Only while `equipo` is on; how many are left is asked and not written. `supabase/tests/0149_each_post_does_its_own.sql`, 20 checks. |
| `0151_who_reads_the_orders.sql` | **Who reads the orders** (card `wera-mx/pendientes#232`, on `0121` and `0149`; off with `equipo`). `servicio.must_read_orders`, granted to nobody: `TD040` unless the person takes orders, charges them (one to be delivered too) or moves them along. `kitchen_orders`, `kitchen_orders_owed`, `kitchen_day`, `kitchen_tables` and `kitchen_sitting` ask it, dropped and made again with `p_turn` defaulted. ⚠️ Refused, never an empty list, which would say nothing was sold. `kitchen_tickets` says no price and stays any member's. A device with nobody entered, and who has no posts, read them as before. |
| `0152_what_it_costs_to_deliver.sql` | **What it costs to deliver** (card `wera-mx/pendientes#212`; off, with its own switch `domicilio`, and it needs `pedidos`). `servicio.delivery_setting` and `delivery_area`: how each PLACE charges — free, one amount, by neighbourhood, by step of distance or to be quoted —, its least order (told, never enforced) and from how much it is free. `servicio.order_delivery` is what an order was charged, a row each time it is said, the latest counting. ⚠️ **The fee is part of `order_total` and never of the dishes** (`servicio.order_dishes`): no promotion or discount touches it. ⚠️ `null` is to be quoted, `0` is free. ⚠️ An order keeps its fee whatever she changes later. ⚠️ **No address and no point on a map.** `servicio.delivery_fee` counts it with nobody outside asked. Re-makes `order_answer` with `delivery`, `kitchen_orders_owed`, `take_order` and `kitchen_sales_detail`, which says apart what was asked for delivering. `kitchen_delivery`, `save_delivery`, `set_order_delivery` |
| `0153_what_each_app_is_used_for.sql` | **What Wera (vecinos) and Wera Cocina are used for, each on its own Discord channel** (the owner's request of 2026-12-27). ⚠️ SENDS NOTHING until the Vault holds `discord_uso_vecinos_webhook` or `discord_uso_cocina_webhook` (`docs/runbooks/set-discord-webhook.sh vecinos`, `cocina`). ONE TABLE, `servicio.fuera_de_uso` (whoever asked not to be counted; the owner writes it with `servicio.no_contar_uso`), and EIGHT NEW FUNCTIONS in `servicio`, granted to nobody, seven triggers, and a nightly job, `resumenes-de-uso` (21:00 in Mexico City). `aviso_tienda_nueva` is made again: a new kitchen is told on Wera Cocina's channel, and on the general one while there is none. A message names nobody (`0070`). ⚠️ It needs nothing after `0112`, so the hosted project may take it before `0113`–`0152`; after that, `supabase db push` asks for `--include-all` to apply those. Rehearsed in that order on 2026-12-28 |
| `0154_a_delivery_charge_lowered_is_told.sql` | **A delivery charge lowered is told** (on `0125` and `0152`; off with `domicilio`). `servicio.history_of` said again, no table and no signature: `envio`, a delivery said again for less than it was or taken off, with what it came down by and who said it; and `cancelado` counts the delivery. One left to be quoted again counts as nothing. ⚠️ **It asks nobody's permission**: who may lower it is as in `0152`. |
| `0155_your_order_is_ready.sql` | **«Tu pedido está listo»** (card `wera-mx/pendientes#145`, on `0092` and `0094`). ⚠️ **Born off with ONE switch**, its kind's `is_on` in `servicio.notification_kind` (`listo`): off, no kitchen marks one, no app draws it and nothing is sent. `servicio.apartado_ready` keeps when an apartado was marked ready and who marked it, nothing of the neighbour. New: `mark_reservation_ready` (any member at its place; taken back within a minute) and `reservations_ready`. ⚠️ **One message for each apartado, a minute after the mark**, through `0094`'s gate, on the channel of her reminders; it names the kitchen, the dish and until when, and nobody. `my_reservations` says `ready_at` once the minute passed; `signatures` and `notice_still_true` said again. ⚠️ **What is stored is new: the privacy notice says it before it is turned on.** |
| `0156_ready_as_the_ticket_says_it.sql` | **`0155` as its first walk left it** (card `wera-mx/pendientes#145`). `mark_reservation_ready` writes the hour as the ticket does (*hasta las 9:53*, not *09:53*; ⚠️ this message alone, the others keep `push_when`'s), and `my_reservations` says no `ready_at` while the notice is off, so a ticket marked before stops saying it too. Nothing is stored, granted or removed. |
| `0157_one_kitchen_at_a_time.sql` | **A tool offered to one kitchen while it is off for everybody**, so it is tried in one first. ⚠️ **Born empty: with no row every function answers as before.** ONE TABLE, `servicio.feature_kitchen` (a kitchen, a tool's name), granted to nobody: `insert into servicio.feature_kitchen (workspace_id, name) values ('<kitchen>', 'pedidos')` offers it there, deleting the row takes it back and loses nothing, and she still turns it on herself. ⚠️ **`servicio.offered(name, kitchen)` is the one answer**: the 60 functions that asked `servicio.feature_switch` or `ready_offered()` ask it, as the database held each, and a new one does too (check 1.3 of its suite goes red otherwise). `listo` (`0155`) is offered the same way and its message leaves. ⚠️ A neighbour of that kitchen sees what it shows her. Still for everybody alone: `tarjeta`, `promociones`, `kitchen_cancel`, `proximamente`. |
| `0158_where_each_offer_is.sql` | **Where each offer is picked up** (card `wera-mx/pendientes#249`, on `0144` and `0145`). `on_offer_now` sends, beside an offer of a kitchen's other place, `place`: its id, address, directions and point, in the kitchen's own shape. ⚠️ **`null` when it is the kitchen's own**, so with one place the answer is the one before, and an app that does not know the name ignores it. The kitchen's own address is that of its first place STILL OPEN. `servicio.choice_out` asks the mark of the place that hands the offer over (`out_at`), so a guisado out there cannot be chosen, and one out elsewhere can. ⚠️ A neighbour is told nowhere at which places there still is some. No table, no grant. |
| `0041_waste_reason_line.sql` | `waste_reason_line` — **ONE NEW VIEW and one grant, and it is the FIRST `security definer` view in this schema.** No table, no column, no function, no trigger, no policy, no seed, and ⚠️ **no change to `waste_line_select`, which is the point rather than an omission.** **Build step 6's task `6a-ii-a`**, and the FIRST migration of step 6. ⚠️⚠️ **IT EXISTS BECAUSE `0003` AND `0011` BOTH ASKED FOR IT BY NAME AND `docs/PLAN.md` CARRIED NEITHER REQUEST** — `0003:589`, *"the reason-and-quantity view for Desperdicio ships with that screen"*, written in the same paragraph that created the asymmetry it works around; and `0011:68`, *"a reason breakdown is a second view over `waste_line` alone, with no denominator — it belongs with the Desperdicio screen (step 6)… **Nothing in the schema is missing for it**"*. ⚠️ **That last clause is the one thing in either comment that was false**, and no check reads a migration's prose, so the plan claimed step 6 shipped its first migration two rows later. ⚠️⚠️ **WHY IT CANNOT BE `security_invoker`, MEASURED UNDER `set role authenticated` ON 2026-09-27 RATHER THAN ARGUED**: `waste_line_select` carries `has_role(…, 'manager')` where `waste_select` does not — the only asymmetric pair in this schema, kept by name in `0040` — and an invoker view is fenced by EVERY table it joins, so one over `waste_line` answers a cashier **0 rows** where this view answers **1**. A second workspace's owner still answers **0**, which is what makes the first two safe to act on: a definer view bypasses RLS on everything it reads, so **the `where` clause IS the policy** and the tenancy wall is restated by hand. ⚠️ **It is not a new trust level** — the view is owned by `postgres` exactly as every `security definer` RPC here is, and `my_access_requests()` (`0029`) already exists for this shape of problem; what is new is the SPELLING, and **ADR-035 §2.7's cost paragraph is amended in the same commit** because his ruling made its mechanism sentence false. ⚠️⚠️ **RULED BY THE OWNER, 2026-09-27, IN FIVE WORDS: *"Go with (a), and build it to my phone."*** Reading (a) of three: reason, quantity, product, document and date, and **never `unit_cost_net_per_base`**. ⚠️ **A one-way door in the commercial sense** — dropping the view is one more migration; what somebody has already read cannot be unread — and **what he accepted was named to him first**: she can infer rough costs from quantities plus the delivery prices `0040` already shows her. ⚠️⚠️ **NO MONEY COLUMN OF ANY KIND**, not even the RETAIL ones a cashier may already read off the `waste` header: the cost is the ruling, and `line_net`/`tax_amount`/`unit_price_net_per_base` are área 9's ruling of 2026-09-14 plus C8.8. **The property bought is that no projection of this view yields a cost** — asking for one is a `42703`, driven over HTTP. ⚠️ **The product's name is DENORMALISED onto the view and not a nested embed**, though the embed answers 200: a nested embed is a second read with its own fence on the one list that must not come back empty, the two-key line order needs the name to be this relation's own column, and `product_variant_select` (`0002:507`) is already the workspace half of this view's predicate, so it grants nothing new. ⚠️ **Reversals are carried and NOT filtered** — `0009`'s rule: a negated document cancels itself in a sum, and dropping them for the SCREEN is `@/api/documents`' job because *"just one line, clean"* is a rendering rule. 33 behavioural checks in `supabase/tests/0041_waste_reason_line.sql`, **eight falsifications** — ⚠️ including one whose only red was a STRUCTURAL assertion, which corrected a comment in that file claiming more than was true: removing `my_workspaces()` changes nothing behaviourally, because `my_locations()` already implies membership (`0003` says so) — **and `docs/checks/6a-ii-a-waste-list-contract.sh` (21 groups, live HTTP) plus its eleven-fixture falsifier**, which is the only instrument anywhere that can see this view work: `supabase/pgtap/01_rls_coverage.sql` joins `relkind = 'r'`, so **a view is invisible to the RLS guard by construction** |
| `0040_purchase_visible_to_every_member.sql` | **TWO `alter policy` STATEMENTS AND NOTHING ELSE** — `purchase_select` and `purchase_line_select` lose their `has_role(…, 'manager')` and keep `my_locations()`. No table, no column, no view, no function, no trigger, no grant, no seed. **Build step 5's task `5g-ii-b`**, and the SIXTH migration of step 5. ⚠️⚠️ **THIS ROW WAS MISSING FROM THIS TABLE UNTIL 2026-09-27 AND IS ADDED BY `6a-ii-a`, WHICH IS THE ONLY REASON IT IS HERE** — that session needed to read `0040` to know whether the waste fence had moved with the purchase one, found no entry, and listed the directory against the table. **Nothing in this repository checks that this table is complete**, which is the same lesson `CLAUDE.md`'s archive table carries. ⚠️⚠️ **IT IS THE FIRST MIGRATION IN THIS SCHEMA TO WIDEN A COST FENCE, AND THE FIRST RULING EVER TO REVERSE A ROW OF ADR-035 §2.7's CAPABILITY MATRIX**: *"Empleada should be able to see the both the purchase records and the prices"*, and asked which of two readings he meant — the prefill only, or the delivery documents as well — **he took the wide one.** ⚠️ **The location wall is KEPT on both policies** and §2.6 is untouched: a cashier reads the deliveries at HER store, and `my_locations()` grants managers every location by role, so nothing changes for them at all. ⚠️⚠️ **WHAT IT DID NOT OPEN, measured rather than asserted**: `stock_batch` and `stock_movement` keep their gates (cost on the SHELF), **`waste_line` keeps its (the cost of what was thrown away)**, and `product_margin_daily` states its own predicate inside the view — so margin reporting never moved. **That retained `waste_line` gate is what `0041` exists to work around two migrations later**, and this file's own words were the evidence. ⚠️ **A one-way door in the commercial sense rather than the technical one**, named to him before it was written: the policies can be re-narrowed, what somebody has already read cannot be unread. ⚠️ **It makes a test suite STRONGER**: `supabase/pgtap/05_location_isolation_reads.sql` was built on a 5/5 split and said flatly that *"there is no actor in the schema who is simultaneously manager-enough to read a purchase and location-restricted enough to be refused one"* — after this there is, and the split is 7/3. The suite re-classifies itself from `p.qual like '%has_role%'`, so it needed no edit; **its PROSE needed one, and nothing checks prose.** 24 behavioural checks in `supabase/tests/0040_purchase_visible_to_every_member.sql` |
| `0039_generic_provider_name.sql` | `onboard_workspace(text, boolean, text)` **replaced by `create or replace`, and ONE `update` OVER ROWS THAT ALREADY EXIST**: no table, no column, no view, no policy, no trigger, no grant, no signature. **Build step 5's task `5g.5`**, and the FIFTH migration of step 5. ⚠️⚠️ **IT EXISTS BECAUSE THE PLAN AND THE APPLIED SCHEMA HAD DISAGREED ABOUT ONE WORD SINCE 2026-08-26 AND NOTHING COULD SEE IT.** `docs/PLAN.md`'s F6 required a provider named **`Genérico`** in every workspace; `onboard_workspace` had seeded **`Compra directa`** since `0002`, carried through `0027` and `0034` untouched. **Neither was a bug** — what F6 really requires is that the ROW exist, because `purchase.provider_id` is `not null` and `record_purchase` raises *"a delivery has a counterparty"* without one — **what differed is a word a shopkeeper reads in `Comprando a:` on every delivery.** ⚠️ It surfaced only when `5g-i`'s contract check started reading that name **off the wire** on 2026-09-24; no typecheck, no suite and no migration test had ever looked at a string. ✅ **RULED BY THE OWNER THE SAME DAY — *"Genérico is fine, that means we don't have a Provider for that purchase so we buy it from a generic provider… a way to allow the user to make purchases from a non-recurrent provider if he wants"*** — and **he reversed the recommendation with a reason that changes what the word means**: the row is the **ABSENCE of a counterparty** made into something the ledger can point at, not a description of how the goods were bought. ⚠️⚠️ **THE `update` IS THE HALF THAT COULD ONLY GET DEARER**: a seed changed alone leaves every shop created before today pointing its deliveries at a word the header no longer says, and nothing anywhere would disagree. ⚠️ **It is scoped by `is_generic` and not by the old name** (decision 1) so a shop that had renamed its own row is brought into line too — `provider_one_generic_per_workspace_idx` makes that scope exact — and it **skips any workspace where a NAMED provider already holds the name** (decision 2), because `provider_name_unique` is `(workspace_id, normalized_name)` and would raise, **and a migration that fails on one tenant's data is a deployment that stops for everybody**; those shops are listed by a `notice` rather than guessed a second name for. ⚠️ **Idempotent and safe to re-apply** — `supabase db reset` re-runs it every session. ⚠️ **No seed file is touched by the migration**: every reference in `supabase/seeds/` is `is_generic`, never the name, so their prose moves in the same commit as documentation rather than as a fixture that would have broken. ⚠️ **It ships NO screen**, but `docs/checks/5g-i-purchase-contract.sh` assertion 3 and its falsifier's `P10` move with it — the assertion **stays** rather than retiring with the question, because it is the only thing in this repository that reads the word a shopkeeper sees, and a later `create or replace` that forgot the literal would silently seed the old name into every shop made after it |
| `0032_price_over_time.sql` | `product_purchases_daily` and `product_velocity_daily` both **replaced**, gaining **four price columns each** — `*_price_net` and `*_price_gross` (effective: the bucket's money over the bucket's quantity) and `*_price_last_net` / `*_price_last_gross` (typed: `unit_price_net_per_base` off the day's LAST line). **Build step 4.6's task 4.6c-ii**, área 9's `N3` and ADR-035 §2.9's second question. ⚠️⚠️ **NO NEW VIEW, AND THREE COPIES OF THIS PLAN SAID IT NEEDED ONE** — the `N3` row, the `4.6c` split table and this file's own planned `0032` entry, all written 2026-09-13. `product_purchases_daily` was created by `0031` on 2026-09-14, the day before this task was taken: between the two views, **every column a price needs except the price was already standing at the right grain**, so a new view would have been two supersets of two applied views. `N1`'s ruling of 2026-09-14 refused that exact shape one day earlier — *"a second view returning revenue beside the first would be two answers to one question"*. ⚠️⚠️ **AND THE FENCE FALLS OUT RIGHT WITHOUT BEING WRITTEN: A PURCHASE PRICE IS COST AND A SALE PRICE IS REVENUE ÷ QUANTITY**, which §2.7's capability table already puts at manager and at staff respectively. So the purchase price lands on the manager-gated view and the sale price on the member-level one, **each inheriting its fence, with no `has_role` written, moved or removed** — where ONE combined price view would have had `0009`'s exact shape (a gated half beside a member-level half) and `0009`'s exact need for a predicate in its body, to hide a number the same cashier already reads off `sale_line` (`0003`) and off `revenue_net ÷ qty_base_sold` (`0013`). ⚠️⚠️ **`price_list` IS NOT EMPTY AND THE PLAN SAID IT WAS** — 390 rows, 341 variants, `effective_from`/`effective_to` and a no-overlap exclusion constraint: structurally a price history, covering **every** sale bucket in the seed. §2.9's reason is the one that survives — it holds the *intended* price — and it is now **measured**: the intended price and the price the till charged **disagree in 1 050 of 2 139 buckets**. A card built on `price_list` would disagree with the receipt about half the time. ⚠️ **`nullif` is not defensive coding**: ten sale buckets in the seed net to exactly zero quantity (a sale voided inside §2.6's 15-minute window), so a client dividing for itself raises `division_by_zero` on data the pilot makes in its first week — and ten variant-MONTHS of purchases do the same at the rollup grain. ⚠️ **The typed price is picked by a THREE-DEEP total ordering** (`occurred_at`, `created_at`, `id`); without the last term *"the last price"* is whichever row the planner reached first. ⚠️ **The two prices disagree in 736 of 1 048 purchase buckets that hold exactly ONE line**, because `line_net` is already rounded to the centavo (§2.5) and `unit_price_net_per_base` is not — one is the price CHARGED, the other the price MEANT. Nothing is rounded here. ⚠️⚠️ **IT RE-CUT FOUR APPLIED CHECKS, AND THREE OF THEM WOULD HAVE STAYED GREEN WHILE THEIR CLAIMS DIED** — `0013`'s *"the view ships no rate column at all"* and `0031`'s *"still divides nothing"* and *"every MEASURE is additive"* all test a list of column NAMES (`%rate%`, `%avg%`, `%ratio%`), and not one of the eight new columns contains any of those strings. **Measured by applying `0032` and running the directory unchanged: only the column COUNT went red.** The sixth instance of this defect here and the first caught before shipping. They now assert arithmetic instead of spelling — *each view contains exactly two division operators and both divide by `nullif()` of the row's own quantity* — which keeps `0013`'s actual rule (**a denominator that is a judgement call is the caller's to pick**) and admits the one that is not. ⚠️ **A price does not roll up over PRODUCTS**: a family mixes base units (§2.5), so `sum(money)/sum(qty)` across one divides pesos by a total of kilos and pieces. Over TIME it rolls up exactly — sum the two additive columns beside it and divide once, never average the daily prices. 48 behavioural checks in `supabase/checks/0032_price_over_time.sql`, `0031`'s re-signed to 47 and `0013`'s to 49, **twelve falsifications against a green control**. ✅✅ **AND THE ONE DECISION IT TOOK ON THE OWNER'S BEHALF WAS RULED THE SAME DAY — *"leave it on the two views"*** — so a later session splitting the price into a view of its own is **undoing a ruling**, not tidying a judgement call, and `0032`'s own check that this migration created **no view** is the only thing that can hold it |
| `0025_replay_marker.sql` | `sale`/`purchase`/`waste`.`replay_of_failed_write_id` (the REPLAY MARKER), the four recorders re-signed to accept it, and `void_transaction` replaced to read it — **build step 4.5's task 4.5c-i**, and the migration that makes §2.6's replay exemption enforceable at all. ⚠️⚠️ **THE SEAM THAT PUT THIS IN ITS OWN MIGRATION IS MECHANICAL, NOT A SIZE JUDGEMENT.** `transaction_document_is_immutable()` (`0003:45`) raises on EVERY update with no column exemption, so a replayed document cannot be stamped after the fact — the marker has to be written by the INSERT, and only the recorders write one. And the recorders compute `occurred_at` in exactly two branches (`0017:168`), NEITHER of which preserves a stored one: the online branch overrides to `now()`, which is §2.6's re-dating harm exactly, and the offline branch clamps to `[now() − 72h, now()]`, which is the same harm with a 72-hour fuse firing on precisely the old dead letters nobody re-reads. ⚠️⚠️ **THE MARKER IS AN FK TO `failed_write`, NOT A BOOLEAN** — it names WHICH dead letter the document recovers, which is §2.10's audit link, and it makes the marker unforgeable: you cannot claim replay status without naming a real dead letter. No `check (marker = id)`, deliberately, so a replay under a fresh id stays open. ⚠️⚠️ **IT IS AN ARGUMENT AND NOT DERIVED, AND THAT IS A SECURITY PROPERTY**: because replay re-runs under the ORIGINAL id a matching `failed_write` row always exists, so the marker could have been read off that join — but then an ordinary client RETRY of a dead-lettered id would inherit the exemption silently, escaping both the clamp and the void window. ⚠️ **A replay requires `manager`, fenced in the BODY not on the grant**: the four functions stay granted to `authenticated` because every member may sell, but an arbitrary `occurred_at` is the clamp and the 15-minute window both. ⚠️ **`occurred_at` is REQUIRED on a replay** (`22023`) rather than defaulted, or the re-dating arrives by omission. ⚠️ **The dead letter must be OURS (`42501`, silent) AND OF THIS KIND (`22023`, loud)** — without the kind check a sale could name a purchase dead letter and §2.10 would count that delivery recovered while the stock is still missing. ⚠️ **`record_transfer` takes the argument and marks NOTHING** — §2.4 gives it no document — but it needs the timestamp half most, because `v_at` stamps `received_at` on every destination lot (`0020:310`) and that is the receiving store's FEFO TIEBREAK. ⚠️ **Four functions are DROPPED and recreated, not replaced** — a signature cannot be `create or replace`d, and an overload would leave a six-argument version standing that cannot honour a replay; the drop takes the grants, so each is re-granted. ⚠️ **`record_sale`'s body is carried from `0017`, NOT `0016`** — `0017` replaced it to add the availability check, so `0016`'s text is stale and shipping it would have silently reverted 4c-i. ⚠️ **It writes no marker**: nothing passes the argument until `0026`, which is §2.6's own position — *"until then no replayed document exists, so nothing is unenforced in practice"* |
| `0024_failed_write.sql` | `failed_write` (table, RLS, one owner-only policy, grants) and `record_failed_write(uuid, text, uuid, jsonb, text, text, uuid)` — **the dead letter and the downgrade**, the second of build step 4.5's three. ⚠️⚠️ **IT AMENDS ADR-035 §2.6 TWICE, both on the owner's instruction (2026-09-05).** **(1) THE DOWNGRADE LINK IS REVERSED**: `stock_movement.failed_write_id`, a real FK, not `failed_write.adjustment_movement_id`. Singular could not describe a downgrade — `adjust_stock_delta` takes ONE variant, a rejected sale has LINES, and one line over two lots writes two movements by itself — and only the FK makes §2.6's *"the link is not optional"* a constraint: `check ((adjustment_reason is not distinct from 'failed_write_downgrade') = (failed_write_id is not null))`. ⚠️ `is not distinct from` and NOT `=`, because a plain `=` against a NULL reason yields NULL and **a NULL check constraint passes**. ⚠️ `0004:320`'s comment now asserts the opposite and cannot be edited; the column comment says so. **(2) ONLY `sale` AND `waste` DOWNGRADE** — a rejected `purchase` leaves stock ON the shelf with a manager holding the delivery note, so an auto-upgrade would open a zero-cost lot and then DOUBLE the shelf when Comprar records it; a rejected `transfer` spans two stores with no document. Both still dead-letter in full. ⚠️⚠️ **`location_id` HAS NO FOREIGN KEY, and that is the table's whole point**: §2.6 names a row deleted between capture and flush among the permanent failures, so an FK would refuse precisely the report this table preserves. `workspace_id` keeps its FK, because §2.6's exception is about the location alone. ⚠️ **The row is NOT immutable** unlike every `0003` document — `replay_failed_write` (`0025`) must mark it replayed, and the LEDGER is still protected by `stock_movement`'s own trigger. ⚠️ **It never raises for a bad payload**: a malformed payload IS a permanent failure, so the row lands and the downgrade is best-effort per line, one subtransaction each. Idempotent on the CLIENT uuid, which is what stops a re-report moving the shelf twice — `adjust_stock_delta` has no key of its own. ⚠️ **Also drops and recreates `adjust_stock_delta` with an eighth argument** (a signature cannot be `create or replace`d); the drop is free because `0023` granted it to nobody. Granted to `authenticated` with NO role fence — the caller is the cashier whose write just failed |
| `0023_adjust_stock_delta.sql` | `adjust_stock_delta(uuid, uuid, numeric, public.adjustment_reason, text, timestamptz, boolean)` — **the RELATIVE ledger primitive**, and the FIRST of build step 4.5's three functions. ⚠️⚠️ **IT IS GRANTED TO NOBODY, and it is the only one of §2.6's ten write-surface functions that `authenticated` cannot call.** §2.7 fences stock adjustment at manager and `0022` enforces that with `TD003`, so an unfenced grant would hand every cashier the same capability with a different sign; but `record_failed_write` (`0024`) must work for the cashier whose sale was just rejected — §2.6's *one deliberate exception* — and §2.10's review checklist requires its downgrade to run THROUGH this function, so a manager fence in the body would refuse the failure path in its ordinary case. The fence therefore lives on the callers. ⚠️ **The `revoke all … from public` is load-bearing**: Postgres grants EXECUTE to PUBLIC by default, so omitting it would silently do the opposite, and no line in the file would say so — 3.1's table finding with a function in its place. ⚠️⚠️ **IT CHANGES A TABLE, for 4f's reason repeated**: `reason` is in §2.6's signature and was in no table, and it CANNOT be `stock_movement.reason` (the `movement_reason` enum, fixed at `'adjustment'` here by `stock_movement_source_agrees`) — so a new `adjustment_reason` enum and a nullable `stock_movement.adjustment_reason` column, fix-forward, with a check that it is null on any movement answering to a document. The enum ships `physical_count` and `failed_write_downgrade` and this migration writes only the second; **`adjust_stock` is NOT replaced to stamp the first**, so a null today means "a count, or a movement older than `0023`". ⚠️ **Two branches, as `0022`** — a negative delta allocates FEFO and, unlike a count down, CAN reach every shortfall branch (overdraw, blame the last lot, open one); a positive delta repays negative lots at their own cost before opening ONE zero-cost lot. A delta of zero is a NO-OP, which is the opposite of `0022`, where a count of zero is a real measurement. ⚠️ **No idempotency key, and convergence does NOT supply one here** — a relative write applied twice moves the balance twice, so the key is the caller's `failed_write` row |
| `0022_adjust_stock.sql` | `adjust_stock(uuid, uuid, numeric, text, timestamptz, boolean)` — **opening balances and physical counts, ABSOLUTE**, and the LAST of build step 4's six. ⚠️⚠️ **THE ONLY STEP-4 MIGRATION THAT TOUCHES A TABLE**: `stock_movement` gains `note text` plus a not-blank check, fix-forward, because ADR-035 §2.6 has named `note` in this signature since the ADR was written and no table carried it — `0004:332` asserts it in a comment while writing the constraint that depends on it. A document table was refused: `stock_movement_source_agrees` requires all four document ids NULL for reason `adjustment`. ⚠️ **Two branches that share almost no code.** A count DOWN allocates FEFO through `allocate_fefo()` and can never reach its shortfall branches — arithmetically, since the request is bounded by the balance — so it NEVER opens a lot. A count UP **repays every negative lot first, at that lot's own cost**, then opens ONE zero-cost lot for the remainder; without the repayment an overdrawn lot sits at -5 forever, because nothing in this system reads a lot at or below zero again, and `0004:429` names this function as how that gets RESOLVED. ⚠️ **A flat role fence, the first on this surface** — §2.7 puts stock counts behind manager, with no window and no "own" half, and it REUSES `0021`'s `TD003` rather than minting a code (4d-i's rule). The fence sits AFTER the location wall so an owner of another workspace is told "not your store", not "ask your manager". ⚠️ **No idempotency key and none needed**: an ABSOLUTE write converges, so a repeated call computes a delta of zero and writes nothing. Zero is a legal count — counting a shelf empty is the commonest correct count a shop takes — and a figure with more precision than `numeric(14,3)` is REFUSED rather than silently rounded. Granted to `authenticated` and to nobody else |
| `0021_void_transaction.sql` | `void_transaction(text, uuid, text)` — **the compensating document**, and the LAST of build step 4's six. One new document per kind with `reversal_of` set, negated lines and totals, and one compensating movement per original movement **against the same batch**. The original is never mutated. No table, no column, no policy. ⚠️⚠️ **THE ONLY STEP-4 RPC THAT READS A ROLE.** §2.7's fence: staff void their OWN document inside `void_window_minutes`, **manager and owner void anything, at any time** — the window is a ROLE BOUNDARY, NOT A DEADLINE, and `docs/PLAN.md` had that wrong until 4e-ii-a's sizing caught it. ⚠️⚠️ **The window reads `recorded_at` when `recorded_offline` and `occurred_at` otherwise — ADR-035 §2.6 WAS AMENDED for this on 2026-09-04**, because the pilot store is offline a lot and a 09:00 sale flushed at 14:00 landed already past its window. Daily totals still read `occurred_at`. ⚠️ **Idempotency keys on the ORIGINAL's id, not a client id** — `<kind>_one_reversal_idx` already makes a document reversible at most once, and there is NO client payload, so this surface has **no `TD001` case**. A re-sent void returns `already_recorded`, ahead of the fence, so a lost response is not a permission failure. ⚠️ **A reversal cannot itself be voided** — `0008` excludes reversals exactly one level deep and a chain walks past it. ⚠️ **No availability check**: voiding a sold-on delivery may drive `remaining_base` negative, which `0004:429` permits deliberately. Raises a NEW `TD003` for a refused void, taken on the owner's behalf; the location wall still raises `42501`, so the two stay distinguishable. Granted to `authenticated` and to nobody else |
| `0019_record_waste.sql` | `record_waste(uuid, uuid, jsonb, timestamptz, boolean)` — the third RPC and the one Desperdicio calls. Header, lines with reason and a cost snapshot, FEFO within the location, one negative movement per lot. No table, no column, no policy. ⚠️⚠️ **NO AVAILABILITY CHECK, AND THAT IS AN OWNER DECISION (2026-09-04), NOT AN OMISSION**: waste records unconditionally, because the loss already happened and refusing it discards the only record that the stock existed. `supabase/tests/0019` section 6 proves it with a PAIR — same variant, same quantity, enforcement ON, the SALE refused `TD002` and the write-off recorded. Both of `allocate_fefo()`'s shortfall branches are therefore reachable here, always. ⚠️ **The money is the SALE shape, GROSS-first** — `line_net` is the retail value of the loss — and the residual identity is consequently NOT `0018`'s: the net is divided out, so `net = round((net+tax)/(1+rate), 2)`. ⚠️ **`unit_cost_net_per_base` is the QUANTITY-WEIGHTED MEAN of the lots the allocator took**, which `0011` already documents and `supabase/checks/0011` already reconciles against the movements' exact per-lot costs. The default denomination is `sell_unit_code` — the direction of the document, not the table. `reason` is part of the payload hash. Granted to `authenticated` and to nobody else; ⚠️ **a cashier may WRITE a line they may not READ**, because §2.7 makes `waste_line` manager-and-above |
| `0018_record_purchase.sql` | `record_purchase(uuid, uuid, uuid, jsonb, timestamptz, boolean)` — **the function that puts stock on the shelf**, and the second of build step 4's six. Header, lines, ONE `stock_batch` per line, and the positive movement that is the lot's receipt — in one transaction, because `0015` refuses a lot whose receipts do not fill it. No table, no column, no policy. ⚠️ **`4d` WAS RE-SIZED `L` AND SPLIT BY FUNCTION on 2026-09-04**: `record_waste` is `0019` and everything after it moved up one, so 4e is `0020`, 4f is `0021` and the failure path is `0022`. ⚠️ **The tax split is NET-first with tax the residual** — the mirror of `0016`, because a supplier invoice is quoted net where a shelf price is agreed gross (owner, 2026-08-26). ⚠️ **The default denomination is `purchase_unit_code`, NOT `sell_unit_code`** — the one structural error here that applies clean, prices correctly and books a tenth of the stock; falsification F3b turns six checks red. ⚠️ **Expiry follows ADR-017's three tiers** (manual, else the family lifespan, else null) and tier 2 resolves **in the store's local day**, not UTC — the seed hardcodes UTC and is a fixture, not a rule. ⚠️ **No availability check**: `0017`'s constrains taking stock OUT, and a delivery adds. It reuses `0016`'s `TD001` rather than inventing a second sqlstate, and compares the **provider** as well as the hash, because the same basket filed against the wrong supplier corrupts the cost memory `0008` derives. Granted to `authenticated` and to nobody else |
| `0017_record_sale_availability_check.sql` | `create or replace record_sale` — §2.6's **availability check, built and dormant**. No table, no column, no policy, no grant change; `create or replace` preserves `0016`'s ACL and the signature is unchanged. ⚠️ **IT CHANGES NOTHING FOR ANY CALLER TODAY, AND THAT IS THE DESIGN** — §2.6: *"v1 ships with no toggle and open mode always on."* Enforcement resolves per line as `coalesce(product_variant.enforce_stock, workspace_setting.enforce_stock_default, false)`, and both ship open (`0001`, `0002`), so an oversale still records and still shows as a negative `batch_balance`. ⚠️ **It introduces SQLSTATE `TD002`** for *not enough stock* — a client contract, cheap to change only until a till branches on it, and deliberately not `22023` (which every bad *payload* raises; here the payload is fine and the shelf is empty). §2.6's offline paragraph **skips** the check, so an overdraw stays reachable through `recorded_offline`. ⚠️ **The lock is `allocate_fefo()`'s own predicate and order, verbatim** — the same rows one statement earlier — so no new lock ordering is introduced; that the REFUSAL rides on that lock is not provable from one connection and is plan task **4c-ii** in `supabase/vitest/` (falsification F6: deleting `for update` turns NOTHING red in `supabase/tests/0017`) |
| `0016_record_sale.sql` | `record_sale(uuid, uuid, jsonb, timestamptz, boolean)` — **the first RPC a till will call**, and the first of build step 4's six. Header, lines, FEFO within the location, one movement per lot, the tax split gross-first with tax as the residual, the balance update, ONE transaction. No table, no column, no policy. ⚠️ **`security definer`, so RLS IS NOT RUNNING** — the location check in its own body is the whole of the store wall on writes, and nothing in the schema catches its absence (falsification F1 deleted it and every suite steps 1–3 shipped stayed green, including `05`, which asserts the same wall on READS). ⚠️ **It introduces SQLSTATE `TD001`** for §2.6's *same id, different lines*, which is a client contract and is cheap to change only until a client branches on it. ⚠️ **The signature carries a fifth argument §2.6's table did not name**, `recorded_offline`; the ADR was amended rather than the code. Granted to `authenticated` and to nobody else; `0003` revoked every table privilege on `sale`, which is what makes *clients never insert* a fact rather than a convention |

**`0010` is a fix-forward, and it takes the next free number rather than `0006`.**
Both defects were found by the seed, three tasks after the migrations carrying
them, and neither was patched where it was found — the seed must not work around
the objects it exists to exercise, and `0005` and `0008` are applied and therefore
closed. `0009` was reserved too, and is now the margin view; renumbering planned work
to make a correction look tidy would be the more confusing choice.

### ⚠️ `0006` AND `0007` ARE PERMANENT HOLES — the reservation was retired 2026-09-03

**Settled by the owner, on the session that split build step 4.** `0006` was held for
the RPCs and `0007` for the failure path. Neither was ever written, **both numbers are
now skipped for good**, and step 4 takes `0015`–`0022` with the failure path at
`0023`–`0025` (split three ways 2026-09-05; the split moved no other number,
because nothing was downstream of step 4.5 — ⚠️ true then, false since step 4.6 was created on 2026-09-07). ⚠️⚠️ **The upper bound has moved TWICE, both on 2026-09-04**: 4d and then 4e
were each re-sized `L` and split by FUNCTION rather than by test breadth, and each cost
one migration number and pushed everything after it up one — see the list below and
*Settled in sizing 4d* / *Settled in sizing 4e* in the plan. ⚠️ **4e reserves no third
number**: an overflow of `void_transaction` takes the test-breadth seam and ships no
migration. `docs/PLAN.md`, *Step 4 — the write surface (§2.6)*, carries the split.

Two reasons, and the first is the one that mattered:

1. ⚠️ **It deletes a trap this file used to merely document.** A migration numbered
   `0006` applies BEFORE `0010` on a fresh reset, when only the **five-argument**
   `allocate_fefo` exists. plpgsql does not resolve the functions a body calls until
   the body runs, so a `record_sale` written against either signature applies clean —
   and the wrong one fails **at the first till**, with no compiler to say so. Every
   number above `0014` sees only the six-argument version, because that is the only
   one that exists by then.
2. **Append-only forces the split, and the split wants contiguous numbers.** A
   migration is closed once CI has applied it and merging is automated, so seven
   functions merging in six PRs cannot share one file. The pieces at `0015`+ sit
   together in the order a reviewer reads them; one piece at `0006` and five at
   `0015`+ do not. ⚠️ **It was six pieces at `0015`–`0020` when this was written on
   2026-09-03; the 4d re-split made it seven at `0015`–`0021` and the 4e re-split made
   it eight at `0015`–`0022`.** The argument is
   unchanged — it is the argument that produced the re-split.

⚠️ **`0006` IS WRITTEN ALL OVER THIS REPOSITORY AND IT WILL NEVER EXIST.** Eight
applied migrations and eight suites say things like *"the wall is `0006`'s"* or
*"`record_purchase` in `0006` must do exactly what this file does"*. **They are still
correct about the obligation and wrong about the number**: read `0006` as *the RPC
migration* — now `0015`–`0022` — and `0007` as *the failure path*, now `0023`.
⚠️ **Those two ranges each moved up TWICE on 2026-09-04, with the 4d and then the 4e
re-split**, which is why this note gives the range and not a per-function number. Those
files are NOT being edited to say so. Applied migrations are append-only, and
rewriting sixteen files to renumber a forward reference would touch far more than it
clarifies. This note is the mapping.

### ⚠️ `0021` DOES NOT MENTION THE REPLAY EXEMPTION, AND IT IS NOT BEING EDITED TO

Added 2026-09-04, hours after `0021` merged, and it is the THIRD note of this class in
this file — a forward reference that a later decision moved.

`0021`'s header explains the void window's basis at length and says the
`replay_failed_write` interaction is **open**. **It is no longer open**: the owner
closed it the same day, and **a replayed write is EXEMPT from the offline basis** — its
window reads `occurred_at`, so a replayed sale never carries a fresh fifteen minutes of
staff self-service void. **ADR-035 §2.6 carries the rule and the reasoning**, and
`docs/PLAN.md`'s owed table carries the work.

⚠️ **The file is not being edited, and the precedent is the two notes below.** Applied
migrations are append-only once CI has applied them, and `0021` merged green. Rewriting a
merged file to update a comment touches more than it clarifies — the same argument the
`0006` note makes, and the one the `void_transaction`-in-`0020` note makes after it.
**This note is the correction.**

⚠️ **NOTHING IS UNENFORCED IN PRACTICE.** `0021` could not enforce the exemption even if
its header described it: **nothing in the schema marks a replayed document**, because
`replay_failed_write` re-runs the original call under the original id. **Step 4.5 owes
the MARKER as well as the check** — and no replayed document exists until it ships, so
there is no window today for the rule to be wrong about.

### ⚠️ `void_transaction` IS NOT IN `0020`, AND TWO APPLIED MIGRATIONS SAY IT IS

Added 2026-09-04, with the 4e re-split, and it is the same class of note as the `0006`
mapping above — **a forward reference that was correct when it was written and that a
later split moved.**

`0018_record_purchase.sql:271` and `0019_record_waste.sql:236` each refuse a negative
line and name the right way to undo a document:

> *"a return is a compensating document: `void_transaction` in `0020`"*

**The obligation is still correct and the number is now wrong: `void_transaction` is
`0021`** (task 4e-ii), because 4e was re-sized `L` and split by function on the same day
those two lines merged. `0020` is `record_transfer`.

⚠️ **Neither file is being edited.** Applied migrations are append-only, and the whole
argument the `0006` note makes applies unchanged: rewriting a merged file to fix a
comment touches more than it clarifies, and this note is the mapping. **It is also the
running cost of splitting a task after its neighbours have shipped** — the second time
in two days — and it is recorded here rather than absorbed silently, because the next
person to grep for `0020` will find `record_transfer` and wonder which file is lying.

**Nothing depended on the RPCs applying early.** No view in `0008`–`0014` calls one,
and the seed calls `allocate_fefo()` and `allocate_transfer()` directly rather than
through the RPCs. The cost is two holes in the sequence, which is cheaper than a
runtime failure that only a till can find.

⚠️ **`0013` raised the one finding of step 2 that looked like a SCHEMA change, and
`0014` closed it without one.** `0013`'s day spine started at the first day a store
put a product on a ticket, so a product delivered and never once sold was invisible —
71 (store, product) pairs. `0013`'s header concluded the fix was a new
per-(location, variant) "carried from" table. **That conclusion was wrong.**
ADR-035 §2.9 settled on 2026-08-14 that *"stock is already per location, which covers
'we don't carry that here' without splitting anything"*, and it was right:
`stock_batch` carries `(location_id, variant_id, received_at)` and its `origin` spans
purchase, transfer and adjustment. `0014` starts the spine at the earlier of the first
sale and the first stock receipt and the gap closes to **zero**, with no new table.
**No schema change is owed to any of §2.9's three questions.**

⚠️ **One adjacent fact is still genuinely unrecorded and is the owner's call:
delisting.** "When did we start carrying this" is answerable from the ledger, as
`0014` shows; "when did we decide to stop" is an intention, and the ledger records
events. A product stocked once and deliberately dropped keeps generating silence rows
until the store stops trading. That was equally true before `0014`, so nothing
regressed — but it is a new fact and nothing in the schema holds it.

Planned next, in order (ADR-035 §3, and `docs/PLAN.md` *Step 4*). **One migration per
task, because each merges separately and a migration is closed once CI has applied
it:**

- ~~`0015` — receipt completeness (plan task **4a**)~~ — **APPLIED 2026-09-03**, see
  the table above
- ~~`0016` — `record_sale` (plan task **4b-i**)~~ — **APPLIED 2026-09-03**, see the
  table above. ⚠️ **`4b` split into `4b-i` / `4b-ii` on the day it was sized**;
  4b-ii is evidence, not schema, and ships NO migration, so the numbering below is
  unchanged
- ~~`0017` — the availability check, built and dormant (**4c**)~~ — **APPLIED
  2026-09-03**, see the table above. ⚠️ **`4c` split into `4c-i` / `4c-ii` on the day
  it was sized**; 4c-ii is §2.10's concurrency clause in `supabase/vitest/` and ships
  NO migration, so the numbering below is unchanged
- `0018` — `record_purchase` (**4d-i**). ⚠️ **`4d` split into `4d-i` / `4d-ii` on
  2026-09-04, the day it was sized, and UNLIKE the 4b and 4c splits this one MOVED
  NUMBERS** — two whole functions in two sessions cannot share one unapplied file,
  which is the same append-only argument that forced the six-way split. Everything
  below is one higher than it was before that date
- ~~`0019` — `record_waste` (**4d-ii**)~~ — **APPLIED 2026-09-04**, see the table
  above. ✅ **The open question is CLOSED: it gets NO availability check.** The
  owner settled it 2026-09-04 — waste records unconditionally, because the loss
  already happened
- `0020` — `record_transfer` (**4e-i**). ⚠️ **`4e` split into `4e-i` / `4e-ii` on
  2026-09-04, the day it was sized, and like the 4d split it MOVED NUMBERS** — two
  whole functions, the same append-only argument. Everything below is one higher than
  it was before that date. ⚠️ **A transfer writes NO document**, so its idempotency
  hash is recomputed from the `transfer_out` movements under the
  `transfer_group_id` rather than stored on a header — a decision made in sizing, on
  the owner's behalf, so that `TD001` still reaches a caller who retries a changed
  payload under the same id
- ~~`0021` — `void_transaction`, all three document kinds (**4e-ii-a**)~~ — **APPLIED 2026-09-04**, see the table above. ⚠️ **`4e-ii` overflowed one session and took 4b-ii's seam exactly as pre-committed**: `4e-ii-b` is test breadth and ships NO migration, so this is the last number 4e takes and `0022`/`0023` never moved
- ~~`0022` — `adjust_stock`, absolute (**4f**)~~ — **APPLIED 2026-09-05**, and it is
  the last migration of build step 4. ⚠️⚠️ **IT IS THE ONLY STEP-4 MIGRATION THAT
  CHANGES A TABLE RATHER THAN ONLY ADDING A FUNCTION**: `stock_movement` gains a
  `note text` column, fix-forward, because ADR-035 §2.6 has named `note` in this
  function's signature since the ADR was written and NO TABLE IN THIS DATABASE
  CARRIED IT — `0004:332` asserts it in a comment (*"An adjustment answers to nothing
  but its own note"*) while writing the constraint that depends on it. Nothing
  noticed for eighteen migrations because until 4f nothing on the write surface had
  a note to write; the other five RPCs hang their free text off a document table, and
  an adjustment is the one operation with no document. A document table was
  considered and refused — `stock_movement_source_agrees` requires all four document
  ids to be NULL for reason `adjustment`, so a table would mean altering an applied
  constraint to admit a fifth id. ⚠️ **A count UP repays negative lots before it
  opens a new one**, at each lot's own cost, because `0004:429` names this function
  as how a negative balance gets RESOLVED and `allocate_fefo()` never reads a lot at
  or below zero again
- ~~`0023` — failure path, all of it in one migration~~ — ⚠️⚠️ **STEP 4.5 WAS SIZED
  `XL` AND SPLIT THREE WAYS ON 2026-09-05, before any of it was written.** Three
  functions plus the first new table in `public` since `0004`, where every one of
  step 4's six functions was a one-session `M`. ✅ **The split cost NO renumbering —
  the first one that did not.** ⚠️ **Nothing WAS downstream of step 4.5** — true on 2026-09-05, false since 2026-09-07, and the reasoning still explains why `0023`–`0025` sit where they do. At the time: steps 5–7 are the
  client and ship no migration, so `0023`–`0025` were handed out at the end of the
  sequence and no later task moved. ⚠️ **The overflow seam is pre-committed, as 4e
  did it**: if `0024` or `0025` overflows a session the overflow is test breadth and
  ships NO migration (`4.5b-ii` / `4.5c-ii`), so a fourth task never renumbers.
  ⚠️ **`4.5c-ii` IS NO LONGER THAT NAME** — re-sizing 4.5c made it a migration, and
  the overflow seam moved to `4.5c-i-b` / `4.5c-ii-b`
- ~~`0023` — `adjust_stock_delta` (**4.5a**)~~ — **APPLIED 2026-09-05**, see the table
  above. ⚠️ **It is here and not in `0022` because ADR-035 §3 puts it here**, though
  §2.6 counts it among the ten write-surface functions
- ~~`0024` — `failed_write` and `record_failed_write` (**4.5b**)~~ — **APPLIED
  2026-09-05**, see the table above. ⚠️⚠️ **THE OPEN DECISION WAS SETTLED BY THE
  OWNER AND IT AMENDED §2.6**: the link is `stock_movement.failed_write_id`, a real
  foreign key, and NOT the `adjustment_group_id` the sizing recommended — one column
  instead of two, and the only shape a constraint can hold up. ⚠️ **Two things the
  sizing warned about both happened**: the table had to land with RLS on and a
  policy reaching a tenancy helper (it did, owner-only), and `revoke all … from
  anon, authenticated` before the grants (F22 turns a check red without it). ⚠️ **A
  third was not anticipated**: `02` and `03` went red naming the new table, because
  a tenant table with no rows is invisible to the isolation suites — `01`'s computed
  plan covers the POLICY for free, but never the non-vacuity
- ~~`0025` — `replay_failed_write` and the replay marker, together (**4.5c**)~~ —
  ⚠️⚠️ **4.5c WAS RE-SIZED `L` AND SPLIT IN TWO ON 2026-09-05, before any of it was
  written, and the seam is FORCED rather than chosen.** Two facts read out of applied
  migrations: `transaction_document_is_immutable()` (`0003:45`) raises on EVERY
  update, so a replayed document cannot be stamped after the fact and the marker must
  be written by the INSERT; and the four recorders compute `occurred_at` in exactly
  two branches (`0017:168`), NEITHER of which preserves a stored one — the online
  branch is §2.6's re-dating harm exactly and the offline clamp is the same harm with
  a 72-hour fuse. So `replay_failed_write` could not honour its own exemption until
  the recorders could offer it. ✅ **The split cost no renumbering either** — `0026`
  is handed out at the end — but it **renamed the pre-committed overflow seam** to
  `4.5c-i-b` / `4.5c-ii-b`
- ~~`0025` — the REPLAY MARKER and the void exemption (**4.5c-i**)~~ — **APPLIED
  2026-09-05**, see the table above
- ~~`0026` — `replay_failed_write` (**4.5c-ii**)~~ — **APPLIED 2026-09-05**, see the
  table above. ⚠️⚠️ **THIS BULLET SAID `0026` WAS THE END OF THE DATABASE BUILD AND THAT
  NOTHING WAS DOWNSTREAM OF IT. THAT WAS TRUE FOR TWO DAYS.** The UI/UX grill-me of
  2026-09-07 reopened the schema and created **step 4.6**, which is five migrations — so
  this file, *the authority on numbering*, did not know about the next five numbers while
  still being where they are handed out from. **Found 2026-09-13 by the session that had to
  hand out three of them**, and it is the SEVENTH stale-copy defect recorded in this
  repository: the first outside `docs/`, and the first in a file no check had ever read.
  The guard that read this list (`4.6a-split-coverage.sh`) was retired 2026-09-29
- ~~`0027` — `workspace.code`, the `workspace_invite` re-shape and the three membership
  helpers (**4.6a-i**)~~ — **APPLIED 2026-09-13**, see the table above, and it is the
  FIRST migration of step 4.6. ⚠️⚠️ **`4.6a` WAS SIZED `L` AND SPLIT THREE WAYS ON 2026-09-13,
  before any of it was written, and — unlike the `4.5` split — THIS ONE MOVED NUMBERS**:
  all three pieces ship a migration, and three tasks that each merge on their own green run
  cannot share one unapplied file. `4.6b` and `4.6c` are each two higher than they were
  before that date. ⚠️ **It RENAMES a column** — `workspace_invite.invited_by` →
  `decided_by`, register #9's `D4`, the first rename in this schema — which breaks the
  invite fixture in `02`, `03` and `04`, so re-signing those three suites is inside the
  same task. ⚠️ **It touches no seed file**: `02`'s `F9` asserts `workspace_invite` is
  empty in the seed, on purpose
- ~~`0028` — `create_invite` and `redeem_invite` (**4.6a-ii**), the two functions
  `0002:362` assigned to `0005` and `0005` never wrote. The PUSH path ADR-035 §2.7 has
  always described and this database has never had~~ — **APPLIED 2026-09-13**, see the
  table above. ⚠️ **It ships two functions the plan's row does not name**,
  `generate_invite_token()` and `hash_invite_token(text)`, both revoked from `public` and
  granted to nobody: a reachable `hash_invite_token` is an offline oracle for confirming a
  guessed token without spending it, which is what 80 bits is defending
- ~~`0029` — `request_access`, `approve_request` and the joiner's status read
  (**4.6a-iii**), the PULL path C11.5 asked for. ⚠️ **`request_access` takes no email
  argument** — it reads the caller's own inside the definer body — because `D7`'s absorb
  of a pending invite would otherwise let anyone claim anyone's, a `manager` or `owner`
  invite included~~ — **APPLIED 2026-09-14**, see the table above, and it is the LAST
  migration of `4.6a`. ⚠️ **It takes no ROLE argument either**, which is the same argument
  one step further: with no requested role, *"the absorbed invite's role wins"* is true by
  construction. ⚠️ **It adds one column**, `requested_by`, and the reasoning is in its row —
  the split assigned the shape to `0027`, and this is the pull path's own
- ~~`0030` — `replay_failed_write` loosened to `manager` (**4.6b**), a `create or replace`,
  one notch. ⚠️ **Was `0028` before the `4.6a` split**~~ — **APPLIED 2026-09-14**, see the
  table above. ⚠️⚠️ **ONE NOTCH MEANT ONE NOTCH, AND THE CONSEQUENCE IS NAMED RATHER THAN
  FIXED: `failed_write_select` IS STILL OWNER-ONLY (`0024` decision 8), so a manager may
  now replay a dead letter she cannot SELECT.** C11.4 ruled on who may CALL the function;
  nothing has ruled on who may READ the table. ⚠️ **`docs/PLAN.md`'s `4.5c-ii` section
  predicted the other scope** — *"it is TWO changes, the fence AND `failed_write`'s SELECT
  policy, or the manager replays blind"* — written 2026-09-05, four days before C11.4, and
  it is the minority copy against this file, the `4.6b` row and the `4.6b` section. It is
  right about the CONSEQUENCE, which is why the consequence is pinned by a check
  (`0030` 2.1 and 3.3, `0026` 2.2b) and parked as an owner decision against step `5c`
- ~~`0031` — **purchases as a first-class read** (**4.6c**, through its first child `4.6c-i`),
  plus the C8.6 honesty comment on `0009`. ⚠️ **Was `0029` before the `4.6a` split.**~~
  **APPLIED 2026-09-14**, see the table above. ⚠️⚠️ **THE "FIRST DESIGN PROBLEM" THIS ENTRY
  NAMED DOES NOT EXIST, AND THAT IS THE MIGRATION'S MAIN FINDING.** The struck text said
  *"the only `tax_collected` in the schema sits in the manager-only `product_margin_daily`,
  so reaching it without widening that fence is this migration's first design problem"*.
  That is true of the VIEWS and false of the COLUMNS: `product_margin_daily.tax_collected`
  is `sum(sale_line.tax_amount)`, and `sale_line_select` (`0003`) carries **no `has_role`**
  — *"a sale line carries a price, not a cost"*. Measured under `set role authenticated`:
  the cashier reads 1 040 sale lines carrying **$4 826.96 of tax** and **0 rows** of
  `product_margin_daily`. **Gross revenue cost no policy, no `security definer` and no
  widening.** The struck sentence is kept because it is what three copies of this file
  believed, and the lesson is that a fence on a VIEW was mistaken for a fence on a COLUMN
- ~~`0032` — **price over time** (**4.6c-ii**): purchase and sale unit prices per variant, read
  from the ledger rather than from `price_list`, which holds the *intended* sale price and is
  **empty in the seed**. Daily grain; the %-change windows (current month, 1/3/6/9, YTD) are
  the client's, because baking a window into a view means a migration to change your mind~~
  **APPLIED 2026-09-14**, see the table above. ⚠️⚠️ **TWO THINGS IN THE STRUCK TEXT WERE WRONG
  AND ARE KEPT BECAUSE OF IT.** *(1)* It is implied throughout this list that each of
  `0031`–`0033` ships a view; **`0032` ships none.** `0031` created `product_purchases_daily`
  on 2026-09-14, and between it and `product_velocity_daily` every column a price needs
  except the price was already at the right grain — so the price landed on the two views that
  already owned each side of the ledger, by `create or replace`, and the manager/staff fence
  fell out of §2.7 without a predicate being written. *(2)* **`price_list` is NOT empty: 390
  rows over 341 variants, with `effective_from`/`effective_to` and a no-overlap exclusion
  constraint — structurally a price history, covering every sale bucket in the seed.** The
  daily-grain and client-side-windows half of the entry stands exactly as written. ADR-035
  §2.9's reason for reading the ledger is the one that survives — *that table holds the
  INTENDED price* — and `0032` measured it: the intended price and the price the till
  actually charged **disagree in 1 050 of 2 139 buckets**
- ~~`0033` — **the month export** (**4.6c-iii**): transactions and waste, flat, one shape and
  one fence, so the client is not unioning three tables under three different RLS rules~~
  **APPLIED 2026-09-14**, see the table above — **and with it step 4.6 has no unapplied
  numbers left as of that date.**
  ⚠️⚠️ **THE ENTRY WAS RIGHT ABOUT THE HARD PART AND DID NOT SAY WHY IT WAS HARD.** *"Three
  different RLS rules"* turned out to be **three different combinations** — `sale`,
  `sale_line` and the `waste` HEADER are member-level, `purchase`, `purchase_line` and
  `waste_line` are manager — so *"one fence"* could not be inherited and had to be written
  into the view's body, `0009`-style. **Measured rather than argued: unfenced, a cashier's
  download is 1 040 rows of one kind and $65 549.43**, headed *"all transactions and waste"*,
  with every delivery and every write-off silently absent. A staff caller now reads zero rows:
  complete, or nothing
- ~~`0034` — **a person's NAME on a membership** (**`5b.8-i`**): one column on
  `workspace_member`, one reader of `auth.users.raw_user_meta_data`, all four applied
  membership writers filling it, and the backfill~~ — **APPLIED 2026-09-18**, see the table
  above. ⚠️⚠️ **IT IS THE FIRST MIGRATION THIS FILE HANDS OUT THAT DOES NOT BELONG TO A
  DATABASE STEP.** Step 4.6 closed with `0033` on 2026-09-14 and this file said so; `0034`
  belongs to **step 5b, the client step**, because the column is what a roster screen needs
  and no earlier step knew a name existed. ✅ **That is not a sixth stale-copy defect
  repeating** — `0033`'s entry is DATED rather than called final, exactly so that a later
  number does not make it a lie, which is the shape `4.6a-split-coverage.sh` refused.
  ⚠️ **The number was taken on the day it was written, not reserved**: `5b.8-iii` ships
  `set_my_display_name` and takes whatever is free when it is taken, because this file has
  twice recorded a reserved number that was never used. ✅ **It took `0035` on 2026-09-19,
  and the number it took was indeed the next free one** — see the table above. ⚠️ `5b.8-iii`
  was sized `L` and split that morning before a line of it was written, so the migration is
  `5b.8-iii-a`'s and `5b.8-iii-b` ships NO migration at all. ⚠️ **Three of the four writers it
  replaces were `4.6a`'s**, so a session reading only step 4.6's bullets would think
  `0027`–`0029` were closed; they are append-only and untouched, and `0034` replaces the
  FUNCTIONS by `create or replace`, which is the rule working rather than an exception to it

⚠️ **Every one of them must check `location_id in (select public.my_locations())` in
its own body.** They are `security definer`, so grants and RLS do not constrain them
(see the `0003` note below), and nothing in the schema catches the check's absence.

**The analytics half of the old `0009` line is now three files, not one.** `0009`
and `0011` ship the first two of §2.9's three questions and are applied; the third
takes the next free number as it is written — **`0013`, because `0012` went to the
shop timezone** (below), because a migration is append-only once
applied and three tasks that merge separately cannot share a file. **The nightly
materialised rollups and the live partial-day union are in none of them** — they are
a latency answer, they need a scheduler this project has not chosen, and the design
gate asks whether the questions are answerable, not whether they are fast. Each view
is written at a grain that materialises as `select * from` it.

`0008` is **already applied** — it is the provider price memory view and nothing
else. It was listed here as one line with the analytics views and has been split
from them, for the reason every migration in this repo is narrow: they answer
different questions, and bundling them would have put a view Comprar depends on
behind a review three times its size. The analytics half keeps its place in the
order and becomes `0009`.

**`0008` also landed before `0006` and `0007` exist.** `docs/PLAN.md` task 1.4
depends only on `0003`, and the seed wants the prefill in place. Files apply in
name order, so a later `0006` and `0007` would have slotted in ahead of it on the next
`supabase db reset` with no ambiguity. The one real cost is that a hosted database
which had already applied `0008` would need `supabase db push --include-all` to
accept them — and no hosted database exists yet. ✅ **That cost is now zero and this
paragraph is history**: `0006` and `0007` are permanent holes as of 2026-09-03 and
nothing will ever apply ahead of `0008`.

**`0005` is new, and everything after it shifted by one** (2026-08-17). FEFO
allocation is a ledger primitive, not a detail of `record_sale`: the seed writes the
ledger three steps before the RPCs exist, and a seed that allocates differently from
`record_sale` would let step 2 — the design gate, which turns on margin-by-product —
pass on data the real system never produces. One `security definer` allocator, called
by the seed and later by the RPCs. This is the same reasoning ADR-035 §2.4 already
applies to the transfer movement shape, which it fixes in the ledger migration even
though the screen ships at step 6. The decision and its alternatives are in
[`docs/PLAN.md`](../docs/PLAN.md).

`0002` predates the shift and its comments still call the RPC migration `0005`. It
has been applied, so it is not edited — this table is the authority on numbering and
that comment is stale by one. `0001` and `0003` carry no stale reference.

**The transfer movement shape lives in `0004`, its mechanics in `0005`.** ADR-035
§2.4 fixes the shape "in migration `0004`" — that is, in the ledger migration, which
after the renumbering above is the inventory one. So `0004` defines the columns and
constraints a transfer needs (`transfer_in` / `transfer_out`, `transfer_group_id`,
`stock_batch.source_batch_id`) and `0005` supplies the paired write that fills them.
The alternative was an `ALTER` in `0005` adding columns to a table `0004` had just
defined, which reviews worse and leaves `0004` with a ledger that cannot represent
one of the four things the ledger does.

**`0004` alters `purchase_line`,** adding `unique (id, workspace_id, location_id)` so
`stock_batch.source_purchase_line_id` can carry a composite FK. `0003` is applied and
therefore closed; this is the fix-forward the numbering rule prescribes, not an edit.
Without it a batch in one tenant could name a purchase line in another.

`price_list` carries no `provider_id`. Sell prices are curated and per location;
purchase prices are *remembered* per provider-product pair and derived from
`purchase_line`, so they are a view in `0008` — shipped 2026-08-18 — and not a
table anywhere.

**The catalog carries no `provider_id` either, and that is the same decision seen
from the other side.** A product belongs to the merchant, not to a supplier: once a
variant exists it can be bought from anyone, and only the providers it has actually
been bought from have a price to offer. `provider_id` appears on `purchase`, on
`stock_batch` and on the derived view — nowhere in `product_family` or
`product_variant`. Confirmed against the schema and by the owner, 2026-08-18.

**Somebody still owes the merchant a price history**, globally and per provider,
which `provider_price_memory` does not answer — it is the last price, not a series.
It was filed under `0009` when `0009` meant "the analytics migration"; `0009` is now
the margin view, and a price history is not one of §2.9's three questions, so it has
no number yet and belongs with Números (step 7) or a task of its own. The data
is all in `purchase_line` already. When writing it, keep the reporting question and
the prefill question apart: "no fallback across providers" governs the **prefill**, not
the report, and a cross-provider comparison is the whole point of the history. Putting both
kinds in one table is what created the NULL that made the overlap constraint inert
(ADR-035 §2.3).

Files are applied in numeric order. `supabase migration new` generates timestamp
prefixes, which sort after these — that ordering is correct, so mixing the two
conventions is safe.

## Policy shapes

Two, and every business table from `0002` onward uses exactly one of them.

**Workspace-level** — catalog, providers, price lists:

```sql
alter table public.<table> enable row level security;

create policy tenant_isolation on public.<table>
  for select to authenticated
  using (workspace_id in (select public.my_workspaces()));
```

**Location-level** — anything on the ledger (`stock_batch`, `stock_movement`,
`batch_balance`, `purchase`, `sale`, `waste` and their lines):

```sql
create policy tenant_isolation on public.<table>
  for select to authenticated
  using (workspace_id in (select public.my_workspaces())
     and location_id  in (select public.my_locations()));
```

The workspace predicate in the second is redundant — `my_locations()` already implies
membership — and is kept anyway: indexed, cheap, and one uniform prefix is what makes
the shape safe to copy without thinking. Both are written `in (select fn())` rather
than as a bare call so the planner evaluates them once per query, not once per row.

There is no administrative exception and no cross-workspace read policy.

**A person who belongs to no workspace** — Itacate's buyer, ruled 2026-10-27 — is denied by
both shapes, and no third is ever written to admit her. What she reads of other businesses goes
through one `security definer` function granted to `authenticated` only; what is hers, through
functions keyed on her own `auth.uid()`, as `my_access_requests()` already is (ADR-035 §2.7, its
last block).

**One qualifier, added in `0003` and extended in `0004`.** Five tables carry cost —
`purchase`, `purchase_line`, `waste_line`, and now `stock_batch` and
`stock_movement` — and their policies append
`and public.has_role(workspace_id, 'manager')` to the location-level shape. That is
still one of the two shapes; the role predicate is a filter on top of it, never a
replacement for either tenancy predicate, and the ADR-035 §2.7 rule it implements is
that staff hold no `select` on a base table carrying cost. The staff-facing
`security_invoker` views that expose the non-cost columns ship with the screens that
need them. `waste` (the header) is deliberately *not* gated: it carries retail value,
not cost, and a cashier must be able to see that the document exists.

`batch_balance` is on the other side of that line, and the reason is worth stating
because it is what makes the gate free: **the projection carries no cost column at
all**, so "how much is on the shelf" — the one inventory question a cashier has to be
able to answer — is served entirely by the member-level table. Only the two tables
that carry `unit_cost_net_per_base` are manager-and-above.

**Transaction and ledger tables are `select`-only.** Clients never insert (ADR-035
§2.6), so `0003` and `0004` grant `select` and nothing else and write no
insert/update/delete policy. The absence is the design. Documents, batches and
movements additionally carry a `before update or delete` trigger that raises
`restrict_violation` — aimed not at `authenticated`, which has no grant anyway, but at
the `security definer` functions of `0005`–`0007`, where RLS and grants are not
running and a well-meaning `UPDATE` would look ordinary in review. `batch_balance` is
deliberately not guarded: it is the one table that is supposed to change, and
`rebuild_batch_balance()` deletes from it.

`my_workspaces()` and `my_locations()` are `security definer` so they can read
`workspace_member` without tripping that table's own policy — without it the policies
recurse.

`my_locations()` is **fail-closed by role**: managers and owners get every active
location in their workspaces; staff get only locations with an explicit
`member_location` row. Do not "simplify" this to *no rows means all locations* — that
fails in the direction where a forgotten insert shows a cashier the other store's
takings and nobody reports it.

**`price_list` is the one trap.** It has a `location_id` and still uses the
**workspace-level** shape, because `location_id is null` means "applies to every
location". Copy the location-level shape onto it and every workspace-default sell
price becomes invisible — including on the sell path. It is the only table where the
presence of a `location_id` column does not imply the location shape.

**Cost and margin: manager-only views** (settled 2026-08-14, ADR-035 §2.7). Not
column privileges. Staff hold `select` on views only and never on the base tables
carrying cost; views are `security_invoker = true` so RLS still governs rows.

`GRANT SELECT (col…)` was the other candidate and loses on one point: `supabase gen
types typescript` still emits the restricted columns, so a staff-role read of
`unit_cost_net_per_base` compiles clean and fails at runtime, in front of a customer.
With views the generated type surface genuinely differs and the build catches it.

**RLS does not run inside the RPCs.** Every write function is `security definer`, so
each one must validate its `location_id` against `my_locations()` as its first
statement (ADR-035 §2.6). That check is the wall for writes, and it is the first
thing to look for in any RPC review.

**One function is deliberately exempt.** `record_failed_write` validates *workspace*
and not location. The commonest reason a write is permanently rejected is that the
caller's location access was wrong, so a function that refused the report for the
same reason it refused the write would lose exactly the events it exists to capture.
This is the only such exception in the write surface. Reviewing it means confirming
it writes to `failed_write` and to the ledger via `adjust_stock_delta`, and to
nothing else.

**Idempotency** (ADR-035 §2.6). Headers insert with `on conflict (id) do nothing`.
Same id and same `payload_hash` returns the existing document with
`already_recorded: true` — a success. Same id with *different* lines raises and is
dead-lettered; accepting either version silently would hide a client bug or rewrite a
committed sale.

## Money

Integer centavos everywhere. No floating point in the money path, at any layer.

**Direction follows the document** (settled by the owner 2026-08-26, ADR-035 §2.5
rules 2–4). A shelf price includes IVA, so a **sale** is anchored on the gross; a
supplier invoice breaks it out, so a **purchase** is anchored on the net. The tax is
the same expression on both:

```
-- sale        the shelf price is the anchor
line_gross = round(unit_gross × qty)
line_net   = round(line_gross / (1 + rate))
line_tax   = line_gross − line_net          -- residual, never rounded on its own

-- purchase    the invoice net is the anchor
line_net   = round(unit_net × qty)
line_gross = round(line_net × (1 + rate))
line_tax   = line_gross − line_net          -- the same sentence
```

`waste` follows the **sale** shape: `waste_line.line_net` is the retail value of the
loss, and a retail value is a shelf price.

⚠️ **On a purchase the residual rule costs nothing and forbids nothing.** `line_net`
is already an exact multiple of a centavo, so `round(net × (1 + rate)) − net` and
`round(net × rate)` are the same number — for every net and every rate. The rule has
teeth exactly where the gross is authoritative and the net is reached by **division**,
which is the sell side. So the seed's 1 048 delivery lines, written net-first since
1.6a, already satisfy the settled rule and needed no change (`07` F17).

The residual is what makes `net + tax = gross` hold exactly on every line, forever.
Document total is the **sum of rounded lines**; the document is never rounded
independently. Rounding is **half-up, away from zero** — banker's rounding surprises
the person checking the arithmetic by hand, who in a shop is the person who matters.

⚠️ **"No floating point" is what MAKES the half-up rule true, and it is not hygiene**
(measured in task 3.5, asserted by `07_money_and_units.sql` F3 and F4):

```
round(2.5::numeric)   = 3     round(2.5::float8)   = 2
round(646.5::numeric) = 647   round(646.5::float8) = 646
```

`round(numeric)` is half-up away from zero; `round(double precision)` is
half-to-**even**. One cast anywhere in the money path changes what a customer is
charged by a centavo, on the tie — the case nobody checks. F5 counts float columns in
`public` and fails the build at one, so this is enforced rather than believed.

⚠️ **The half-centavo tie lives in `round(unit_gross × qty)`, never in the tax
division.** For integer-centavo gross, `gross / 1.16` cannot land on a half-centavo —
`50G = 29(2m+1)` has no solution — and at rate 0 there is no division at all. Task 3.5
proved it by exhaustion as well. Boundary cases belong on the multiplication.

⚠️ **The half-centavo tie is unreachable in EITHER tax step**, at the two rates this
schema carries — `50G = 29(2m+1)` and `8N = 25(2m+1)` both have no solution, and at
rate 0 there is no rounding at all. F9 and F18 prove both by exhaustion. So the
tie-break lives in `round(unit_price × qty)` on **both** sides of the ledger.

This logic exists twice, here and in `packages/money` (ADR-035 §2.6). The pgTAP money
suite and Vitest both read **one** file, `packages/money/cases.json`. Do not fork it
into a SQL fixture: two sets of expectations that happen to agree are how drift
starts, and each copy looks correct on its own.

✅ **`07_money_and_units.sql` READS THAT FILE as of task 3.6b** (2026-09-01). Its M,
B, D and P blocks are built with `jsonb_array_elements` from
`packages/money/cases.json` — the same bytes `packages/money/test/cases.test.ts`
reads. There is no second copy of the expectations anywhere, and an edit to one value
turns **both** suites red; that was falsified three times before the change merged.

**How the file reaches `psql`.** Client-side, always — `pg_read_file()` runs in the
*server*, and the server is a container with no view of this repository.

```bash
# from the repository root, which is what CI does and what these docs assume
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/pgtap/07_money_and_units.sql

# from anywhere else
psql "$DB_URL" -v cases_path=/path/to/cases.json -f supabase/pgtap/07_money_and_units.sql

# no client-side filesystem — e.g. no host psql, driving the container directly
docker exec -i supabase_db_<project> psql -U postgres \
  -v cases_json="$(cat packages/money/cases.json)" -f - < supabase/pgtap/07_money_and_units.sql
```

A file that cannot be read prints the three lines above and raises before a single
test is planned; a file that parses but has lost a block raises too, because an empty
case table makes every per-case assertion vacuous. ⚠️ **`packages/money/cases.json` is
therefore in `db.yml`'s `paths:` filter** — without it, a change to the case table
would not run the SQL half of the claim.

**The cases, and which of them carry a rule alone.** Eleven sell-side (`M`), six
buy-side (`B`), three documents (`D`), three packs (`P`) — twenty-three. The file
names three groups under `discriminators`, and F19–F21 assert each id still exists
*and* still has the property it is named for:

| Group | Ids | Catches |
|-------|-----|---------|
| `away_from_zero` | `M8`, `B6` | JavaScript's `Math.round` — half-up toward +∞ rather than away from zero. Both are reversals whose `unit_price × qty` lands on a half centavo, which, the tax steps being unable to tie, is the only shape that can tell the two apart |
| `float_representation` | `M10` | IEEE754. Added in 3.6b: the four boundaries inherited from 3.5 are ties a double holds *exactly*, so nothing here could fail for a float before it. `0.0139 × 250 × 100` is `347.49999999999994` |
| `residual_tax` | `M9`, `M11` | §2.5 rule 4's residual against the `round(net × rate)` it forbids. **Sell only** — on the buy side the two are provably the same number (F17). Two of them, erring in opposite directions, because a split off by a consistent sign would pass a table of same-direction cases |

⚠️ **All three groups sit in `round(unit_price × qty)`, and that is a result rather
than a convention.** Neither tax step can tie, and both failures bite only *at* a tie
— measured in 3.6b over every value from one centavo to $20 000, in both tax steps,
on both sides: zero disagreements. `B4` is a reversal that discriminates nothing, and
is kept as the case that shows why `M8` and `B6` are not interchangeable with it.

⚠️ **`M10` discriminates on the TypeScript side only.** Postgres computes the anchor
in `numeric` and answers `3.48` either way, so in this suite it is an ordinary
boundary. It is in the shared file because it is the only thing standing between
`packages/money` and a float rewrite.

## Timestamps

- `recorded_at` — server `now()`, non-nullable, never client-supplied.
- `occurred_at` — server overrides with `now()` unless `recorded_offline`; when
  offline, the client value is accepted but clamped to `[now() − 72h, now()]`.
- `replay_failed_write` is **exempt** and preserves the stored `occurred_at`.
  Without the exemption every recovered sale is re-dated to the moment of recovery.

Daily totals and the 15-minute void window read `occurred_at`. Audit reads
`recorded_at`.

## Verification status

`0001` was **applied locally** for the first time on 2026-08-16, against Postgres 17
via OrbStack, Supabase CLI 2.114.0. `supabase db reset` completed with no errors and
all six confirmations below pass.

**CI applied it green on 2026-08-17**, run
[31992129685](https://github.com/bersermi/RetailerManagementTool/actions/runs/31992129685),
and again under `0002` in
[31996346725](https://github.com/bersermi/RetailerManagementTool/actions/runs/31996346725).

*This paragraph said "CI has not yet run" until 2026-08-17. It was false from the
moment `.github/workflows/db.yml` was merged — the workflow runs on push to `main`,
so it had already gone green three times before anyone corrected the sentence. A
verification section that understates is the same defect as one that overstates:
either way the file is not the thing it claims to be. Check the Actions tab, not this
file, and then fix this file.*

```bash
brew install orbstack                    # lighter than Docker Desktop
brew install supabase/tap/supabase
supabase init && supabase start
supabase db reset                        # applies migrations from scratch
```

`supabase start -x realtime,storage-api,imgproxy,kong,mailpit,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor`
brings up only what a migration reset needs.

Confirmed 2026-08-16 (all six pass; the RLS check was run under `set role
authenticated`, since the `postgres` superuser bypasses RLS and would pass
vacuously):

- the 10 seeded units are present;
- `onboard_workspace('Tienda X')` creates exactly four rows — workspace, owner
  membership, settings, and one location named `Tienda X`;
- a second authenticated user sees zero rows from the first user's workspace;
- a staff member with no `member_location` row gets zero locations from
  `my_locations()`, and one after an assignment is inserted;
- a manager gets every location without any `member_location` row;
- `member_location` refuses a member and a location drawn from two different
  workspaces (the composite FKs should reject it).

### `0003` — transactions

Applied locally 2026-08-17, same toolchain. `supabase db reset` applies `0001`–`0003`
with no errors, and **39 behavioural checks pass**, all of them run from
`supabase/tests/0003_transactions.sql`:

```bash
supabase db reset
psql "$(supabase status -o env | grep '^DB_URL=' | cut -d'"' -f2)" \
  -v ON_ERROR_STOP=1 -f supabase/tests/0003_transactions.sql
```

The checks cover: the reversal self-FK (a void cannot cross a store or a tenant, a
document cannot reverse itself, and a document cannot be voided twice); client-id
idempotency (`on conflict (id) do nothing` inserts no second row and leaves the
committed totals alone, while a bare re-insert still raises); the composite
header↔line FKs; the sign and rate CHECKs; the append-only trigger, exercised **as
superuser**; and RLS from four callers — a staff member at one store, a staff member
at the other, a manager, and the owner of a second tenant — all under `set role
authenticated`.

**That file is part of the CI gate**, running after the reset in
`.github/workflows/db.yml`. ⚠️ **Corrected 2026-08-22 at plan task 3.1: step 3 does
NOT replace it with pgTAP.** ADR-035 §3 step 3 names the five suites pgTAP is the
home of and says nothing about the behavioural files already standing; "replaces"
was this file's reading, not the ADR's. pgTAP is added alongside, in
`supabase/pgtap/`, and this file stays.

**CI applied `0001`–`0003` from scratch and ran all 39 checks green on 2026-08-17**,
run [32002904624](https://github.com/bersermi/RetailerManagementTool/actions/runs/32002904624)
on PR [#1](https://github.com/bersermi/RetailerManagementTool/pull/1). That is the
first run in which the gate asserted **behaviour** rather than only that the DDL
parses, and it is the first schema claim in this repo that meets ADR-035 §9 in full.

The harness fails loudly: a deliberately falsified check was confirmed to exit
non-zero before the file was committed, so green is not the only colour it can be.

### `0004` — inventory

Applied locally 2026-08-17, same toolchain. `supabase db reset` applies `0001`–`0004`
with no errors, and **54 behavioural checks pass** from
`supabase/tests/0004_inventory.sql`, which joins the same CI gate. The `0003` suite
still passes unchanged at 39 — worth stating, because `0004` alters `purchase_line`.

The checks cover: the `batch_origin` provenance constraint (a purchase batch with no
purchase line, an adjustment batch carrying one, a transfer batch with no source are
all refused); one batch per purchase line; cross-tenant and cross-store rejection on
every composite FK; the movement sign rule per reason and its deliberate exemption
for a compensating movement; the source-document rule (a sale carrying a purchase
document, a sale carrying none, a transfer leg with no `transfer_group_id`, an
adjustment pretending to be a transfer); a reversal filed against a different batch;
a movement reversed twice; the append-only guard on both tables **as superuser**,
including the attempt to relocate a batch; the transfer shape carrying cost and
expiry forward while the origin batch stays put; and RLS from four callers under
`set role authenticated` — a cashier at each store, a manager, and a second tenant.

**The §2.4 invariant is asserted, not described.** `batch_balance_violations()` is
empty across a fixture that includes a reversal and a deliberate oversale;
`rebuild_batch_balance()` reproduces every projection row exactly from
`stock_movement` alone, `updated_at` excepted; and the check is shown to be capable
of failing — the projection is corrupted two ways, a wrong number and a deleted row,
both are detected, and the rebuild repairs both. Plan task 1.7 wires the same
function over seed data.

A negative `remaining_base` is asserted to be **representable**, not rejected. v1
records stock and does not enforce it (§2.6); a `>= 0` constraint would turn a
permitted oversale into a raised exception at the counter.

**CI applied `0001`–`0004` from scratch and ran both suites green on 2026-08-17**,
run [32043051234](https://github.com/bersermi/RetailerManagementTool/actions/runs/32043051234)
on PR [#2](https://github.com/bersermi/RetailerManagementTool/pull/2) — *all 39 checks
passed* for `0003` and *all 54 checks passed* for `0004`, read from the job log rather
than from the green tick, since a green tick alone would also be what a silently
skipped test step looks like.

### `0005` — allocation

Applied locally 2026-08-17, same toolchain. `supabase db reset` applies `0001`–`0005`
with no errors, and **52 behavioural checks pass** from `supabase/tests/0005_allocation.sql`
plus **9 more** from `supabase/tests/0005_allocation_concurrency.sh`. `0003`'s 39 and
`0004`'s 54 still pass unchanged. ⚠️ **That `.sh` was retired on 2026-09-02** (plan
task 3.7b): its claim is now seven Vitest tests in
`supabase/vitest/test/allocation-race.test.ts`, same fixture and same discriminator.
The paragraph above is left as it was written, because it records what was true of
the run it cites.

The 52 cover: the FEFO order on all three keys — expiry ascending, `received_at` as
the tiebreak, and `batch_id` as a deterministic third key — with nulls sorted last
and a closed lot skipped although it expires first; the candidate set never leaving
the location, proven against a larger, sooner-expiring lot at the other store that
would win every allocation if the scope leaked; all three shortfall branches; the
argument guards; and the whole transfer shape — cost and expiry carried forward,
`received_at` and `provider_id` not, one destination lot per origin lot, four paired
movements netting to zero, the origin batch still at the origin, and the destination
afterwards rotating on the carried expiry. The §2.4 invariant is empty across all of
it and `rebuild_batch_balance()` still reproduces every row.

**Two kinds of test file, from `0005` onward.** A `.sql` file is one psql session.
A `.sh` file drives several, and exists because one claim cannot be made from a
single connection: a session cannot block on its own lock, so a one-session test of
`allocate_fefo()`'s `for update of bb` asserts nothing. `.github/workflows/db.yml`
runs both kinds in one name order.

**Files beginning with `_` are harness, not suites,** and the loop skips them. There
is one: `supabase/tests/_cleanup.sql`, which runs before each suite. Suites assume a
database holding nothing but their own fixture — they share hardcoded user uuids and
assert absolute counts — and none can tidy up after itself, because the ledger is
append-only. That used to be satisfied by repeating `supabase db reset` per file, at
**20.5s** each; the cleanup does it in **0.56s** by dropping the `_`-prefixed scratch
tables and `TRUNCATE ... CASCADE`-ing everything but `unit`. TRUNCATE is what makes
it possible: it does not fire row triggers, so the append-only guards that correctly
refuse a DELETE do not stand in the way, and no row is ever deleted — tables are
emptied wholesale between suites and never during one.

**One suite carries no migration number, because no migration is behind it:**
`supabase/tests/runbook_engagement.sql` (plan task `5P-b`). It tests a FILE,
`docs/runbooks/engagement.sql` — the read the owner runs against every shop at once —
which it loads client-side the way `07` loads `cases.json`. It sorts after every
numbered suite and runs as the superuser on purpose: that is how the runbook runs.

The full reset still runs **once**, before any suite. That is the run proving the
migrations apply from scratch, and it is not traded for anything. The cleanup's table
sweep reads `pg_tables` rather than naming tables, so a table added by a later
migration is covered the day it lands, and it ends by asserting it emptied what it
claims — verified by leaving one table out of the sweep and watching it raise
`cleanup left 3 row(s) in public.workspace`, because a cleanup that quietly did half
its job would leave the next suite counting another fixture's rows and passing.

**The concurrency file is the reason to read this paragraph.** Its first draft
asserted that the second session *blocks* — and it passed with the locking clause
deleted, because the projection trigger's `on conflict (batch_id) do update` blocks
the second writer on its own. Blocking is true in both worlds. What separates them is
**what session two allocated after it waited**: with the lock it re-reads and takes
the next lot, without it it writes the stale decision it made before it blocked, and
the emptied lot goes to −100 while a full lot sits untouched. Confirmed by deleting
the clause and watching three checks go red — and note that
`batch_balance_violations()` stays *empty* in the broken build, which is exactly why
this needed a test and not an argument.

**CI applied `0001`–`0005` from scratch and ran all four suites green on 2026-08-17**,
run [32097844689](https://github.com/bersermi/RetailerManagementTool/actions/runs/32097844689) on PR [#3](https://github.com/bersermi/RetailerManagementTool/pull/3)
— *all 39*, *all 54*, *all 52* and *all 9 checks passed*, read from the job log rather
than from the green tick, since a green tick alone would also be what a silently
skipped test step looks like. It is also what a `.sh` file the loop never reached
would look like, which is new in this run and worth having checked by name.

### `0008` — provider price memory

Applied locally 2026-08-18, same toolchain. `supabase db reset` applies `0001`–`0005`
and `0008` with no errors, and **44 behavioural checks pass** from
`supabase/tests/0008_provider_price_memory.sql`, which joins the same CI gate.
`0003`'s 39, `0004`'s 54, `0005`'s 52 and the concurrency file's 9 all still pass
unchanged — 198 checks in five suites.

The 44 cover: the derivation itself (one row per pair and not one per delivery, the
later delivery winning, the denomination and the snapshotted `tax_rate` riding
along, a back-dated document recorded later *not* winning); provider scope, which is
the point of the table it replaces — a second provider's price is its own row, and a
variant bought only from one provider gives the other **nothing**, because there is
no fallback across providers (§2.3); location scope, where a delivery at the other
store *does* count, since the memory is workspace-wide; both exclusions; the four
sort keys; tenant isolation; and access from four callers under `set role
authenticated`.

**Both exclusions are separately load-bearing, and this had to be forced.** A void
writes a second document and never touches the first, so a naive "last purchase
line" is wrong twice: the reversal is itself the most recent row, and once that is
filtered the *voided* document becomes the most recent row again and prefills
forever. The first draft of this suite could not tell those apart. Deleting
`p.reversal_of is null` from the view left **all 41 checks green**, because every
reversal in the fixture carried a negative line and the `qty_base > 0` filter was
quietly doing that exclusion's work. The fixture now contains a voided *return* — a
reversal whose compensating line is **positive**, which 0003 permits and which is
the one shape where the predicate is the only thing standing between the shop and a
cancelled price. Same story for `recorded_at`: the key could be deleted with the
suite still green until a pair of same-instant deliveries was added, and the
document-id key was passing on a coin toss until the tie pair's line ids were pinned
to rank the *opposite* way to its document ids.

Every clause of the view has since been deleted or inverted in turn and watched go
red, which is the only evidence that any of them is doing something:

| Falsification | Checks that fail |
|---|---|
| `p.reversal_of is null` removed | 3 |
| `not exists (… r.reversal_of = p.id)` removed | 9 |
| `pl.qty_base > 0` neutered to `<> 0` | 2 |
| `p.occurred_at desc` → `asc` | 5 |
| `p.recorded_at desc` removed | 1 |
| `p.id desc` removed | 1 |
| `pl.id desc` → `asc` | 1 |
| `security_invoker = true` → `false` | 6 |

The last row is worth reading twice. With the view switched to definer rights a
**staff member sees every cost row in the workspace and a second tenant sees the
first tenant's prices** — the exact commercial exposure §2.7 exists to prevent, from
a one-word change, caught here by checks 34 and 39.

**The two-index plan is confirmed against a real `explain`,** which is what
`docs/PLAN.md` task 1.4 asked for and what `0003` deferred to it. ADR-035 §2.3 asks
for one index, `(workspace_id, provider_id, variant_id, occurred_at desc)`; it is not
creatable, because `provider_id` and `occurred_at` are on the header and `variant_id`
is on the line. `0003` shipped `purchase_by_provider_idx` and
`purchase_line_by_variant_idx` instead. On a 1 000-document, 4 000-line fixture the
planner uses **both**, plus `purchase_one_reversal_idx` for the voided-document
exclusion, with **no sequential scan** — 17 buffers, 0.17 ms. Checks 40–43 assert
that from the plan JSON, in CI, so a later migration that drops an index fails here
rather than in Comprar. Measured again by hand at 12 000 documents and 60 000 lines:
same three indexes, 180 buffers, 1.2 ms.

One thing the plan does **not** show, recorded because it is the honest limit of the
claim: a lookup qualified by provider *without* a variant — "prefill every line of
this delivery at once" — cannot use `purchase_line_by_variant_idx`, and the planner
chose a sequential scan of `purchase_line` for it (18 ms at 60 000 lines, against
3 ms for the nested loop over `purchase_line_by_header_idx` it declined). That is a
cost estimate on a single-tenant fixture where `workspace_id` selects every row, so
it is not evidence of a production problem; it is a shape to re-measure when Comprar
exists and there is more than one tenant in the table. No index was added for it
here, deliberately — speculative indexes on a guess are how the last model got its
`ProviderProductPrice`.

**`0010` and the five suites it moves are verified on 2026-08-19** — see the `0010`
row in the migrations table and the seed sections below. Locally: `supabase db reset`
green, three consecutive resets byte-identical *including* the price prefills, and
**39 / 54 / 55 / 9 / 46** checks passing. Four falsifications, each caught by the check
written for it.

**CI applied `0001`–`0005` and `0008` from scratch and ran all five suites green on
2026-08-18**, run
[32191899904](https://github.com/bersermi/RetailerManagementTool/actions/runs/32191899904)
on PR [#7](https://github.com/bersermi/RetailerManagementTool/pull/7) — *all 39*,
*all 54*, *all 52*, *all 9* and *all 44 checks passed*, read from the job log rather
than from the green tick, since a green tick alone would also be what a silently
skipped test step looks like.

### `0009` — product margin, and the design gate (plan task 2.1)

Applied locally 2026-08-20, same toolchain. `supabase db reset` applies `0001`–`0005`,
`0008`, `0009` and `0010` with no errors, and **34 checks pass** from
`supabase/checks/0009_product_margin.sql` — a *checks* file and not a *tests* file,
because it must read the seed and `_cleanup.sql` would have truncated it (see
`supabase/checks/` below). `0003`'s 39, `0004`'s 54, `0005`'s 55, the concurrency
file's 9 and `0008`'s 46 all still pass unchanged.

**The gate's answer: two aggregates over one grain, joined once.** Revenue from
`sale_line`; cost from `stock_movement where reason = 'sale'`; a full outer join on
`(workspace, location, variant, day)`. ADR-035 §3 step 2 said that if margin by
product needed a five-way join and a CTE to survive reversals, unit conversion and a
location rollup, the schema was wrong. It needs neither, and the reason in each case
was decided by an earlier migration rather than by this one:

- **reversals** cancel themselves, because a void is a negated document (`0003`) and
  margin is a sum. This is the exact opposite of `0008`, which had to exclude both
  sides — because "the last price paid" *picks a row*, and a picked row cannot cancel;
- **unit conversion** never appears, because §2.5 normalised every quantity to the
  base unit and every price to per-base-unit at write time. A product bought by the
  kilo and sold by the gram is grams on both sides of the join;
- **the location rollup** is a `group by` the caller drops. Consolidated and per
  store are the same query, and they agree exactly — asserted, not assumed.

**What the check would not have caught, and now does.** Excluding voided documents
*and the documents they void* — the `0008` reflex, applied where it does not belong —
left all 32 of the first draft's checks green. It has to: a void and its original
cancel, so dropping both and keeping both give the same revenue, the same per-product
total and the same per-store total. They differ only in **which day** the
cancellation lands on, and every void in the seed happens minutes after its original
on the same day. Two checks were added that count rather than sum — every
`sale_line` and every sale movement must appear in exactly one bucket — and they
catch it (2 239 lines against 2 263). A void **cancels** its original; it does not
**erase** it.

Falsified, and each row is a `create or replace` of the shipped view watched go red:

| Falsification | Checks that fail |
|---|---|
| COGS sign inverted (`qty × cost`, not `-qty × cost`) | 6, incl. *"178.3% margin"* |
| Voided documents and their voids excluded from revenue | 1 — the line count |
| The `has_role` gate deleted from the view body | 1 — *a cashier reads ZERO rows* |
| The day taken from `stock_movement` instead of from `sale` | **0 — see below** |
| `full outer join` weakened to `join` | **0 — see below** |

**⚠️ THE LAST TWO ROWS ARE THE HONEST PART.** Neither is caught, and neither is
caught for a reason worth writing down rather than fixing with a cleverer check:

- every sale movement in the seed carries **exactly** its document's `occurred_at`,
  so the two ways of dating a bucket agree on every row. Taking the day from the
  document is still the right choice — it is what *guarantees* a sale's revenue and
  its cost land in one bucket instead of leaving that to a convention every future
  writer has to honour — but the seed cannot prove it, and no check here pretends to;
- every bucket in the seed has both a revenue side and a cost side, so the outer join
  never fires. It is there for the two failures that must never be silent: revenue
  with no cost (which reads as 100% margin) and cost with no revenue (stock that left
  the shelf against a ticket that never charged for it). `cost_attributed` exists so
  the first of those cannot hide in a rollup.

**A cashier reads zero rows, and this is the one view that says so in its own body.**
`0008` deliberately does *not* restate §2.7's predicate, and is right not to: both
tables it reads are manager-gated, so inheritance fails closed. This view reads a
**mix** — `sale` and `sale_line` are member-level, `stock_movement` is
manager-and-above — so `security_invoker` alone would hand a staff session every
revenue row, no cost rows, and the answer *margin = revenue*. The check demonstrates
that rather than describing it: the same query without the gate is created, granted,
and read by the seeded cashier at Centro, who sees **216 rows, every one of them
reporting zero cost**.

The gate's second half, `or not row_security_active('public.stock_movement')`, is not
a hole. It is true exactly for the callers RLS does not filter — the superuser and
`service_role`, which carries `BYPASSRLS` — both of which already read every cost row
in the database. Without it `auth.uid()` is null for both, `has_role` is false, and
the view returns **zero rows to the two callers that need it most**: §2.9's nightly
materialised rollup is a scheduled `service_role` job, and every file in
`supabase/checks/` runs as the superuser.

**⚠️ THE DAY BOUNDARY IS HARDCODED TO `America/Mexico_City`, AND NOTHING RECORDS A
SHOP'S TIMEZONE.** `occurred_at` is `timestamptz` and a trading day is local;
bucketing in UTC would push an evening's takings onto tomorrow. Neither `location`
nor `workspace_setting` has a timezone column, and `0009` deliberately does not add
one: a column is append-only and a view is `create or replace`, so the reversible
half is the constant. The day a customer signs in Sonora or Baja California (UTC−7
and UTC−8, no DST, against this constant's UTC−6) the fix is `location.timezone`
defaulted to this value — cheap for exactly as long as no materialised rollup is
keyed on `day`.

**CI applied `0001`–`0010` from scratch and ran everything green on 2026-08-20**, run
[32375602999](https://github.com/bersermi/RetailerManagementTool/actions/runs/32375602999)
on PR [#17](https://github.com/bersermi/RetailerManagementTool/pull/17) — *all 34
product margin checks passed*, *all 18 seed invariant checks passed*, *2 seed check
file(s) ran*, then *all 39*, *all 54*, *all 55*, *all 9* and *all 46 checks passed*,
read from the job log rather than from the green tick, since a green tick alone would
also be what a silently skipped test step looks like.

**⚠️ AND THE SEED CANNOT TEST IT.** `20_consumption.sql` builds every timestamp as
`v_day + interval '9 hours'` in a UTC session, so the seeded shop trades 09:00–20:40
**UTC** — 03:00–14:40 in Mexico City. Nothing crosses midnight in either zone, so
local and UTC bucketing produce identical rows and the constant is inert over the
seed. The check states this rather than hiding it: one check proves the expression is
local by construction, and a second pins the bound at zero documents whose local day
differs from their UTC day, so the day a seed is written with a realistic evening
trade it goes red and someone reads this paragraph.

### `0011` — waste against purchases, and the ratio that is not a column (plan task 2.2)

Applied locally 2026-08-20, same toolchain. `supabase db reset` applies `0001`–`0005`
and `0008`–`0011` with no errors, and **55 checks pass** from
`supabase/checks/0011_waste_share_of_purchases.sql`. `0009`'s 34, `1.7`'s 18,
`0003`'s 39, `0004`'s 54, `0005`'s 55 and `0008`'s 46 all still pass unchanged.

**The same shape as `0009`: two aggregates over one grain, joined once.** Numerator
from `stock_movement where reason = 'waste'` joined to `waste`; denominator from
`purchase_line` joined to `purchase`; a full outer join on
`(workspace, location, variant, day)`. The ADR's three fears fall the same way they
did for margin, and for the same reasons — a void is a negated document, §2.5
normalised the units at write time, and the location rollup is a `group by` the
caller drops.

**⚠️ THE VIEW DOES NOT DIVIDE, AND THAT IS THE FINDING.** `0009` ships `margin_rate`
on the row because a sale's revenue and that sale's cost are the *same event*: one
document, one day, always. Waste and the delivery it should be measured against are
**different documents on different days**, usually weeks apart. Over the seed, **136
of 137 day-grain waste buckets have no delivery of that product at that store on that
day** — so a row-level rate would be null in 99.3% of the rows that have any waste in
them, and the remainder would be a coincidence of scheduling rather than a
measurement. The view carries an additive numerator and an additive denominator and
the caller divides once, at the window they actually asked about. Ratios do not add;
pesos do.

**⚠️ AND THE DIVISION FAILS THREE WAYS, NOT ONE.** `docs/PLAN.md` task 2.2
anticipated a single division by zero — a product wasted in a window it was not
bought in. The seed contains three distinct failures, and **only the first is a
zero**:

| | `purchases_net` | `purchase_line_count` | Seed, at month grain |
|---|---|---|---|
| Never bought in the window | 0 (coalesced from null) | **0** | 40 buckets |
| Bought, then cancelled inside the window | **exactly 0** | 2 | 11 buckets |
| Bought before the window, voided inside it | **negative** | 2 | 1 bucket — *Cebolla blanca* at Centro, June 2026, −270.43 |

So the guard is **`sum(purchases_net) > 0`, not `nullif(..., 0)`**: `nullif` passes a
negative denominator straight through and the report prints a negative waste
percentage, which reads as un-wasting onions. The first two rows are both zero and
they are **not the same fact** — one shop never ordered the goods, the other ordered
them and cancelled — which is why `purchase_line_count` is a column and not a
debugging aid.

**Cost comes from the ledger, not from `waste_line`'s own snapshot.** Unlike
`sale_line`, `waste_line` *does* carry `unit_cost_net_per_base`, so this view had a
choice `0009` did not. It takes the movements, because the line's cost is a
quantity-weighted mean over the lots rounded to `numeric(14,6)` while the ledger's is
per lot, and because **the two analytics views must agree on what a peso of cost is** —
somebody will add COGS and waste cost, and they must reconcile against
`stock_movement`. Two checks pin this: the two agree to **under a centavo** (0.00011
pesos over the whole seed, which proves the snapshot is honestly derived) and are
**not identical** (which proves the choice is a real one).

**No `has_role` predicate, and that was checked rather than assumed.** `0009` states
one because it joins member-level revenue to manager-only cost, so inheritance fails
*open*. Both of this view's aggregates read manager-gated tables — `stock_movement`
(`0004`) and `purchase_line` (`0003`) — so a cashier reads zero rows from both sides
and the full outer join of two empty sets is empty. Inheritance fails **closed**,
which is `0008`'s situation and `0008`'s answer. The check asserts the outcome *and
the reason*, reading both base tables as that cashier, so a future migration that
relaxes either policy turns it red. It also demonstrates the failure this view would
have if only one side were gated: a numerator read from the member-level `waste`
header tells a cashier the shop threw away stock it never bought.

Falsified, and each row is a `create or replace` of the shipped view watched go red:

| Falsification | Checks that fail |
|---|---|
| `full outer join` weakened to `join` | **20** — it deletes 136 of 137 waste buckets |
| Voided documents excluded on both sides (the `0008` reflex) | 16 |
| Denominator taken gross, IVA included | 7 |
| Cost taken from `waste_line`'s snapshot instead of the ledger | 5 |
| Bucketing moved to UTC | 1 — *and only the cross-view drift check catches it* |
| The waste day taken from `stock_movement` instead of from `waste` | **0 — see below** |
| `location_id` dropped from the join key | **0 — see below** |

**⚠️ THE LAST TWO ROWS ARE THE HONEST PART**, recorded rather than fixed with a
cleverer check:

- every waste movement in the seed carries **exactly** its document's `occurred_at`,
  so the two ways of dating a bucket agree on every row. This is the same mutation
  `0009` could not falsify, for the same reason;
- dropping `location_id` should fan a write-off at one store out across another
  store's deliveries, and over this seed it changes nothing: **no `(product, day)`
  pair has a delivery at one store and a write-off at another.** A check pins that
  precondition at zero, so the day the seed can tell them apart it goes red.

**⚠️ TWO VIEWS NOW HARDCODE `America/Mexico_City`, AND THEY MUST NOT DRIFT.** If one
moves and the other does not, the margin report and the waste report bucket the same
shop's days differently and **no arithmetic check anywhere would notice** — the seed
trades in UTC office hours, so both bucketings agree over it. One check reads the
timezone literal out of both shipped view definitions and asserts there is exactly
one distinct value across the two. It is the only thing that caught the UTC
falsification above.

**⚠️ AND UNLIKE `0009`, THE DAY GRAIN IS LOAD-BEARING FOR VOIDS HERE.** Every void in
the sale data lands minutes after its original on the same local day, so `0009`'s
buckets never see half a cancellation. All four voids that touch this view land on a
**later** local day — up to nine days later. Over the whole window the money is
exactly what it would be if the voided pairs had never been written; at day grain the
buckets differ, and both are asserted. One product — *Papas fritas con jalapeño caja
24 bolsas*, whose only delivery was voided — keeps a **row at zero** where a ledger
with the pairs deleted has nothing at all. That is `2.1`'s "a void cancels its
original, it does not erase it" visible as a row rather than only as a count.

**CI applied `0001`–`0011` from scratch and ran everything green on 2026-08-20**, run
[32409705126](https://github.com/bersermi/RetailerManagementTool/actions/runs/32409705126)
on PR [#18](https://github.com/bersermi/RetailerManagementTool/pull/18) — *all 55
waste share checks passed*, *all 34 product margin checks passed*, *all 18 seed
invariant checks passed*, *3 seed check file(s) ran*, then *all 39*, *all 54*, *all
55*, *all 9* and *all 46 checks passed*, read from the job log rather than from the
green tick, since a green tick alone would also be what a silently skipped test step
looks like.

### `0012` — the shop timezone, and the boundary becoming reachable (plan task 2.4)

Applied locally 2026-08-20, same toolchain. `supabase db reset` applies `0001`–`0005`
and `0008`–`0012` with no errors, and **35 checks pass** from
`supabase/checks/0012_location_timezone.sql`. `0009`'s **36**, `0011`'s **56** and
1.7's 18 all pass, as do `0003`'s 39, `0004`'s 54, `0005`'s 55 and `0008`'s 46.

**⚠️ `0012` TOOK THE NUMBER 2.3 WAS PLANNED FOR.** The velocity view becomes `0013`.
The owner chose on 2026-08-20 to take the column *before* 2.3 was written, which was
the last moment it cost nothing extra: a third view hardcoding the constant would
have meant a third `create or replace` and a third chance to move two of them.

**The problem, restated.** `occurred_at` is `timestamptz` and a trading day is local,
so both analytics views had to bucket in *some* zone and no table recorded one. Each
hardcoded `America/Mexico_City`, correctly — a column is append-only and a view is
`create or replace`, so the constant was the reversible half. What changed is the
arithmetic of waiting: after 2.2 there were **two** constants, and 2.2 could only
defend them with a guard that reads the timezone literal out of both shipped view
definitions and asserts they still match. ⚠️ **No arithmetic check could see the
drift** — the seed trades in UTC office hours, so moving one view to UTC and leaving
the other left every reconciliation in `supabase/checks/` green.

**The column is on `location`, not on `workspace_setting`.** The store is the thing
that has a trading day, and ADR-035 §2.3 makes confusing the two a one-way door. The
case the column exists for is *exactly* the case that separates them: Sonora and Baja
California are UTC−7 and UTC−8 all year against the rest of the country's UTC−6, so
one merchant with a shop in Hermosillo and a shop in Guadalajara is not exotic — they
are the first customer a workspace-level setting gets wrong. `workspace_setting`
deliberately gets no default-for-new-locations companion: the column default covers a
new store without a second row anyone can edit.

**Applying it moves nothing, and that is checked rather than claimed.** The default is
exactly the literal both views hardcoded, so every bucket in a database that existed
before this migration is where it was. Two checks recompute both views' buckets with
the old literal and assert they are identical. `onboard_workspace()`, both seeds and
every fixture in `supabase/tests/` insert a location naming only
`(workspace_id, name)`, so none of them needed touching.

**A trigger, not a `CHECK`.** No honest timezone validation is `IMMUTABLE` — the tz
database ships with the server — and declaring a wrapper immutable to get past the
parser is a lie the planner may act on. The trigger demands the **canonical** name, so
`america/mexico_city` is refused along with `Mars/Olympus_Mons` and the fixed offset
`-06:00`, which cannot follow daylight saving. It is scoped `update of timezone`, so
renaming a store pays nothing. Writing is owner-only, inherited from `location_update`
(§2.7): a manager reads the boundary, an owner moves it.

**⚠️ THE BOUNDARY IS NOW REACHABLE, AND THAT IS THE REAL PRIZE.** 2.1 and 2.2 both
recorded the day boundary as untestable over this seed and pinned a bound at zero
instead. It was untestable because it was a constant in a view body. It is a column
now, so a check can move it — and `supabase/checks/0012_location_timezone.sql` does:

- **`America/Hermosillo` — the real case, and the seed can see it.** Not through
  sales or write-offs, which sit at 09:00–20:40 UTC and cannot straddle a midnight one
  hour away, but through the **early-morning deliveries** at 06:00–07:00 UTC, which
  cross back over midnight in Sonora. Moving Centro alone moves **6 delivery documents**
  into different buckets, moves **nothing** at the other two stores, and changes not one
  centavo of the totals. Then it is put back and the view is asserted identical to a
  baseline captured before anything moved.
- **`Pacific/Kiritimati` — an absurd zone, for margin.** ⚠️ No Mexican zone moves a
  *sale* in this seed, because sales sit in a window no such zone can straddle — that
  limitation is now **pinned as its own check** rather than described. So proving
  `product_margin_daily` reads the column needs UTC+14, where 380 of Centro's 413 sales
  move. It proves the view reads the column; it does not pretend to be a customer.

Falsified, each mutation watched go red:

| Falsification | Caught by |
|---|---|
| `product_margin_daily` reverted to the hardcoded constant | `0009` (1), `0011` (1), `0012` (2) |
| `product_waste_daily` reverted to the constant, margin left alone — *the exact drift* | `0011` (1), `0012` (2) |
| The zone read from the workspace's first store instead of the row's own | `0012` (3) |
| The guard trigger dropped | `0012` (6) |
| The column default changed, so applying `0012` *would* move buckets | `0012` — pre-flight, fatal |

⚠️ **The second row is the one that matters.** Before `0012` that drift was invisible
to every arithmetic check in the repo and caught only by comparing view *text*. It is
now caught by numbers.

**⚠️ WHAT THIS COSTS THE DESIGN GATE, STATED RATHER THAN GLOSSED.** Each aggregate in
both views now reads **three** tables instead of two — the measure, its document, and
`location`. ADR-035 §3 step 2's bar was that margin by product must not need a
five-way join *to survive reversals, unit conversion and a location rollup*, and none
of those three is why this join is here: it is a primary-key lookup of one text column.
It cannot drop a row (`location_id` is NOT NULL with a composite FK) or narrow one
under RLS (`location_select` is the same `my_locations()` predicate the ledger tables
already apply). Both claims are asserted. **The gate's verdict is unchanged; the
sentence describing the query is longer by one join.**

**⚠️ THE HEADERS OF `0009` AND `0011` ARE NOW STALE ON THIS POINT.** Both say the
constant is hardcoded and name a future `location.timezone` as the fix. Neither is
edited — both are applied and therefore closed, the same rule that leaves `0002`'s
stale reference to the RPC migration alone. This table is the authority.

**CI applied `0001`–`0012` from scratch and ran everything green on 2026-08-20**, run
[32418028025](https://github.com/bersermi/RetailerManagementTool/actions/runs/32418028025)
on PR [#19](https://github.com/bersermi/RetailerManagementTool/pull/19) — *all 35
location timezone checks passed*, *all 36 product margin checks passed*, *all 56 waste
share checks passed*, *all 18 seed invariant checks passed*, *4 seed check file(s)
ran*, then *all 39*, *all 54*, *all 55*, *all 9* and *all 46 checks passed*, read from
the job log rather than from the green tick, since a green tick alone would also be
what a silently skipped test step looks like.

**⚠️ WHAT `0012` DOES NOT FIX: the seed still trades in UTC office hours.** Fixing
that means rewriting every timestamp in `20_consumption.sql` and therefore every
hash-derived quantity in the seed — 1.6b's territory, and a task of its own. What
changed is that the boundary no longer has to come from the seed's clock. **Owner's
call**, and no longer urgent: the column is what the checks move now.


## The seed

`supabase/seeds/`, run automatically by `supabase db reset`. `config.toml` lists the
files **explicitly rather than globbing**, because the order is the dependency order
and a glob would leave it to filename luck.

| File | Task | Writes |
|------|------|--------|
| `00_skeleton.sql` | 1.5 | Catalog, providers, locations, people, sell prices |
| `10_deliveries.sql` | 1.6a | `purchase`, `purchase_line`, `stock_batch`, receipt movements |
| `20_consumption.sql` | 1.6b | `sale`, `waste`, transfers, and every negative movement |
| `30_reversals.sql` | 1.6c | The voided documents, and their compensating movements |

Each file owns one question, asserts its own answer at the end, and refuses to run out
of order. `00_skeleton.sql` still asserts that **no ledger exists when it finishes** —
that check survived the arrival of `10_deliveries.sql` unchanged, because it is scoped
to the moment its own file ends rather than to task 1.5 as a whole.

**The skeleton is the static half of a shop**: catalog, providers, locations, people,
sell prices. Every unit of stock that moves is allocated through `allocate_fefo()`, so
the seed and `record_sale` cannot diverge.

| | Merchant A — *Tienda Doña Lupe* | Merchant B — *Abarrotes El Roble* |
|---|---|---|
| Locations | 2 (Doña Lupe Centro, Sucursal Mercado) | 1 |
| Families | 9 | 3 |
| Variants | **316** | 25 |
| Providers | 3 named + `Genérico` | 3 named + `Genérico` |
| People | owner, manager, a cashier per store | owner, one cashier |

**Two merchants, because a single-tenant seed makes every isolation check vacuous.** A
query that forgot its `workspace_id` predicate returns exactly the right answer when
there is only one workspace, and step 2 is where that would hide. B is a control, not a
second customer — and its product names **deliberately collide** with A's, so a lost
tenancy predicate finds a plausible twin rather than nothing. Sucursal Mercado plays
the same role for `location_id`, and charges 8% more for produce so that "the price at
this store" and "the workspace price" are genuinely different numbers somewhere.

**The catalog is a real tienda's**, because the shapes are what break arithmetic
(§2.5): `canasta básica` at 0% IVA against 16% on everything processed; 73 weighed
variants with base `g` bought by the `kg`; packs with `pack_size > 1` bought as a case
and sold as singles; three families that track expiry, so `allocate_fefo()` has a
decision to make when 1.6 arrives. Provider spread is deliberately *not* realistic —
three named plus the generic one, no long tail (owner, 2026-08-18).

### The seed checks itself, and the reset fails when it doesn't

Twelve assertions run at the end of the file. **`supabase db reset` exits non-zero when
one raises** — confirmed by falsifying three of them rather than assumed:

| Falsification | Result |
|---|---|
| Variant-count floor raised above what the seed produces | `EXIT 1` — *"merchant A has only 316 variants, expected ~300"* |
| A family name misspelled in one section | `EXIT 1` — *"staged 341 catalog rows but 330 variants exist — an inner join dropped rows"* |
| A `purchase` row written into 1.5 | `EXIT 1` — *"task 1.5 writes no ledger"* |

The middle one is the reason that assertion exists: the catalog insert is an inner join
on `product_family.name`, so a typo **drops products silently** and every count
downstream is quietly short.

⚠️ **Seed data does not survive into any test suite, and task 1.7 planned around it.**
`supabase/tests/_cleanup.sql` runs before *every* suite and `TRUNCATE`s every table but
`unit`, so the seed is gone before the first suite starts. That is correct — suites
assert absolute counts and must own the database — but it meant **1.7 could not be a
file in `supabase/tests/`**. Written as a test file it would assert over an empty
database, and pass. It is [`supabase/checks/seed_invariant.sql`](#supabasechecks--the-24-invariant-over-seed-data-task-17)
instead, in its own `db.yml` step between the reset and the suite loop.

### Reading it

`seed.sql` is plain SQL with no psql meta-commands — the CLI executes it directly, so
`\gset` is unavailable. Workspaces are created through `onboard_workspace()` rather than
by hand, because that is the tested path and it is what writes the `workspace_setting`
row and the generic provider; it generates the workspace id itself, so ids cross
statements through two scaffolding tables that the file **drops before it finishes**.
Nothing named `_seed_*` survives a reset, and 1.6 should look ids up by name rather than
depend on a table no migration created.


### `10_deliveries.sql` — three months of stock arriving (task 1.6a)

110 deliveries, **1 025 lines, 1 025 batches, 1 025 receipt movements**, spanning 88
days from 2026-05-19. 330 remembered `(provider, variant)` prices. Merchant B holds
**16.7%** of purchase lines.

**The receipt is a movement, not the batch row.** `stock_batch` has no
remaining-quantity column; `batch_balance` is opened at zero by a trigger and the
delivery itself is a positive `purchase` movement. Writing only the batch leaves a shop
that believes it has nothing; seeding the balance directly counts every delivery twice.
`record_purchase` in `0006` must do exactly what this file does.

**Headers cannot be patched after the fact.** `purchase` carries the append-only
trigger, so `total_net` and `total_tax` must be correct in the INSERT — there is no
"insert the header, add the lines, update the totals". Lines are staged first and
headers built from their sums. `0006` faces the identical constraint.

**Providers do not carry the whole catalog.** Each named provider is assigned whole
families; one of merchant B's three providers **never delivers at all**; the generic
`Genérico` takes a thin slice of produce overlapping another provider. Without
those gaps every pair would have a remembered price and "no fallback across providers"
— the rule `0008` exists to enforce — would never be exercised by the seed.

**A green `batch_balance_violations()` means almost nothing here**, and the file says
so in its own header. Nothing has been withdrawn yet, so every balance is just its own
receipt; the check would pass with the allocator absent. It becomes load-bearing in
1.6b.

#### The seed is reproducible, and the first draft was not

Hashes decide what each truck carries. The first draft hashed `purchase_id` and
`variant_id` — both `gen_random_uuid()` — so **two consecutive resets produced 1 071
and 1 064 batches.** It was caught only because a falsification run happened to print
both numbers side by side.

Every hash now keys off a `doc_key` built from provider name, location name and week
number, plus the product *name*. Three consecutive resets now produce identical counts,
totals and quantities **to the peso**. Never hash a uuid in a seed: a shop that differs
between runs makes "it failed in CI but not locally" unanswerable, and lets an
assertion threshold flicker into a false red.

#### Twenty-four assertions, six of them shown able to fail

| Falsification | Caught by |
|---|---|
| Batch written, receipt movement omitted | *"1025 batches but 0 receipt movements"* |
| Receipt movement written twice | *"1025 batches but 2050 receipt movements"* |
| An adjustment lot smuggled into a delivery file | *"every batch here is a purchase lot"* |
| Header total rounded independently of its lines | *"a document total is not the sum of its rounded lines"* |
| Merchant B dropped to merchant A's line density | *"too few deliveries — A 84 / B 18"* |
| No variant bought from two providers | *"no variant is bought from two providers at different prices"* |
| Expiry never recorded | *"batches must carry both real and null expiry dates"* |

The fifth row is worth reading closely: it tripped the **delivery-count** assertion
rather than the percentage one it was aimed at, because thinner trucks came up empty
and were excluded. Caught, but by a neighbour — which is why the count check earns its
place alongside the ratio.


### `20_consumption.sql` — stock leaving the shop (task 1.6b)

**904 sales / 2 251 lines, 65 waste documents / 134 lines, 5 transfer shipments,
3 473 movements in total.** A full reset with all three seed files takes ~32s.

**Nothing here chooses a batch.** Every unit that leaves goes through
`allocate_fefo()` or `allocate_transfer()` — the same functions `record_sale`,
`record_waste` and `record_transfer` will call in `0006`. Hand-picking lots would be
faster, would look right, and would have the design gate measuring margin the real
system never produces.

**The two allocators divide the work differently, and confusing them is the easiest
mistake in the file.** `allocate_fefo()` decides, locks and *returns* the split — the
caller writes the movements; it writes only one thing itself, the new lot in shortfall
branch three. `allocate_transfer()` does the entire paired write — the caller writes
nothing.

#### Backdated history cannot spend stock that had not arrived

`batch_balance` has no notion of time. By the time this file runs, every lot from all
thirteen weeks is already on the shelf, so a sale dated in May is free to consume a lot
received in August — and `allocate_fefo()` will hand it over, correctly, because it
allocates from what is open. The result still satisfies the §2.4 invariant and is still
internally consistent; "stock on hand at the end of May" is simply a number no sequence
of real events could produce.

Each withdrawal is therefore capped at the FEFO prefix that had genuinely arrived:
walk the lots in FEFO order, accumulate while `received_at <= occurred_at`, and **stop
at the first future lot rather than skipping past it.** Stopping rather than skipping
is the important half — skipping would let the allocator reach a lot the shop could not
have touched, because FEFO order is not receipt order.

#### ⚠️ Both allocators stamped new lots with `now()` — fixed in `0010`

Neither `allocate_transfer()` nor `allocate_fefo()`'s shortfall branch three sets
`received_at` on a lot it opens, so the column default applies. `allocate_transfer()`
even *takes* `p_occurred_at`, uses it for all four movements, and does not pass it to
the destination lot.

At a till this is invisible: `occurred_at` **is** `now()`. It is wrong in two places —
backdated history, which is how the seed found it, and **`recorded_offline`, which is a
production path**: `occurred_at` is clamped to `[now() − 72h, now()]`, so a transfer
recorded three days late opens a destination lot that sorts as *received today*.
`received_at` is the second FEFO key, so this reorders lots received within days of
each other, exactly the perishable case.

Not patched here — the seed must not work around a function it exists to exercise, and
`0005` is applied and closed. **Fixed forward in [`0010`](migrations/0010_allocator_time_and_price_tiebreak.sql)
on 2026-08-19**, at the owner's instruction: `allocate_fefo()` gained a **required**
`p_occurred_at` — required, not defaulted, so that `record_sale` cannot inherit the
defect by forgetting to pass it — and `allocate_transfer()` now gives the destination
lot the moment it was already using for all four movements. The bound this file used to
place on the exception is now an absolute check: **no lot of any origin may be received
after a movement against it.**

**The fix made two dishonest dates in this file visible, and both are corrected.**
While the allocators stamped `now()`, any lot they opened sorted after every movement in
the seed and the arrival test simply skipped it. Given real dates:

- the **transfers** were dated fortnightly across the window but *written* after all the
  sales, so a destination lot dated 10 June sat in front of lots the Mercado had sold in
  June — a FEFO violation in the data, and one that had been there all along. They are
  now dated the five days after the last sale, which is when they were actually written;
- the **oversales** were dated 14 August but written after the transfers, so the overdraw
  they were designed to cause landed on a *transfer* instead: replayed in date order the
  oversale left the lot at 1 and the transfer took it to −2, on a movement nobody had
  marked as designed. They are now dated after the transfers.

The rule both corrections come from is worth stating once: **every section of
`20_consumption.sql` picks its quantities from the balances as they stand when it runs,
so date order must agree with write order.**

#### The assertions, and what breaks them

The strongest is **FEFO obedience**: for every withdrawal, no earlier-sorting lot that
had already arrived is still open at the end. It is what turns "the seed and
`record_sale` must not diverge" from a comment into a rule.

| Falsification | Caught by |
|---|---|
| Newest-lot-first by hand instead of `allocate_fefo()` | *"908 withdrawal(s) skipped an older lot that was still open"* |
| Temporal cap removed | *"635 movement(s) consume a DELIVERED lot received after them"* |
| Sale movements summing to half the line quantity | *"18 withdrawal(s) skipped an older lot…"* |
| The deliberate oversales removed | *"no lot went negative — the overdraw oversale did not happen"* |
| A cashier writes off waste | *"a cashier wrote off waste — that is a manager's document"* |

A **running-balance replay** catches what the invariant cannot: a lot that dips
negative mid-history and recovers is invisible to `batch_balance_violations()`, which
only sees the end state.

#### Two deliberate oversales

v1 records stock and does not enforce it (§2.6). Both shortfall branches are exercised
on purpose, and marked so the running-balance assertion can tell a designed negative
from an accidental one:

- **Overdraw an existing lot** — more sold than remains; the rest is charged to the lot
  FEFO ran out on, at the cost actually paid, and `remaining_base` goes negative, which
  is legal and must stay legal.
- **Sell something never stocked here** — a new adjustment lot at **zero cost**, because
  100% margin is visibly wrong and gets asked about, where a plausible invented cost is
  invisibly wrong.

#### Reproducibility, again

Two resets produced identical row counts and **different revenue**: the oversale picked
"the smallest balance" and ties resolved arbitrarily. Every pick ending in `LIMIT` now
carries a total order, and the tiebreak is the product **name** — ids are regenerated
on every reset and can never be one. Three resets now agree to the peso.


### `30_reversals.sql` — the documents the shop took back (task 1.6c)

**3 voided deliveries (23 lines), 3 voided tickets (12 lines), 1 voided write-off
(3 lines), and 41 compensating movements.** Voids are 0.40% of takings — rare, which
is what they are. A full reset with all four seed files still takes ~33s.

**Nothing is mutated, and the schema is what makes that true.** `purchase`, `sale`,
`waste`, `stock_batch` and `stock_movement` all carry an append-only trigger that
refuses an UPDATE even to the `postgres` superuser. A void is an INSERT of a mirror
document with `reversal_of` set and its totals negated; **a lot whose delivery was
voided is left standing and empty**, never deleted and never restated.

**The compensating movement belongs to the reversal document, not to the original** —
`sale_id` on it is the void's id, with `reversal_of_movement_id` pointing at the
movement it cancels. That convention was fixed by `0004`'s suite before any of it was
seeded, and it is what keeps "what did this document move" a question with one answer.
`record_sale`'s void path in `0006` must do the same.

#### Which documents get voided, and why it is not a coin flip

Every pick is a rule evaluated against the data — never a date, never a uuid. Where a
rule needs a pseudo-random but stable choice it sorts by `payload_hash`, an md5 over a
name-derived key and the one stable identifier a document has.

| | Chosen by | Proves |
|---|---|---|
| A delivery at merchant A, stock intact | owns the most price memory **and** at least one pair it is the only delivery for | both halves of `0008` — pairs that fall back, and a pair that disappears |
| The same at merchant B | owns the most price memory | a void in one tenant only is a workspace predicate never tested |
| A delivery at merchant A, **already sold through** | the fewest lines among deliveries with no lot left intact | the projection where it is hard: the void takes back units that are gone and the lots go **negative** |
| One ticket per store | touched the most lots | a void that credits several lots back, not one |
| One write-off | the same | `waste_line`'s reason and cost snapshot are copied, not recomputed |

The person who filed the original files the void. Cashiers void their own tickets
minutes later, inside `void_window_minutes`; deliveries and write-offs stay with the
manager or owner who recorded them, because both carry cost.

#### ⚠️ Found here: the price-memory tiebreak was a uuid — fixed in `0010`

`provider_price_memory` orders by `occurred_at`, then `recorded_at`, then **`p.id desc,
pl.id desc`** (`0008`). Purchase price memory is workspace-wide, and `10_deliveries.sql`
delivers to both of merchant A's stores from one provider on the same morning at the
same hour, with `recorded_at` equal to `occurred_at`. Two documents therefore tie on
every key that is not an id — and ids are regenerated on every reset.

**Three resets agreed on every count and every total in the seed's own tables and
disagreed on the sum of the prefills.** 14 (provider, variant) pairs were decided by the
uuid tiebreak.

It was never a correctness bug: both tied rows are prices the shop genuinely paid that
morning, so no prefill was ever *wrong* — it was arbitrary, and arbitrary in production
too, where the ids come from the client at cart open. Not patched here, for the reason
`20_consumption.sql` left `received_at` alone: the seed must not work around the object
it exists to exercise, and `0008` is applied and therefore closed.

**Fixed forward in [`0010`](migrations/0010_allocator_time_and_price_tiebreak.sql) on
2026-08-19**, at the owner's instruction. Price, tax rate and display unit now sort ahead
of the ids, so everything the view hands back is decided by the data; of two deliveries
at the same instant it offers the **higher** price, because a prefill is accepted without
being read and overstating cost is the safe direction to be wrong in. **Three resets are
now byte-identical including the prefills**, and one pair still ties — which is fine, and
is the point: the fix was never to abolish ties, only to stop them deciding anything.

The seed asserts both halves, because either alone is green with the fix reverted: that
every candidate surviving the data keys agrees on the whole prefill, **and** that the
view's answer is the one those keys imply. Deleting the price key from the view leaves
the first check untouched and trips the second on 6 pairs.

#### The assertions, and what breaks them

Thirty-three checks, seven of them shown able to fail. `supabase db reset` exited **1**
on every falsification:

| Falsification | Caught by |
|---|---|
| Compensating movement filed against the original document | *"15 movement(s) of a voided document were never compensated"* |
| The write-off void writes no compensating movements | *"3 movement(s) of a voided document were never compensated"* |
| A void re-costs the units it takes back | *"23 compensating movement(s) are not a mirror of what they cancel"* |
| The delivery rule drops its sole-source requirement | *"no pair lost its only delivery — the disappearing case is unproven"* |
| The sold-through delivery is not declared | *"5 lot(s) were driven lower by a void outside the one delivery designed to do it"* |
| A cashier voids their own ticket an hour later | *"a cashier voided their own ticket after the window closed"* |
| The void keeps the original's positive totals | *"a voided ticket is not the negative of what it cancels"* |

The first row is worth reading closely: it was aimed at *"compensating movement(s) are
filed against the original document"* and tripped a **neighbour** instead, because a
compensator carrying the original's id becomes itself a movement of a voided document
with nothing compensating it. Caught, but not by the check written for it — the same
shape 1.6a's fifth falsification had.

#### Below zero, not merely lower

The first draft of the running-balance check compared each lot's low-water mark before
and after and raised on all 18 lots of the two intact deliveries. It was measuring the
wrong thing: voiding an intact delivery *does* lower a lot's minimum, from everything it
received down to nothing, and that is the correct outcome. The claim worth asserting is
about the **sign** — no reversal may put a lot into deficit unless it was in deficit
already, or unless it is the one delivery voided knowing that it would.


---

## `supabase/pgtap/` — the §2.10 suites (plan tasks 3.1 – 3.6b)

ADR-035 §2.10 names pgTAP as the home of six of its nine suites. This directory is
where they live: `01_rls_coverage.sql` says the walls are standing,
`02_rls_isolation_reads.sql` reads rows as a signed-in user and says they hold,
`03_rls_isolation_writes.sql` and `04_rls_isolation_writes_inserts.sql` try to write
through them and say which wall they hit, `05_location_isolation_reads.sql` measures
the store wall rather than the tenant one, `06_ledger_invariant_randomised.sql` runs
§2.4 over randomised sequences, and `07_money_and_units.sql` is the arithmetic —
755 tests between them.

⚠️ **Only the subsections for 01, 02 and 03 below are written out.** 04 – 07 are
documented in `docs/PLAN.md` under their tasks, with their findings; this file is not
the second copy.

⚠️ **`07` is the one suite here that is partly SPECIFICATION rather than
verification**, and its own header says so at length: ADR-035 §2.5's rules 2 – 4 have
no SQL implementation in this repo, because the tax split is `0006`. Rules 1, 5 and 6
are asserted against the applied schema and the seed; the rest pins the arithmetic
`record_sale` must inherit.

**The CI step runs the directory, not a list of files** — `ls supabase/pgtap/*.sql |
sort`, skipping `_` — so a third suite costs no workflow edit, and a loop that matched
nothing exits non-zero rather than printing nothing.

**It runs between the reset and the seed checks, and that position is asserted, not
assumed.** Every file in `supabase/checks/` creates `public._verify` and leaves it
standing so its results can be read, and `supabase/tests/_cleanup.sql` truncates
rather than drops. Run a suite that says *"every table in `public` has RLS"* after
either of them and it reports three to five failures that are not defects. Test F2
fails if any scaffolding is present, so moving the step turns the job red.

**pgTAP is not a migration and never will be.** It is roughly a thousand functions
plus the views `tap_funky` and `pg_all_foreign_keys`; migrations are append-only, so
shipping it as a migration would install a test framework into every production
database with no way back. (That sentence read "as `0015`" until 2026-09-03, when
`0015` became the receipt-completeness constraint — the number was only ever standing
in for "the next free one".) `_setup.sql` installs it into its own schema `tap` for the length
of the CI step and `_teardown.sql` drops it — its own schema, because the default is
`public` and `public` is exactly what the coverage suite is making claims about.
Files beginning with `_` are harness, not suites, the same convention
`supabase/tests/` uses.

**A pgTAP file under plain `psql` exits 0 when its tests fail.** It prints `not ok`
to stdout and stops there; nothing in the process status distinguishes it from a
clean run. Every suite therefore ends with `finish(exception_on_failure := true)`,
which raises so `ON_ERROR_STOP` can do its job. ⚠️ The parameter is spelled
`exception_on_failure` in pgTAP 1.3.3 — `finish(exception := true)`, which the
upstream documentation shows, does not exist and errors out.

### [`01_rls_coverage.sql`](https://github.com/bersermi/RetailerManagementTool/actions/runs/32586859359) — 91 tests (task 3.1)

The plan is computed — `11 + 2 × tables + 1 × policies` — so a table added by a
future migration is covered the day it lands without anyone remembering this file
exists. Non-vacuity is bought separately by F1 (at least twenty base tables) and F2
(no scaffolding), because a computed plan over an empty schema would otherwise be
eleven passing tests and a green.

Eleven fixed tests, then two per table and one per policy:

| | Asserts |
|---|---|
| F1 | `public` holds at least the twenty base tables `0001`–`0004` applied |
| F2 | No check or seed scaffolding is standing when the suite runs |
| F3 | The set of tables exempt from tenant scoping is **exactly** `{unit}` |
| F4 | `unit` carries no workspace, location or tenant column — it is vocabulary |
| F5 | The set of policies reaching for no tenancy helper is **exactly** `{unit.unit_read_all}` |
| F6 | No base table in `public` is owned by an app role — an owner bypasses RLS |
| F7 / F8 | `authenticated` and `anon` are neither superuser nor `BYPASSRLS` |
| F9 | `anon` holds no privilege on any base table in `public` |
| F10 | `authenticated` holds `TRUNCATE` on nothing |
| F11 | Every policy targets `authenticated` and not `PUBLIC` |
| per table | RLS is enabled; at least one policy exists |
| per policy | The predicate names `my_workspaces()`, `my_locations()` or `has_role()` |

⚠️ **No policy in this schema is named `tenant_isolation`**, which is the name
ADR-035 §2.10 uses. The applied convention is `<table>_<verb>` — forty of them. The
suite asserts the structure the ADR describes rather than the name it used; the
naming literal is the owner's to settle, and it is flagged in `docs/PLAN.md` task 3.1.

⚠️ **F9 and F10 are not decorative.** `alter default privileges … in schema public`
grants `Dxtm` — TRUNCATE, REFERENCES, TRIGGER, MAINTAIN — to `anon`, `authenticated`
and `service_role` on every table created there. **TRUNCATE ignores row-level
security entirely.** The twenty applied tables are clean only because every migration
opens with `revoke all on <table> from anon, authenticated;` before it grants. The
first migration that forgets that line ships a table any signed-in cashier can empty
across the tenant wall, and nothing in the migration file would show it. F9 and F10
are what notice.

**What the suite does not claim.** It never reads a row. It says the walls are
standing and load-bearing; it does not say a user in workspace A gets zero rows from
workspace B — that is `02` below (reads, done) and plan task 3.2b (writes, open),
under `set role authenticated`, because the session user bypasses RLS and would pass
it vacuously. It checks
every policy, but "scoped" means *"names a helper"*, not *"names the right one"*, so
a SELECT policy scoped correctly beside an INSERT policy scoped to the wrong column
would pass here. 3.2b is where writes get tested.

**Seven falsifications**, each confirmed to fail the step with a non-zero exit before
the file was committed: a table with no RLS; a table with RLS and no policy; a
`using (true)` policy on `sale_line`; a policy left targeting `PUBLIC`; a single
`grant truncate on sale to authenticated`; `disable row level security` on
`stock_movement`; and the suite run after `seed_invariant.sql` instead of before it.

### [`03_rls_isolation_writes.sql`](https://github.com/bersermi/RetailerManagementTool/actions/runs/32597616265) — 151 tests (task 3.2b-i)

The writing half of ADR-035 §2.10's second row. 02 asks what a signed-in user can
READ across the tenant wall; this one tries to write through it, and its subject is
**which wall did the stopping** — because "the write was rejected" is three different
facts on this schema and they are not interchangeable:

| Mode | What stopped it | Looks like |
|---|---|---|
| `denied-grant` | `authenticated` holds no privilege — **RLS is never consulted** | `42501 permission denied for table <t>` |
| `filtered` | The row was invisible, so the statement matched nothing. ⚠️ **No error at all** | no error, `row_count = 0` |
| `denied-check` | A policy refused the **new row image** | `42501 new row violates row-level security policy` |

⚠️ **Two of the three share sqlstate 42501**, so the mechanism is classified on the
message text and F11 fails on anything matching neither — a Postgres rewording turns
the suite red instead of quietly collapsing two facts into one.

⚠️ **`filtered` is the dangerous one, and it is why every one of them carries a
positive control.** A cross-tenant `update` is *accepted* and changes nothing, which
is indistinguishable from a statement that did nothing for any other reason. So the
identical statement is also aimed at the caller's own workspace and must affect more
than zero rows (`T-own`, and F8 over all of them).

⚠️ **THE TENANT WALL ON WRITES IS HELD BY THE `_select` POLICIES.** Postgres must
read a row before it can update or delete it, so the SELECT policy filters the
statement before the update policy is ever consulted. Opening `provider_update`'s
USING clause to `has_role(...) or true` was confirmed to leave every tenant assertion
in the file green. **The `_update` and `_delete` policies are a second layer that
crossing the wall cannot see** — so the suite also signs in as a **staff** user and
writes inside its OWN workspace, where the SELECT policy admits it (F19 asserts the
rows really are visible) and the write policy's role gate is what refuses it. That is
`T-role`, and it is what makes the write policies observable at all.

⚠️ **The `with check` clauses are shadowed twice over and nothing behavioural can
observe them.** All eight update policies repeat their USING expression as their
WITH CHECK, so it can never fire first: if USING fails there is no row to check, and
if USING passes, the only rejectable new image is one that moved workspace — which
the SELECT policy refuses first. `alter policy provider_update with check (true)`
leaves the suite green. **F18 asserts the two conditions that make that true**, so a
migration which makes them differ turns the suite red and the attribution gets
re-derived rather than silently inherited.

**The append-only triggers are exercised as the bypassing role, on purpose.** The
eight transaction-document tables grant `authenticated` nothing but `select`, so a
signed-in user never reaches their triggers — the grant stops them first, which is
F13. The roles that do hold the privilege (`postgres`, `service_role`) also bypass
RLS (F12), leaving the trigger as the only wall in front of them, so that is where
`T-append` measures from.

**Every write is undone the instant it is measured.** `pg_temp.attempt()` runs the
statement, records the outcome, then raises a private sqlstate to roll its own
subtransaction back — the positive controls genuinely delete 365 price-list rows
before that happens. The whole file is also one transaction ending in `rollback`, and
**F15 proves the ledger came back**, per table, from counts taken before the suite
ran. It is why the seed checks in the next CI step still read what the reset produced.

**Twelve falsifications**, each confirmed non-zero before the file was committed:
write grants on an append-only table; `drop policy provider_update`; an opened
`with check`; `disable row level security`; an untenanted table in `public`; a dropped
immutability trigger; a leak in a write policy's USING; `drop policy
price_list_delete`; the `set role authenticated` removed; `attempt()` made `security
definer`; the undo removed; and the fixture written for one workspace only.

⚠️ **Two of those found holes in the suite rather than in the schema, and both are
worth keeping.** The opened `with check` and the write-policy leak *passed* the first
version of this file — which is how the shadowing above was discovered, and why F18
and `T-role` exist. A suite whose falsifications all pass first time is a suite whose
falsifications were chosen to.

⚠️ **A leak in a `_select` policy exits 0 here, by design** — that is 02's claim, and
02 was confirmed to catch it. Neither file covers the other.

**What it does NOT claim.** It never inserts a NEW row into workspace B. The eight
tables `authenticated` may insert into each need a payload valid enough to reach the
policy, plus proof the payload was valid — that is task **3.2b-ii**, and F16/F17 hold
the deferral open so a ninth insert-granted table cannot join it quietly.

### [`02_rls_isolation_reads.sql`](https://github.com/bersermi/RetailerManagementTool/actions/runs/32590909747) — 106 tests (task 3.2a)

The behavioural half. `01` reads catalogs; this one signs in as each of the seed's two
owners — the fixed uuids `5eed0001-…-0001` and `5eed0001-…-0005` — and counts rows.

**Why both files exist.** `create policy p on t using (workspace_id in (select
public.my_workspaces()) or true)` gets past every structural test `01` has: RLS is on,
a policy exists, the predicate names a tenancy helper. It also returns the other
merchant's whole ledger. Nothing short of selecting rows as a user who should not see
them can tell the difference, and that falsification is one of the eight below.

The plan is computed — `10 + 4 × tenant tables + 1 × tables` — so a tenant table added
by a future migration is measured the day it lands. Ten fixed tests, then four per
tenant table and one per table:

| | Asserts |
|---|---|
| F1 | At least the nineteen tenant tables `0001`–`0004` applied were **measured** — the floor that stops a computed plan from being satisfied by measuring nothing |
| F2 | `authenticated` is neither superuser nor `BYPASSRLS`, **and the session user is** — the asymmetry the whole suite rests on |
| F3 | Every measurement ran under `set role authenticated`, from what the pass **recorded**, not from what the file says |
| F4 / F5 | Two owners of two distinct workspaces, and **neither is a member of the other's** |
| F6 | Every table in `public` is tenant-scoped by a known column or named exempt — an unclassifiable table is one this suite is not testing |
| F7 | Every tenant table held rows in **both** workspaces when it was measured |
| F8 | `unit` is the single deliberate hole, and it is still the only one |
| F9 | `workspace_invite` was empty in the seed; the suite supplied its own rows |
| F10 | The session came back to its own role after ~40 `set role`s |
| per table ×2 | `T-read` — A sees none of B's rows, and B none of A's |
| per table ×2 | `T-all` — each sees **all** of its own rows: the test a **deleted policy** turns red, since RLS with no policy denies everything and the count collapses to zero |
| per table | `T-anon` — the signed-out caller is refused, and the refusal is recorded as a missing `GRANT` rather than a policy denial |

⚠️ **Nineteen tenant tables, not twenty.** `public` holds twenty base tables and `unit`
is the exempt one — `01`'s F3 and F5 already name it, and this file's F8 keeps naming it.

⚠️ **This suite opens a transaction and rolls it back, and `01` does not.**
`workspace_invite` is the one tenant table the seed leaves empty in **both** workspaces,
and *"A sees none of B's invites"* over zero invites is an assertion about nothing that
would stay green with the policy deleted. So the file writes one invite per workspace and
rolls back, which keeps `_teardown.sql`'s promise — the database the seed checks read
next is byte for byte what the reset produced. A failing suite never reaches the
`rollback`: psql stops on the exception `finish` raises and drops the connection, which
rolls it back anyway. Fixing the seed instead is the owner's to overturn and is recorded
in `docs/PLAN.md` task 3.2a; it is the more invasive option, because the seed checks and
the behavioural suites assert absolute counts over it.

**What this suite does not claim.** Nothing about writes — that a user in A is *rejected*
writing into B, and by which of the two mechanisms, is 3.2b. Nothing about locations:
owners were chosen precisely because they see every store of their own workspace, so the
tenant wall is tested with the store wall held open. `my_locations()` is 3.3's predicate.

**Eight falsifications**, each confirmed to fail the step with a non-zero exit before the
file was committed: a dropped `sale_line_select`; the `or true` leak above; `disable row
level security` on `provider`; `grant select on sale to anon`; an untenanted
`public.leaky`; owner A given a membership in workspace B; **the `set role authenticated`
removed**, so every count was measured as the session user; and **the fixture written for
one workspace only**. The last two are failures of the harness rather than of the schema,
and both are the vacuous green this file exists to refuse — one arriving through the
role, the other through an empty table.

## `supabase/vitest/` — the two-connection suites (plan tasks 3.7a, 3.7b)

**One npm workspace, `@tienda/db-concurrency`, driving two real connections through
`pg`.** §2.10's last row is the only one whose *Where* column says **"TypeScript, two
connections"**, and this is where it lives — the second JavaScript workspace in the
repository after `packages/money`, and the first thing in `db.yml` that reaches the
database through something other than `psql`.

**Why it cannot be pgTAP.** A single session cannot block on its own lock. Every
claim here is about two calls *in flight at once*, so a one-connection version passes
green with the mechanism deleted — the same trap that made
`supabase/tests/0005_allocation_concurrency.sh` a `.sh` rather than a `.sql`.

**FOUR SUITES (`ls supabase/vitest/test/`: `allocation-race`, `availability-race`, `idempotency`, `transfer-resend-race`), AND ONLY ONE OF THEM IS §2.10's.** ⚠️ *What follows was written when there were two and describes those two.* `idempotency.test.ts` is §2.10's
concurrency row (task 3.7a, below). `allocation-race.test.ts` is task **1.3b**'s claim
about `allocate_fefo()` — *"two concurrent allocations cannot oversell one batch"* —
which ran as the `.sh` named above until **3.7b** ported it here and retired the file.
⚠️ **They assert opposite outcomes on purpose.** §2.10's enforcement clause refuses
the loser; the allocator makes the loser **wait, re-read, and take the next lot**, so
both sessions succeed and 200 asked is 200 delivered. Neither claim implies the other.

**`allocation-race.test.ts` — seven tests over one race.** Two lots of 100 for one
variant at one store, P expiring first, and both sessions ask for exactly 100:

| | What it establishes |
|---|---|
| **1** | The fixture is two open lots of 100 and **FEFO offers P first** — asserted on the allocator's own three keys, not assumed |
| **2** | The second session is made to **wait, and the blocker is the first** — `pg_blocking_pids(b) = [a]`, observed while only the allocation `select` is outstanding |
| **3** | It is blocked **before it has written anything**: two movements exist, both receipts, and session 1's withdrawal is still uncommitted |
| **4** | Session 1 took **all of P**, the lot that expires first |
| **5** | Having waited, session 2 allocates **Q — not the lot session 1 emptied**. THE DISCRIMINATOR: waiting is not the property, re-reading after it is |
| **6** | **Neither lot was oversold** — both at zero, 200 asked and 200 delivered |
| **7** | And the §2.4 invariant survived the race — which proves less than it looks, because it holds in the oversold world too |

⚠️ **The invariant is blind to this defect, which is why the race is tested rather
than reasoned about.** Without `for update of bb` both sessions read P at 100 and both
allocate P: `P = -100, Q = 100`, every total still balances, and
`batch_balance_violations()` reports nothing. Confirmed by deleting the clause
(falsification W1, `docs/PLAN.md` task 3.7b) — three tests red, the shape printed as
`-100/100`.

**`idempotency.test.ts` — nine tests: three races over each of the three document
headers** (`sale`, `purchase`, `waste`), asserting §2.10's *"two identical calls, same
id → exactly one row"*:

| | What it establishes |
|---|---|
| **1** | The retry **blocks on the first call and then inserts nothing** — `on conflict (id) do nothing`, ADR-035 §2.6 decision 7 |
| **2** | Without `on conflict`, the retry is **rejected with `23505`**. ADR-035 §2.3: *"a duplicate primary key is an error, not a no-op"* — the sentence that made §2.6 specify semantics instead of assuming them |
| **3** | When the first call **aborts**, the waiter **inserts**, and the surviving row is the second one's. §2.6's clause is *"until the first commits **or aborts**"*, and only this branch tells an idempotent retry apart from one refused outright |

**The anti-vacuity guard is the point of the file.** All three are also true of two
calls that never overlapped — the second would find the row committed, insert
nothing, and the counts would come out identical. So each test first asserts
`pg_blocking_pids(b) = [a]`: not that *a* lock wait exists, but that the second
session is waiting on **the first**. Falsified by committing before the race starts,
and the suite goes red on all three headers.

⚠️ **It makes no RLS claim and does not try to.** Every connection is the `postgres`
superuser, which bypasses RLS — an isolation check run that way passes vacuously.
Isolation is `supabase/pgtap/02`–`05`, under `set role authenticated`.

⚠️ **The other half of §2.10's concurrency row is owed by step 4.** *"Two sessions,
last unit, **enforcement on** → exactly one succeeds"* needs the availability check
inside `record_sale`, which is `0017` — **applied 2026-09-03, plan task 4c-i**
(this line read `0006` until then, from the reservation the owner retired on the same
day). `workspace_setting.enforce_stock_default` exists in `0001` and defaults
`false`, and `product_variant.enforce_stock` in `0002` defaults null, so the path is
DORMANT rather than absent: the switch exists and nothing has flipped it.
⚠️ **The row is still owed**, now by plan task **4c-ii**, and `supabase/tests/0017`
falsification F6 is why it cannot be discharged here — deleting the enforcement
`for update` turns not one of that file's 35 checks red, because one session cannot
block on its own lock.
Two more of §2.6's four idempotency behaviours are `0007`'s for the same reason:
`already_recorded: true` is a return value, and the `payload_hash` discriminator
dead-letters into `failed_write`. See `docs/PLAN.md` task 3.7a.

**It runs LAST in `db.yml`, and unlike every step above it that is a hard
requirement rather than a convention.** The suite executes
`supabase/tests/_cleanup.sql` itself — the same file, not a copy — so the seed is gone
by the time its fixture exists. Moving it higher turns the job red rather than quiet
(every file in `supabase/checks/` has a pre-flight that refuses an empty database, and
pgTAP 02–07 assert absolute counts), but it turns it red for a reason that reads like
a schema defect, so the position is stated on the step.

**It needs no `psql`.** node-postgres speaks the wire protocol, so these suites run on
a machine that has never installed a Postgres client — which the schema owner's
machine is. The retired `.sh` was never once run outside CI, and that was the argument
that decided 3.7b: a suite about `allocate_fefo()` that only CI can run is a suite
nobody consults while changing `allocate_fefo()`, which is what step 4 does next.

⚠️ **Its script is `test:db`, not `test`.** The root manifest runs
`npm run test --workspaces --if-present`; a script named `test` here would make
`npm test` at the repository root fail on every machine without a database running.

## `supabase/checks/` — what is asserted over seed data (tasks 1.7, 2.1, 2.2, 2.4)

**One directory, one contract: these files run against the SEEDED database.** They
have their own step in `.github/workflows/db.yml`, and **it must stay between
`supabase db reset` and the suite loop.** More files live here than this paragraph names (`ls supabase/checks/`; it was four when this was written) — the §2.4
invariant (1.7), the margin view's reconciliation (2.1), the waste view's (2.2) and
the timezone column's (2.4) — and the step runs the
directory in name order rather than naming files, so a fifth costs no workflow edit.
Each file creates its own `_verify` scratch table and drops any previous one, so they
do not share state and their order does not matter.

That ordering is the whole reason the directory exists. `supabase/tests/_cleanup.sql`
runs before *every* suite and truncates every table but `unit`, so by the time the
first suite starts the seed is gone — and **`batch_balance_violations()` over an empty
database returns zero rows and passes.** An invariant check placed in `tests/` would
be green forever while checking nothing, which is the exact vacuous pass ADR-035 §9
exists to refuse. It is the same trap as running an RLS assertion as `postgres`.

`tests/_seed_invariant.sql` was rejected as the alternative: `_` already means
*harness, not a suite*, and this is neither.

### `0009_product_margin.sql` — 36 checks (task 2.1, extended by 2.4)

Covered in full under [`0009` — product margin](#0009--product-margin-and-the-design-gate-plan-task-21)
above. In outline:

| | What it establishes |
|---|---|
| **1–6, pre-flight** | The seed still holds what makes the rest discriminating: 1 000+ sale lines and sale movements, both tenants selling, three selling stores, tickets that were voided, weighed goods bought by the kilo, and both tax rates. **Fatal on its own** — if any fails, nothing below runs |
| **7–18** | Reconciliation against an arithmetic derived **without** the view's document join: revenue three ways, tax, COGS, quantity, every line and every movement in exactly one bucket, every `(store, product)` bucket, and the shop making a plausible amount of money |
| **19–23** | The ADR's three gate questions: consolidated equals the sum of the stores exactly, the top-ten query is one statement, the totals equal a ledger in which the voided pairs never happened, and a weighed product reconciles in grams |
| **24–25** | Two wrong implementations written out in full and asserted to **disagree**: skipping voids instead of letting them cancel, and costing at the latest purchase price instead of at the lot consumed |
| **26–31** | Access, under `set role authenticated`: the cashier who reads zero rows, the ungated copy of the same query that tells them their margin is 100%, the manager confined to their own tenant and reading the ledger's own numbers, and the other tenant's owner seeing none of it |
| **32–36** | The day boundary. ⚠️ **Rewritten by 2.4**: the bound the seed cannot cross is still pinned, but the view now hardcodes **no** zone — check 35 asserts it reads `location.timezone` — and check 36 is the counts-the-checks guard |

### `0011_waste_share_of_purchases.sql` — 56 checks (task 2.2, extended by 2.4)

Covered in full under [`0011` — waste against purchases](#0011--waste-against-purchases-and-the-ratio-that-is-not-a-column-plan-task-22)
above. In outline:

| | What it establishes |
|---|---|
| **1–9, pre-flight** | The seed still holds what makes the rest discriminating: 100+ waste movements and lines, 500+ delivery lines, both tenants wasting, three wasting stores, a voided document on **both** sides, every void landing on a *later* local day than what it cancels, weighed goods, both tax rates, and **all three denominator failures present in the ledger**. **Fatal on its own.** ⚠️ It is computed from the base tables, never from the view — a pre-flight that reads the object under test goes red with a message blaming the seed |
| **10–21** | Reconciliation against an arithmetic derived **without** the view's document join: waste cost and quantity, purchases three ways, every movement and every delivery line in exactly one bucket, every `(store, product)` bucket, the document snapshot reconciled against the ledger and shown to differ, every waste line shown to have moved stock, and the shop wasting a plausible fraction of what it buys |
| **22–29** | The division: the view reproduces the ledger's month-grain buckets, then each of the three denominator failures pinned to a **named product in a named month**, the `> 0` guard shown to yield null for all three and never a negative, and the report query run for real |
| **30–36** | The ADR's three gate questions, plus two bounds the seed cannot yet falsify (the transfer distortion, the location join key), plus the reversal claims — money equal to a pairs-never-happened ledger over the window, buckets differing at day grain, and the row that survives at zero |
| **37–43** | Seven wrong implementations written out and asserted to **disagree**: inner join, `nullif` instead of `> 0`, a gross denominator, costing at the latest purchase price, skipping voids, averaging the ratios, and an unscoped denominator |
| **44–50** | Access, under `set role authenticated`: the cashier who reads zero rows, **the reason** read out of both base tables as that cashier, the half-gated copy that lies to them, the manager confined to their own tenant, and the other tenant's owner seeing none of it |
| **51–56** | The day boundary. ⚠️ **Rewritten by 2.4**: what was a drift guard — *`0009` and `0011` carry the same literal* — is now the stronger claim that **neither hardcodes one at all**, so there is nothing left to drift. Plus the seed's pinned bound, every bucket being a day the store traded in **its own** zone, and the counts-the-checks guard |

### `0012_location_timezone.sql` — 35 checks (task 2.4)

Covered in full under [`0012` — the shop timezone](#0012--the-shop-timezone-and-the-boundary-becoming-reachable-plan-task-24)
above. In outline:

| | What it establishes |
|---|---|
| **1–5, pre-flight** | A multi-store shop whose locations **all still carry the column's default**, every stored zone a canonical name, and the default still the literal `0009` and `0011` hardcoded. **Fatal on its own** — without it, a bucket that moves below could be somebody else's and the restoration would write back the wrong value |
| **6–7** | ⚠️ **Applying `0012` moved nothing.** Both views' buckets recomputed with the old hardcoded literal and asserted identical — the property that makes this safe to apply to a live shop |
| **8–14** | The guard: an unknown zone, a non-canonical spelling of a real one, a fixed offset and an empty string are all refused **on write**; the trigger is scoped `update of timezone`; nothing above left a mark; and a new store gets the default without naming the column |
| **15–18** | ⚠️ **The falsification 2.1 and 2.2 could not perform.** Centro moved to `America/Hermosillo` — the real Sonora case — moves 6 delivery documents into different buckets, moves **nothing** at the other two stores, creates and destroys **no money**, and restores exactly |
| **19–23** | Margin reads the column too. ⚠️ Check 19 **pins the limitation**: no Mexican zone moves a sale in this seed. So an extreme zone (UTC+14) is used, 380 sales move, the other stores do not, revenue and cost are conserved, and both views are shown to bucket the moved store from the **one** column |
| **24–30** | Access: a manager reads the boundary and cannot move it; an owner can; the guard still refuses the owner an unknown zone; and the owner's committed change is undone and asserted undone |
| **31–35** | Everything restored, asserted against the baseline **both ways**, plus ⚠️ **the check that counts the checks** — see below |

**⚠️ THE CHECK THAT COUNTS THE CHECKS, AND WHY ALL THREE ANALYTICS FILES NOW CARRY
IT.** `chk()` records its verdict by INSERTING into `_verify`, so a section wrapped in
`begin … rollback` throws its own results away — and the file still prints *all N
checks passed* with a quietly smaller N. **This file shipped with exactly that bug for
one draft**: four access checks vanished between 23 and 28 and the summary line said
28 rather than 32. It was caught by reading the printed table rather than the summary,
which is the same discipline the working agreement demands of a CI tick.

`_verify.n` is a serial and a sequence is non-transactional, so a rolled-back `chk()`
burns its number and leaves a gap. `max(n) = count(*)` detects it. It was added to
`0009_product_margin.sql` and `0011_waste_share_of_purchases.sql` at the same time —
both use `begin … commit` for their access sections and are correct today, and this
makes the requirement structural instead of remembered.

### `seed_invariant.sql` — 18 checks

| | What it establishes |
|---|---|
| **1–8, pre-flight** | There is a ledger worth checking: 1 041 batches, 3 514 movements, **both** tenants with real volume, three stores, negative movements as well as positive, every reason the invariant leans on, transfers paired out-for-in, compensating movements present, and the designed negative lots still negative |
| **9–10** | The §2.4 invariant: the projection agrees with the ledger for every batch, and every batch **has** a projection row |
| **11–12** | `rebuild_batch_balance(workspace)` rebuilds exactly that tenant and leaves every other tenant's row untouched, `updated_at` included |
| **13–15** | `rebuild_batch_balance()` reproduces all 1 041 rows from `stock_movement` alone, one per batch, and the invariant is still clean afterwards |
| **16–18** | The projection is corrupted two ways, both are detected and named, and the rebuild repairs both |

**⚠️ THE PRE-FLIGHT IS FATAL ON ITS OWN.** If any of the first eight fails, the file
raises and checks 9–18 never run. Without that, an empty database reaches a `\gset`
that found no rows and dies with a psql meta-command error a hundred lines from the
cause — or worse, passes. The message it raises instead names the problem: *"THE SEED
IS NOT IN THIS DATABASE, or it no longer exercises the ledger."*

**⚠️ IT DOES NOT ASSERT THAT NO LOT IS NEGATIVE.** Seven are, legitimately — two from
1.6b's oversales and five from the delivery 1.6c voided after it had been sold through.
v1 records stock and does not enforce it (§2.6). The invariant asks whether the
projection agrees with the movements; *"no lot is negative"* is a different claim, it
is false, and it is false on purpose. Check 8 asserts the opposite: that those
negatives **survive**, because a seed that quietly lost them would make every
shortfall claim downstream vacuous.

**Floors and shapes, not row counts.** The pre-flight asks for *at least* 500 batches
and 2 000 movements. The seed files pin their own exact totals; restating them here
would mean editing a CI-adjacent file every time a truck changes.

### The check demonstrates its own teeth, every run

Checks 16–18 corrupt the projection on purpose and confirm the corruption is caught.
That is deliberately not a one-off someone did locally and wrote down — it costs about
a second and it means a green here is never a green from a check that cannot go red.

**CI applied `0001`–`0010` from scratch, ran all 18 seed invariant checks and all
five suites green on 2026-08-19**, run [32316689915](https://github.com/bersermi/RetailerManagementTool/actions/runs/32316689915) on PR
[#16](https://github.com/bersermi/RetailerManagementTool/pull/16) — *all 18 seed
invariant checks passed*, *1 seed invariant file(s) ran*, then *all 39*, *all 54*,
*all 55*, *all 9* and *all 46 checks passed*. Read from the job log rather than from
the green tick, and the **step order was read there too** — `Seed invariant (ADR-035
§2.4)` sits between `Show applied schema` and `Behavioural checks`, which is the one
thing about this file that cannot be checked from its own output.

### Four falsifications, run by hand on top of that

| Falsification | Caught by |
|---|---|
| **Run the whole file over an empty database** — the trap `docs/PLAN.md` named for this task | *"THE SEED IS NOT IN THIS DATABASE… (8 of 8 pre-flight check(s) failed)"*, and nothing below it ran |
| A real projection drift, present before the file started | *"019f3645…: movements=34.000 projected=31.000"*, and the rebuild comparison independently |
| `rebuild_batch_balance()` reimplemented to **ignore its workspace argument** | *"rebuilt 1041 rows"* against the 177 that tenant owns, plus the other tenant's rows no longer matching |
| Every negative lot topped back up with a legitimate `adjustment` movement | *"0 lot(s) below zero"* — **and only that check**, with `batch_balance_violations()` still at 0 |

The last row is the one worth reading. The ledger stayed perfectly consistent, so the
invariant itself could not see the loss. Something has to.

**And the falsification found a defect in the check.** The first draft asserted
`count(distinct reason) = 5` and went red the moment an `adjustment` movement appeared
— a legal sixth reason that `adjust_stock` writes in `0006`. It now asserts
**containment**: the five reasons the invariant leans on are all present, not that
nothing else ever is.
