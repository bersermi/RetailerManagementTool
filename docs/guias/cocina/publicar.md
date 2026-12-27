# Wera Cocina — Publishing an offer, her reminder, and what a neighbour will see

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

- **What she publishes is `0072`'s, checked first on the phone** (`src/api/listing.ts`, `src/lib/ventana.ts`,
  `10.4b-iv-a`): one to ten lines, each a dish or a surprise bag with its *vale* (proposal B, his choice of
  2026-10-29), and a pickup window turned on a wheel since `10.9o-ii` (*The wheels*, below) that comes back from what
  `publish_listing` would refuse — no native time picker is in this build. The form's limits and tags are held to the migration's TEXT
  (`test/listing.test.ts`), and the window's local-time arithmetic runs under a pinned zone (`test/ventana.test.ts`).
  ⚠️ **The id is the phone's, kept for a retry of the same form and new after any edit** (`attemptFor`): the
  database answers an id it holds with that publication as it was, unread. ⚠️ **Each line's keys are a claim**:
  `publish_listing` ignores a key it does not know, so a misspelt *vale* is a 200 with no *vale* — the contract
  check reads the keys out of `LineBody` and asks for each value back. ⚠️ **Money goes through `packages/money`**
  (ADR-035 §2.11: `parseDecimal` in, `formatDecimal` out, integer centavos between) — this app's one workspace
  package — and is drawn by `src/format/mxn.ts`, a copy of Wera's that `test/mxn.test.ts` runs beside Wera's file.
  Nothing is queued: with no signal she is told so and the form keeps what she typed.
  ⚠️⚠️ **Since `10.5b-iv-c`, how each dish may be eaten** (call 26): with both of her kitchen's ways on, each dish asks *Para llevar* /
  *Para comer aquí* after *Avisa si pica*, both on at first; sent as `para_llevar`/`para_aqui` ONLY then — else `null`, the kitchen's
  own, so a stale read never contradicts her settings (`comoSeComeDe`); a bag always to go. *Repetir* — the form's and the one tap's —
  keeps each dish's ways narrowed to what her kitchen offers now (`eleccionRepetida`); unread, a narrowed dish opens the form. The read
  brings each line's ways and each offer's *desechable* (copied when published). ⚠️ **A line's count may be 0 since `0079`** (− with
  nothing reserved): `countOf` reads it — until `10.5b-iv-c` it refused 0 and the whole offer left her list.
  ⚠️⚠️ **Since `10.5-v-d` *Lo que vale normalmente* is required on every line, a dish's too** (the owner's ruling of
  2026-11-06), so every card in Itacate shows the saving: `checkLine`'s `usual`, sent by `lineBody` for every line, carried
  by *Repetir*. **The database never requires it** — `usual_price` stays nullable for the builds in the field (the field
  rule; `test/listing.test.ts` refuses a migration that makes it `not null`) — so an offer published before the rule has
  none, and its one-tap *Repetir* opens the form, which asks for it once. **At the form's foot, *Así la verán en Itacate***:
  Itacate's list card (`@/vecinos/ui/TarjetaPlatillo`, a copy held by `test/vecinos.test.ts`), one per line, made from what
  she typed (`@/lib/vistaPrevia`) — the drawing's hints (*Comida corrida*, *60*, *120*) until she writes her own, which the
  boxes carry as their placeholders too; her new photos drawn from the phone (`RecienTomadas`, the photo adapter's). Her list is read by the
  open kitchen's id, newest first — her last 60 since `10.5-v-c-ii` (ten until then: four weeks at two a day, for her reminder and her page as neighbours see it), from which *Hoy*'s card, *Tus ofertas* and *Repetir* are drawn
  (`@/lib/hoy`, `10.5-v-c-i`).

- **Which guisado** (card 133, `0123`; ⚠️ off while Wera's switch `guisados` is off): a dish may carry one list of her menu, *¿Eligen algo
  al apartar?*, *No* until she touches it (`@/ui/EligeGuisado`, pure in `@/lib/guisados`, `test/guisados.test.ts`). Each option has its
  own count or *los que haya*; what costs more on her menu or ran out today starts unticked, because the offer has one price. ⚠️ **With
  nothing to choose the call is today's `publish_listing`, byte for byte**; with a list it is `publish_listing_choosing`
  (`@/api/guisados`). ⚠️ `useElecciones` asks nothing for a kitchen with no menu. *Repetir*, the form's and the one tap's, keeps what each dish asked;
  while that is unread, or all of it ran out, the form opens. **On her orders** `@/lib/apartados`' `queTexto` adds the name, or
  *Elige al recoger* for one made by a Wera that does not ask; ⚠️ read after the reservations, never before (`conLoElegido`), and
  kept on the phone with them.
- **Which dish of her menu it is** (card 208, `0148`; only while she keeps *Insumos* and has dishes): so what is set aside takes its supplies off.
  One called as a dish of her menu is that dish and the form says so; otherwise one quiet line asks (`@/ui/EsDelMenu`, pure in `@/lib/ofertaDelMenu`,
  `test/ofertaDelMenu.test.ts`). ⚠️ It never stops a publication nor opens the form of *Repetir*, which keeps it (`offer_dishes`); to anybody else the
  call is the one it always was, and a neighbour is never told.

- **Her reminder** (`10.5-v-c-ii`, the owner's ruling of 2026-11-05 — the family-shell page's call 21 — and its drawing of round
  6): the middle of the moments she published over her last two weeks, rounded down to the half hour, on the weekdays she published
  on two different dates; asked once on *Hoy*, under the doors, after her third offer and only while the rule finds an hour and a day
  (`@/lib/recordatorio`, pure, pinned by `test/recordatorio.test.ts` in Mexico City's zone); then *Recordatorio diario* in *Mi
  cocina* and its sheet (`@/ui/HojaRecordatorio`, React Native's `Modal` — no Reanimated). ⚠️ **A notification her own phone
  schedules, every week on each of her days** (`expo-notifications`, in every build since `10.2a`): `@/lib/avisos` is the one module
  that imports it — no push token is ever asked for — and `@/lib/RecordatorioProvider`, in the tabs' layout, holds her answer for both
  tabs, makes the phone hold exactly her reminders on every launch and return to the front, cancels them when the tabs leave (signed
  out, kitchen deleted) and opens *Publicar* on a tap. Her answer is kept on the phone per kitchen, beside *Hoy*'s closed door; the
  aviso says so (section 3, since this row). ⚠️ **Android 12 and later deliver it late, up to an hour, never early**: without the
  exact-alarm permission (not in any build, and the person must grant it in Settings) `expo-notifications` schedules an inexact alarm
  (`window=+1h` in `dumpsys alarm`) — measured on the emulator, 31 s and 3 min 21 s after the hour. ⚠️ Expo's weekly weekday counts
  from **Sunday** (1) and this app from Monday; an iPhone reports a notification's moment in **seconds**, Android in milliseconds
  (`milisegundosDe`). **To see it on the emulator**: the debug build against the local shop, a fortnight of publications back-dated
  as `supabase_admin` (the session's fixture of 2026-11-07), `adb root` and `adb shell date -u MMDDhhmmYYYY.ss` to move the clock
  (`settings put global auto_time 1` after) — ⚠️ `am force-stop` cancels the app's alarms (scheduled again on the next open), `kill -9`
  as root does not.
- ***Así la ven* and *Ver como la ven*** (`10.5-v-c-ii`): Itacate's dish page and kitchen page, one and the same screen, inside Wera
  Cocina — on each of today's offers in *Tus ofertas* (an offer of one dish opens its page, of several her page) and beside *Editar
  tu página* in *Mi cocina*; `/asi-la-ven/[oferta]/[linea]` and `/como-la-ven`, under `@/ui/BarraVista` (dark, *Cerrar*, the phone's
  clock turned light). ⚠️ **`src/vecinos/` is Itacate's code**: `itacate/src/ui/PaginaDeCocina.tsx`, `PaginaDePlatillo.tsx` and the
  parts they draw with, `lib/paginas.ts`, the door's types and the list's rules — `test/vecinos.test.ts` holds each to its twin, code
  for code below the imports, and the words (`VECINOS` in `src/strings.ts`) value for value; only `vecinos/ui/Foto.tsx` is an adapter to
  this app's `@/ui/Foto`. A change to Itacate's two pages is copied here in the same PR. The one difference a fonda sees: *Cómo llegar
  ›* in this app's green (`test/pestanas.test.ts` refuses Itacate's blue here). ⚠️ **Fed from her own rows, never the door** (ADR-035
  §2.7: a second reader of the one read across businesses needs a ruling): `@/lib/comoLaVen` makes the door's answer for her kitchen —
  on offer, her point, and the four-week summary — and `test/comoLaVen.test.ts` reads every rule it repeats out of whichever migration
  defines `on_offer_now` and `normalize_name` last, so `cocina-itacate.yml` fires on every migration. Seen on the emulator 2026-11-07:
  her page's *Lo que suele ofrecer* matched the local door's answer line for line. As the page drew a preview: no way back over the
  picture, nothing that opens, no distance, and a line under the bar while the door would not send her.
  ⚠️⚠️ **Since `10.5b-iv-c` the preview is the door's answer for her, whole** (`@/lib/useLoQueVen` hands `cocinaComoLaVen` three more
  reads): **what is LEFT** (`0079`) — each dish's count less what is taken (`@/lib/apartados`' `tomadosDe`), a dish with nothing left not
  sent, an offer with nothing left not on offer, though her kitchen is still *seen* while it is open, as the door says (`seVeEnItacate`
  ignores what is left); **her settings** — payment, ways, who may reserve — and each dish's own ways and each offer's *desechable*; **her
  stars** from five (`@/api/calificaciones`' `estrellasDe`: the door's three most given good tags, worked out from her own
  `my_kitchen_ratings`, never the door); ⚠️ and since `10.9a-i` **what the door says she uses** (`servicios`: `@/api/servicios`' `enLaPuerta`,
  from her own `my_kitchen_features` — the card and promotions she uses, never her numbers — `[]` while unread); ⚠️ and since `10.9g-iii`
  **her promotions a neighbour sees** (`promocionesVistas`: her own `kitchen_promotions`' running and `shown`, newest first — the door's
  order; read only while she uses them, `seLeen`), each offer's mark from her list's `promotion_id` while its promotion is one of them, and
  *seen* while one is shown though she published nothing in 14 days (`seVeEnItacate`'s third argument, `0087`'s door). Unread, each part is the door's default (`SIN_AJUSTES`, held to its `coalesce`s by
  `test/comoLaVen.test.ts`). ⚠️ **Since `10.5b-iii-a` the dish page takes a foot (`pie`) that only Itacate's route fills** — the
  preview draws none, so no *Apartar* here. The copies draw the stars and *Cómo pagas aquí* in Itacate's amber (`estrella`,
  `estrellaApagada`).

## In a wide window (card wera-mx/pendientes#56)

- *Tus ofertas* is a table (`@/ui/OfertasAnchas`), with *Repetir* as cards; publishing has the form at the left and *Así la verán en Wera* at the
  right. The hours are two lists (`@/ui/HorarioAncho.web`) over the same `lib/ventana.ts`.
- A photo can be dropped on its slot (`@/ui/ZonaDeFoto.web`), and then passes through the same cut and sizes as one she chose (`lib/foto.ts`).
