# store/ — what goes into Play Console and App Store Connect

Written by plan task `5R-d-iv-a` (2026-10-13). Nothing in this folder is built, published or
read by the app: it is the text a person pastes into the two stores' consoles, and the
pictures Google asks for.

| File | What it is |
|---|---|
| [`google-play.md`](google-play.md) | Every Play Console field in the order the console asks: the listing, the store settings, each *App content* form, the closed track and its release |
| [`google-play/`](google-play/) | The 512 px icon, the feature graphic and its source, and six phone screenshots |
| [`app-store.md`](app-store.md) | Every App Store Connect field: the record, the listing text, the age rating, the privacy labels, the review notes. **Nothing in it has been entered anywhere** |
| [`app-store/`](app-store/) | The same six screenshots for the App Store at three iPhone sizes: `iphone-6.9/` 1320 × 2868, `iphone-6.5/` 1284 × 2778 (the 6.9 set scaled, 6 px cut top and bottom) and `iphone-6.3/` 1206 × 2622 |
| [`cocina-itacate.md`](cocina-itacate.md) | Play Console's fields for **Wera Cocina and Wera, the neighbours' app** (*Itacate* until `13.1`; plans `10.2b` and `10.4b-iv-b`) — since `10.5b-vi-b` (2026-11-30) section 2 is the **public** listings' and goes in with `10.5b-vi-d`'s release builds: the shared answers once, each app's own where they differ — since `10.4b-iv-b` Wera Cocina's *Data safety* and *Sign-in details* for its account, kitchen and publications; since `10.4g-ii` its version 5 for the closed test, and **its App Store privacy answers**, for the record `10.5b` makes. Nothing in its App Store section has been entered anywhere |
| [`cocina-itacate-app-store.md`](cocina-itacate-app-store.md) | The same two apps on the App Store (`10.5b-vi-b`): subtitles, promotional texts, descriptions, keywords, age rating, review notes, the reviewers' accounts and demo kitchen, and **Apple's featuring nomination, to send by 1 December**. Nothing in it has been entered anywhere |
| `marcos.py` and [`marcos.json`](marcos.json) | The frame around each store picture, with its short line: `python3 store/marcos.py` draws `cocina-itacate/marcos/`, **the pictures to upload** (52: thirteen at each of four sizes), and `tienda/marcos/` (20: five at each) from Wera Tienda's captures in `google-play/` and `app-store/` |
| `tienda/marcos/` | Wera Tienda's framed pictures, **the ones to upload, in this order**: `captura-3-vender`, `-2-inicio`, `-4-numeros`, `-5-lo-ultimo`, `-6-productos`. The welcome is left out: it does not show what the app does. Google Play takes them at any time; Apple only on a version being prepared |
| [`cocina-itacate/`](cocina-itacate/) | Their 512 px icons and feature graphics, drawn by `render.sh` from Wera's mark; their phone screenshots for Play — Wera Cocina's seven and the neighbours' app's six, retaken in the new look by `11.11-ii` — and the same sets for the App Store at three iPhone sizes in `app-store/iphone-6.9/`, `-6.5/` and `-6.3/` (how they were taken: `cocina-itacate.md`, *Graphics*) |
| `limits.py` | Measures every pasted field against its store's limit |

**Where each stands.** *Wera: tu tienda* **1.1.0** is public in Mexico on both stores — released
2026-11-18 on the App Store (build 4) and at 100 % on Google Play (version code 8), both read by `5R-p`
on 2026-11-22; Google Play's title is *Wera Tienda* since 2026-11-23. **1.2.0 (`13.4`) is built for both
stores:** the Android's version code 9 (from `a1d7012`) was sent for review on 2026-11-25, in one Play visit with
the listing's new texts, graphic and first screenshot; the iPhone's **1.2.0 (6)**, built on this Mac on
2026-11-23 from `3cf8368` (EAS refused it that morning: the free plan's iOS builds for November were used up),
is in App Store Connect since 2026-11-23, 21:04 UTC (submission `4936fe4d`), and was sent for review on 2026-11-25 — **approved 2026-11-28** (the owner's word; the App Store's public page read *Wera Tienda*, *Versión 1.2.0* that night), so 1.2.0 is public on both stores. Section 10 of each store's file holds 1.2's words, and the
handbook's *Wera Tienda 1.2 in both stores* his steps. (Corrected 2026-11-23: this paragraph still had
1.1 waiting for his upload.)

