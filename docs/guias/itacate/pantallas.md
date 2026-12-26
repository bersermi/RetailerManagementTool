# Wera, the neighbours' app — The family shell, the tabs, following, the card, promotions, the look

Moved word for word from `itacate/CLAUDE.md` on 2026-12-25; that file says when to read this one.

## Screens — the family shell (ruled 2026-11-05, built by `10.5-v-b`)

The owner ruled how the two apps are arranged and worded on 2026-11-05 (`docs/PLAN.md`, rows `10.5-v-a` to `10.5-v-d`
and `10.5b`; the drawn reference is the family-shell page in his private notes' `diseno/`). Every screen built here
follows it, as `cocina/CLAUDE.md`'s does:

- ⚠️⚠️ **RE-RULED 2026-11-16 AND 17 — THE MVP RUNS THROUGH THE FAMILY SHELL'S STAGE 4, BUILT BY `10.9a`–`10.9h`**
  (`docs/PLAN.md`; the family-shell page redrawn the same day). **The bullets below describe what is built until each row
  lands**; what is still to change here: a kitchen's page shows the services that kitchen uses — a promotion's band, her loyalty
  card in the kitchen's colours (`10.9e`, `10.9g`); **a feature the app does not know is ignored**, so its builds in the field
  survive what comes later (`10.9a-i`, built 2026-11-17: `serviciosOf`). **Built by `10.9d-ii`: the three tabs and following** — the
  next two bullets; **by `10.9e-iii`: the loyalty card** — the bullet after them; **by `10.9g-iii`: promotions** — the bullet after the card's.
- **The tab bar is *Cerca · Mis cocinas · Tú* since `10.9d-ii`** (his ruling G39 of 2026-11-17; *Cerca · Apartados · Tú* from `10.5b-iii-a`) — four tabs at most, each
  with its word; the two ends never move; a slot stays free for later. Wera's JavaScript tabs, not native tabs. ⚠️ **Built by `10.5-v-b`**:
  the tabs are data (`@/navigation/pestanas` — a tab not yet in use would name the row that brings it), the bar is drawn by
  `@/ui/Pestanas` on `expo-router/js-tabs` (the tab in use: blue and a heavier word — its pill of the blue's tint went at `11.7-ii`, the design
  system's *Pestanas*; the marker's stroke under the word since `11.8-i`, `@/ui/Mostrador`'s `Trazo`; the box behind each icon stays the bar's white, never `transparent`), and `(vecino)/(tabs)/` holds
  exactly the tabs in use — `test/pestanas.test.ts` refuses a screen there that is not one. A tab draws `@/ui/Cabeza` (no *Volver*: a tab is
  never closed); a kitchen's page, a dish's and *Dónde buscar* are pushed over the tabs from the root's stack, with `@/ui/Banda`'s *Volver*.
- ⚠️ **In with no account** (`10.9p-ii-a`; his yes of 2026-12-24, card wera-mx/pendientes#13). The first screen's button is *Empezar*:
  no form, the terms and the aviso accepted by the tap and one tap away, then the kitchen whose link brought her or *Cerca*. Inside it is
  a real login with no data (`signInAnonymously`), so every read and wall is the same; what it may not do is the database's (`0110`,
  `TD033`). Every rule is `@/auth/sinCuenta`'s, pinned by `test/sinCuenta.test.ts`. **Where such a login may not start** — the hosted
  switch off, or its hourly limit reached — *Empezar* opens *Crear cuenta*, so this app may reach phones before the switch is on.
  ⚠️ **No *Cerrar sesión* on it**: nobody can sign into it again. The switch, saving it and the limit are three hosted settings the owner
  sets with `docs/runbooks/set-no-account-sign-in.sh`, after `0110` and **only once saving (`10.9p-ii-b`) is on phones**.
- ⚠️ **Saving it** (`10.9p-ii-b`, card wera-mx/pendientes#14). One set of ways in, `@/ui/OpcionesDeGuardar`, in the sheet
  `@/ui/HojaGuardar` from *Tú*'s row, over a prize just won (1.5 s after it) and as *Apartar*'s first step; what needs a keyboard is
  the screen `(vecino)/guardar`, which goes back to where she was (`@/lib/guardar`). Google, Apple or an email with a password are
  added to THE SAME login, so nothing moves. ⚠️ **Her name is written on the account by the app** (`nombrePorEscribir`): linked, it stays
  on the identity, where no kitchen reads it. **An account she already had** (*Ya tengo cuenta*) is a join, the database's (`0110`):
  the token is asked and kept on the phone (`@/lib/union`) BEFORE she signs in, spent once she is in, and asked again when the app
  opens or the signal returns until it is answered. It lasts as long as that login can go
  unused (ninety days), and an answer that says no is said to her, with a way to a person. With no token she is not signed in: her stamps would be lost. One ask per token
  at a time (`unaVez`). Pinned by `test/guardar.test.ts`.
- ⚠️ **The countdown and the wall** (`10.9p-iii`, card wera-mx/pendientes#15). `my_wall` says the day (`servicio.wall_rule`, seven,
  changed there with no new version) and the phone keeps it, so it holds with no signal; never told a day, nobody is stopped. Every rule
  is `@/lib/muro`'s, pinned by `test/muro.test.ts`: the last three days `@/ui/BandaGuardar` under the head of *Mis cocinas* and *Tú*,
  then `@/ui/Muro`. ⚠️ **It is drawn over the whole stack** (`ConMuro` in the root), never a screen of it: no link or notification goes
  past it. It leaves alone `/guardar`, Google's way back and, with no signal — or after a save the network did not answer (`@/lib/sinRed`) — *Mi código*, whose key is asked for beforehand; *Eliminar mi cuenta* is at its foot. ⚠️ The day is compared with the phone's own clock. A prize won
  behind it waits (`@/lib/Festejos`). **No notification for it**: that one is the product analyst's to rule.
- **Following, and her reservation pinned** (`10.9d-ii`; G20–G23 and G39, as the family-shell page draws stage 3). Every rule is
  `@/lib/misCocinas`', pure, pinned by `test/misCocinas.test.ts`. **Her reservation is pinned** (`@/ui/ApartadoFijado`) in *Cerca*'s
  sheet head — so it shows at every height of the list — and heading *Mis cocinas*; a tap opens *Apartados* over the tabs. What is pinned
  is what *Apartados* would show her first: a cancel by the kitchen, else the soonest still to collect, else a plate that *se liberó*
  less than a day ago, with *y 1 más*; while one is, **a dot on *Mis cocinas*' tab** (`@/ui/Pestanas`, `hayPunto`, in the drawing's red
  for what is live, `PALETTE.error`'s value). ***Mis cocinas*** (`(vecino)/(tabs)/mis-cocinas`): *Tus cocinas*, **only those she follows**
  (a bell alone is no row — G21 as drawn), those that published for today first (*Publicó hoy* in that red), then the most recent; a
  kitchen that left as *dejó Itacate* for 30 days; *Tus apartados anteriores* at the foot. ⚠️ **A row is `my_follows`', never the
  door's**, and a followed kitchen the door no longer sends (quiet two weeks) opens `@/ui/PaginaSeguida` — what that row knows, with
  *Seguir* — never her full page, which would say *Todavía sin calificaciones* of a kitchen that has stars. ***Seguir* and the bell**
  (`@/ui/Seguir`) on her page, after *Cómo pagas aquí*, handed in by the route as `PaginaDeCocina`'s `seguir` slot (Wera Cocina's copy
  carries the slot and hands nothing): two switches, either alone, each drawn only once the database answers (`useSeguir`); ⚠️ **the
  bell rings since `10.5c-iii`**: the database queues its message (`0094`, `10.9h-i`) and her phone receives it; it starts off, and
  rung on, once it lands, the phone is asked if it does not allow notifications yet and still can (never its settings from here).
  ⚠️ **Her phone's messages on each open are `@/lib/AvisosDelTelefono`'s** (mounted with the tabs; the rules `@/lib/avisosPush`'s):
  the kinds' channels, then this phone's token — never a question to the phone on an open; ⚠️ a grant made on a screen runs it at
  once (`@/lib/avisos`' `alConcederPermiso` — found on the emulator: Android's dialog is no open). A tap opens its place
  (`destinoDelToque`: `cocina` and `tarjeta` her kitchen's page, `mis_cocinas`, and a campaign's `cerca` or `apartados`) and is
  counted — a campaign's with its send, a service or on-request kind's with nobody. While Itacate is open every message is shown
  but *¡Ganaste!*, which the screen celebrates. ***Tú → Notificaciones*** (`(vecino)/notificaciones`): a switch per service or
  on-request kind from the rows, the phone's refusal with *Permitir avisos* / *Abrir ajustes*, and offers as ONE row while offered
  (`filasDe`) — on opens the sheet (`@/ui/HojaOfertas`), off is her no. **The sheet** also rises once on *Apartados* after her stars
  on a *Ya lo tengo* (`@/lib/ofertas`' `hayQuePreguntar`); its words are `10.5c-i`'s draft, kept dark until the analyst approves
  them. ***¿Seguir a …?*** (`@/ui/PreguntaSeguir`, G20) on *Apartados*, under *Ya lo
  tienes* and under that plate in *Anteriores*: the FIRST plate she collected at a kitchen she does not follow, while its rating window
  lasts (`rate_until`, rated or not) — a second plate there never asks again, and *Ahora no* is kept in memory while the app runs (never
  on the disk). ⚠️ **What it cannot know**: a first plate that left her 30 days (`my_reservations`) makes a later one her "first" again.
  ⚠️ **Found on the emulator**: Android hears a pull only when a `ScrollView`'s content fills the screen — `flexGrow: 1` on *Mis cocinas*'.
- **The loyalty card** (`10.9e-iii`; G4–G17, G38, G41, G42, as the family-shell page draws stage 3 — `kcardHtml`, `kcardSec`, `iMis`,
  `iMiCodigo`, `iEscanear`, `iPremios`, `cobrarSheet`, `iPrimer`, `iGano`, `iVe`). Every rule and word is `@/lib/tarjeta`'s, pure, pinned
  by `test/tarjetaVecina.test.ts`; the conditions are Wera Cocina's `condicionesDe`, copied and held to it — ⚠️ since `10.9k` (`0089`) a
  kitchen's days are any whole number from 14 to 365 (`tarjetaOf`), said as she chose them (`siPasan` in `@/strings`, Wera Cocina's, held by
  `test/gemelos.test.ts`): *si pasan 2 semanas*, *si pasa un mes*, *si pasan 21 días sin que vengas*. ⚠️ **Since `10.9m` (`0099`; the
  owner's approval of 2026-11-27) a kitchen's CONDITION** — her words, *Compra mínima de $80*, discreet and fully optional: the door's
  `card.conditions` (`tarjetaOf`' `condicion`: missing, empty or unreadable is none, never the card dropped) and HER card's
  (`CardStateRow.conditions`: what it started on, none for a card begun before it) — ONE small grey line under the invitation's offer
  and on her card between the reward and the date (`VistaDeTarjeta.condicion`), and one sentence in the conditions (`enOracion`, Wera
  Cocina's). Without one every word is as before. ⚠️ **And the conditions show at the first stamp of EVERY new card**
  (`muestraCondiciones`: `primer`, or a `sello` that reads 1) — her next card starts on terms that may have changed. ***Mis cocinas***: *Escanear*
  and *Mi código* at its top while a kitchen has a card she could start, she holds one, or ⚠️ **her phone keeps its key** (`hayTarjetas`:
  with no signal at open nothing is read, and her code needs none — found on the emulator); a row per kitchen with rewards (*3 premios por
  cobrar*); kitchens whose card she holds beside those she follows (*3/8 · 2 premios*). ***Mi código*** (`(vecino)/mi-codigo`): her QR and six
  digits, *Cambia cada minuto*, from her phone's key (`useMiLlave`: asked ONCE per login and kept in the phone's store — `@/lib/llave`, no
  keychain module, which is native; *Pide uno nuevo* on her tap), ⚠️ **with no signal too**; `premio` makes it *Cobras: …* (the QR's fifth
  part). ⚠️ **The kitchen's scan tells her phone nothing**: while it is in front her cards are read every five seconds and compared
  (`novedadDe`) — *Tu primer sello en …* with its conditions, *Sello en … · 3 de 8*, *Cobraste … en …*. ***Escanear*** (`(vecino)/escanear`,
  the camera asked the first time she taps; six digits typed, narrowed to the kitchen when opened from its page): `stamp_with_code`'s
  answer in words, and ***¿Cobrar tu premio ahora?*** (`@/ui/HojaCobrar`) where she has a reward — she chooses which, claimed with the same
  code (`claim_with_code`; a code changed meanwhile asks her to scan again). ***Tus premios en …*** (`(vecino)/premios/[cocina]`): *Cobrar*
  opens *Cobras*. Her card (`@/ui/TarjetaDeLealtad`, the kitchen's colour and logo, G41) on a kitchen's page in its `tarjeta` slot
  (`@/ui/SeccionTarjeta`), else the door's invitation with *Condiciones* — ⚠️ a kitchen quiet two weeks is not in the door, so no
  invitation there, and her first stamp at its counter still works. *Cerca*'s mark (G38, `marcaDeCocina`, *3/8*) on both cards, the order
  unchanged. ***¡Ganaste …!*** (`(vecino)/gano/[cocina]`) is opened by `@/lib/Festejos` ALONE, mounted with the tabs: a reward
  this phone has not celebrated (`@/lib/festejado`, BY ID per login — a reward's `won_at` can reach the database days late
  from a kitchen's queue), on the spot or at her next open; ⚠️ the screen keeps the ids once open, `Festejos` guards each run in
  memory (the review of `10.9e-iii`) — ⚠️ **900 ms after her cards
  are read**: pushed while the first screens mounted, its parts stayed invisible (`@/ui/Llega`'s entrance dropped; found on the emulator).
  *Tú* → ***Lo que cada cocina ve de ti*** (`(vecino)/lo-que-ven`, G42: what is true today, no *nunca* about following) — ⚠️ since `10.9f`
  with *Tus visitas, en las cuentas que ve su dueña, sin tu nombre* at every kitchen — *Tus visitas y tus sellos, …* since `10.9l`, whose
  `0091` counts her stamps and rewards there too: `kitchen_numbers` answers any kitchen's owner, chosen or not, so the line has no *si*
  (the review of `10.9f`). Before *Eliminar mi
  cuenta*, what of the card goes (`alEliminarDe`). ⚠️ **Two things of hers on the phone's disk, and only these**: her key and the ids of her rewards it celebrated —
  her own, not a read of anyone's rows; both outlive *Cerrar sesión*, as her session's does not (the aviso says so).
  ⚠️ **To see it on the emulator**: a debug build carrying the camera (`10.9c`), the local switch on, a kitchen's code worked out by RFC 6238
  from the key `register_kitchen_key` handed (as the card's contract check does), and the camera fed an image of its QR
  (`-camera-back imagefile:<png>`, the QR at 6 px a module on a white 2133 × 1600): the emulator reads the file when the camera OPENS, so
  write the image before the camera starts. ⚠️ Removing `adb reverse` does not cut a keep-alive connection already open: restart the app
  to see *no signal*.
- **Promotions** (`10.9g-iii`; calls 23–25 and G28–G30, G38, as the family-shell page draws stage 4 — `promoBand` on her page and a dish,
  `.badge-promo` on the list's card, `.ptag` on her rows, `pline` in *Mis cocinas*). From the door alone (`Kitchen.promociones`, newest first;
  `Offer.promocion`), so only what Wera's switch, her choice and her card let a neighbour see; every rule is `@/lib/paginas`' (`bandasDe`,
  `promocionDe`, `marcaDeOferta`, `marcaDeSuPromocion`) and `@/lib/misCocinas`' (`promocionesDeMisCocinas`), pinned by
  `test/promocionesVecina.test.ts`. ⚠️ **The band, the mark and their words are Wera Cocina's** — `@/ui/BandaPromocion` and `@/lib/promociones`
  are copies `test/gemelos.test.ts` holds to `cocina/src/ui/BandaPromocion.tsx` and `cocina/src/lib/promociones.ts` (code for code; the kinds
  and days block for block; `ES.promociones` value for value; `PALETTE.marcaSuave`): what she was shown in *Así la verán en tu página* is what
  a neighbour reads. **Her page** (`@/ui/PaginaDeCocina`): after *Seguir*, *Promoción* and the newest band — *y 2 más* shows the others —
  each band's *Condiciones* opening hers under it (line breaks kept); **a dish's page**: its band before the price when its offer joined one;
  **her rows under *Hoy*** and **the list's card** wear the mark — on the card's photo as the drawing's white chip with terracotta words (⚠️ the
  solid mark vanished on a kitchen's warm colour, seen on the emulator); **a quiet kitchen's card** — ⚠️ one with a promotion and nothing
  published is in the door since `0087` — her newest's mark, faded with the card; ***Mis cocinas***: a line per promotion of the kitchens in
  *Tus cocinas*, what she offers in bold, a tap opening her page. Two marks at most with the card's *5/8* (G38); terracotta, never the
  action's colour. Wera Cocina's copies of the two pages and the card draw hers from her own rows. **Nothing about her is kept** by seeing
  one (the aviso's section 10). ⚠️ **To see it**: the debug build against the local shop with the local switch on (`update
  servicio.feature_switch set is_on = true where name = 'promociones'`, off after) and promotions made through `create_promotion` with a fonda's
  token; the newest band is the last one made.
- **No word that makes the food sound left over** where a fonda or a neighbour reads (*lo que sobra*, *sobrante*,
  *restos*, *desperdicio*): *Publicar una oferta*, *Tu oferta de hoy*, *aprovechar*, *Por hoy ya se terminó*, *Se liberó*.
  `test/palabras.test.ts` refuses them in `src/strings.ts` since `10.5-v-a` — Wera's *Merma* only in the one line
  that names it to a shop's owner.
  **No sentence saying there are no penalties**: a reservation is drawn as a handover — the hour, how she pays, the code.
- **The look — direction A · *Mostrador* since `11.7-i`** (Nunito and B's cream until then): the counter's grey with white sheets, each colour
  `brand/mostrador/paleta.json`'s `itacate` block, held and measured by `test/palette.test.ts`; titles, and the headings that were spaced capitals
  (on a kitchen's page in ink, not her colour), in Archivo (`@/theme/letra`, Wera's code; `test/pestanas.test.ts`), a tab's head on up to two lines; the
  words in sentence case in `@/strings` (`test/oracion.test.ts`); Itacate's blue `#24476B` for actions; Wera's rust (`#9A4A1A` since `11.7-i`) for
  promotions only; state first, before anything tappable (ADR-035 §2.8); one staggered entrance per screen, transform and
  opacity only (§2.11). ⚠️ **Built by `10.5-v-b`:** `@/theme/letra` and `src/marca/letras/` are Wera's file and fonts byte for byte (Nunito until
  `11.7-i`, Archivo since, with `@/marca/fuentes`), loaded by the root before the first screen (the phone's face if the load fails); `PALETTE.accion` is the blue, held to `app.json`'s
  icon ground; the motion's numbers are `@/theme/movimiento`'s, drawn by `@/ui/Llega` (a screen's first blocks, once, on mount),
  `@/ui/Hoja` (a sheet's spring), since `10.5-iv-b-i` `@/ui/HojaDeLista` (the list sliding over the map) and since `10.5b-iii-a`
  `@/ui/Deslizar` (*Ya lo tengo*'s swipe), and since `11.8-ii` `@/ui/Movimientos` (the counter's motions, below) — **the only five modules that import Reanimated**, their animated styles `opacity` and
  `transform` alone (`test/pestanas.test.ts`); the last two are the only modules with a gesture (`react-native-gesture-handler`,
  its root in `app/_layout.tsx`). Reanimated's native half was in this app's first build (`libreanimated.so` and `libworklets.so`
  read inside the test build's APK) and Expo's Babel preset adds its worklets plugin by itself; `10.5-v-b` is the first JavaScript to
  use it in any of the three apps. ⚠️ **The two pages are Wera Cocina's too** (their head is Wera Cocina's preview, `cocina/src/ui/Portada.tsx`),
  copied code for code since `10.5-v-c-ii` (`cocina/test/vecinos.test.ts`), so a change to either page is made in both apps in one PR.
  ⚠️ **Since `11.7-ii` a corner names its role** — `@/theme/density`'s `ESQUINA`, Wera's block code for code: a sheet, a button, a field and a
  chip at 3, a bar or a handle at 1; a circle (initials, a dot, a stamp, the map's pins) is half its own side; no pills — and a white sheet on
  the counter has no plain `linea` edge, the headers (`@/ui/Banda`, `@/ui/Cabeza`) no line under them, the tab bar a white sheet with a
  `linea` top edge, the list over the map no shadow; on a kitchen's page her phrase in Mansalva (`@/theme/frase`, its file `src/marca/frase/` =
  `brand/letras/`'s, loaded with Wera's two by `@/marca/fuenteDeFrase`) and her day's dishes and what she usually offers on white sheets; a
  badge that sits on white and on the grey (*Quedan 2*, *Sorpresa*) the design system's resting chip, white with a `linea` edge; all held by
  `test/esquinas.test.ts`.
  ⚠️ **Since `11.8-i` the counter's objects** — `@/ui/Mostrador`, one file with Wera Cocina's (`test/mostrador.test.ts`), its pictures
  `brand/mostrador/png/`'s byte for byte in `src/marca/mostrador/` and its measures `objetos.json`'s: her apartado a TICKET (`@/ui/BoletoApartado`:
  square, a notch at each end of its band, the perforation, and a stub holding *Ya lo tengo* and *¿Cambio de planes?*), her code on it in the
  number's face at its own size (48); her card's stamps the Wera cow (`SelloVaca`, turned by its place); a price on a list a tag (`@/ui/Precio`'s
  `Etiqueta`; a dish's own page keeps its large price); *¡Ganaste …!* in Mansalva (`@/theme/frase`'s `letraPremio`, 32/38).
  ⚠️ **Since `11.8-ii` the counter's motions** — `@/ui/Movimientos`, one file with Wera Cocina's, its numbers `@/theme/movimiento`'s block,
  `brand/mostrador/movimiento.json`'s number for number (`test/movimiento.test.ts`): ***El talón se arranca*** — her *Ya lo tengo* is queued at once,
  and *Apartados* keeps the ticket she swiped in its place (`@/lib/apartados`' `conElQueSeArranca`) while its stub tears (200 ms), then *Ya lo
  tienes* arrives; every stub sits in its `Arranca` from the start, so the swipe's thumb stays where she left it. ***El sello cae*** — a new stamp
  on her card (260 ms): the count she last saw is kept on her phone per login and per card (`@/lib/sellosVistos`, `itacate.sellos-vistos`; the
  kitchen's invitation in front keeps 0), and a stamp beyond it waits as an empty place until its row is on screen (`@/lib/useSellosNuevos`,
  `measureInWindow` while one waits) — at once on *Mi código* and after her scan, when she scrolls to it on a kitchen's page. The swipe's words
  take two lines when the text is large (at 130 % they fit whole since the words sit right of the thumb). None plays on a phone set to reduce
  motion. Seen and recorded on the emulator (a debug build); his look is the judge (ADR-035 §2.11).
  ⚠️ **Since `11.10-i` every icon is a drawing** — `@/ui/Icono` and `@/marca/glifos`, one file each in the three apps (Wera's
  byte for byte, `test/iconos.test.ts`), draw `brand/iconos/`'s font (`src/marca/iconos/`, loaded by `@/marca/fuentes` with the
  titles' faces) by the names written for MaterialCommunityIcons; nothing else imports `@expo/vector-icons`. *Continuar con
  Google* draws Google's own G (`src/marca/google/`, `brand/marcas/google/`'s), its colours on white; `whatsapp` is Meta's own
  glyph since `11.10-iii` (`src/marca/whatsapp/`, green or white by the colour asked for, never tinted; `brand/marcas/README.md`). ⚠️ **Since `11.10-ii` the drawings are in their places** (`brand/dibujos/dibujos.json` names each; `test/dibujos.test.ts`): a
  kitchen's cover, a dish's card or page wears her trade's drawing ONCE, white, at 60 % of its height (64 % of a dish row's
  square) — `@/ui/Dibujo`, Wera Cocina's; *Apartados*, *Cerca* and *Mis cocinas* with nothing yet draw theirs above the
  sentence, 96 points in `accion` (`DibujoVacio`) — never while reading or on a failure; *¡Ganaste …!* is one sheet of the
  kitchen's colour, the gift white at 150 points over the reward in Mansalva and its sentence, both white. ⚠️ **The map's pins keep
  the old flat drawings** (`@/theme/pines`, `src/marca/giros/`, this app's alone): at 20 points a line is a smudge.
- **Money:** no screen stores or shows a bank account, a card or an amount paid — only how she will pay.
