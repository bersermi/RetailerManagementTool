# Wera Cocina — *Tus números* and *Promociones*

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

## Her numbers — *Tus números* (`10.9f`, and the card's since `10.9l`)

The owner's rulings G24–G27 of 2026-11-17, as the family-shell page draws stage 4 (`cNumeros`, the tile's `41 platos`), on `0086`'s
`kitchen_numbers` (`@/api/numeros`). What each question says is `@/lib/numeros`, pure, pinned by `test/numeros.test.ts` against the
database's own answer at the suite's calendar (`RESPUESTA`, copied from `supabase/tests/0086_her_numbers.sql`'s run, never written by hand;
and `CON_TARJETA`, from `supabase/tests/0091_her_numbers_with_the_card.sql`'s, before its nightly job).

- ⚠️ **Since `10.9l` (his ruling of 2026-11-19, night: *"Yes to everything"* on https://claude.ai/artifact/7iB3p7ffyFhSf9XowGVrWy) — ONE
  SCROLL**: on top the summary row (`resumenDe`) — *platos · visitas · sellos*, each against the period before, *vecinos* in place of
  *sellos* while her kitchen does not use the card (*aparece desde cinco* under the floor); *Tus apartados* — the five below, unchanged;
  ***Tu tarjeta de lealtad*** — only while she uses the card (`conTarjeta`) — six answers (`tarjetaDe`): her visits that got a stamp of
  all (*14 de 16*, *88% · la anterior, 100%*, a bar; under it *2 al entregar un apartado · 12 en el mostrador*); rewards won (under it
  *Cobraron 1 esta semana · 1 por entregar*); cards going now against ONE PERIOD EARLIER (*hace una semana, 14*; *ayer a esta hora*,
  *hace un mes*) and *N están a un sello del premio*; new cards (her first stamp ever here); the middle gap between two stamps (*2 días*,
  *la mitad tarda menos*); cards erased, under it her rule today (`10.9o-ii`'s words: *Por pasar 2 semanas sin un sello nuevo*, or since the first; *Elegiste que nunca
  se borren*; nothing while `kitchen_card` is unread) and ***Cambiar cuándo se borran ›*** to `(cocina)/preparar-tarjeta`. The drawing's
  *NUEVA* marks were the proposal's, not the screen's. ⚠️ **Every figure is the database's** (`0091`): the floor of five on cards going,
  new cards (the period's neighbours, as `returning`) and the gaps' people — `null`, *Aparece desde cinco vecinos*; a gap before under it
  reads *con menos de cinco vecinos*, never *menos de cinco*, which would read as days.

- **What is counted is the database's** (`0086`): plates and pesos of reservations *recogido* (the kitchen's *Entregar* OR her *Ya lo tengo*),
  visits — one person one day, a reservation and its stamp one; her swipe counted no later than her window's end — walk-ins (a stamp and no reservation that day), and, ⚠️ **only from five
  neighbours in the period, `neighbours` and `returning`** — under five they arrive `null` and the screen says *Aparece desde cinco vecinos*.
  ⚠️ **The floor is the database's, never this app's**: a phone never holds a number it must not show. Someone whose account is gone is a
  visit still, never one of *vecinos*.
- **Its one screen** (`(cocina)/numeros`, `PANTALLA_DE`): *Así funciona* the first time; what is counted, true today (*y quienes juntan
  sellos* only while her kitchen uses the card — `@/lib/ayudante`' `conTarjeta`); *Día · Semana · Mes* (`@/ui/Segmento`), *Semana* first;
  the five questions, each against the WHOLE period before (*Esta semana · la anterior, 36*; a period before under five reads *menos de
  cinco*); *Tus días fuertes* for a week or a month, *Tus horas fuertes* from her first hour with a visit to her last (`@/ui/Barras`, every
  count written beside its bar); *Cuentas de tus entregas, sin nombres.*; *Dejar de ver tus números* — one `set_kitchen_features` with
  `numeros: off`, back to *Hoy*, *Deshacer* for 8 seconds. Before her first visit ever (`since` null): *Empiezan con tu primera entrega*.
- **The tile on *Hoy***: *12 platos · entregados esta semana · la anterior, 6* — said as the screen says it, never *N más* (on a Tuesday that
  weighs two days against seven); dashed *Empiezan con tu primera entrega* until her first visit; it WAITS for its read, and a failed read
  says *— · No se pudieron leer* — never a first time that is not one; ⚠️ with no signal the read PAUSES (TanStack's
  online mode) instead of failing, and `fetchStatus === 'paused'` is read the same; a later refetch that fails never replaces today's read.
- ⚠️ **The owner's alone** (G18): asked only on her phone (`veSusNumeros`: the owner, using them, this build carrying them); a helper has no
  tile (`mosaicosPara`) and one who reaches the screen is sent to *Hoy*; the database refuses anyone else.
- ⚠️ **Never on the phone's disk** (`@/api/persist`'s list unchanged): a read from another day is read again (`leidoHoy`, by the phone's own
  calendar, from the start of `ahora`'s day — ⚠️ never the answer's `day` against the phone's, which a phone in another zone would never
  match, and never "the same day as `ahora`", which a read landing at 00:00:01 while `ahora` still says 23:59 would miss: both ask for
  ever), and not while a read failed or waits for a signal. A handover or a stamp that lands reads them again (`ColaProvider`, `useEscaneo`), so the tile never lags *¡Tu primera
  entrega! Ya cuenta en tus números* — the first handover's words once she sees her numbers (`palabrasDelFestejo`, the tabs' layout).
- **To see it on the emulator**: the debug build against the local shop (*Apartados*' section), the local switch on (`update
  servicio.feature_switch set is_on = true where name in ('numeros', 'tarjeta')`), *Mi cocina › Lo que usas › Tus números › Activar*; a
  week of visits written as the database's owner the suite's way (`_r`/`_s`), then away from the app a minute and back (the reads' 60
  seconds). ⚠️ **Tap *Deshacer* in the same command as *Dejar de ver tus números*** — reading a screenshot between them outlasts the toast.
  ⚠️ **Airplane mode does NOT cut the local shop** (it is `adb reverse`): to see the tile with no signal, `adb reverse --remove tcp:54443`,
  close and reopen the app, then `adb reverse tcp:54443 tcp:54443`.

## Promotions — Wera Cocina's half (`10.9g-ii`)

The owner's rulings of 2026-11-05 (calls 23–25: an offer and a promotion are two records; four kinds; an end date required, eight weeks
at most; conditions written for her with her kitchen's name and address; a live preview; *Deshacer*; *Terminarla hoy*) and G18, G28–G30
and G36 of 2026-11-16 and 17, as the family-shell page draws stage 4 (`cPromos`, `promoForm`, `promoSheet`, `promoBand`, the tile), on
`0087`'s functions (`@/api/promociones`, the section *Measure*). No migration. What every screen says is `@/lib/promociones`, pure, pinned
by `test/promocionesCocina.test.ts` against a calendar in Mexico City's zone. ⚠️ **Wera's switch `promociones` stays off until his product
analyst rules** (the plan's decisions block, since `10.9g-iii`): nothing of this shows on a phone before it.

- **Its one screen** (`(cocina)/promociones`, `PANTALLA_DE`): *Así funciona* the first time — ⚠️ marked on THIS screen once any promotion
  exists (the form's copy of the phone's record is not this screen's: the first walk found the strip still drawn after her first); every
  promotion as the database orders them, *Activa* or *Terminó*; *Crear promoción*, or *Tienes tres activas…* (`row.running >= row.max`);
  what a promotion is against an offer; *Dejar de usar promociones* — ⚠️ **her own *off* ends the running ones** (`0087`'s trigger), so
  while any runs it asks first (`@/ui/HojaConfirmar`) and offers no *Deshacer*; with none, her numbers' way, *Deshacer* for 8 seconds.
- ***Nueva promoción*** (`(cocina)/nueva-promocion`, `?de=<id>` for *Usarla otra vez*): the four kinds (`tiposDe(card_open)` — *Para tus
  clientes* only while her card is open), what (40), more (80), a square photo (a dish's `CampoFoto`), *Todos* or her days (`tocarDia`),
  under them *¿Solo a ciertas horas?* (`0108`; `@/ui/HorasDePromocion`): the whole day until she asks, then *Desde* and *Hasta* on wheels,
  by quarters of an hour — ⚠️ **never across midnight** (`conHora`; 24:00 is the last), and in her conditions with the days;
  *Esta semana · Dos semanas · Fin de mes · Otra fecha…* — ⚠️ **a calendar drawn in JavaScript** (`@/ui/Calendario`, `calendarioDe`: no
  date-picker module, which would be a native build), the conditions written for her (`condicionesDe`) with *Cambiar* (her own text kept
  when the fields change; *Que se escriban solas* puts them back), *Así la verán en tu página* — the band and the mark (`@/ui/BandaPromocion`).
  ⚠️ **Every rule checked before anything is sent** (`revisar`), conditions over 400 included (*Toca Cambiar y acórtalas* — never cut).
  ⚠️ **A retry is the same promotion**: the id is kept while what it sends is unchanged. Its photo goes up first (`useCrearPromocion`).
- **Her first one, proposed whole** (`@/lib/propuestas`, card `wera-mx/pendientes#79`): over the empty form, *Para tus clientes* while her
  card is open and *Un día especial* on Thursdays without one, two weeks, with *Usar esta propuesta*. Never for a kitchen that has published one,
  nor where the food is not her trade's (no *pozole* at a taquería).
- ***Deshacer*, 8 seconds, at the root** (`undo_promotion`, the database's two minutes for a slow signal; `TD032` after says *termínala hoy*):
  ⚠️ `useDeshacerPromocion` is a plain call with the kitchen and the id — never a screen's mutation — because the form is gone by then. Her
  first is celebrated in the green and keeps its *Deshacer* (`NotaProvider`'s `avisar(…, festejo)`).
- ***Tu promoción*** (`@/ui/HojaPromocion`): the band, *Condiciones* opening its words, *Se ve en tu página. Una oferta de hoy lleva su marca.*
  (`offers_today`, the database's — only while shown). ⚠️ ***Terminarla hoy* has no *Deshacer*** — `0087` keeps no way back; *Usarla otra vez*
  fills a new form (kind, what, more, photo, days — never its end or conditions; *Para tus clientes* with her card closed starts as *Platillo nuevo*).
- **The tile on *Hoy*** (`enVivoDe`): dashed *Crea tu primera promoción* until her first ever; then the newest running — *Pozole verde · Hasta
  el 17 de diciembre · y 2 más* — or *Ninguna ahora*; a failed or paused read says *— · No se pudieron leer*; unread, it waits. ⚠️ **The
  owner's alone** (G18): asked only on her phone (`duena && seLeen`); a helper has no tile (`mosaicosPara`) and the screen sends her to *Hoy*.
- ***¿Es parte de una promoción?*** in *Publicar* (G30, G36 — a helper too): asked only while her kitchen uses them (`seLeen`) and one runs on
  the window's day and, when it has hours, during part of the window (`activasEl`); *No* chosen at first; the pick in terracotta, dropped when the window leaves its days; sent as `publishBody`'s
  `p_promotion_id`. `TD031` (it ended meanwhile) is said in words and her promotions are read again (`usePublish`).
- ⚠️ **The band and the mark are written to be copied** (`@/ui/BandaPromocion`: every word and its picture from its caller; terracotta,
  never the action's colour): ✅ Itacate draws them since `10.9g-iii` from a copy its `test/gemelos.test.ts` holds to this file — a change
  here is copied there in the same PR. ⚠️ **And her previews show them** (`10.9g-iii`): *Ver como la ven* her band and her dishes' marks
  (`@/lib/comoLaVen`, her list reading `promotion_id`), *Publicar*'s card the mark of the one she picked (`@/lib/vistaPrevia`'s `promocion`).
- ***Avisar a quienes te siguen*** (`10.9h-ii`, the drawing's switch under the conditions): ⚠️ **drawn only while
  `promotion_alert_offered` answers true** (`useAvisoOfrecido`, the owner's phone only, never on its disk) — `0094`'s kind
  `promocion_cocina`, dark until his product analyst rules, so on every phone today there is no switch and no alert. **On at
  first** (`Borrador.avisar`, the drawing's `freshPromo`; *Usarla otra vez* too), never part of what `create_promotion` is sent (a
  retry with it changed is the same promotion). Under it ***38 vecinos · un solo aviso, al publicarla*** — *Hoy*'s count
  (`kitchen_followers`), from the first follower; none or unread, *Un solo aviso, al publicarla* (`detalleDelAviso`).
  ⚠️⚠️ **THE ALERT IS ASKED AFTER *DESHACER*, NEVER BEFORE IT** (`@/lib/avisoDePromocion`, `test/avisoDePromocion.test.ts`):
  `alert_promotion` queues it at once and the database's minute job sends it, so asked as she publishes it could reach her
  neighbours while *Deshacer* is on screen — and one a day, the corrected promotion's would wait for tomorrow. Asked once
  *Deshacer*'s eight seconds and a margin are over (`ESPERA_MS`, 10 s), only for a promotion the database says is shown; *Deshacer*
  stops it, *Deshacer* refused sends it at once; a lost signal is tried again (three in all, 20 s apart), a refusal not; ⚠️ **a phone
  closed before the ten seconds sends none** — as `10.9h-i` ruled for a signal lost between publishing and the alert. Who receives
  it and when is the database's (the kind's class: a promotion — her neighbours' yes, 9:00 to 20:00, her day's and week's limits).
  ⚠️ ***Tu promoción* never says *y avisamos*** (the drawing's sheet): no answer says whether one was announced, or to whom.
- **To see it on the emulator**: the debug build against the local shop (*Apartados*' section), Metro from `cocina/` on 8082 with the local
  values; the local switch on (`update servicio.feature_switch set is_on = true where name in ('promociones', 'tarjeta')`, off after) —
  and for *Avisar a quienes te siguen* its kind (`update servicio.notification_kind set is_on = true where kind = 'promocion_cocina'`,
  off after; what it queued is `servicio.notice`'s rows `where kind = 'promocion_cocina'`, read as the database's owner); a fonda
  made through the apps' functions (`onboard_workspace`, `set_store_address`, `set_card_terms` for *Para tus clientes*); more than one running
  is quickest through `create_promotion` with her token. ⚠️ **Tap *Deshacer* in the same command as *Publicar promoción*** — reading a
  screenshot between them outlasts the toast. ⚠️ *Publicar*'s number boxes move when one takes focus: read the boxes back before publishing.

## Her numbers in a wide window (card wera-mx/pendientes#57)

- The same answers as cards in three columns with nothing folded; *Día · Semana · Mes* at the top right.