## The limits

`python3 store/limits.py` measures every block to be pasted against the limit written above
it, and names any that is over. On 2026-10-13 all eleven fit: Play's name 15 of 30, short
description 76 of 80, full description 1,543 of 4,000; Apple's name 15 of 30, subtitle 29 of
30, promotional text 123 of 170, description 1,426 of 4,000, keywords 90 of 100 bytes. It is
not in CI: a console refuses an over-long field the moment it is pasted. On 2026-11-17 (`5R-o`, with
1.1's release notes in both stores' files) it measured 30 fields, all fitting. On 2026-11-23 (`13.4`, with 1.2's) 32, all fitting. On 2026-11-30 (`10.5b-vi-b`, with the two siblings' listings) 44, all fitting; on 2026-12-02, with the owner's rulings of that night applied to them, the same 44, all fitting (the neighbours' keywords 94 of 100 bytes once *vecinos* went in and *lealtad* came out).

## ⚠️ Never in this folder

The repository is public. The demo account's password, the testers' Gmail addresses, the
owner's legal name, phone and address are typed into the consoles and nowhere else.

## What each answer stands on

Change the app and the matching line here goes stale first. Nothing checks these files
against the code: this table is the only link, as `site/README.md` is for the aviso.

| The forms say | It stands on |
|---|---|
| Name, email, user id are collected, for the app to work and to manage the account | `site/README.md`'s first row (sign-up in `app/src/auth/AuthProvider.tsx`; GoTrue's `auth.users` and `auth.identities`) |
| *Developer communications* on the email | The aviso's section 9: a change to which data is used is announced to the account's email |
| The ledger as *Purchase history* and *Other financial info* | `sale`, `purchase`, `waste` and their lines; `price_list` and unit costs. The owner's ruling of 2026-10-10 (*the ledger as purchase/financial history*) |
| *Analytics* on purchase history | `docs/runbooks/engagement.sql` (`5P-b`), which counts every shop's records per day. Covers every version since the owner's ruling of 2026-10-14, and the aviso's finalidad 9 says so |
| The catalog and the suppliers as *Other user-generated content* | `product_family`, `product_variant`, `provider` (name, contact, phone, address). Google's *Contacts* and Apple's *Contacts* both mean the phone's address book, which the app never reads |
| A *Device or other ID* is collected (Apple: *Device ID*, not linked) | `expo-updates` sends a random per-install id to Expo on every update check; the aviso's *Datos técnicos de las actualizaciones* already says so. Google's definition names a *Firebase installation ID* as an example of the type |
| Nothing is *shared* | Supabase and Expo process data on Wera's behalf (the aviso's section 5). Google: a transfer to a service provider is not sharing |
| Encrypted in transit | `app/src/lib/env.ts` refuses a Supabase address that is not `https://`; the manifest of the store build does not allow cleartext (measured below) |
| No usage data, no diagnostics | `EXPO_PUBLIC_PILOT` is not in EAS's `production` environment, and the store build's bundle carries no label (measured below). `app/package.json` has no analytics or crash library |
| No location, contacts or microphone. ⚠️ **Since `8m`: the camera, for *Te lo compro*, and *Photos* and *Address* are declared** (drafted 2026-10-17 for his approval; they apply from the first store build that carries the camera). ⚠️ **Since `8o` the camera also takes a product's photo on Crear and Editar** (`0063`'s bucket `producto`), and the forms say so — ✅ **and since 2026-10-21 `app.json`'s camera sentence says both** (*para tomar fotos de tus productos y de lo que pides que Wera recoja*), changed with the build that follows it. ⚠️ **Since `10.0a` *Te lo compro* is paused** (`@/navigation/pausa`), so only the product photo uses the camera; **1.1 (`5R-o`) says only that** — *Wera usa la cámara para tomar fotos de tus productos.* — and both stores keep *Photos* and *Address* declared (each file's section 9 says why) | `app.json`'s `expo-image-picker` entry: the camera's sentence, `photosPermission: false`, `microphonePermission: false`. `app/src/capture/photo.ts` opens the camera only, and re-encodes each photo, which drops its metadata (where it was taken). ⚠️ **Not yet measured on a store build**: the build below has no camera |
| No ads, no advertising id | No ad library in `app/package.json`; the store build's manifest has no `AD_ID` permission (measured below) |
| An account can be deleted in the app and by a web page | `5R-c` (*Ajustes → Tu cuenta → Eliminar mi cuenta*) and `tu-wera.com/eliminar-cuenta/` |
| Sign-up by *username and password* and by *OAuth* | Since `8g` (2026-10-21) the first screen is two doors and *¿Ya tienes cuenta? Entrar*; the account screen after them has email and password, and *Continuar con Google* through a browser tab (`signInWithOAuth` + `openAuthSessionAsync`). No Google library is in the build, so Play re-signing the app changes nothing about sign-in |
| References to alcohol and tobacco: **none** since `0066` | `0066_catalogo_sin_alcohol_tabaco_mascotas.sql` (2026-10-20) took the 137 products of `cat-alcohol`, `cat-tabaco` and `cat-mascotas` out of the starter catalog, with their aisles and families; both stores' rating answers say so |
| No financial features | Wera records a shop's cash sales. Nothing in the schema or the app moves money |
| The listing does not say *inventario* | ⚠️ **No screen shows stock on hand** (measured 2026-10-13: `app/src/strings.ts` has no such word, and no screen reads `batch_balance`). The ledger keeps it; nothing draws it. `site/index.html` and the aviso still describe Wera as keeping *inventario* |
| The description's feature list | The handbook's *What the app does today*, checked against `app/src/strings.ts` on 2026-10-13 |

