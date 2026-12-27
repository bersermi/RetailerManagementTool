# Wera Cocina — The loyalty card and the wheels

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

## The loyalty card — Wera Cocina's half (`10.9e-ii`)

The owner's rulings G4–G19, G23, G34–G36 and G41 of 2026-11-16 and 17, as the family-shell page draws stage 3 (`cTarjeta`, `cSetup`,
`cSellar`, `cFscan`, `cFres`, `cCartel`, `tcerrarSheet`, `cardTile`), on `0085`'s functions (`@/api/tarjeta`, the section *Measure*).
No migration. What every screen says is `@/lib/tarjeta`, pure, pinned with `@/lib/llave` and `@/lib/cartel` by `test/tarjetaCocina.test.ts`
in Mexico City's zone. ⚠️ **Wera's switch `tarjeta` was off until `10.9e-iii` built Itacate's half** — and goes on with the owner's yes
(the plan's decisions block): nothing of this shows on a phone before it.

- **Its one screen** (`(cocina)/tarjeta`, `PANTALLA_DE`): *Así funciona* the first time; the card as her neighbours see it — her page's
  colour and logo (`@/ui/TarjetaDeLealtad`, G41); three counts (`kitchen_card`); *Sellar*; then the owner's (G18) — *Tu cartel para el
  mostrador*, *Editar tu tarjeta* (since `10.9m`; until then *Cambiar el premio, los sellos o cuándo se borran*, new cards only), *Cerrar la tarjeta* behind a sheet. Not set up,
  the owner is sent to the setup and a helper reads that it is not. ⚠️ **Closed, it stays while its 30 days run** (`tarjetaGuardada`, and
  `mosaicosDe`' `ademas` keeps its tile though her choice is off): those who started it still finish and claim, and need *Sellar* for it;
  *Abrirla otra vez* opens the setup.
- **The setup** (`(cocina)/preparar-tarjeta`, `PREPARAR`): the reward (60), then three rows that each open a wheel since `10.9o-ii` (the
  owner's words of 2026-12-12: *«los múltiples botones se ven muy aparatosos»*; until then `@/ui/Fichas`' chips) — ***¿Cuántos sellos?***
  4–12, ***¿Cuántos puede juntar al día?*** *1 al día* … *Hasta 12 al día* · *Sin límite*, ***¿Cuándo se borran sus sellos?*** — and the card
  and its conditions naming her kitchen and its address (`condicionesDe`, the words Itacate shows before her first stamp since
  `10.9e-iii`, held to these by Itacate's `test/gemelos.test.ts`); *Activar* → *Listo, ya está en tu Hoy* with her tile; *Guardar
  cambios*; awaited (`set_card_terms`). On a new card the stamps and the days read *Elige* and *Activar* waits for both; **one a day, from
  her last stamp, is already there** — what every card was before `0107`.
- **A card proposed whole, the first time** (`@/lib/propuestas`, `@/ui/Propuesta`, card `wera-mx/pendientes#79`): over the empty
  form, eight stamps, a reward by her trade and two months from her last stamp, in one sentence, with *Usar esta propuesta*, which fills
  the form. ⚠️ **Nothing is pre-chosen, still**: until that tap every field is empty, and once she writes or picks anything the proposal is gone.
- **Several a day, and from when the days count** (`0107`; `AL_DIA`, `PLAZOS`, `Borrador.alDia` and `.desdePrimero` in `@/lib/tarjeta`).
  The days' sheet (`HojaPlazo`) has a switch over its wheel, ***Desde su último sello*** · ***Desde su primer sello*** (off with *Nunca*), and
  under it the rule in a sentence with a date (`ejemploDeDias`): *Si su último sello fuera hoy, se borrarían el …*, or *Si empezara hoy,
  tendría hasta el …*. ***Escribir los días*** opens `@/ui/HojaDias` — **the number pad up** (`10.9k`, his words: typed, never clicked
  through), − / + by one held to 14…365 (`empujarDias`), *Elige de 14 a 365 días.* in red and *Listo* off; a number the wheel does not
  carry joins it in its place (`plazosCon`). ⚠️ **iOS does not select the number by itself** when the box takes focus as it mounts: `onFocus` asks for it,
  or typing 45 after a 30 makes 304. ⚠️ **No sheet with a text box is a `Modal`**: on Android a `Modal`'s window leaves the pad down
  until the box is tapped (Wera's `HojaPrecio`, R9), so it is drawn over the screen, standing on the keyboard by its height (+ the gesture
  bar on Android 15+, nothing below 15); the hardware back closes the pad, then the sheet. How long the stamps wait is said as she chose
  it — `siPasan` in `@/strings`: *2 semanas*, *un mes* (*pasa*), *3 meses*, *un año*, else its days — Itacate's copy held to it. ⚠️ **No
  sentence says *sin venir* any more**: what restarts the clock is a stamp, not a visit (*sin un sello nuevo*), and from the first nothing does.
- ⚠️ **Her condition, and *Editar tu tarjeta* (`10.9m`, `0099`; the owner's approval of 2026-11-27: *"discrete and fully
  optional"*).** At the setup's end one quiet line, ***+ Agregar una condición***; tapped, ***Condición*** with ***Quitar***
  (`@/ui/Campo`'s `accion`) and a box of up to 60 (`CONDICION_MAX`), its hint *Compra mínima de $80* grey, the keyboard up only on
  that tap; a kitchen that has one sees it open. **Nothing asks for it** — `Borrador.condicion` is `null` while the box is closed,
  and `null`, `''` and *Quitar* all save none (`termsArgs` sends `''`, which clears it: never left out). **Without one every word
  is as before** (`condicionesDe`' sixth argument defaults to none; `test/tarjetaCocina.test.ts` holds the old sentence); with one,
  ONE small grey line in the date's style on the card (`@/ui/TarjetaDeLealtad`' `condicion`), under her name on the scan panel —
  HER card's (`CardRow.conditions`, none for a card started before it) — and on the poster (`.cond`), and one sentence after how many
  a day (`enOracion`, Itacate's copy held by `test/gemelos.test.ts`). Once open the setup is ***Editar tu tarjeta***, the card's row
  renamed with `pencil-outline`, ***Guardar cambios***. ⚠️ **G12 plus one rule** (`0099`'s `servicio.card_terms_easier`, `0107`'s
  since `10.9o-i`): a version that only makes a card easier — the same reward (capitals and end spaces ignored), no more stamps, no fewer a
  day, no fewer days, never from the first where it was from the last, the same condition or none — moves every card going
  there the same day, and one at the new number wins its reward then. The line above *Guardar cambios* (`lineaDelCambio`) draws
  it only while `kitchen_card.cards` > 0 and the draft changes something, the draft against the CURRENT terms (`soloMasFacil`;
  the database compares each card with its own version); its toast `avisoAlGuardar`; no *Deshacer*. A save that changes what the
  poster prints (`cambiaElCartel`: never the days) sets `cocina.cartel-otra-vez.<kitchen>` on the phone, and the poster's row
  reads *Cambiaste tu tarjeta: imprímelo otra vez* until she opens it (`cartelVisto`).
- **The tile on *Hoy***: *6 sellos hoy*, *1 premio por entregar* with its dot (else the cards going, or *Cerrada · la completan hasta el …*),
  and *Sellar* on it. A helper sees it only once set up (`@/lib/ayudante`' `mosaicosPara`). ⚠️ **A copy read on another day says nothing
  of today** (`deHoy`): `kitchen_card` is kept on the phone, and yesterday's names and counts are not today's.
- ***Sellar*** (`(cocina)/sellar`): this phone's key — ⚠️ **asked ONCE and kept per login per kitchen** (`@/lib/llave`, in the phone's store
  beside her session: no keychain module, which is a native build) — never on each open, which would drop her other phones' codes (three a
  member); *¿A tus clientes no les sirve tu código? Pide uno nuevo* asks again on her tap (a helper removed and invited again lost hers).
  The QR (`WERA1:c:<key>:<code>`) and its six digits worked out on the phone every second, *Cambia en 0:42*, ⚠️ **with no signal too**.
  Today's lines read every five seconds **only while it is in front** (`useIsFocused`), a new one of the last two minutes said in a toast;
  then the scans waiting on the phone and the ones that went late and gave nothing.
- ***Escanear a tu cliente*** (`(cocina)/escanear`, `@/ui/Escaner`): her QR (`WERA1:v:…`) or her six digits typed. With signal,
  `card_of_code` → *Ana R. · 5 de 8 · 2 premios*, *Dar sello* / *Ya tiene su sello de hoy*, *Entregar premio* → *¿Cuál le das?*. ⚠️ **One scan
  gives one stamp, and nobody is asked how many** (the owner's ruling of 2026-12-12, night: *«cada sello es un scan»*; a − / + was built that
  day and taken out before it merged). Where HER card takes several a day: *Hoy lleva 2 de 4*, and once this scan gave its own (`selloYaDado`)
  *Dar sello* goes and the button reads *Escanear otra vez* while another fits (`cabeOtroSello`). ⚠️ **The limit is the one she started on,
  never the kitchen's of today.** ⚠️ **Each scan has its own id** (`Escaneo.id`, `p_give`): sent twice it gives once, and the same code
  scanned again within its minute is another stamp; a build that sends none gives one a day. ⚠️ **`p_stamps` is never sent** (`0107` could
  give twelve at once). ⚠️ ***Dar sello* stays a tap**: the camera opens on the code still in front of it and would stamp by itself. Her own scan of *Sellar* is one a day always. ⚠️ **Her
  *Cobras: …* code names its reward** (a fifth part, `@/lib/codigo`, both apps) **and is given at once**. ⚠️ **Each call checked at the scan's
  moment**: by the database's clock within a minute of the scan, by the scan's own after (`momentoDeLaLlamada` — a phone whose clock is off
  does not miss). ⚠️ **One reward a scan** (`0085`): once given, *Entregar premio* goes. ⚠️ **One neighbour at a time** (`turno`).
- ⚠️⚠️ **With no signal** whose code it is cannot be read: *Dar sello sin señal* — and a *Cobras* code's reward — go to her queue
  (`@/api/cola`'s kinds `sello` and `premio`, about no order: `reserva` is the scan's id) with the scan's moment; the same scan again is
  *ya está guardado* and goes once — a reward is not handed over twice. Where the kitchen's card,
  as the phone last read it, takes several a day, each scan is a send of its own (`escaneoId`' `varios`) and the database gives what fits. ⚠️ **A scan is ANSWERED, not refused**: a landed answer that gave
  nothing (`no_valido`, `ya_hoy`, and a queued reward's `ya_cobrado` — claimed elsewhere first) is drawn on *Sellar* for a day, with her name
  and the reason; a refusal keeps the database's code and words. ⚠️ **The card's `42501` has its own pattern** (`NO_ES_SU_COCINA_DE_TARJETA`):
  `NO_ES_DE_SU_COCINA` is read word for word by the handover's contract check and its falsifier.
- **The counter poster** (`(cocina)/cartel`, `@/lib/cartel`, G35): her colour, her circle (her logo fetched with her token as a data URI, else
  her initials), her name, *Junta 4 sellos y llévate …*, ⚠️ **a QR of her kitchen's address** (`direccionDeCocina`, held to Itacate's reading
  of it — never *Sellar*'s code, which changes every minute), *Escanéalo con tu cámara*, her address, *en Itacate* small, *Wera* nowhere.
  ⚠️ **Three sheets, one design** (`I3-d`): *Cartel · Mesa · Calcomanía* above it — `mesaHtml`, two table cards that fold into a
  tent, one face printed upside down; `calcomaniaHtml`, six stickers of 90 × 85 mm for adhesive paper. All three are letter size (the owner's yes, 2026-12-26). Neither carries her address.
  *Imprimir* (`printAsync`) and *Mandarlo como PDF* (`printToFileAsync`, then `expo-sharing`). The owner's.
- **Before *Eliminar esta cocina*** (G23): *5 vecinos juntan sellos en tu tarjeta y hay 1 premio por entregar. Con la cocina se borran sus
  sellos y sus premios.* — warned, never blocked (`avisoAlEliminar`).
- **To see it on the emulator**: a NEW debug build (camera and printing since `10.9c`: `expo prebuild -p android`, the proxy's cert, `gradlew
  :app:assembleDebug`); the local switch on (`update servicio.feature_switch set is_on = true where name = 'tarjeta'`, off after); people made
  through the apps' functions — a neighbour's key with `register_my_key`, her code at any moment by RFC 6238 (`10.9e-i-card-contract.sh`'s
  `code_at`). ⚠️ **`uiautomator dump` never settles on *Sellar*** (its code ticks every second) — a stale `/sdcard/ui.xml` reads as the
  screen before: tap it by coordinates. ⚠️ **A *Cobras* QR for the camera is a code for one coming minute**: once the camera is allowed it
  opens on arrival and reads at once, so time the arrival into the code's minute.

## The wheels (`10.9o-ii`)

His request of 2026-12-12 — *«un control más tradicional funcionará con día y hora»* — as the playable page he said yes to draws them
(https://claude.ai/artifact/Kv8evieWUqSFyb48HULx3w). **Drawn here, with no native part**, so an update carries them. ⚠️ **`@/ui/Rueda` is
copied in the neighbours' app** since `10.9o-iii` (her hour), code for code: `itacate/test/gemelos.test.ts` is red on a fix to one alone.

- **`@/ui/Rueda`**: `Ruedas` is the band and the titles, `Rueda` a column of five rows of 44. It reports while it turns (`onCambio`) and once
  it is still (`onReposo`). ⚠️ **The parent's `indice` is the truth**: still on anything else, the wheel turns itself back — that is how an
  hour that does not fit is refused, faint in its row and never a message. ⚠️ **`snapToOffsets`, never `snapToInterval`**: Android cuts the
  interval to whole pixels, and by hour 23 the row rests off the band. ⚠️ **The hours go round** (`daLaVuelta`: the options three times
  over, back to the middle time once still), so from 18 to 1 is seven rows and not seventeen. A tap on a row goes to it; a screen reader
  gets one `adjustable`. ⚠️ **Less motion is read from `AccessibilityInfo`**, not Reanimated: `test/pestanas.test.ts` names the five files
  that may import it.
- **`@/ui/HojaRueda`** is the sheet: the question, the wheel, what it would say if she stopped now, *Listo*. The veil and the hardware back
  close it unchanged. ⚠️ **The last child of its screen**, drawn over it, not a `Modal`. ⚠️ **The live sentence keeps its lines' room**
  (`lineas`): the sheet grows upwards, and a line more would move the wheel under her finger. `@/ui/FilaDeRueda` is the row that opens one.
- **The pickup window** (`@/ui/Horario`, `@/lib/ventana`, `test/ventana.test.ts`): *Desde* and *Hasta*, each a row; the sheet has day, hour and
  minutes by quarters. Moving *Desde* keeps the window's length where it fits (`conDesde`). ⚠️ **Only for *Hasta* does the hour after 23
  change the day** (`alGirarLaHora`): a bar that closes at one turns through midnight and *Mañana* comes by itself. Judged by the clock
  again at *Listo*; *Listo* without turning changes nothing.

## In a wide window (cards wera-mx/pendientes#55 and #59)

- What the card asks and its wheels are `@/ui/CamposDeTarjeta`, drawn by *Tu tarjeta de lealtad* and by a computer's sign-up.
- A client's code is typed or read by a USB reader (`lib/lector.ts`); a card's code is taken at Enter or after a pause, because a reward's begins the same.
- *La pantalla para tus clientes* is a second window of the same browser (`lib/pantallaDeClientes.web.ts`). **It names nobody.**
