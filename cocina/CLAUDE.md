# `cocina/` — Wera Cocina, the fondas' app

Loads when a session touches `cocina/`. Lane **Cocina** of `docs/PLAN.md`'s Step 10: a fonda
publishes her surplus meals (*itacates*, `10.4`) and reserves shops' offers (`10.6`). A fonda is a
**workspace**, like a shop (ADR-035 §2.3); what a buyer reads goes through §2.7's one door.
Since the owner's ruling of 2026-11-22 (Step 13) its sentences call the neighbours' app **Wera** (once
*Itacate*) and the shop app **Wera Tienda** — `test/palabras.test.ts` holds it; keys such as `enItacate`
and the comments keep the old word. The root `CLAUDE.md` holds what is not app-only; **nothing checks this file**, so it carries
commands, never counts. Its twin is `itacate/CLAUDE.md` — most rules here are in both.

**A Step 10 task reads `~/RetailerToolDev/wera-vision/CLAUDE.md` first** (the owner's private
notes) and copies nothing from it here.

## Read the page of what you are about to touch

This file loads whole every time a session opens the folder, so it holds only what is true of every task here.
The rest is one page per subject. **Read the page before editing what it covers, not after.**

| Before you touch | Read |
|---|---|
| Publishing an offer, her reminder, and what a neighbour will see | [`docs/guias/cocina/publicar.md`](../docs/guias/cocina/publicar.md) |
| Making a kitchen, its address and the map she moves | [`docs/guias/cocina/su-cocina.md`](../docs/guias/cocina/su-cocina.md) |
| Her page and her photos | [`docs/guias/cocina/su-pagina.md`](../docs/guias/cocina/su-pagina.md) |
| Her way out: deleting the account, or only the kitchen | [`docs/guias/cocina/borrar-cuenta.md`](../docs/guias/cocina/borrar-cuenta.md) |
| What each module in `src/api/` claims, and the check that holds it | [`docs/guias/cocina/contratos.md`](../docs/guias/cocina/contratos.md) |
| Builds, the runtime, EAS values, updates, the icon, the EAS project | [`docs/guias/cocina/compilar-y-enviar.md`](../docs/guias/cocina/compilar-y-enviar.md) |
| The family shell, the tabs, *Hoy*, the look, the words | [`docs/guias/cocina/pantallas.md`](../docs/guias/cocina/pantallas.md) |
| Reservations, the handover, and the counter with no signal | [`docs/guias/cocina/apartados.md`](../docs/guias/cocina/apartados.md) |
| *Pedidos*: her orders at the counter, by telephone and from the apps | [`docs/guias/cocina/pedidos.md`](../docs/guias/cocina/pedidos.md) |
| *Caja*: her cash, opened, moved and counted; *Quién hizo qué* | [`docs/guias/cocina/caja.md`](../docs/guias/cocina/caja.md) |
| *Impresora de tickets*: the ticket on paper, by Bluetooth | [`docs/guias/cocina/impresora.md`](../docs/guias/cocina/impresora.md) |
| *Insumos*: what there is in the kitchen, counting it, and the list of what is missing | [`docs/guias/cocina/insumos.md`](../docs/guias/cocina/insumos.md) |
| *Sucursales*: more than one place, which one the phone is at, each one's prices, and what was not kept | [`docs/guias/cocina/sucursales.md`](../docs/guias/cocina/sucursales.md) |
| Her settings, her offers' − and +, her choices and the nudges | [`docs/guias/cocina/ajustes.md`](../docs/guias/cocina/ajustes.md) |
| Helpers, their codes, and joining a kitchen | [`docs/guias/cocina/ayudantes.md`](../docs/guias/cocina/ayudantes.md) |
| The camera that scans, and the QR | [`docs/guias/cocina/camara-y-qr.md`](../docs/guias/cocina/camara-y-qr.md) |
| The loyalty card and the wheels | [`docs/guias/cocina/tarjeta.md`](../docs/guias/cocina/tarjeta.md) |
| *Tus números* and *Promociones* | [`docs/guias/cocina/numeros-y-promociones.md`](../docs/guias/cocina/numeros-y-promociones.md) |

## Measure, don't remember

