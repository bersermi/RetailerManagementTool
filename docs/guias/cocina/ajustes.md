# Wera Cocina — Her settings, her offers' − and +, her choices and the nudges

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

## Her settings and her offers (`10.5b-iv-c`)

The family-shell page's two sheets (stage 2, ruled 2026-11-05: *Cómo te pagan*, *Para llevar o comer aquí*; calls 12, 17, 26–28)
and `10.5b-ii`'s final design (*Mi cocina*'s rows, *Ajustes de apartados*; Q3's stars). No migration: every column and function is
`0079`'s and `0080`'s.

- **Her settings are six columns of her page's row** (`@/api/ajustes`: `accepts_card`, `accepts_transfer`, `para_llevar`, `para_aqui`,
  `container_price`, `min_score`), ⚠️ **read apart from her page** — `Page` is the door's own shape, which Itacate's copied pages are
  drawn from — and set through the same door, `set_kitchen_page`, **one key a tap** (only what she changed, `@/api/pagina`'s rule).
  Not kept on the phone (`@/api/persist`): nothing at the counter needs them with no signal. `test/ajustes.test.ts` holds every rule to
  `0079`'s and `0080`'s text.
- ***Mi cocina***: after her trade, *Cómo te pagan*, *Cómo se come*, *El desechable*, her reminder, *Tus calificaciones*, *Ajustes de
  apartados* — each row saying what is set (`@/lib/ajustes`), each opening a screen pushed over the tabs (`(cocina)/cobro`,
  `como-se-come`, `desechable`, `calificaciones`, `ajustes-apartados`) inside `@/ui/PantallaDeAjustes`: the band with *‹ Mi cocina*,
  ⚠️ *Leyendo…* or *Intentar de nuevo* until her settings are read — never the defaults drawn as hers — and *Listo*.
- **A switch or an option saves on the tap** (`useGuardarAjuste`): drawn at once (`ajustesCon`), put back with the sentence when the door
  refuses or the signal fails, one save at a time. `@/ui/FilaInterruptor` (a row with a drawn switch; `fijo` for *Efectivo*, always on,
  and the LAST way a kitchen hands plates over — the database refuses neither, `22023`) and `@/ui/FilaOpcion` (a radio row).
- ***Cómo te pagan*** — *Efectivo* always; *Tarjeta* and *Transferencia*, off at first. ⚠️ No account, card or amount is asked or kept;
  with *Transferencia* on, the screen says so. The drawing's *Wera nunca recibe tu dinero* is written *Tus vecinos te pagan a ti,
  directo: Wera Cocina no toca ese dinero.* (true whatever fee comes later).
- ***El desechable*** — a price (read as every price: *65,50* is 65.50, above 0, below 100,000) with *Guardar*, or *No lo cobro*; each offer
  keeps the price it had when published, and the screen says so.
- ***Ajustes de apartados › Quién puede apartar*** — *Todos*, *Más de 75%*, *80%*, *85%*, and nothing else; ⚠️ named in *Mi cocina*
  alone (`test/ajustes.test.ts` refuses it on *Hoy* and *Apartados*); someone with no score yet always passes; nobody is cancelled.
- ***Tus calificaciones*** (`my_kitchen_ratings`, read at most every 30 minutes): from five, ★ and the average, how many, *Lo que más
  dicen* (each tag given) and *De ayer, en desorden*; below five, how many and *desde la quinta*. Nothing that arrives can say who.
  ⚠️ **Since `10.9i-i` (his D5 of 2026-11-19), *Reportar* on each of yesterday's rows** — WhatsApp to him, as *Hubo un problema*
  does: *Quiero reportar una calificación de ayer: ★★☆☆☆ Tuve que esperar — Fonda Doña Lupe* (`@/lib/ajustes`' `reporteTexto`: the
  row's stars, its tags as the row joins them, her kitchen's name). No function takes a report — he removes a rating by hand — and
  nothing is drawn when the build has no support number.
- **− and + on *Tus ofertas*** (`useCantidades`, `set_listing_quantity`): *quedan 2 de 5* between them, − stopping at what is reserved
  (`TD019` said if a neighbour reserved meanwhile), + at 999. ⚠️ **One send at a time per dish, the last tap wins**, counted from the
  last tap (never a render not yet made); her list's read in flight is cancelled before the drawing. Online only.
- **To see it on the emulator**: the debug build against the local shop (*Apartados*' section); `docs/checks/10.5b-iv-c-settings-contract.sh`
  shows how five rated plates of yesterday are made as the database's owner, for *Tus calificaciones* from five.

## Her choices — *¿Qué más quieres usar?*, *Lo que usas*, *Cuéntanos* (`10.9a-ii`)

The owner's rulings of 2026-11-16 and 17 (G32, G33, G44, G45; the family-shell page, round 7), on `10.9a-i`'s functions. No
migration. The rules are `@/lib/loQueUsas`, pure, pinned by `test/loQueUsas.test.ts`.

- ⚠️⚠️ **Two gates decide what she is offered**: Wera's switch for everyone (`available`, the database's) AND this build —
  `PANTALLA_DE` names the screen of each feature built into it, `PREPARAR` its setup (only the card's). **The card's since `10.9e-ii`**
  (`/tarjeta`, `/preparar-tarjeta`), her numbers' since `10.9f` (`/numeros`), promotions' since `10.9g-ii` (`/promociones`) — no setup for either. A feature with no screen here is offered nowhere even with its switch on, so a phone
  still on an older update never offers what it cannot open. The menu is never picked: *Próximamente* until its own session.
- ⚠️ **The first run's step count is the build's** (`pasos`): *Paso 1 de N* is drawn before her kitchen exists, and the database
  answers what is offered only to a member. **3 since `10.9e-ii`** (the card) — and while its switch is still off for everyone, the third
  step goes straight on (`elegibles` empty): until the card's switch goes on (built by `10.9e-iii`, on with the owner's yes), *Paso 1 de
  3* and two steps.
- ***¿Qué más quieres usar?*** (`(cocina)/que-mas`): her need first and the feature under it, nothing pre-checked; *Tu menú a la mano ·
  Próximamente* greyed while `proximamente` is on. ⚠️ ***Seguir* is ONE `set_kitchen_features` call** — `on` for what she picked, `off`
  for the rest she was shown (`eleccionesDe`) — and waits for it; *Decidir después* sends nothing. Then `/ya-estas`. The card's setup is
  never done here.
- ***Mi cocina › Lo que usas*** (`@/ui/LoQueUsas`, at the top, above her page): each feature offered with its state (`filasDe`: *En tu
  Hoy*, or *No la usas* in its gender, and a green *Activar*); ***Activar*** (`(cocina)/activar/[servicio]`): the feature's picture
  (`ICONO_DE`, held to the glyph map), its need, a sentence, *Lo que te pide*, one button that waits for the database, then its setup or
  *Listo, ya está en tu Hoy* and *Ver mi Hoy* (`router.dismissTo('/')`). Off is in each feature's own screen. *Tu menú · Próximamente*
  with *Me interesa* → `interesada` and *Anotado*. ⚠️ **Absent when there is nothing to draw — every kitchen today.**
- ⚠️ **`TD024` is said in words** (*Ya no está disponible.*, `servicioErrorMessage`): Wera switched a feature off while she looked; her
  choices are read again, so the feature leaves the screen and no button stays to be refused.
- ***Cuéntanos cómo necesitas tu menú*** (`@/ui/Cuentanos`, *Hoy*'s foot): while `proximamente` is on, until her kitchen told us once
  (`menu_requests`, the database's) or she closed it with ✕ — kept on the phone per kitchen (`@/lib/puerta`'s `'menu'`), with *Deshacer*.
  Its sheet is React Native's `Modal` with `KeyboardAvoidingView` padding on BOTH phones (nothing resizes a Modal's window on Android):
  500 characters (`MENU_MAXIMO`), blank refused on the phone, *Gracias, lo leemos todo* once it landed.
- ⚠️ **A tool can be offered to ONE kitchen while it is off for everybody** (`0157`): `insert into servicio.feature_kitchen
  (workspace_id, name) values ('<kitchen>', 'pedidos')`, taken back by deleting the row — nothing it recorded is lost. The app is told
  nothing new: `offered` and `available` answer true for that kitchen alone. A database function asks **`servicio.offered(name, kitchen)`**
  and never `servicio.feature_switch` (check 1.3 of `supabase/tests/0157_one_kitchen_at_a_time.sql`). `tarjeta`, `promociones`,
  `kitchen_cancel` and `proximamente` stay for everybody.
- **To see it on the emulator**: the debug build against the local shop (*Apartados*' section), the local switches turned on as the
  database's owner (`update servicio.feature_switch set is_on = true where name in (…)`), and — for the third step and *Activar* — a local
  edit of `PANTALLA_DE` naming any existing route, never committed. `10.9a-ii`'s walk did all three, and put both back.

## The nudges and the firsts — *Hoy* (`10.9a-iii`)

The owner's rulings of 2026-11-16 and 17 (G31, G32 and the nudges: *"attractive but not invasive"*; the family-shell page, round 7):
**a nudge sits where the thing will live, and takes no space of its own.** No migration: every rule is `@/lib/empujones`, pure, pinned
by `test/empujones.test.ts` against a calendar in Mexico City's zone.

- ⚠️⚠️ **All of it is this phone's** (the ruling: *"phone-only"*) — one record per kitchen in the phone's store (`clave`:
  `wera-cocina.hoy.empujones.<kitchen>`), nothing sent anywhere. ⚠️ **Every write is read, changed and written at once**
  (`cambiarMemoria`): *Hoy*, the tabs' layout and *Publicar* each hold a copy, and a copy written whole would put another's fields back.
  A store that fails reads as an empty record.
- **Until her first offer** (`nuncaPublico`: none, or only one taken back by *Deshacer*) the day's card is the invitation (`Invitacion` in
  `@/ui/DiaDeHoy`, his words), opening *Publicar*; and **on her first three days with none** — the first three days her *Hoy* opens with
  no offer, not calendar days — *Publicar* glows at each open (`@/ui/Brillo`, keyed on `useAlAbrir`). *Hoy* marks today from an effect
  keyed on one string (`marca`), never on every render.
- **One small celebration per first**, the toast in the green with the cow (`festejar`; `@/ui/Nota`'s `festejo`): her first offer —
  *¡Ya te ven en Itacate!*, read BEFORE it is sent (`ofertaDeEstreno`) and keeping its *Deshacer* — and her first reservation and first
  handover, watched once from the tabs' layout on the read it already makes (`@/lib/useFestejos`). ⚠️ **A first is celebrated only if
  this phone saw her history read with none** (`primerasDe`, `'cero'`): a phone that meets a reservation already there says nothing.
  Her history is the 30 days the phone reads. ⚠️ The stamp's — *Diste tu primer sello* — since `10.9e-ii` (`useFestejoDelSello`, the
  zero seen in `kitchen_card`'s counts); the promotion's — *Tu primera promoción ya se ve en tu página* — since `10.9g-ii`, keeping its
  *Deshacer*, and only when the database says it is shown (the section *Promotions*).
- **At most one quiet line under the day's card** (`@/ui/LineaEmpujon`, `lineaDe`), only on a day she published, and only once every read it
  counts is in: her page's next missing part (her first offer never — it is the invitation's), on three days she publishes each, then the
  next — ✕ ends them for good (`@/lib/puerta`'s `'pagina'`, the key her page's door kept since `10.5-v-c-i`), with *Deshacer*; else a
  feature she did not pick, two weeks after the first day this phone drew her *Hoy*, one a week, on one day each, opening its *Activar*.
  *Cuéntanos* at the foot is a *Próximamente*, not the line.
- **No count of what she has not done anywhere** — *Mi cocina*'s checklist is a *Falta* row per missing part (`@/ui/Falta`), each opening
  where it is done (`DONDE_SE_HACE`).
- **The tiles** (`@/ui/Mosaicos`, `@/lib/loQueUsas`' `mosaicosDe`): one per feature she uses that this build carries, in the fixed order,
  each opening its screen; dashed in its first-time state (*Prepara tu tarjeta*) until its row hands `vivos` its words (`EnVivo`), with a
  dot for what waits. ⚠️ **The card's since `10.9e-ii`**, with *Sellar* on it (`EnVivo`'s `accion`) — the next section.
- ***Así funciona*** (`@/ui/AsiFunciona`, `useAsiFunciona`): three pictures (`PASOS_DE`) at the top of a feature's one screen the first time
  she opens it, gone when she uses it (`usado`) or closes it. **Built here, drawn by each feature's row** — the card's since `10.9e-ii`.
  ⚠️ **In a room that starts empty it is `AsiFuncionaVacia`** (card 190): the menu, the team, the tables, *Comandas* and *Ventas* draw it only while
  there is nothing in them, and never again once there was something or she closed it. `vacia` is `undefined` while the room is being read, and the
  strip is not drawn to who cannot do its first step (the menu's, to who only looks). The room's own line stays beside it: it says the first step.
- ***Cómo se usa*** (`/como-se-usa`, under *Ayuda*, a helper's too): those pictures to read again, of what she uses and her post works with, by the menu's own
  rows (`@/lib/comoSeUsa`, `test/comoSeUsa.test.ts`). *Pedidos*' strip goes with her first sale too, not only when she opens an order.
- ⚠️ **The one nudge that leaves the phone is the database's** (`0094`'s `primera_oferta`, `10.9h-i`; the nudges' ruling of
  2026-11-17: *"don't discard the nudge notification"*): *¿Tienes alguna oferta? · Publícala y tus vecinos la verán.* at 12:00 on her kitchen's second day with nothing
  published, to every member; a tap opens *Publicar* (`RUTAS`, `10.9h-ii`). ⚠️ **It reaches only a phone that already shows
  notifications**: this app asks the phone after her kitchen's first publication (`hayQuePreguntar`), and her reminder after three — so
  before her first offer only an Android 12 or older (on unasked), or one whose *Tu primera oferta* she turned on in *Mi cocina* (which
  asks), holds a token. When to ask is in the plan's decisions block, his product analyst's (found by `10.9h-ii`).
- **To see it on the emulator**: the debug build against the local shop (*Apartados*' section), Metro **without** `CI=1` (with it Metro does
  not watch files, so an edit never reaches the phone); a fonda signed up through the app; a neighbour reserving through `give_my_yes` and
  `reserve_plate` with her own token (the handover check's way). The glow lasts under four seconds: read it from a burst of raw `screencap`s
  sampling a band round the button (the first frames after a return come about a second apart). The tiles, *Así funciona* and a feature's
  line need the local switches on and a local edit of `PANTALLA_DE` (never committed); "two weeks on" is the phone's record edited —
  `adb exec-out run-as mx.wera.cocina cat files/SQLite/ExpoSQLiteStorage`, `desde` moved back with `sqlite3`, pushed back with the app stopped.
