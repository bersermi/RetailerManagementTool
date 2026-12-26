# Wera, the neighbours' app — Her location, the list, a kitchen's page, the map, Google

Moved word for word from `itacate/CLAUDE.md` on 2026-12-25; that file says when to read this one.

- ⚠️⚠️ **A KITCHEN'S ADDRESS OPENS HER PAGE (`10.9c`, G40)**: `https://tu-wera.com/cocina/?k=<her id>&n=<her name>`.
  Three places hold one host and one path and fail SILENTLY apart — the link just opens the browser — so
  `test/enlaces.test.ts` reads all three: `app.json` (`ios.associatedDomains` `applinks:tu-wera.com`; Android's
  `intentFilters`, `autoVerify` on `https`, `tu-wera.com`, `pathPrefix` `/cocina/` — native, a build to change), the
  site's `site/.well-known/apple-app-site-association` (team `RGWA74UM3G`, `/cocina/*`) and `assetlinks.json` (the key EAS
  signs with, and since 2026-12-12 ⚠️ **the three Play re-signs with, read only in Play Console** — one for Android 16 and
  below, two for Android 17 and up; a key missing from the file opens the site's page, never Itacate), and `@/lib/enlaces`, which `src/app/+native-intent.tsx`
  runs on every link the phone hands the app: a kitchen's becomes `/cocina/<id>` (her page, `k` alone — `n` is for the
  site's page), anything else (the sign-in's return above all) goes on untouched, and it never throws. **Signed out**, the
  guard sends her to *Entrar* and her page opens once she is in (`@/auth/guard`' `paraDespues`, kept in `Gate`'s memory).
  **Without Itacate** the address is `site/cocina/index.html`: her name read from `n` by the site's one script (the build
  check holds it to reading the address bar), *Ya tengo Itacate: abrir esta cocina* (`mx.wera.vecino://cocina/<id>`), and
  the stores — the App Store's line waits for Itacate's App Store record (`10.5b-vi`). ⚠️ **To see it on Android**:
  `adb shell pm get-app-links mx.wera.vecino` must read `tu-wera.com: verified` (re-ask with `pm verify-app-links
  --re-verify mx.wera.vecino`), then `adb shell am start -a android.intent.action.VIEW -d '<the address>'`; on an iPhone, a
  tap on the address in Notes or WhatsApp (never typed into Safari, which stays on the site). `bash
  docs/checks/5R-d-ii-site-live.sh` reads what the domain, Apple's CDN and Google's API serve.
