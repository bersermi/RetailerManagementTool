# Wera, the neighbours' app — Builds, the runtime, EAS values, updates, the icon, Apple

Moved word for word from `itacate/CLAUDE.md` on 2026-12-25; that file says when to read this one.

- **Sign-in leans on two settings outside this repository**, both made by the owner's one command,
  `bash docs/runbooks/set-itacate-sign-in.sh` (a session's write to either is refused), and read
  back by `--check`: the three values its bundle reads in this EAS project's `preview` and, since
  `10.5-iii-b`, `production`, and the
  hosted project's Apple client ids and redirect list holding `mx.wera.vecino` and
  `mx.wera.vecino://**` — without the redirect, Google's sign-in hangs with no error; without the
  id, Apple's token is refused. Android delivers Google's redirect to the router as well as to the
  browser session, which is what `src/app/auth/callback.tsx` is for.
- ⚠️⚠️ **Its store version gets the sign-in and the way out together, with its first `production`
  update** (Apple's 5.1.1(v), Play's deletion rule: both in the code since `10.5-iii-b`). Its store
  version in Play's closed test shares the `preview` build's runtime, so `ship-an-update.sh` ships
  `--app itacate` to `production` as to any channel — refusing while EAS's `production` lacks one of
  the three values — and that update is the owner's command. ⚠️ **Before it reaches his testers, Play
  Console holds `store/cocina-itacate.md`'s Itacate answers for an app with accounts** (*App access*,
  with a demo account that owns nothing; *Data safety — Itacate*): an update passes no Google review.
- **SDK 57, through the pilot.** Every native module this app will need is in its first store
  build — maps (`react-native-maps`), notifications (`expo-notifications`) and location
  (`expo-location`, **only while the app is open**: every "always" string is off, background and
  foreground-service location are blocked) — so features ship over the air: the sign-in's
  modules (`expo-apple-authentication`, `expo-crypto`, `expo-web-browser`, `expo-sqlite`) were in it
  too, so `10.5-iii-a` added three JavaScript packages at Wera's ranges and neither runtime moved
  (measured). ⚠️ **Since `10.9c` (2026-11-18) the build carries the camera** — `expo-camera` 57.0.6, pinned so Wera's
  runtime never moves; *Itacate usa la cámara para escanear el código de la cocina.*, never the microphone — **and
  NOTHING ASKED FOR IT UNTIL `10.9e-iii`**: *Escanear* is the loyalty card's (`10.9e`), which copies Wera Cocina's `@/ui/Escaner` and
  `@/lib/escaner` (asked the first time she taps; typing the number is her way out) and changes the aviso's section 10
  (*no te pide … tu cámara* is true until then) and Play's and Apple's answers with it — ✅ **asked since `10.9e-iii`**, by those
  copies (held code for code by `test/gemelos.test.ts`). **And app links** — the next
  bullet. A module missing at the public release waits for the major update (`10.8`); before it, one more build.