## The store build — the one that goes to Play

EAS build `e5de81b2` — Android, profile `production`, from commit `a1d7012` (`13.4`: Wera Tienda 1.2.0 —
*Wera Tienda* under the icon, and everything over the air since 1.1), finished 2026-11-23. Each line
below was read off the bundle itself (`aapt2 dump xmltree` and `dump resources` on its manifest and
resources, its `assets/`, the ELF headers of `base/lib/arm64-v8a/`), not off `app.json`.

| | |
|---|---|
| Package, version | `mx.wera.app`, 1.2.0, version code 9 |
| Name under the icon | ***Wera Tienda*** (`string/app_name`) — *Wera* until 1.1 |
| Target / minimum Android | API 36 / API 24 |
| Permissions | Six requested, the same as 1.0's and 1.1's: the app's own internal receiver permission, `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `VIBRATE` and **`CAMERA`**. No location, microphone, contacts, storage or `AD_ID`; no `uses-feature` line |
| Update channel | `production`, checked on every launch |
| Runtime | `b2796f98…` (`base/assets/fingerprint`), the same as `main`'s at `a1d7012` (`docs/checks/wera-runtime.sh`) — ⚠️ not 1.1's `5d02ce3f`: from this build on, an over-the-air fix reaches 1.2 only |
| 16 KB pages | All 25 libraries in `arm64-v8a` load at 16 KB or more |
| Pilot's measurements | Off: the bundle holds no `piloto-1` |
| Server | The hosted project's address once. The bundle's `localhost` and `127.0.0.1` are library text, the same in 1.1's bundle (`localhost:9999`, a font asset's development path, and two neighbouring strings that happen to spell `127.0.0.1`) |
| Its words | *Wera Tienda* where the app names itself (`13.2`), and Merma's doors (`5R-p`) |
| Icon | The cow, unchanged since `01b250f` |
| Sign in with Apple | Not on Android: the button is drawn on an iPhone only |

It is `~/RetailerToolDev/wera-builds/wera-tienda-1.2.0-9.aab` (SHA-256 `f9b334ad…`). **The iPhone's
twin was built on this Mac the same day** (EAS had refused it — the free plan's iOS builds for November were
used up): `wera-tienda-1.2.0-ios.ipa`, **1.2.0 (6)**, from `3cf8368` — so it carries `5R-t`, which Android's
gets over the air — runtime `4f29fdaa` (`EXUpdates.bundle/fingerprint`), signed with the App Store profile of
2026-10-21 (SHA-256 `40bfa143…`); a local build, so EAS's build list does not show it — which is why `docs/runbooks/ship-an-update.sh` takes `--ipa` since 2026-11-28 (an update to this build reads the file, not the list). Sent to the record `6818418895` on 2026-11-23 — submission `4936fe4d`, finished 21:04 UTC (the upload the owner stopped had already reached Expo's servers; found 2026-11-25). 1.1's bundles stay beside it:
`wera-tienda-1.1.0-8.aab` (EAS `011fb071`, runtime `5d02ce3f`) and the iPhone's `wera-tienda-1.1.0-4.ipa`
(EAS `2bb5eb1b`, runtime `72c82608`, sent with `eas submit`, submission `c2ec81ca`, to the record
`6818418895`, named in `app/eas.json`); 1.0's, `89de4383` (version code 7), in
`~/RetailerToolDev/wera-builds/android-89de4383/`.