- ⚠️ **From the poster to that kitchen with no app yet** (`10.9p-iv`, card wera-mx/pendientes#16). The site's page puts her id on Google
  Play's link (`&referrer=k%3D<id>`), Play keeps it for the app it installs, and `@/lib/deLaTienda` reads it while nobody has ever been in
  on this phone; the root's `Gate` opens that kitchen after *Empezar*, unless a link named one. `test/enlaces.test.ts` runs the site's own
  script and reads its link back. ⚠️ `expo-application` was already in every build (the notifications bring it): declaring it moved no
  runtime. ⚠️ **An iPhone passes nothing**: there *Cerca* asks *¿Estás en una cocina? Escanea su cartel* (`@/ui/PistaDelCartel`, when is
  `@/lib/pista`'s). *Escanear* reads the poster on both and opens its kitchen; it stamps nothing, and never while a reward is being
  claimed. ⚠️ Only an install from Play carries it: a build put on by hand reads Play's own words, or nothing.
- ⚠️⚠️ **Her location never leaves the phone** (the owner's ruling of 2026-11-04, night, which replaced
  2026-11-01's 2 km square — this bullet said the square reaches the door until `10.5-iv-a-i`): the door
  takes no area and sends every kitchen a neighbour may see, and the distance and the order are worked
  out on her phone (`@/lib/distancia`, `@/lib/lista`). One module asks `expo-location`
  (`@/lib/useUbicacion`: the last known location, then a fresh one, a watch every 50 m while the app is
  open — removed whenever it leaves the front — and the whole question again on a pull or a return; the
  permission asked once, only while never asked), and the list alone reads it (`test/donde.test.ts`).
  ⚠️ **Since `10.5-v-b`, a postal code at her pick** (the owner's answer 5 of 2026-11-05): *Dónde buscar*
  (`(vecino)/donde`, from *Tú* and *Cerca*'s *Cambiar*) sets `@/lib/DondeBuscarProvider` — her location, or
  a code she typed, which then wins over her location until she picks *Mi ubicación* (`@/lib/ubicacion`'s
  `origenDe`); **while she searches from a code her phone is not asked at all** (`useDondeEstoy(activo)`).
  The pick is React state at the root, kept nowhere, the login's own; *Dónde buscar* and *Tú* never ask the
  phone, and the two pages never read the pick (the same census).
  ⚠️ **The two pages show the list's distance and never learn where she is** (`10.5-iv-a-ii`): the list
  hands each kitchen's distance — a number — to `@/lib/DistanciasProvider` (React state at the root, as
  `AuthProvider` holds the session: ADR-035 §2.11 keeps Zustand for the cart), and empties it when it
  leaves; the census holds the list its one writer and the pages away from every location module. The clock
  is `@/lib/useAhora`, a module of its own so the pages need not import `@/lib/useUbicacion`.
  ⚠️ **Found on the emulator (`10.5-iv-a-i`)**: a request the phone answers *denied* with no dialog (its
  permission screen frozen) must not strand her — *Usar mi ubicación* under the postal code's box asks again
  where the phone still allows it, else opens Itacate's page in Settings, and a request that fails reads as
  *not found*; ⚠️ **never Google's *Location Accuracy* prompt** (`mayShowUserSettingsDialog: false`, on both
  calls) — and so **high accuracy**: a balanced fix is served by Google's network location, and without it no
  GPS ran and the walk never reached the list.
  **Declined or approximate** — read from the permission: an iPhone's `reduced`, Android's `coarse` —
  **her postal code**, typed (`@/ui/CodigoPostal`, the ruling of 2026-11-03), asked of Google by her phone
  and held in memory only. **Outside Wera Cocina's search zone** (`@/lib/zona`, held to Wera Cocina's
  constant): *Itacate aún no llega a tu zona*. Apple's form needs nothing; Play's declares *Approximate
  location* for the postal code (`store/cocina-itacate.md`); the aviso's section 10 says all of it.
- **The list is proposal B's, as drawn** (`10.5-iv-a-i`, `(vecino)/(tabs)/index` — *Cerca*, since `10.5-v-b`, the
  first tab — `@/lib/lista`): a card per dish on
  offer (`@/ui/TarjetaPlatillo` — its photo, else her trade's drawing on her colour; her circle; the price,
  the *vale* struck and the saving; *Quedan 2*, *Último*; the window; the distance) and a faded card per
  quiet kitchen (`@/ui/TarjetaCocina` — the owner's words of 2026-11-01, late, as `10.5-v-a` reworded them: *Suele
  tener ofertas entre semana, hacia las 17:00* once 3 publications in 4 weeks show a pattern, else *Publicó ayer*,
  *Publicó el martes*), held word for word by `test/lista.test.ts`. **The order is the owner's answers of 2026-11-05**
  (`10.5-iv-a-iv`, asked on `10.5-iv-a-iii`'s page): it opens on *Ahora* — now, later today, another day, the quiet
  kitchens, nearest first inside each — and *Ordenar* (`@/ui/Ordenar`; a button at the list's head opening a sheet
  since `10.5-v-b`) offers *Más cerca* (nearest first, the order
  until then) and *Más barato*, and nothing else; every kitchen the door sends is a card, an unknown distance last among
  its equals — ⚠️ and since `10.5-iv-b-iii` the list shows those within 3 km (the bullet *What Google's reply decided*). The orders are `@/lib/lista`'s (`ORDENES`, `ORDEN_INICIAL`, `ordenDe`), her pick the list's state. A window
  that opens or ends while she looks moves its card without asking the door (the cards are made again
  every minute). Since `10.5-iv-b-i` the list slides over the map — the bullet *The map*, below. Since
  `10.5-iv-a-ii` a card opens a page — the next bullet.
- **A kitchen's page and a dish's are proposal B's, as drawn** (`10.5-iv-a-ii`; `(vecino)/cocina/[id]`,
  `(vecino)/platillo/[cocina]/[oferta]/[linea]`, every word and link `@/lib/paginas`', pinned by
  `test/paginas.test.ts`). A dish's card opens its page; a quiet kitchen's card, hers; a dish's page opens
  her page from the kitchen's row, and her page each dish under *Hoy*. ⚠️ **Nothing new is read**: both find
  their kitchen and dish in the door's answer the list holds (in memory), and a window that ends while she
  reads is *Este platillo ya no está en oferta* without asking the door. **Her page's head is Wera Cocina's
  preview of it** (`cocina/src/ui/Portada.tsx`: cover, circle over its edge, name, trade, sentence, *Ver en
  Google Maps ›* in her colour) — what she was shown is what a neighbour sees — then how far she is, where
  and *Cómo llegar*, *Hoy* (else *Hoy no ha publicado* and her pattern; *Por hoy ya se terminó* once she
  published for today and it ended — his words would be false then) and *Lo que suele ofrecer* (the words since
  `10.5-v-a`, held by `test/paginas.test.ts` and `test/palabras.test.ts`). ⚠️ **Both
  links open Google Maps and send nothing of hers**: *Cómo llegar* is Google's Maps URLs (no key, nothing
  billed), to her own pin, else her address as she wrote it — never Google's 30-day copy — with no origin;
  *Ver en Google Maps* opens her link only when `mapsLinkOk` (the database's rule, Wera Cocina's copy)
  takes it. The price, *Quedan* and *Sorpresa* are `@/ui/Precio`'s, drawn alike on the list and both pages.
  ⚠️ **Since `10.5b-iii-a` a dish's page reserves** — the next bullet. ⚠️ **Since `10.5b-iii-b` the stars** (the door's, from
  five ratings) — on a dish's card and a quiet kitchen's beside her name or distance, on a dish's kitchen row (*350 m · ★ 4.8*),
  and on her page *★ 4.8 (23 calificaciones)* with her most given good tags, else *Todavía sin calificaciones* — and her page's
  *Cómo pagas aquí* with a chip per way she takes payment (`@/lib/paginas`' `calificacionDe`, `distanciaYEstrellas`, `pagosDe`;
  the stars in the palette's amber, `PALETTE.estrella`).
  ⚠️⚠️ **Since `10.5-v-c-ii` what each page draws is a component — `@/ui/PaginaDeCocina`, `@/ui/PaginaDePlatillo` —
  handed the kitchen, her trade's name, the distance in words and the clock by its route**, which alone reads (the door,
  `useDistancia`); `@/ui/FilaCocina` takes the distance in words too. **Wera Cocina copies both, with every part they
  draw with** (`@/ui/Atras`, `Circulo`, `Enlace`, `FilaCocina`, `PaginaVacia`, `Precio`, `RenglonPlatillo`, `@/lib/paginas`,
  the door's types, the list's rules for a card's words, `ES.pagina`, `ES.platillo` and those words of `ES.cerca`) into
  `cocina/src/vecinos/`, for *Así la ven* and *Ver como la ven* — and `cocina/test/vecinos.test.ts` holds each copy to
  THESE files: **a change to either page here is copied there in the same PR**, or Wera Cocina's suite is red. Seen on the
  emulator against the local shop the day they moved (2026-11-07): the list, a dish's page, her page from its row, and a
  dish from her page. ⚠️ **Since `10.5-v-d` the list's dish card is copied too** — `@/ui/TarjetaPlatillo`, taking its
  kitchen, offer and dish one by one and the distance in words (the list passes `distanciaTexto`), drawn at the foot of
  Wera Cocina's *Tu oferta de hoy* as she types: the same rule, a change here is copied there in the same PR.

- **The map, with the list sliding over it** (`10.5-iv-b-i`; the owner's answer 4 of 2026-11-05, *C*, as the family-shell
  page draws *Cerca*). *Cerca* is two layers: **Google's map, the whole screen** (`@/ui/MapaDeCocinas`) — every kitchen the
  door sends as a pin in her colour with her trade's drawing, faded when quiet, wherever she moves it (his ruling of
  2026-11-04, night); pins nearer on her screen than a pin is wide as one grey circle with how many it holds, until she zooms
  in (his of 2026-11-03), a tap coming closer — or, for kitchens on one spot, showing them all — and her dot at the list's
  point, her location or her postal code's centre (his answer 5) — and **the sheet** (`@/ui/HojaDeLista`): the head that was
  *Cerca*'s head, then the list, at three heights, opening half-way; the handle and the head move it (a tap: half-way, or full
  from half-way), the list scrolls inside it at every height and keeps its pull. Every rule is `@/lib/mapa`'s, pure, pinned
  by `test/mapa.test.ts`. ⚠️⚠️ **Google's map on both phones** (`PROVIDER_GOOGLE`; Google's points only on Google's map,
  3.2.3(e)). ⚠️ **Her dot is Itacate's marker**, never Google's *My Location* layer (`showsUserLocation={false}`): the map is
  handed the point and never asks the phone. ⚠️ **Google's logo stays in sight**: the map's padding puts its foot at the
  sheet's top (`paddingDelMapa`), and nothing of ours sits at the map's foot. ⚠️ **It flies to her only when where she
  searches from changes** (`claveDeOrigen`), never as she walks. A pin she taps puts that kitchen's cards first, under *En el
  mapa*, with *Quitar*. Declined or outside the zone: the map over the city beside the postal code's box in the sheet, which
  rises full as she types. ⚠️ **The padding reaches the map only once it is ready** (`10.5b-iii-b`): until `onMapReady` it
  keeps the padding it mounted with, since `react-native-maps` 1.27.2's `applyBaseMapPadding` calls Google's `map.setPadding`
  with no null check — a red screen twice on the emulator when the sheet moved before Google answered (`10.5b-iii-a`).
  ⚠️ **Since `10.5-iv-b-iii` the list stops at 3 km; the map does not** — the next bullet. ⚠️ **To see it**: a build made on this Mac draws an inert Android map (no key: no marker, no camera),
  but **an iPhone Simulator debug build with the organization's iPhone key in the shell draws Google's map with every pin**
  — the key is locked to `mx.wera.vecino`, which the Simulator sends (`10.5-iv-b-i`): `npx expo prebuild -p ios --clean`,
  `RCT_USE_PREBUILT_RNCORE=0 RCT_USE_RN_DEP=0 pod install`, `xcodebuild … -sdk iphonesimulator`, Metro with the local
  proxy's `https://localhost:54443` (`simctl keychain … add-root-cert` its `cert.pem` — this app refuses an `http` URL), and a
  local neighbour's session written into the app's `Documents/SQLite/ExpoSQLiteStorage` (`sb-localhost-auth-token`). The
  generated `ios/` then holds the key: `prebuild --clean` again without it afterwards. The Simulator takes no taps while the
  Mac's screen is locked; the Android emulator takes `adb` swipes for the sheet.
