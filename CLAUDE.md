# Tienda — retail management tool

Multi-tenant retail operations for small Mexican retailers. Postgres (Supabase) +
React Native (Expo). MXN, IVA, LFPDPPP — not GDPR, CFDI out of scope. **The names, since the
owner's ruling of 2026-11-22 (the plan's Step 13):** the shop app is **Wera Tienda** (`app/`; under its
icon too from Wera 1.2.0, `13.4`), the fondas' **Wera Cocina** (`cocina/`), and the neighbours' **Wera**
(`itacate/`, once *Itacate*) — new prose says *Wera (vecinos)* wherever *Wera* alone could mean either.
The repo, the folders, the ids, the schemes and the `@tienda/*` packages keep their names.

## Start here

**What is pending is on the board**, https://github.com/wera-mx/pendientes (private). One command says what is in progress, what is
next, what waits on the owner and which dates are near:

```
python3 scripts/tablero.py            # then: ver 14 · mover 14 "En curso" · poner 14 "Espera a" Bernardo · nueva Falla "…"
```

⚠️ **Start from `origin/main`, not from the folder as found:** `git fetch -q origin`, then a worktree of your own at `origin/main`.
Two sessions can share this checkout.

| File | What it is |
|------|-----------|
| [`docs/adr/ADR-035`](docs/adr/ADR-035-target-architecture-postgres-react-native.md) | The architecture. **If anything disagrees with the ADR, the ADR wins and the other file is the bug** |
| [`app/CLAUDE.md`](app/CLAUDE.md), [`cocina/CLAUDE.md`](cocina/CLAUDE.md), [`itacate/CLAUDE.md`](itacate/CLAUDE.md) | Each app's rules, loaded when a session opens its folder. The siblings' keep one page per subject in `docs/guias/`: **read the page before editing what it covers** |
| [`docs/CI.md`](docs/CI.md) | Which workflow fires on what, and how to read a run. **Read it before trusting a green, or adding a check** |
| [`docs/HANDBOOK.md`](docs/HANDBOOK.md) | What the app does and what the owner runs by hand. Edit it when one of those changes |
| `~/RetailerToolDev/wera-vision/CLAUDE.md` | The owner's private notes. **Read it first for anything about Wera Cocina, Wera (vecinos) or the backend they share**, and copy nothing from it here: no strategy, fees, prices or research, only what the code needs |

## The board

- **A card is the task.** Its *Origen* holds the old plan's row whole, with the rulings behind it. Take one marked **Lista** that
  waits on nobody, move it to **En curso** first, and take nothing another session has there.
- **Merged is not sent.** After the merge: **Falta enviar** if it still has to reach a phone, the database or a store; **Hecha** only
  when somebody read it where it is used. Say on the card what looked at it.
- **Pending work is written on the board and nowhere else**: not in a file here, not in a pull request that only records a state.
  A bug found on the way is a new card (*Falla*), not a paragraph.
- **A question for the owner goes on its card**, with a recommendation and the argument against it, and *Espera a* set. When he
  answers, write his words there. A ruling that changes the business also goes to wera-vision's `negocio/decisiones.md`.
- **This repository is public and the board is not.** A pull request names its card as `wera-mx/pendientes#14`, never with *closes*:
  GitHub would mark it done at the merge. Nothing private from a card is pasted here.
- **No person's name, phone, email or screenshot of a customer** goes on a card.
- **What was decided before 2026-12-25** is in `docs/plan/archive/`: `grep -n '<old id or word>' "$(bash docs/checks/plan-corpus.sh)"`.
  Closed is not wrong: for several screens it is the only record. Nothing is added there.
  The system before this one (Power Platform) left this repository; an old file that cites `archive/power-platform/` means it.
- **Never write a count, or the next task, into this file.** Nothing checks it, so it goes stale; give the command that measures it.

## Rules that are not negotiable

- **A file is not evidence; a green CI run is.** Every schema claim traces to a migration CI
  has applied (ADR-035 §9).
- **A green CI run is not a deploy.** Each check builds and deletes its own Postgres; the
  database a phone talks to is reached only by hand. **Say which you have evidence about: the
  schema, the code, or the shop.**
- **Deploying the database** — in no workflow on purpose: a deploy from CI would hold the
  database password, which no token scope limits, and the deploy check's answer depends on the
  world rather than the diff (`supabase/README.md`). Supabase tokens can now be scoped to
  one project (its docs, read 2026-10-27), so the old premise is gone; the decision is not:

  ```
  supabase db push                            # applies what the remote is missing
  bash docs/checks/5R-f-schema-deployed.sh    # proves it landed: version numbers, and the walls (grants) — not the rest of the schema
  ```
