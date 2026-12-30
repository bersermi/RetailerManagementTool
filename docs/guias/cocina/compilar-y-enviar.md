# Wera Cocina — Builds, the runtime, EAS values, updates, the icon, the EAS project

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

- ⚠️ **`cocina/.gitignore` is hashed into the runtime** — `@expo/fingerprint` lists it as a file source.
  Measured 2026-11-02 (`10.4d-i`): three lines added to it moved both runtimes (iOS `03e08251` → `04ea3329`,
  Android `1c9713fb` → `5bb2a913`) with no other change. An edit to it is a native change; compute the
  runtime after it (`npx expo-updates fingerprint:generate --platform …`), never before.

- **SDK 57, through the pilot.** Every native module this app will need is in its first store
  build — maps (`react-native-maps`), notifications (`expo-notifications`) and the camera
  (`expo-image-picker`, `expo-image-manipulator`: a fonda's photos) — so features ship over the
  air. ⚠️ **Since `10.9c` (2026-11-18) the build also carries a camera module that scans a code — `expo-camera`
  57.0.6 — and printing and sharing — `expo-print`, `expo-sharing`, at Wera's ranges** (the loyalty card's *Sellar*,
  a helper joining, the counter poster). `app.json`'s ONE camera sentence names both uses and is written by two
  plugins (`expo-image-picker`'s and `expo-camera`'s): an iPhone shows whichever ran last, so
  `test/identity.test.ts` holds them to one string. Never the microphone (`recordAudioAndroid` and
  `microphonePermission` off). ⚠️ **Location: in the build since `10.5d-i` (2026-12-02), asked by nothing** — `expo-location`
  57.0.20, pinned at the neighbours' app's version (the lockfile only added), its plugin with the owner's when-in-use
  sentence alone (no *always*, no background, no motion), `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` no
  longer blocked, `ACCESS_BACKGROUND_LOCATION` and `FOREGROUND_SERVICE_LOCATION` blocked, as in `itacate/app.json`. ⚠️ **The precise one
  is blocked again since card wera-mx/pendientes#25** (Google's rule of 2027-01-27; nothing here asks for it): the approximate one stays.
  It is there so `10.5d-iii` (one reading at her counter) ships by update; until then no file in `src/` imports it,
  nothing asks at the launch, and a fonda's pin is still set on a map — `test/identity.test.ts` and
  `test/buscar.test.ts` hold all of it. A module missing at the public release waits for
  the major update (`10.8`); before it, one more build — `10.4d`'s, which carries the phone's own
  geocoder (`modules/geocodificador`).
- ⚠️⚠️ **A dependency here never moves a version Wera uses.** This folder shares Wera's
  `node_modules`. A module Wera also has takes **Wera's exact range** from `app/package.json`; a
  new native module is pinned to the **newest patch whose dependencies Wera's installed tree
  already satisfies** (`npm view <pkg>@<v> dependencies`). Measured 2026-10-27:
  `expo-notifications` 57.0.24 upgraded `expo-constants` and moved Wera's runtime on both
  platforms; 57.0.17 fits. After any install, the root lockfile's diff must only **add**
  entries, and `docs/checks/wera-runtime.sh` (in `app.yml`) must pass. ⚠️ **Measured again 2026-11-18
  (`10.9c`): `npm install expo-print@~57.0.2 expo-sharing@~57.0.22 -w @tienda/cocina` — Wera's own ranges —
  fetched the newest patches and CHANGED Wera's hoisted `expo-sharing`, `@expo/config-plugins`, `@expo/plist`,
  `xcode` and dropped `uuid`.** A module Wera already has goes in by writing its range into this
  `package.json` by hand and running `npm install` with no package named: npm then keeps the locked copy.
  Compare the lockfile's entries before and after (a few lines of `node` over `packages`), not `git diff --stat`.