- **What Google's reply decided** (`10.5-iv-b-iii`; his rulings of 2026-11-19, evening — D6, D7 and *Buscar en esta zona*'s
  shape; Google's reply of 2026-11-12 names a radial filter on her phone allowed). ⚠️ **The list holds the kitchens within 3 km**
  of wherever it measures from (`@/lib/lista`'s `HASTA_METROS`, `cercanas`), with no *Ver más lejos*; a kitchen whose distance is
  not known is not within it, as the map draws no pin for it. ⚠️ **The map keeps every pin**, and a pin tapped beyond 3 km still
  brings its cards under *En el mapa* (`@/lib/mapa`'s `partir` takes every card). Nothing within 3 km while the door sent kitchens:
  *Todavía no hay cocinas a menos de 3 km de aquí. Mueve el mapa para buscar en otra zona.*; the door sent none: `ES.cerca.vacio`.
  ⚠️ ***Buscar en esta zona***: a button at the map's TOP once its centre — Google's camera (`getCamera`), the middle of the map
  above the list, read each time the map stops — is more than 1 km from where the list measures (`ofreceBuscarAqui`,
  `BUSCAR_DESDE_M`); a tap makes that centre a third `Origen`, `zona` (`@/lib/ubicacion`), held in `@/lib/DondeBuscarProvider`
  beside her pick so a pick on *Dónde buscar* lets it go. The head then reads *En esta zona del mapa* with *Volver a donde estás*
  (the postal code's words while she searched from one), which the round button over the map does too; the map does not fly while
  she searches a zone (`claveDeOrigen` is `null`) and flies back when she lets it go. **Her dot never moves to the zone** (`desde` is
  her pick's point, `mide` the list's). Outside Wera Cocina's zone: *Itacate aún no llega a esa zona.* The centre never leaves the
  phone (the door takes no area). ⚠️ ***Google Maps***, **small and grey** (`@/ui/CreditoDeGoogle`, Wera Cocina's credit's style:
  12 points, weight 400, `#5E5E5E`, Roboto on Android, one line), at the foot of the list and under the distance on a kitchen's page
  and a dish's kitchen row — and only there (`test/creditoGoogle.test.ts`); Wera Cocina's copies carry it and, handed no distance,
  never draw it. ⚠️ **No local build can show the button**: a key-less map never moves or reports a region; the iPhone Simulator
  with the organization's key draws the map but takes no taps here.
- **Google, from her phone, for her alone, kept nowhere** (`@/lib/google`, pure; `@/lib/useGoogle`, the
  requests): Geocoding for a kitchen the door sends with no point — her address, asked once while the app
  is open, the answer in TanStack's memory (Service Specific Terms §6.3.2) — and for her postal code, never
  cached. Each request names THIS app (`mx.wera.vecino`; on Android its test builds' signature, held to the
  handbook's record of what the key accepts). ⚠️⚠️ **Measured 2026-11-05: Google's Android key gets
  Itacate's requests past its app lock and then refuses Places and Geocoding (`API_KEY_SERVICE_BLOCKED`) —
  for Wera Cocina too** — until the owner's console step (the handbook's *Before Wera Cocina reaches your
  testers*, item 6): meanwhile, on Android, a kitchen with no point shows no distance and a postal code
  cannot be placed; the iPhone key answers both apps.
- **Wera Cocina's defaults and names, copied — each copy naming its twin**: `@/api/pagina` (the six
  colours, each trade's colour and drawing, the initials), `@/api/fotos` (the photos' names and how a
  phone asks for one), `@/theme/colores`, `@/theme/dibujos` with `src/marca/dibujos/`'s nine trades (byte
  for byte — both `brand/dibujos/png/`'s), `@/format/mxn` (Wera's, through Wera Cocina's), `@/lib/ventana` (a window's words),
  `@/lib/zona`, `@/ui/Dibujo`, `@/ui/Iniciales`, `@/lib/google`'s shared code, and since `10.9g-iii` `@/ui/BandaPromocion`, `@/lib/promociones`
and the promotions' kinds and days in `@/api/cocinas`. `test/gemelos.test.ts`
  holds each to the TWIN'S FILE: it runs the twin where it loads under this app's `@/`, compares the code
  block by block where it cannot, and the drawings by their bytes — a re-drawing in Wera Cocina is copied
  here in the same PR, or that test is red.
