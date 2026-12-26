# `itacate/` — Wera (vecinos), the neighbours' app — once Itacate

Loads when a session touches `itacate/`. Lane **Itacate** of `docs/PLAN.md`'s Step 10: a
neighbour reserves an itacate nearby and collects it in person with a 3-digit code (`10.5`).
**She is no workspace's member**: every policy denies her, and what she reads of other businesses
goes through one `security definer` function (ADR-035 §2.7). **Its name is *Wera*** since the owner's
ruling of 2026-11-22 (the plan's Step 13): every sentence it shows, the name under its icon and its two
permission sentences (`test/palabras.test.ts` holds them); the folder, the ids (`mx.wera.vecino`), the
scheme, the slug, the database's `'itacate'` and the comments keep the old word. The root `CLAUDE.md` holds what is not app-only; **nothing checks this file**,
so it carries commands, never counts. Its twin is `cocina/CLAUDE.md` — most rules here are in both.

**A Step 10 task reads `~/RetailerToolDev/wera-vision/CLAUDE.md` first** (the owner's private
notes) and copies nothing from it here.

## Read the page of what you are about to touch

This file loads whole every time a session opens the folder, so it holds only what is true of every task here.
The rest is one page per subject. **Read the page before editing what it covers, not after.**

| Before you touch | Read |
|---|---|
| What each module in `src/api/` claims, and the check that holds it | [`docs/guias/itacate/contratos.md`](../docs/guias/itacate/contratos.md) |
| Her way out: deleting the account | [`docs/guias/itacate/borrar-cuenta.md`](../docs/guias/itacate/borrar-cuenta.md) |
| Her location, the list, a kitchen's page, the map, Google | [`docs/guias/itacate/cerca-y-mapa.md`](../docs/guias/itacate/cerca-y-mapa.md) |
| Reserving, her hour, collecting, after the plate | [`docs/guias/itacate/apartar.md`](../docs/guias/itacate/apartar.md) |
| Her ticket and *Ya lo tengo* with no signal | [`docs/guias/itacate/sin-senal.md`](../docs/guias/itacate/sin-senal.md) |
| The family shell, the tabs, following, the card, promotions, the look | [`docs/guias/itacate/pantallas.md`](../docs/guias/itacate/pantallas.md) |
| Builds, the runtime, EAS values, updates, the icon, Apple | [`docs/guias/itacate/compilar-y-enviar.md`](../docs/guias/itacate/compilar-y-enviar.md) |

## Measure, don't remember

```
npm --prefix itacate test                 # the runner's tally — identity, permissions, sign-in's rules, her way out, the runtime both ways
npm run typecheck --workspace @tienda/itacate
bash docs/checks/wera-runtime.sh          # after ANY install here: Wera's runtime must not move
bash docs/runbooks/set-itacate-sign-in.sh --check   # the two settings outside this repository its sign-in needs, read back
bash docs/checks/10.4b-iii-a-cocina-contract.sh     # against a local `supabase start`: her way out's names held to Wera Cocina's, which the database answers
bash docs/checks/5R-k-apple-revoke-contract.sh      # the same stack: the function that tells Apple, served, with this app's body among the three
bash docs/checks/10.5-iv-a-door-contract.sh         # the same stack: the one door, every key the list reads, asked as a neighbour
bash docs/checks/10.5b-iii-a-reserving-contract.sh  # the same stack: reserving, giving back, collecting, her stars and her standing, by apartados.ts's names
bash docs/checks/10.9a-i-features-contract.sh       # the same stack: the door's `features`, by cocinas.ts's key and names, beside Wera Cocina's servicios.ts
bash docs/checks/10.9d-i-following-contract.sh      # the same stack: Seguir, the bell and her list by siguiendo.ts's names, and Te siguen N by Wera Cocina's seguidores.ts
bash docs/checks/10.9e-i-card-contract.sh           # the same stack: her loyalty cards by tarjeta.ts's names — her phone's code, a kitchen's card, her scan, her claim — beside Wera Cocina's
bash docs/checks/10.9g-i-promotions-contract.sh     # the same stack: the door's promotions and each offer's mark by cocinas.ts's names, beside Wera Cocina's promociones.ts
bash docs/checks/10.5b-v-ii-push-contract.sh itacate/src/api/push.ts PUBLICO   # the same stack: her phone's messages by push.ts's names — token stored and retired, her kinds by every key, the bell's switch, a tap
bash docs/checks/10.5c-iii-consent-contract.sh itacate/src/api/push.ts         # the same stack: her answer to offers on the sheet's version (refused until on 1 approves it), a campaign's tap
TZ=UTC npm --prefix itacate test          # CI's zone: the list's days and windows are local time, and the Mac is UTC−6
bash store/cocina-itacate/render.sh itacate-icono   # the iPhone's icon, the cow on the blue — and nothing else (native on the iPhone)
```

A signed-in screen is seen only on a **debug build against the local database** (a session may not sign in on the live
one): `npx expo prebuild -p android --no-install` in `itacate/` (gitignored, nothing tracked changes), the local proxy's
`cert.pem` trusted in `android/app/src/main/res/` (`raw/` + `xml/network_security_config.xml` with cleartext allowed for
Metro), `./gradlew :app:assembleDebug -PreactNativeArchitectures=arm64-v8a` (about four minutes on 2026-11-06), Metro
from `itacate/` with the two local `EXPO_PUBLIC_SUPABASE_` values in the shell, and `debug_http_host` in the app's
`shared_prefs`. It replaces the test build's copy on the emulator (another signature): reinstall that copy from
`~/RetailerToolDev/wera-builds/` and `pm clear` it before watching an update arrive.

## Rules

- **Its id is `mx.wera.vecino`** — iOS bundle, Android package and the sign-in scheme, one
  string (`test/identity.test.ts`). It names the role, not the app, so the IMPI search can rename
  the app without touching it. It becomes permanent at the first store upload.
- **It starts from ADR-035 §2.11's table**, as Wera does: Expo Router under `src/app/`, TanStack
  Query for server state, `src/api/` one wrapper per RPC, Spanish in `src/strings.ts`, tests in
  `test/` that pin values and never render. A row that differs for this app is an amendment there.
  ⚠️ **`docs/CONVENTIONS.md` and `conventions-gate.sh` read `app/` only, decided for Itacate by
  `10.5-iii-a`** (its first real screens), as `10.4b-iii-a` decided for Wera Cocina: the page is
  written about Wera, so this app's suite pins the rules that carry its risks instead
  (`test/data-layer.test.ts`): `supabase.auth` in `AuthProvider` alone, the live client imported by
  it alone, `@/` imports, and no word on a screen outside `src/strings.ts`.
- **Its data layer is Wera's, copied — through Wera Cocina's copies, which it matches** (`10.5-iii-a`).
  Each app's `@/` resolves to its own `src/`, so every copy names both twins in its header
  (`app/src/lib/supabase.ts`, `cocina/src/lib/supabase.ts`, …), and a fix to one is a fix to all
  three. What must not drift is held against **Wera's FILES**: the sign-in sentences and the name's
  key (`test/auth-rules.test.ts` reads `app/src/strings.ts` and `app/src/auth/credentials.ts`), and
  the support link (`test/support.test.ts` runs Wera's `app/src/auth/support.ts` beside its copy).
  Decided, as Wera Cocina's: **no persisted cache**, and the way in **opens on *Crear cuenta***. Its
  own: **two rooms** — the way in (`(auth)`) and the app (`(vecino)`), a session the whole answer,
  because a neighbour is no business's member and nothing is read to decide (`@/auth/guard`);
  **one time limit**, 30 s, since Itacate sends no photo; and **three reads** — her own owner
  memberships, for her way out (`10.5-iii-b`), the one door (`10.5-iv-a-i`), and the kitchens'
  trades' names (`kitchen_giros()`, `10.5-iv-a-ii`: the catalogue, no business's rows) — inside the
  session, keyed on the login. ⚠️ **Nothing of a read is kept on the phone's disk**: the
  kitchens' photos too are drawn from memory (`@/ui/Foto`'s `cachePolicy="memory"`), so a
  deleted kitchen's photos leave every neighbour's reach at once, as Wera Cocina's aviso promises.
  ⚠️⚠️ **One exception since `10.9j-ii-a`, by his ruling J1 of 2026-11-20: her tickets still to collect**
  (`@/lib/boletos`, the section *With no signal* below) — never her history, never a photo.
  ⚠️ **And since `10.9p-v`, his word of 2026-12-24, her cards and the kitchens she follows** (`@/lib/guardadas`, the same guide):
  drawn only when the phone has nothing newer, never read by anything that acts.
- ⚠️⚠️ **A dependency here never moves a version Wera uses.** This folder shares Wera's
  `node_modules`. A module Wera also has takes **Wera's exact range** from `app/package.json`; a
  new native module is pinned to the **newest patch whose dependencies Wera's installed tree
  already satisfies** (`npm view <pkg>@<v> dependencies`). Measured 2026-10-27:
  `expo-notifications` 57.0.24 upgraded `expo-constants` and moved Wera's runtime on both
  platforms; 57.0.17 fits, and `expo-location` 57.0.20. After any install, the root lockfile's
  diff must only **add** entries, and `docs/checks/wera-runtime.sh` (in `app.yml`) must pass.