## The pictures

Play asks for **9:16 at 1080 × 1920 or more, and at least four,** before it will recommend an app, and refuses a
long side over 2.3 times the short (answer 9866151, read 2026-11-30; this paragraph said *twice*, which would
refuse a phone's own 1080 × 2400: at 2.22 it is now accepted). These are 1080 × 1920, taken on an
Android emulator set to that size, from a throwaway build of the same commit pointed at the
LOCAL database and its invented shop, *Tienda Doña Lupe*. No real shop's data is in them.

To take them again (`5R-d-iv-c`):

1. `supabase db reset --local`. Give `lupe.owner@tienda.mx` a password in the local database
   (the seed's users have none), and record a few days of sales as her through `record_sale`.
2. Serve the local stack over HTTPS (`@/lib/env` refuses `http://`): a self-signed certificate
   for `127.0.0.1` and a small proxy from `:54443` to `:54321`, then `adb reverse tcp:54443 tcp:54443`.
3. In a separate worktree: `npm ci`, `npx expo prebuild -p android --clean`, add the
   certificate as a trust anchor in a `network_security_config.xml`, switch `expo-updates`
   off in the manifest, and `./gradlew :app:assembleRelease` with `EXPO_NO_DOTENV=1`,
   `EXPO_PUBLIC_SUPABASE_URL=https://127.0.0.1:54443` and the local publishable key. Check
   the bundle holds the local address and not the hosted one before installing it.
4. `adb shell wm size 1080x1920`, SystemUI's demo mode for a clean status bar, sign in by
   `adb shell input`, move with `am start -d mx.wera.app://<route>`, `adb exec-out screencap`.
   Convert to JPEG (`sips`): Play wants no alpha channel.

⚠️ **Retaken 2026-10-21 (`5R-d-iv-c`, after `8g`'s first day), a shorter way that held:** the
emulator's own debug app (JavaScript bundled without dev mode, against the local shop through
the HTTPS proxy) instead of a throwaway release build; an invented shop made through the app's
own functions as its owner (`onboard_workspace`, `import_catalog`, `set_store_address`, then
three days of `record_sale` back-dated through the offline path — the 72-hour clamp — and two
`record_purchase` and one `record_waste`); and **the emulator's clock set to 20:45 of the last
day** (`adb root`, `auto_time 0`, `date`), so *Hoy* shows a working day rather than a midnight.
⚠️ Three traps it found: `adb root` drops the `adb reverse` tunnels (re-add them); a price
written today is not yet valid on a phone set to yesterday (backdate the shop's `price_list`);
and `adb shell input text` into the password box drops characters now and then (type it in two
pieces, or give the account a plain password). Restore `auto_time 1` and `wm size reset` after.

⚠️ **The App Store's twelve, 2026-10-21 (`5R-d-iv-c`), on the iPhone simulator** — the same six
screens at 1206 × 2622 (iPhone 17) and 1320 × 2868 (iPhone 17 Pro Max), from a simulator Release
build of `0246ae6` against the local shop through the same HTTPS proxy (the recipe's iOS half is
the session's memory *screenshot every screen against a local shop*: certificate trusted with
`simctl keychain … add-root-cert`, session written into the app's `ExpoSQLiteStorage` AS TEXT).
What differed, and why:
- **The simulator keeps the Mac's clock**, and at 2 a.m. *Hoy* is empty. So a second invented
  *Abarrotes Lupita* was made whose day is **Pago Pago's (UTC−11)**: sales between 7:30 and 21:30
  of that zone's last three days, the store's own `location.timezone` set to it so the server's
  daily views agree, and the app started in that zone with `simctl spawn <udid> launchctl setenv
  TZ Pacific/Pago_Pago` (the app's *today* is the device's midnight). Status bar: `simctl
  status_bar … override --time 20:45`.
- **No taps.** A tab is reached through the app's own last-screen key (`wera.lastScreen`); any
  other route by a **cold** `simctl openurl` with that key deleted — with the key present the
  restore wins and the link is dropped. The basket on Vender is written into `tienda.cart.v3`.
- ⚠️ **iOS asks *Open in "Wera"?* before a link opens a newly installed app**, and nothing here
  can tap it. The approval lives in the simulator's `com.apple.launchservices.schemeapproval`
  defaults (`com.apple.CoreSimulator.CoreSimulatorBridge-->mx.wera.app` = `mx.wera.app`);
  `simctl spawn <udid> defaults write …` sets it. An alert already on screen stays until the
  simulator restarts.

⚠️ **The seed shop has two stores, and its owner sees both — so on Vender she gets no *Cobrar*
slide** (`useCatalog` picks a store only when exactly one is visible). The 2026-10-13 set took
Vender as the seed's cashier of one store; the 2026-10-21 set used a shop made the app's way,
which has one store, so its owner sees *Cobrar*.

⚠️ **The welcome alone, retaken 2026-11-23 (`13.4`)** — it says *Wera Tienda* and shows no data, so no
shop and no proxy were needed. **Play's:** a debug build of the branch (`expo prebuild -p android
--clean`, capped Gradle) on `wera-android-36` at `wm size 1080x1920`, Metro from the worktree, SystemUI's
demo mode (`clock -e hhmm 0845`, wifi full, no mobile, battery 100). **The App Store's:** no Simulator
build of today's code existed, and a new one needs React Native from source — so the existing
Simulator Release build (`wera-ios-sim-worktree`'s `Release-iphonesimulator/Wera.app`; no native
module added to `app/package.json` since it was made) was copied, its `main.jsbundle` and `assets/`
replaced by `npx expo export:embed --platform ios --dev false` of the branch, `EXUpdatesEnabled` set
false in its `Expo.plist`, its display name and camera question set in `Info.plist`, `codesign --force
--deep --sign -`, installed on *iPhone 17 Pro Max* (1320 × 2868) and *iPhone 17* (1206 × 2622) with
`simctl status_bar … override --time 8:45`; the 6.5-inch file from the large one as above.

⚠️ **All six retaken 2026-11-29 (`11.11-i`), in the new look, for both stores and the site's three** — from the local demo
pollería (*Pollería y Recaudería La Güera*: `docs/runbooks/demo-polleria.sh <its owner> --local` first, so the day has sales
up to that minute), signed in as its owner. **Android:** Wera's debug build of `13.4` reading the branch from Metro (its
`debug_http_host`, `adb reverse` of Metro's port and of the HTTPS proxy's `54443`), `wm size 1080x1920`, SystemUI's demo mode
(19:45), a session planted in the app's store; *Vender* opened twice, because the first visit of a day shows the tiles in
name order and the second in the day's. **iPhone:** the Simulator's Release `Wera.app` with the branch's code bundled in
(`expo export:embed`, `EXUpdatesEnabled` false, `codesign -s -`), on *iPhone 17 Pro Max* and *iPhone 17*, a session and the
basket written into its store, other screens by a cold `simctl openurl`, and *Lo último*'s *Compras* tab by a probe never
committed (no taps on the Simulator). The 6.5-inch set from the 6.9 one, as above; the site's from Play's 2–4 at half size.
⚠️ *Lo último* is on *Compras*: past sixty sales in a day, *Ventas*' heading counts only the sixty it loaded.

## When something changes

- **A new Android store bundle**: it replaces the one on Play's closed track, and this file's
  section on the store build is replaced by what that bundle says, read the same way.
- **The mark or a colour**: edit `brand/wera-mark.svg` or `brand/render-icons.sh`, run the
  script, and make new builds; an icon cannot go over the air.
- **New screenshots, styled, and the descriptions read again with him**: `5R-q` (his word,
  2026-11-18; the descriptions were `5R-d-iv-c`'s). The pictures are taken by the recipe above.
  Google's *account creation methods* stay *OAuth*.
- **The ⛔ question about the daily count**: ruled the other way, *Analytics* comes off the
  purchase history in both stores' forms.
- **A new library in `app/package.json`**: read what it sends before the next store build, and
  read the build's permissions again.
- **A screen that shows stock on hand**: the listing may say *inventario*.