- **Three values come from EAS's environment, never the repository:** the Android map key
  (`GOOGLE_MAPS_ANDROID_API_KEY`), the iPhone key (`GOOGLE_MAPS_IOS_API_KEY`, since `10.5-iv-a-i`) and
  Firebase's `google-services.json` (file variable `GOOGLE_SERVICES_JSON`, copied in by
  `eas-pre-install.sh`, which refuses an Android store build without the file or the Android key, and
  since `10.5-iv-b-i` an iPhone store build without the iPhone key). **Both keys go into
  `react-native-maps`' options** (the iPhone's since `10.5-iv-b-i`: its presence — the placeholder at worst
  — compiles Google's map into every iPhone build, as Google's points require) **and into `extra.google`**
  (`10.5-iv-a-i`), where her phone's questions to Google read their own (`@/lib/useGoogle`). **None enters
  the runtime** — `fingerprint.config.js` removes both keys from the map's options, the iPhone's icon path
  (`ios.icon`, whose FILE is still hashed, for the iPhone alone) and **the whole of `extra.google`**
  (removed, not masked as Wera Cocina's are: the config is hashed as one text for both platforms, and a
  masked key would still be new text in Android's hash), and ignores the file; `test/runtime.test.ts`
  computes the runtime with and without them, and pins Android's to the one Itacate's test build in the
  field carries (`4de35b0b…`, build `2b638d21`) — and, since `10.5-iv-b-ii`, the iPhone's (`a46650e4…`, build `282cfb7d`) — **measured unchanged with the iPhone's key and icon in the
  config (`10.5-iv-b-i`), so the map reached that build as an update.** A new value read from the
  environment into the config joins that file and that test, and the update runbook's list.
- **Ship an update only through the runbook, which computes the runtime the way the build does** —
  `bash docs/runbooks/ship-an-update.sh preview "…" --app itacate`, run on `main` after a green merge
  (`10.5-iii-a`, its first; `production` since `10.5-iii-b`, his); its rehearsal in `app.yml` holds the
  `--app itacate` cases. Never a bare
  `eas update`. ⚠️ **Its test builds are two**: Android's `preview` APK (`2b638d21`, from `10.2b`; EAS
  keeps it to 2026-11-11, installed copies keep working) and, **since 2026-11-09, the iPhone's** (`282cfb7d`,
  1.0.0 build 2, `10.5-iv-b-ii` — made by the owner's command at Terminal.app, for its signing profile, and on
  his iPhone); an update reaches both, and `test/runtime.test.ts` pins both runtimes. The iPhone store build of
  `10.2b` (`e3100436`) was never installed anywhere. The bundle reads
  five values — the database's two and the support number, which this project holds in `preview`, and
  in `production` once his command has run again (`10.5-iii-b`), and since `10.5-iv-a-i` Google's two
  keys through `extra`, the organization's variables in both environments; a new `EXPO_PUBLIC_` value, or
  a variable the config hands to `extra`, joins the runbook's list for `--app itacate`, held by
  `test/support.test.ts`.
- **`ios/` and `android/` are generated by `expo prebuild` and gitignored. No workflow compiles
  this app**: `cocina-itacate.yml` is a typecheck and the suite. A device build is the evidence
  for anything native.
- **The icon is the cow on Itacate's blue** (the owner's ruling of 2026-11-05, the family-shell page's call 6), on both phones:
  Android 8 and later draw it from Wera's mark files (`../app/assets/images/`) on `adaptiveIcon.backgroundColor`, and
  ⚠️ **the iPhone from `ios.icon` — `assets/images/icon.png`, since `10.5-iv-b-i`**, drawn by `render.sh itacate-icono`,
  1024 with no alpha channel (`test/icon.test.ts`). **The top-level `icon` stays Wera's file**: it is also Android's
  launcher icon below Android 8, and changing it would move Android's runtime. The launch screen is still Wera's
  cow on cream.
- **Its EAS project is `@wera-app/itacate`** (`261e153c-a9db-408e-a10e-f21c09c732b0`), made by the owner on 2026-10-27
  (`eas init`, plan `10.2b`); its builds listen for updates at `updates.url` in `app.json`. The
  map key and `google-services.json` are the organization's variables on expo.dev (*Sensitive*,
  `preview` and `production`), read by every project in it.
- **Sign in with Apple needs the hosted project to list this app's id** (above); **telling Apple
  about a deletion needs `apple-revoke` to list it — build 3 does** (ADR-035 §2.2, plan `10.5-iii-b`;
  a fourth app the same way, never a second function) — and Itacate grouped under Wera's App ID in
  Apple's portal, the owner's hands, so the function's one key covers it: until then Apple answers
  `invalid_client` to a deletion from an iPhone build, and the account is deleted regardless. One
  person has one Apple id across the team's apps, grouped or not.