```
npm --prefix cocina test                  # the runner's tally — identity, permissions, sign-in's rules, the runtime both ways
npm run typecheck --workspace @tienda/cocina
bash docs/checks/wera-runtime.sh          # after ANY install here: Wera's runtime must not move
bash docs/checks/10.4b-iii-a-cocina-contract.sh   # against a local `supabase start`: the kitchen read, making one, deleting one alone and deleting the account, as the schema answers
bash docs/checks/10.4b-iv-a-listing-contract.sh   # the same stack: her list, publishing (each line's keys), a retry, withdrawing
bash docs/checks/5R-k-apple-revoke-contract.sh     # the same stack: the function that tells Apple, served, with Wera's body, this app's and Itacate's
bash docs/checks/10.5-i-a-kitchen-photos-contract.sh   # the same stack WITH Storage started before the reset: her page and the bucket `cocina`, by this app's names — what a neighbour opens, what her kitchen deletes (`0090`)
bash docs/checks/10.5b-iv-a-handover-contract.sh      # the same stack: her kitchen's reservations, who reserved each, the handover and her thumb, by apartados.ts's names — and her queue's claims, by cola.ts's; and her kitchen's sealing secret, by sello.ts's
bash docs/checks/10.5b-iv-c-settings-contract.sh      # the same stack: her settings, her stars, each dish's ways, − and +, and the read before a deletion, by ajustes.ts', calificaciones.ts', listing.ts' and account.ts' names
bash docs/checks/10.9a-i-features-contract.sh         # the same stack: what her kitchen uses, Wera's switch, Cuéntanos, and the door's word on it, by servicios.ts' names and Itacate's
bash docs/checks/10.9b-ii-team-contract.sh            # the same stack: a helper joining by her owner's code (invitar.ts' names), her role, who works at her kitchen, Quitar and Salir (equipo.ts') — as a real owner and a real helper
bash docs/checks/10.9d-i-following-contract.sh        # the same stack: Te siguen N by seguidores.ts' names, as the fonda, beside Itacate's following
bash docs/checks/10.9e-i-card-contract.sh             # the same stack: the loyalty card by tarjeta.ts' names — Activar, a phone's code, a scan, a stamp, a reward, Cerrar — beside Itacate's
bash docs/checks/10.9f-numbers-contract.sh            # the same stack: her numbers by numeros.ts' names, as the owner, after a plate reserved in Itacate and handed over here — one visit
bash docs/checks/10.9g-i-promotions-contract.sh       # the same stack: promotions by promociones.ts' names — made, three at once, ended, undone — an offer joining one by listing.ts', the door's band by Itacate's; and `0094`'s alert to her followers, dark and on
bash docs/checks/10.5b-v-ii-push-contract.sh          # the same stack: her phone's messages by push.ts' names — this phone's token stored and retired, her kinds by every key, her switch, a tap counted with nobody kept (nothing is sent)
bash docs/checks/10.5c-iii-consent-contract.sh        # the same stack: her answer to Novedades on the sheet's version (refused until the runbook's on 1 approves it), a campaign's tap
bash store/cocina-itacate/render.sh giros         # the nine trades' FLAT drawings, from brand/giros.svg into itacate/src/marca/giros/ (the neighbours' map pins since 11.10-ii) — and nothing else
TZ=UTC npm --prefix cocina test           # CI's zone: the window's arithmetic is local time, and the Mac is UTC−6
```

## Rules

- **Its id is `mx.wera.cocina`** — iOS bundle, Android package and the sign-in scheme, one
  string (`test/identity.test.ts`). It becomes permanent at the first store upload; changing it
  after that is a new app.
- **It starts from ADR-035 §2.11's table**, as Wera does: Expo Router under `src/app/`, TanStack
  Query for server state, `src/api/` one wrapper per RPC, Spanish in `src/strings.ts`, tests in
  `test/` that pin values and never render. A row that differs for this app is an amendment there.
  ⚠️ **`docs/CONVENTIONS.md` and `conventions-gate.sh` read `app/` only, decided by `10.4b-iii-a`**
  (the first row with real screens here): the page is written about Wera — density for elder
  shopkeepers, four environment values, money — and making that gate and its falsifier read a
  second app of a few files is process outgrowing product. This app's suite pins the rules that
  carry its risks instead (`test/data-layer.test.ts`): Postgres only through `src/api/` and a hook,
  `supabase.auth` in `AuthProvider` alone, `@/` imports, and no word on a screen outside
  `src/strings.ts`. Revisit when a junior is to write here (ADR-035 §3 gates hiring on that page).
- **Its data layer is Wera's, copied — each app's `@/` resolves to its own `src/`, so Cocina cannot
  import Wera's modules.** Every copy names its twin in its header (`app/src/lib/supabase.ts`,
  `app/src/auth/oauth.ts`, …), and a fix to one is a fix to both. What must not drift is held
  against Wera's FILES, not a second spelling: the sign-in sentences and the name's key
  (`test/auth-rules.test.ts` reads `app/src/strings.ts` and `app/src/auth/credentials.ts`, and
  `test/support.test.ts` runs Wera's `app/src/auth/support.ts` beside its copy, which is why
  `cocina-itacate.yml` fires on them). Two differences, decided: **its saved cache is three reads, bound
  without Wera's library** (`10.5b-iv-b`, the section *With no signal* below) — every read's key still carries
  the login (`kitchensKey`); and the way in
  **opens on *Crear cuenta***, because no doors came before it (`src/app/(auth)/entrar.tsx`) — since `10.5-v-d` the
  opening's two buttons (`(auth)/hola`) open it on the half she picked, *Ya tengo cuenta* with `cuenta=tengo`.
- **Sign-in leans on settings outside this repository** (the plan's status log, 2026-10-30): the
  hosted project's redirect list holds `mx.wera.cocina://**` — without it Google's sign-in hangs, with
  no error — and its Apple client ids hold `mx.wera.cocina`. Android delivers Google's redirect to
  the router as well as to the browser session, which is what `src/app/auth/callback.tsx` is for.
- **It is also a page on a computer** (plan 16.2) — `app/CLAUDE.md`'s last rule holds here word for word. The wide window's
  rule is `src/theme/ventanaAncha.ts`, its menu `src/navigation/menu.ts`: a service enters at the bottom, in the order she
  turned it on. Her queue there is `src/lib/almacenDeCola.web.ts`, held by
  one window. Both maps are a sentence there (`MapaPunto.web.tsx`, `MapaFijo.web.tsx`): `react-native-maps` has no web.