- **Three values come from EAS's environment into the config, never the repository:** the Android map key
  (`GOOGLE_MAPS_ANDROID_API_KEY`), the iPhone map key since `10.4g-i` (`GOOGLE_MAPS_IOS_API_KEY`) and Firebase's
  `google-services.json` (file variable `GOOGLE_SERVICES_JSON`, copied in by `eas-pre-install.sh`, which refuses
  an Android store build without the file or the Android key, and an iPhone store build without the iPhone key).
  The two keys go into `react-native-maps`' options — the iPhone key's presence is what compiles Google's map
  into an iPhone build — and into `extra.google`, where the search reads each phone's own. **None enters the
  runtime** — `fingerprint.config.js` drops the Android key, masks the iPhone's (its presence is native, its value
  not) and both copies in `extra`, and ignores the file; `test/runtime.test.ts` computes the runtime with and
  without them. A new value read from the environment into the config joins that file and that test, or the
  runtime this Mac computes stops matching EAS's. ⚠️ **Their twins in `itacate/` carry both keys in the map's
  options too since `10.5-iv-b-i`** (Itacate's own map), with one difference: Itacate's `fingerprint.config.js` REMOVES the
  iPhone key rather than masking it, because Itacate's Android runtime had to stay its field build's.
- **Ship an update only through the runbook, which computes the runtime the way the build does** —
  `bash docs/runbooks/ship-an-update.sh preview "…" --app cocina`, run on `main` after a green merge
  (`10.4b-iii-a`); its rehearsal in `app.yml` holds the `--app cocina` cases. Never a bare
  `eas update`. ⚠️ **The `preview` builds are the owner's alone; a `production` update reaches his
  closed testers only once they have the store version `10.4g-ii` built (it replaced `10.4d-ii`'s,
  never uploaded), because the module, the pictures and then Google's map on an iPhone moved this
  app's runtime — and it is his command** (a session's is refused as *Production Deploy*). The store
  versions and the `preview` builds of `10.4g-i` share one runtime per platform (measured by
  `10.4g-ii`), so the same code reaches both, each on its own channel. The aviso
  says what an account, a kitchen and a publication hold since `10.4b-iv-b`; before the first such
  update, Play Console holds `store/cocina-itacate.md`'s Wera Cocina answers (*Data safety*, *Sign-in
  details*) and Wera's Android store version carries `10.4b-ii` — the handbook's *Before Wera Cocina
  reaches your testers*.
- **`ios/` and `android/` are generated by `expo prebuild` and gitignored. No workflow compiles
  this app**: `cocina-itacate.yml` is a typecheck and the suite. A device build is the evidence
  for anything native.
- **The icon and the launch screen are ruled** (the owner, 2026-11-02) **and are this app's own files**
  since `10.4d-ii` — nothing in Wera's folder: `assets/images/icon.png`, Wera's cream cow on this app's
  green (`#1C6B4B`), is the iPhone's icon and Android's launcher icon below Android 8 (Expo 57 draws the
  legacy icon from `icon`); Android 8 and later draw the adaptive icon, Wera's mark files
  (`../app/assets/images/`) on `adaptiveIcon.backgroundColor`, the same green. `assets/images/splash-icon.png`
  is the cow in this app's green on nothing, so the ground round it and through it is the splash's `backgroundColor` —
  the counter's grey, `PALETTE.fondo` (`#E9E8E3`), since `11.11-ii`; B's cream before. `test/icon.test.ts` holds this
  app's and the neighbours' app's to each one's `fondo`, never to Wera's `app.json`: Wera Tienda's stays cream until its
  next store version (`11.11-iii`). It is native — a new runtime — so it reaches a phone only in a store build. Both drawn from `brand/wera-mark.svg` by `store/cocina-itacate/render.sh`, beside
  the Play listing's icon, and held by `test/icon.test.ts`: the paths, the icon 1024 square with **no alpha
  channel** (App Store Connect refuses an icon with one — at the first upload, long after the build), and
  each picture's colours read off its pixels. ⚠️ **Both files are hashed into the runtime on both
  platforms** (`@expo/fingerprint`'s external files): re-drawing either is a native change, and after the
  public release an icon waits for `10.8`.
- **Its EAS project is `@wera-app/cocina`** (`8aca5e83-56a5-4b39-87b4-dd5312a54c76`), made by the owner on 2026-10-27
  (`eas init`, plan `10.2b`); its builds listen for updates at `updates.url` in `app.json`. The
  map key and `google-services.json` are the organization's variables on expo.dev (*Sensitive*,
  `preview` and `production`), read by every project in it. The database's address and
  publishable key are this project's own (`EXPO_PUBLIC_SUPABASE_URL`,
  `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `preview` and `production`, Wera's values, set
  2026-10-29), read by `src/lib/supabase.ts` since `10.4b-iii-a`; and so is the support number,
  `EXPO_PUBLIC_SUPPORT_WHATSAPP` (*Sensitive*, `preview` and `production`, Wera's value, set
  2026-10-31), which *¿Olvidaste tu contraseña?* opens (`src/lib/supportWhatsapp.ts`, `10.4b-iv-b`) —
  never written in this public repository. LocationIQ's token (`EXPO_PUBLIC_LOCATIONIQ_TOKEN`, from `10.4c`)
  is read by nothing since `10.4g-i`; it can be deleted from EAS and `cocina/.env.local`. The iPhone map key
  is the organization's, like the Android one (*Sensitive*, both environments, set by a session on
  2026-11-03 from the key the owner made). On this Mac they come from the shell or `cocina/.env.local`. Metro writes such a value into the JavaScript bundle, not the config, so the
  runtime does not move with them (computed both ways, 2026-10-30). ⚠️ **A new `EXPO_PUBLIC_` value,
  or a variable the config hands to `extra`, joins the update runbook's list for `--app cocina`** —
  `test/support.test.ts` holds every one to that list (the two map keys since `10.4g-i`), because `eas
  update` builds from EAS's environment alone and a value it lacks fails silently or on the first launch.
