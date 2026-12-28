# Wera Cocina — The family shell, the tabs, *Hoy*, the look, the words

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

## Screens — the family shell (ruled 2026-11-05)

The owner ruled how the two apps are arranged and worded on 2026-11-05 (`docs/PLAN.md`, rows `10.5-v-a` to `10.5-v-d`
and `10.5b`; the drawn reference is the family-shell page in his private notes' `diseno/`). Every screen built here
follows it, as `itacate/CLAUDE.md`'s does:

- ⚠️⚠️ **RE-RULED 2026-11-16 AND 17 — THE MVP RUNS THROUGH THE FAMILY SHELL'S STAGE 4, BUILT BY `10.9a`–`10.9h`**
  (`docs/PLAN.md`; the family-shell page redrawn the same day). **The bullets below describe what is built until each row
  lands**; what changes here: the first run loses *¿Qué ofreces hoy?* — *Paso 3 de 3* becomes *¿Qué más quieres usar?*, the
  features she picks, nothing pre-checked — and forks after her account into *Registrar mi cocina* / *Unirme a una cocina*
  (`10.9a`, `10.9b`); **three tabs for every kitchen**, *Clientes* gone (`10.9a`); *Hoy* gains a half-width tile per feature
  she uses, in a fixed order, and *Tu página · 4 de 5* gives way to one quiet nudge line (`10.9a`, built by `10.9a-iii`); *Mi cocina* gains *Lo que
  usas* and *Quién trabaja aquí* (`10.9a`, `10.9b`); **a helper — the database's *staff* — publishes and hands over**
  (`10.9b`; the database lets her since `0082`, `10.9b-i`: `publish_listing`, `withdraw_listing`, `set_listing_quantity` ask `staff` at a
  kitchen, and `leave_kitchen` is *Salir de esta cocina*; her screens built by `10.9b-ii` — the section *Helpers* below —, joining by a code built by `10.9b-iii` — ruled 2026-11-18: a code for one person, good for 24 hours, no address asked, joining at once; the section *Joining* below); a camera module to scan, and printing and sharing for the counter poster, arrive with a new store build
  (`10.9c`). A service never lives in two places: its tile on *Hoy* opens its one screen. ⚠️ **`10.9a` split in three on 2026-11-17**: the database
  and both apps' claims (`10.9a-i`, built — `@/api/servicios`), the first run's third step and *Lo que usas* (`10.9a-ii`, built — the section *Her
  choices* below), *Hoy*'s tiles and the nudges (`10.9a-iii`, built — the section *The nudges and the firsts* below).
- **The first run** (`10.5-v-d`, the family-shell page's): a stranger is sent to the opening (`(auth)/hola`, `@/auth/guard`),
  Wera's `8g` opening in Cocina's green (`@/ui/Apertura`, `@/theme/apertura` — starts on the splash's own frame, ends on the
  icon's picture, both read off `store/cocina-itacate/render.sh` and `app.json` by `test/primera.test.ts`; once per phone,
  `OPENING_KEY`; on Android after the splash's 400 ms fade, measured on the emulator). Wera's cream cow, byte for byte,
  drawn green by tint. ⚠️ **The splash is held from the root's module** (`@/lib/splash`, Wera's) until the opening's
  pictures are in, or `Gate` has nowhere to send her. Then *Crear cuenta* / *Ya tengo cuenta*, her account, ⚠️ since `10.9b-iii` the
  fork *¿Qué quieres hacer?* (`/empezar`: *Registrar mi cocina* or *Unirme a una cocina* — the section *Joining* below), *Paso 1 de N*
  (name and trade), *Paso 2 de N* (her address), and — ⚠️ **the guard sends a kitchen made in the sign-up on, never straight
  to *Hoy*** — since `10.9a-ii` (G32, ruled 2026-11-17: no first offer inside the first run) to *Paso 3 de 3*, *¿Qué más quieres
  usar?* (`/que-mas`), while this build carries a feature to pick, else at once to `/ya-estas`, her page as Itacate draws it
  (titled *Tu cocina ya está en Itacate* only while the door would send her), then *Ir a Hoy*. ⚠️ **N is the build's** (`@/lib/
  loQueUsas`' `pasos`): 3 since the card was built (`10.9e-ii`; 2 before — the section *Her choices*). *¿Qué ofreces hoy?* (`/que-ofreces`) was the third
  step from `10.5-v-d` to `10.9a-ii`. Android's back on the last two leaves for *Hoy*; nothing of the first run is kept on the
  phone, so a restart opens *Hoy*.
- **The tab bar is *Hoy · Apartados · Mi cocina*, the same for every kitchen** (his arrangement A, 2026-11-16; it said *Hoy · Apartados · Clientes ·
  Mi cocina* until then) — four tabs at most, each with its word; the two ends never move; a service lives as a tile on *Hoy* and its own screen,
  never as a tab. Wera's JavaScript tabs, not native tabs. ⚠️ **Built by `10.5-v-c-i`**, Itacate's
  shell copied: the tabs are data (`@/navigation/pestanas`, *Apartados* in use since `10.5b-iv-a`; *Clientes* out of the data since `10.9a-ii`), the bar is `@/ui/Pestanas` (the tab
  in use: green and a heavier word — its pill of the green's tint went at `11.7-ii`, the design system's *Pestanas*; the marker's stroke under
  the word since `11.8-i`, `@/ui/Mostrador`'s `Trazo`; the box behind each icon stays the bar's white, never `transparent`: Android squared rounded corners after the first switch), and `(cocina)/(tabs)/` holds exactly the tabs in use. *Tus ofertas*, *Publicar*, her page's editor and her address's
  screens are pushed over the tabs. ⚠️ **Google's point for her address is asked again from the tabs' layout**, always mounted — *Mi cocina*,
  which draws the small map, mounts only when she opens it.
- ***Hoy* is a hub** (his directions of 2026-11-06, `10.5-v-c-i`): the day's card (`@/ui/DiaDeHoy`), *Publicar una oferta* with her last day's
  offers as one-tap *Repetir* chips (`@/lib/useRepetir` — the form opens instead whenever it would not send the same thing untouched), and —
  since `10.9a-iii` — a tile per feature she uses (`@/ui/Mosaicos`) where *Tu página · 4 de 5*'s door was (`@/ui/Puertas`, `10.5-v-c-i` to
  `10.9a-iii`), with at most one quiet line under the day's card (the section *The nudges and the firsts*). Nothing on it is edited in place. What every
  zone says is `@/lib/hoy`'s, pure, pinned by `test/hoy.test.ts` in Mexico City's zone. ⚠️ **An offer taken back by *Deshacer* was never
  published**, for every rule there (`deshecha`: withdrawn within a minute of being published). *Tus ofertas* (`(cocina)/ofertas`) is today's
  with *Ya se terminó* and *Así la ven*, then *Anteriores*, one row per offer. *Mi cocina* is what she sets once — since `10.5-v-c-ii` with
  *Ver como la ven* and *Recordatorio diario*. Her reminder's question is *Hoy*'s fifth zone, once (`@/ui/PreguntaRecordatorio`).
- ***Deshacer*, 8 seconds, at the root** (`@/lib/NotaProvider`, `@/ui/Nota`): after publishing or *Repetir* the toast's *Deshacer* is
  `withdraw_listing`, sent by the provider with the kitchen in the call (`useQuitarPublicada`) — the screen that published is gone by then.
- **No word that makes the food sound left over** where a fonda or a neighbour reads (*lo que sobra*, *sobrante*,
  *restos*, *desperdicio*): *Publicar una oferta*, *Tu oferta de hoy*, *aprovechar*, *Por hoy ya se terminó*, *Se liberó*.
  `test/palabras.test.ts` refuses them in `src/strings.ts` and the aviso since `10.5-v-a` — Wera's *Merma* only in the one line
  that names it to a shop's owner.
  **No sentence saying there are no penalties**: a reservation is drawn as a handover — the hour, how she pays, the code.
- **The look — direction A · *Mostrador* since `11.7-i`** (Nunito and B's cream until then): the counter's grey with white sheets, each colour
  `brand/mostrador/paleta.json`'s `cocina` block, held and measured by `test/palette.test.ts` (every ink at 4.5:1 or more on every ground); titles,
  and the headings that were spaced capitals, in Archivo (`@/theme/letra`'s `letraTitulo` and `letraEncabezado` — Wera's file, its two `.ttf` files and
  `@/marca/fuentes` code for code and byte for byte, `test/pestanas.test.ts`; loaded before the first screen); a screen's one big number in Archivo
  Condensed (`letraNumero`); the words written in sentence case in `@/strings` (`test/oracion.test.ts`), never `textTransform`; Wera Cocina's green `#1C6B4B` for actions; Wera's rust (`#9A4A1A` since `11.7-i`) for
  promotions and for what waits for her — an order's *pronto* and dot (`10.5b-iv-a`), a tile's dot and *Falta* (`10.9a-iii`) — never an action; state first, before anything tappable (ADR-035 §2.8); one staggered entrance per screen (`@/ui/Llega`, Itacate's), transform and
  opacity only (§2.11) — `test/pestanas.test.ts` lets Reanimated into `@/ui/Llega`, `@/ui/Nota`, since `10.5-v-d`
  the opening's `@/ui/Apertura`, since `10.9a-iii` *Publicar*'s glow `@/ui/Brillo` and, since `11.8-ii`, the counter's motions `@/ui/Movimientos`
  alone (`scale`, `scaleX`, `scaleY` and `rotate` count as the transform).
  ⚠️ **Since `11.7-ii` a corner names its role** — `@/theme/density`'s `ESQUINA`, Wera's block code for code: a sheet, a button, a field and a
  chip at 3, a bar or a handle at 1; a circle (her initials, a dot, a stamp) is half its own side; no pills — and a white sheet on the counter
  has no plain `linea` edge (five keep one — a map's frame, two things over the map, a box she fills, a photo slot — each named with its reason), the header (`@/ui/Banda`) no line under it, the tab bar a white sheet
  with a `linea` top edge; her phrase in Mansalva (`@/theme/frase`, its file `src/marca/frase/` = `brand/letras/`'s, loaded with Wera's two by
  `@/marca/fuenteDeFrase`) on her page's copy and in `@/ui/Portada`; all held by `test/esquinas.test.ts`. The counter poster's inks are the palette's.
  ⚠️ **`Text` comes from `@/ui/Texto`, never from `react-native`** (card 198, 2026-12-27; `test/renglon.test.ts` holds it): an iPhone at its
  largest letters cut a tile's last line, and a `lineHeight` that is a whole number of points once scaled draws it. Android and a computer
  get the phone's own `Text`, untouched. Itacate has the same file for what both apps share (`test/gemelos.test.ts`), not yet for its other screens.
  ⚠️ **A word is never broken in the middle** (`@/theme/cabe`, `test/cabe.test.ts`): a chip's text and the big number (`@/ui/Cifra`, the only one
  who draws it) stop growing where a phone 360 wide would cut them: «$4,128» with «.34» under it reads as another figure.
  ⚠️ **Since `11.8-i` the counter's objects** — `@/ui/Mostrador`, one file with Itacate's (`test/mostrador.test.ts`), its pictures
  `brand/mostrador/png/`'s byte for byte in `src/marca/mostrador/` and its measures `objetos.json`'s: a TICKET (`Boleto`: square, a notch
  picture at each end of its band, the perforation as views, a stub of its own that holds what she does) for her offer on *Hoy* (green),
  *Lo que sigue*, an order on *Apartados* (its one action on the stub; none, its body alone) and the order her code finds (*Ya cobré y lo
  entregué* on the stub; once handed over, no stub and *Entregado* pressed on it — `SelloPalabra`); a code on a ticket in the number's
  face at its own size (`@/ui/TarjetaOrden`'s `CODIGO`); her card's stamps the Wera cow (`SelloVaca`, turned by its place); a price on her
  page's copy a tag (`Etiqueta`).
  ⚠️ **Since `11.8-ii` the counter's motions** — `@/ui/Movimientos`, one file with Itacate's, its numbers `@/theme/movimiento`'s block,
  `brand/mostrador/movimiento.json`'s number for number (`test/movimiento.test.ts`), the fifth module `test/pestanas.test.ts` lets Reanimated
  into: **the handover as one gesture** on *Entregar un apartado* — her tap queues it and draws what is left of the ticket at once; the stub
  she tapped tears off it (*El talón se arranca*, 200 ms, `Boleto`'s `arranca`) and *Entregado* lands 40 ms later (*El sello cae*, 260 ms) —
  done 300 ms after her tap; an order found already handed over is drawn still. And **the stamp she gives** on *Escanear a tu cliente*: the
  Wera cow in her green lands beside *Sello para Ana · 6 de 8* when the database's answer says it was given (`@/lib/tarjeta`'s `selloDado`) —
  that screen waits for the answer with signal, and a scan kept with no signal lands nothing. Every ticket's stub sits in its `Arranca` from
  the start. *Quedan 9 de 14* on *Hoy* does not move (his word of 2026-11-27). None plays on a phone set to reduce motion.
  ⚠️ **Since `11.10-i` every icon is a drawing** — `@/ui/Icono` and `@/marca/glifos`, one file each in the three apps (Wera's
  byte for byte, `test/iconos.test.ts`), draw `brand/iconos/`'s font (`src/marca/iconos/`, loaded by `@/marca/fuentes` with the
  titles' faces) by the names written for MaterialCommunityIcons; nothing else imports `@expo/vector-icons`. *Continuar con
  Google* draws Google's own G (`src/marca/google/`, `brand/marcas/google/`'s), its colours on white; `whatsapp` is Meta's own
  glyph since `11.10-iii` (`src/marca/whatsapp/`, green or white by the colour asked for, never tinted; `brand/marcas/README.md`). ⚠️ **Since `11.10-ii` the drawings are in their places** (`brand/dibujos/dibujos.json` names each; `test/dibujos.test.ts`): a
  cover, a dish's card or page wears her trade's drawing ONCE, white, at 60 % of its height (64 % of a dish row's square) —
  `@/ui/Dibujo`, no wallpaper; *Tus ofertas* with nothing ever published, *Tus calificaciones* below five and *Apartados · Hoy*
  empty draw theirs above the sentence, 96 points in `accion` (`DibujoVacio`) — never while reading, without signal or on a failure.
- **Money:** no screen stores or shows a bank account, a card or an amount paid — only how she will pay.

## The key that puts the keyboard away

⚠️ On a phone it never saves. The number pad has no other key, and it fires `onSubmitEditing`: closing it charged a sale and opened a
till (an iPhone, 2026-12-27). A box gives it one of three things: the next box, `Keyboard.dismiss()`, or `conEnter(…)`
(`@/lib/conEnter`), which works only with a real keyboard. `test/teclaQueGuarda.test.ts` reads every screen for it.
What she needs while she types stands beside the box or over it, never under it: the change in `@/ui/Cobro`.

## In a wide window (cards wera-mx/pendientes#54 to #59)

- `useAncha()` decides it: a browser 900 points wide or more, and an Android tablet lying down (card wera-mx/pendientes#174). Standing, the tablet is the phone's; a phone and an iPad never are wide.
- ⚠️ **A tablet turns in the middle of things.** A room with a list and something open from it is `@/ui/Cuarto`, one tree for both shapes: two
  returns, one per width, lose what she typed. What takes the rest of a row uses `EL_RESTO`, never `flex: 1`. A sheet that only the narrow shape
  has asks `useIsFocused()`: its room may be under another one when the tablet turns. Turn one to see it: no check does.
- **Which rooms are wide is one list**, `theme/ventanaAncha.ts`'s `MOSTRADOR`: a route missing there is drawn in a reading column of 680.
- Three shapes: `@/ui/DosLados` (what she does at the left, what it makes at the right), `@/ui/Rejilla` (cards in columns; `EnColumnas` is the
  same sections stacked on a phone), and `Banda`'s `accion`, the screen's button at the top right.
- **One more card enters at the end and moves none.** The toast sits over the room, never over the menu.
- What a file's web half reads from the environment is the page's, never the phones': `test/support.test.ts` keeps the two lists apart.
- ⚠️ **A button right under a number box** (the walk of 2026-12-27): over an iPhone's number pad stands *Listo* on a strip as wide as the screen
  and clear as glass, and what is seen through it cannot be tapped. A form with a box of numbers passes
  `bajoLaCaja={SIZE.tapTarget + SIZE.space * 2}` (`@/ui/Formulario`, `@/ui/PantallaConPie`): the button's height stays above the strip too.
  A sheet that rises with the keyboard needs nothing. No check sees it.
- **A screen's own button on a tablet goes up with the keyboard**, lying down (`@/ui/Cuarto`) and standing (`@/ui/PantallaConPie`), both by
  `useTapaElTeclado`. On a phone it stays under it, there being no room for both, and so it does with very large letters. No check sees it.
