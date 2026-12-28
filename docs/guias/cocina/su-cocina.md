# Wera Cocina — Making a kitchen, its address and the map she moves

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

- **A kitchen is made whole at the end of the sign-up** (`src/api/registro.ts`, `10.4b-iii-b`): her
  kitchen's name and trade (`/registro`), then her address on a screen of its own (`/donde`, `10.4h`),
  then one *Registrar mi cocina* — `onboard_workspace`, her trade, her address, and her own point with
  her line **only if she set one**, else her line alone (`set_store_directions`, `0075`) — before her
  kitchens are read again, because the guard moves her the moment that read has one. Only the first
  write can fail the sign-up; **her kitchen's screen is the second door** for the rest — *Mi cocina* since
  `10.5-v-c-i`, its *Falta …* in red with the door — as Wera's Ajustes is for a shop.
- **Her address first** (`10.4h`, the owner's ruling of 2026-11-03: *"The pin is only indicative"*).
  *¿Dónde está tu cocina?* (`@/ui/PantallaDireccion`, in the sign-up and behind *Cambiar dirección*)
  holds the search, her five boxes, a small map (`@/ui/MapaFijo`), her line and the button; ⚠️⚠️ **the
  small map draws her own point while it still belongs to the street and number in the boxes
  (`@/api/direccion`'s `puntoVigente`), else where Google places her address — her pick's point, behind
  *Cambiar dirección* her kitchen's stored copy while the boxes read as stored, or her boxes through
  Geocoding once they rest (`useDondeEsta`) — and since `10.5-i-b-ii` what it draws is what her save keeps
  as Google's point (the next bullet).** A tap on it, or *Ajustar punto* on her kitchen, opens *Ajusta el punto* (`@/ui/PantallaPunto`,
  the full map), the only way to a point of her own; *Listo* keeps nothing while the middle is Google's.
  ⚠️⚠️ **`set_store_pin` writes her line with the pin on every call**, and *Ajustar punto* has no box for
  it, so it sends her stored line (`test/direccion.test.ts`). **A new street or number clears her point**
  (`escrituras`: `clear_store_pin`, `0075`), so the map follows the new address; a colonia, city or
  postal code never does. *Cambiar giro* is a door of its own (`/giro`). The drafts that cross two routes
  live in their group's layout (`@/lib/borrador`); the pick rides beside them — ⚠️ and since `10.5-i-b-ii`
  its point and Google's ID for the place reach what `@/api/` sends as Google's point, never as her pin.
- **Google's point for her address, a 30-day copy** (`10.5-i-b-ii`, `0078`; the owner's ruling of
  2026-11-04, night — Google's Service Specific Terms §14.3 and §6.3.1 allow 30 days). The address screen hands
  its small map's point to her save (`useDondeEsta`'s `google`: her pick's point with its place's ID, or
  Geocoding's for her boxes with none), and the sign-up and *Guardar* send it through `set_google_point`
  (`@/api/place`'s `setGooglePointArgs`) — ⚠️⚠️ **LAST, after her address**, because `0078`'s trigger clears
  the copy whenever any part of her address changes; never while she has a pin of her own, which wins
  everywhere; and its failure never fails her save. **Her kitchen's screen draws the stored copy**
  (`@/lib/useGoogle`'s `useDondeEstaSuCocina`), so the app no longer asks Google each time it runs (`10.4h`'s
  decision (f), reversed); once the copy is older than `GOOGLE_REFRESH_DAYS` (7) or missing, ONE question —
  Place Details for the ID (`CAMPOS_DEL_REFRESCO`, `id,location`; a 404 or 400 falls back to her address
  through Geocoding) or Geocoding for her address — and ⚠️ the answer is kept in the same step that asked
  (`useSaveGooglePoint`), keyed on the copy it replaces, so an answer held in memory is never written later as
  fresh. "When the app opens" is its launch and each return to the front (`useAlAbrir`); nothing on screen
  says any of it. *Ajustar punto* opens on the copy, and *Cambiar dirección* starts with it as the place known
  for her boxes (`@/lib/google`'s `lugarGuardado`). The database clears every copy at 29 days, every night
  (`0078`'s job), so nothing here deletes one. ⚠️ **Only the point and the ID** — never what Google names:
  `test/punto-google.test.ts` holds the four columns to `src/api/place.ts` and `set_google_point` to one call
  and one argument builder, and `docs/checks/10.4b-iii-a-cocina-contract.sh`'s group 12 asks a real PostgREST
  (stamped by the database, a shop's store refused, a new address clearing it).

- ⚠️ **The map has no key in a build made on this Mac** (`MAPS_KEY_PLACEHOLDER`, and the key is locked
  to the store and `preview` signatures). Measured 2026-10-30 on the emulator: such a map delivers
  taps but **never moves its camera and draws no marker**, so the zoom, the flights to a search's
  answer, the flat map and the pin in the middle (`10.4e`) are seen only on the `preview` build — on
  an iPhone too since `10.4g-i`, whose map is Google's and needs its key. Its rules are `src/lib/mapa.ts`, pinned by `test/mapa.test.ts`; to walk the rest of the sign-up
  on the emulator, open the map already close in a local edit (`CIUDAD`), and revert it. ⚠️ **Since
  `10.4g-i` such a build has no search either** — the search is Google's, with the same keys — so the
  box, its list and the card's warning are the `preview` build's to show too.
- **The map she moves is Google's flat street map, on both phones, and the search above it only moves
  it** (`10.4c`, the owner's ruling of 2026-10-31, and `10.4g-i`, his of 2026-11-03: Google on both phones;
  `src/lib/google.ts`, pure, `src/lib/useGoogle.ts`, its requests, `@/ui/Buscador`). Since `10.4h` it is
  *Ajusta el punto*, opened where the small map placed her address (`abreEn`). ⚠️⚠️ **What is stored is
  her five boxes, her line, her own pin only if she sets one, and — since `10.5-i-b-ii` — Google's point for
  her address as a 30-day copy (the bullet above), never as her pin; never what Google names**: a suggestion she picks in the form fills the
  boxes — on the map a pick only moves the map — (Google lets the address an end user picks be hers — *Autocomplete for end user addresses*, its
  Places policies — never the list) and every box stays hers to change. **Since `10.4e` (his ruling of
  2026-11-02, as Uber does it) the pin is fixed in the middle and she moves the map under it**; the middle is
  her pin only once her own hand moved the map — a drag, a pinch, a double tap, or a tap, which brings the
  point she tapped to the middle — and never after a flight to an answer until she does (`src/lib/mapa.ts`'s
  `alLlegar`, its sequences pinned by `test/mapa.test.ts`). `test/buscar.test.ts` reads `@/ui/MapaPunto` for the
  wiring and refuses the search in `src/api/`. **The search, measured first** (the plan's status log,
  2026-11-03): Places API (New) Autocomplete as she types, kept to the zone (Mexico City and the State of
  Mexico since `10.4f`, `ZONA_DE_BUSQUEDA`), with the colonia and city she gave in the form when she types
  none (without them her colonia was among the five for 3 to 5 of twenty, with them 11 to 14); **one session
  per search**, ended by Place Details Essentials (`CAMPOS_DE_DETALLES` — a field of a dearer tier bills the
  whole session at it); Geocoding (the GA one; v4 was a Preview) for the map's opening on her four parts and
  for the keyboard's search key. **The card over the map names her address, and warns only when Google names
  another street under her pin** (`otraCalle`, measured: her street at 14 of the twenty recorded doors, at 11
  of the 12 trusted). It sits at the TOP of the map: the foot is where Google's logo is, which the terms forbid
  covering. The suggestions' box carries *Google Maps* at its foot (its attribution rules: over the map the list
  can hide the logo, and the form has no map). A build with no key for its phone draws no box.
- **Her address form opens on *Busca tu dirección*, above the five boxes** (`@/ui/Direccion`, `10.4g-i`, the
  owner's answer of 2026-11-03, as Uber and Rappi do it — never under the street box: the street is the first box,
  so Google would not know her colonia yet). It asks what she typed alone (the map's box adds her colonia and city;
  this one's hint asks for them), in its own session; a pick's details fill the five boxes and *revisa* asks her to
  check them; a part Google does not name keeps what she typed, **unless Google's street is another** — then
  nothing she had is kept, because a number or colonia left over reads as decided (`@/lib/google`'s `cajasDe`).
  Its list is in the form's own flow, so ⚠️ **the form brings that box to its top when focused** (`@/ui/Formulario`'s
  `useArriba`, `@/lib/teclado`'s `hastaArriba`) — held just above the keyboard as every other box is, every row
  would sit behind the keys. `test/buscar.test.ts` reads both files for it; how it looks above a real keyboard is
  the `preview` build's to show.
- ⚠️ **Each phone asks with its own key, locked to this app**: an iPhone names the bundle id
  (`X-Ios-Bundle-Identifier`), Android the package and Expo's test-build fingerprint (`X-Android-Cert`, one
  of the two the Android key accepts). Google says such a lock can be copied, so a copied key is bounded by the
  project's daily limits and budget alert (the handbook's *Google's search for Wera Cocina*), not by it.
- ⚠️⚠️ **`modules/geocodificador` — the phone's own geocoder, `10.4d` — stays in the build, asked by nothing
  since `10.4g-i`**: its answers were Apple's on an iPhone, which may not be shown on Google's map, and
  `addressForCoordinate` is Apple's geocoder on an iPhone whatever the map (`react-native-maps` 1.27.2). One
  function, `buscar(pregunta, caja, limite)`, in Kotlin (Android's `Geocoder`) and Swift (Apple's `CLGeocoder`),
  autolinked from `modules/` for this app alone; **no workflow compiles either**, and the suite still reads them
  for what must hold (no permission, no position). Removing it is a native change: it leaves with a build that
  has another reason.

## The map in a browser, and the sign-up on one screen (cards wera-mx/pendientes#58 and #59)

- `@/ui/ElMapa` is the only door to a map: `react-native-maps` on a phone, Google's script in a browser, under the same names — so whose the middle
  is stays `lib/mapa.ts`'s, once.
- ⚠️ **A browser needs its own key**, `EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY`, given when the page is made and never in `app.config.ts` (it would move the phones'
  runtime). Anyone can read it: in Google Cloud it is limited to Wera Cocina's address, and to Maps JavaScript, Places (New) and Geocoding.
- Measured 2026-12-27: Places (New) answers a browser over HTTP; Geocoding over HTTP takes no key limited to an address, so it is asked of the script.
  ⚠️ The map itself has only been driven with a stand-in for Google's script: with the real key, look at the pin, the search and the logo first.
- No key, no signal or a refused key: a sentence where the map was, and everything else goes on.
- *Registrar mi cocina* in a wide window is one screen (`@/ui/CocinaNueva`): the phone's draft, checks and calls, and her card saved after her kitchen. A
  card that fails is said in a toast; it never undoes the kitchen. The guard then takes her to *Hoy*, not to *¿Qué más quieres usar?*.