- **The one Edge Function deploys separately** — `supabase/functions/apple-revoke` (ADR-035
  §2.2: it tells Apple when an account made with Apple is deleted, and stores nothing).
  `db push` does not carry it, and nothing fails when it is missing:

  ```
  supabase functions deploy apple-revoke --use-api   # raise BUILD in its index.ts with every change
  bash docs/checks/5R-k-function-deployed.sh    # the hosted build is the merged one, and it holds its key
  ```

  Its three secrets are the owner's (`supabase/README.md`). **A second function needs a ruling** —
  and push is not a reason for one: a push to a phone is sent from Postgres through `pg_net`, as
  the Discord line is (ADR-035 §2.2, ruled 2026-10-27).
- **The owner's Discord alerts need their webhook set by hand** (`0070`: a line when somebody
  makes an account or opens a shop — or a kitchen, since `0072`). It lives only in the hosted Vault as
  `discord_avisos_webhook`; `db push` does not carry it, and nothing fails without it:
  `bash docs/runbooks/set-discord-webhook.sh` — and with `vecinos` or `cocina`, that app's own channel of what it
  is used for (`0153`). **A message names nobody** — a name is an aviso
  change first.
- **Expo's push security is ON** (since `10.5b-v-iii`, on the `wera-app` account): Expo refuses
  every push without that account's access token, which lives only in the hosted Vault as
  `expo_push_access_token` (the robot user `push-sender`'s). `db push` does not carry it, and
  nothing fails visibly without it — **every message of both apps is refused, silently**. Replace
  it with `bash docs/runbooks/set-expo-push-token.sh`, prove it with
  `bash docs/checks/10.5b-v-iii-push-security.sh <file with a test phone's push token>`; to stop
  using it, the setting off FIRST, then the secret.
- **The site deploys itself on merge** (`site.yml`). `bash docs/checks/5R-d-ii-site-live.sh`
  proves what tu-wera.com is serving; nothing runs it but a person.
- **`store/` is read by no workflow, and `brand/` only where a suite holds an app's copy to its source** (the
  trades' drawings; since `11.6` Wera's colours and Archivo, in `app.yml`'s filter; since `11.7-i` the colours in `cocina-itacate.yml`'s too, since `11.7-ii` Mansalva, since `11.8-i` the counter's objects (`brand/mostrador/objetos.json` and `png/`), since `11.8-ii` their motions (`movimiento.json`), and since `11.10-i` the icon font and Google's G, since `11.10-iii` WhatsApp's glyph (`brand/iconos/WeraIconos.*` and `brand/marcas/**`), and since `11.10-ii` the drawings (`brand/dibujos/png/**`, `dibujos.json`), in both workflows' filters): the text a person pastes
  into the two stores' consoles, and the mark. `store/README.md` ties each store answer to what backs it.
- **Migrations are append-only once applied.** Fix forward with a new numbered migration;
  numbering is fixed in [`supabase/README.md`](supabase/README.md). The newest is
  `ls supabase/migrations/*.sql | tail -1`. `0006`, `0007` and `0150` are permanent holes, so never
  infer the count from the highest number. Every migration has a row in that README's table
  (nothing checks it) — match the backticked filename anywhere in the line, because two rows
  are wrapped in links.
- **A migration keeps every build in the field working** (ADR-035 §2.2, ruled 2026-10-27): it
  adds — a table, a defaulted column, a function, an argument with a default — and never drops
  or renames what a build still in use calls, because every app's builds and every offline
  outbox call this one database. A signature changes by drop and re-create with the new
  argument defaulted (`0064`), never by an overload. **`docs/checks/field-rule.sh` holds it in
  CI** (`db.yml`): everything a signed-in phone could reach before the change must still answer
  after it, and a migration that removes something says why on a line of its own —
  `-- field-rule: breaks <kind> <key> — <why no build in use calls it>`. It proves a call is
  still found, not what it does; that half is still the session's.
- **A new function revokes `from public, anon`, never `from public` alone**, and grants
  `authenticated` only what a client calls — **and names that function in
  `supabase/pgtap/_walls.sql`'s list in the same PR.** That file is the walls as one query, run
  by CI (F12 of `01_rls_coverage.sql`) and on the hosted project (`5R-f`, group 7): until `0071`
  the hosted defaults granted the client roles everything and CI's nothing, so only reading the
  shop shows the shop (ADR-035, its revisions of 2026-10-27).
- **A person with no membership — Itacate's buyer — is denied by every policy**, and none is
  ever written that names her; what she reads of other businesses goes through one
  `security definer` function, and nothing is readable without an account (ADR-035 §2.7).
- **RLS is bypassed by the `postgres` superuser.** An isolation check run as superuser passes
  vacuously — test under `set role authenticated`.
- **A view is invisible to the RLS guard** (`01_rls_coverage.sql` joins `relkind = 'r'`).
  ADR-035 §2.7 keys invoker vs definer on where the fence is; `waste_reason_line` is the only
  `security definer` view and `supabase/tests/0041_waste_reason_line.sql` asserts it, so a
  second needs a ruling.
- **An RLS UPDATE refusal is a 200 with zero rows**, not a 403 — `.single()` surfaces it
  (PGRST116).
- **Never edit `graphify-out/`** — it is generated.

## Domain vocabulary

Spanish module names are the domain language, not a translation layer: Comprar (buy),
Vender (sell), Productos (catalog), Proveedores (providers), Merma (write-offs — *Desperdicio* until the owner's ruling of 2026-10-20; the route and code keep `desperdicio`), Números
(reports). `workspace` is the tenant; `location` is the store — they are not the same thing,
and conflating them is a one-way door (ADR-035 §2.3). A fonda (Wera Cocina) is a workspace
too; a buyer (Itacate) is no workspace's member (§2.7).

## Working agreement

One card per session. **Estimate difficulty first and write on the card what the estimate found.**

- **`M` and `L` are one sitting; `XL` splits on size** (owner, 2026-09-24). A split at `M`/`L`
  must name a non-size reason on its card: half is gated on an owner decision, the card carries
  two failure classes one of which is invisible here, or the deferral test separates
  look-questions not yet answerable. Full argument: *Working agreement* in `docs/plan/archive/plan-through-2026-12-25.md`.
- **Stop and ask before a one-way door** — a migration or anything else that changes the
  database's shape, a rule about who may see or do what, anything the seed bakes in, anything
  that changes what a shopkeeper, a fonda or a neighbour sees or types — unless his rulings in
  wera-vision's `negocio/decisiones.md` or the family-shell page already decide it. A notification
  question (what is sent, to whom, when, what is counted) is his product analyst's: the card waits
  on her. When he cannot answer, leave the question on the card with a recommendation and carry on with what does not depend on it. (The
  owner's standing prompt; written here on 2026-10-13, because a session he starts without
  that prompt is bound by this file alone.)
- **Merging is automated.** Push, open the PR, wait for CI, **read the job log**, and on green
  run `gh pr merge` without asking — a migration he has ruled on included.
- **Never merge red, and never on a green tick alone** — a tick is also what a silently
  skipped step looks like. Confirm the checks by name in the log.
- **Report every decision made on the owner's behalf**, in the closing message and the PR body.
  Flag loudly the ones cheap now and expensive later — anything a migration or the seed bakes in.
- **A paid provider's change goes on his private price sheet** — a new provider, a new paid call, or a change in how often one is
  made also updates `negocio/costos.md` in `~/RetailerToolDev/wera-vision` (committed and pushed there). Prices never go in this
  public repository.
- **Merging is not deploying.** A session that merges a migration owes `supabase db push` and
  a green `5R-f-schema-deployed.sh`, or a sentence to the owner saying why not. A change to
  the Edge Function owes its own deploy and `5R-k-function-deployed.sh`, the same way.

Local database: `supabase start` then `supabase db reset`. Add
`-x realtime,storage-api,imgproxy,kong,mailpit,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor`
to bring up only what a migration reset needs.

## graphify

A knowledge graph lives in `graphify-out/` over TypeScript, Markdown, SQL and shell. It is **AST-only** —
no semantic layer, since no `GEMINI_API_KEY` / `GOOGLE_API_KEY` is set — so it tells you
**where** something is, never what it means. Read the node count from `graphify-out/graph.json`
if it matters; never quote one here.

- For codebase questions, first run `graphify query "<question>"`; `graphify path "<A>" "<B>"`
  for relationships, `graphify explain "<concept>"` for a concept. If `graphify-out/wiki/index.md`
  exists, use it for navigation. Read `graphify-out/GRAPH_REPORT.md` only for broad review.
- **For what was DECIDED, grep the corpus**, not the graph.
- `docs/plan/archive/` is indexed. Never add a bare `archive/` to `.graphifyignore`: it silently drops it.
  Check a result's `src=` before citing it as current.
- SQL is indexed (tables, functions, triggers, views, CTEs). **`create policy` is not** — read
  `supabase/migrations/` or ask the database, and **grep case-insensitively**: every policy is
  written lower-case, so `grep 'CREATE POLICY'` returns nothing.
- After modifying code, run `graphify update .` (the git hooks do it on `main`).
- Every subagent prompt that involves code exploration must repeat these rules.
