# Wera Cocina — Reservations, the handover, and the counter with no signal

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

## *Apartados* — she sees and hands over (`10.5b-iv-a`)

The owner's final design of 2026-11-10 (the page *Names, Records and Stars*, version 5, its table of states) and slice 3's
handover (the family-shell page, stage 2). Since `10.5b-iv-b` it works with no signal (the next section); her settings, − and +
and *Así la ven*'s what-is-left are `10.5b-iv-c`'s (the section after it).

- **The read** (`useApartados`): her kitchen's reservations from 30 days back and later — `reservation_neighbours`' own reach —
  and that function's line on each. ⚠️⚠️ **In three parts, because her data plan is hers** (measured: ~810 bytes an order; 30
  days every minute was over 100 MB a day for a busy fonda): **today's and later's** (`hoy`) every minute while an offer of hers is
  not over or an order still waits (`vivo`) and the app is in front; **the 30 days before** (`antes`, the newest first — PostgREST
  answers at most 1,000 rows) when the app opens, every 30 minutes and when *Historial* opens; **who reserved each** (`vecinos`)
  whenever today's orders change (`firmaDeHoy`). Nothing tells her phone a neighbour reserved until `10.5b-v`.
  ⚠️⚠️ **When they are read again lives in ONE reader** (`useApartadosAlDia`, in the tabs' layout, since `10.5b-iv-b`): a new day
  and a new order are `refetch()`s from an effect, and a `refetch()` cancels a read in flight and sends a new one — from every screen
  each would go out once per screen. Every other screen calls `useApartados`, which reads the same queries and asks nothing again.
  ⚠️ **A list read on another day is asked again** (with the app open at midnight, and on the morning's first launch), and until the
  history is, today's read reaches back to the day it was read (`desdeDeHoy`) — so no day falls between the two lists.
  (The minute itself TanStack merges — each answer re-arms every screen's interval — measured at the local gateway 2026-11-10: one
  read of today's orders a minute with three screens up, the interval on one reader or on all three.) ⚠️ **No key carries the day or today's orders** (they are kept on the phone): the two
  lists are joined by id, today's winning (`unir`), and read again when the day turns.
  ⚠️ **`buyer_id` is granted to nobody**: the columns are named, never `*`. ⚠️ **The day after the window is the clock's on the
  phone too** (`ordenesDe`): the name gone, an unrated released plate drawn *No se presentó*.
- ⚠️ **The state is the database's definition, repeated** (`@/api/apartados`' `estadoDe`, `reservation_state`), and so is what
  is taken of a dish (`tomado`, `listing_line_taken`) — `test/apartados.test.ts` holds both to whichever migration defines each
  last. Each state's mark, colour and action is `@/lib/apartados`' `marcaDe`/`coloresDe`: green *Entregar* (rust hour 15
  minutes before), rust *Calificar*, rust *No se presentó* with green *Sí pasó*, grey for what is over.
- ⚠️ **Every *Entregar* opens the code** (`/entregar`, a keypad of its own): an order is never handed over from its card. The
  code is found among today's and every order still to hand over, the nearest to now (`buscarCodigo` — a window may cross
  midnight or open tomorrow, and an hour on another day says its day), whatever its state. ⚠️ **A neighbour who swiped *Ya lo
  tengo* first is still to hand over** until her window ends (`marcaDe`): what to charge and the button stay — ⚠️ **a handover is
  always recorded** (ruled 2026-11-10), so a cancelled or released order is handed over all the same, the screen saying so first.
  The handover sends her phone's moment (`p_at`) — what `10.5b-iv-b`'s queue will send late.
- **Her thumb** (`@/ui/CalificarVecino`): sent on the tap, her labels of its side on *Listo* (Itacate's stars' rule), one send at a
  time; changeable for 24 hours; the clock's drawn, never offered. ⚠️⚠️ **The panel keeps the order and the name it opened with**
  (`panelPara`, `nombres`, `nombreVisto`): once rated, the database stops sending the name (as ruled), and a panel drawn from the
  live read closed before she could add a label (found on the emulator). ⚠️ ***Sí pasó* clears a *No se presentó* on the phone
  too** (`sinNoSePresento`), as `hand_over_reservation` does in the database — else her panel opened on 👎.
- ⚠️ **The terms, once per login on each phone, before her first thumb** (`@/ui/AntesDeCalificar`, `@/lib/terminos`) — a *No
  se presentó* from the list opens the order first when they are not yet accepted. Kept on the phone, not the database: where it
  is kept is the owner's question in the plan's decisions block.
- **The tab's count** is what waits for her thumb (`porCalificar`), read in the tabs' layout from the same query, handed to
  `@/ui/Pestanas` as `cuentas`. Nothing on *Hoy* or *Apartados* names who may reserve (the final design).
- **To see it on the emulator**: Cocina's debug APK (`cocina/android/app/build/outputs/apk/debug/`, no native change since
  2026-11-03) in place of the test build, Metro from `cocina/` on 8082 with the local values, and a fixture made through the
  apps' own functions — `10.5b-iv-a`'s session back-dated a fortnight of one neighbour's plates as the database's owner for a
  score, and moved a window into the past for a plate that *se liberó*.

## *Ya está listo* — who reserved it is told (card `wera-mx/pendientes#145`, `0155`)

⚠️ **Off**, with one switch: `servicio.notification_kind`'s `listo`, `is_on`. Off, `reservations_ready` answers *not offered* and nothing is
drawn; a database without `0155` reads the same. **Before it is turned on the privacy notice says it**: when an order was marked ready
and who marked it are stored, and a message goes to the phone of who reserved. ⚠️ **And it is delivered to real phones, an iPhone and an
Android**: its first walk (2026-12-28, simulators) could not receive one through Apple's and Google's services. Turned off after being used, the
tickets already marked stop saying it too (`0156`).

- **The button** (`@/ui/YaEstaListo`) stands before *Entregar*, on the order's card (`TarjetaOrden`'s `antes`) and on the order opened,
  where it also says who marked it. Only on an order of today still to hand over. ⚠️ Handing over never waits for it.
- ⚠️ **The message waits a minute, and *Deshacer* takes it back within it** (`servicio.ready_wait`): taken back, nobody was told. After it
  the mark stays, and *Deshacer* answers *El aviso ya salió.* — as does one that failed, once its minute is over (`avisoDeListo`).
- ⚠️ **Never queued** (`useListo`): told late, it would call who reserved to a plate gone cold. With no signal it says so.
- **One message for each order**, `0094`'s gate deciding: handed over, cancelled or past its hour in that minute, it is not sent. The
  kitchen is not told whether it arrived. It names the kitchen, the dish and until when, and nobody.

## With no signal — the counter works from the phone (`10.5b-iv-b`)

The owner's questions 7–10 of 2026-11-05: *"it works without signal (today's reservations saved on her phone)"*. ADR-035 §2.6's
*Offline* paragraph, amended for this app: reads from the phone with visible staleness, writes queued and drawn at once.

- **Her reads kept on the phone** (`@/api/persist`, pinned by `test/persist.test.ts`): her kitchens, her offers and her
  reservations — today's and later's, the 30 days before, who reserved each (the neighbour's short name and score, while the order
  waits or waits for its thumb) — ⚠️ and since `10.9b-ii` a fourth, her role at each kitchen (`['cocina','rol']`); ⚠️ since `10.9e-ii`
  what her kitchen uses (`['cocina','servicios']`) and her card's counts and today's lines (`['cocina','tarjeta']`) — the card's tile on
  *Hoy* is the door to *Sellar*, whose code works with no signal. Nothing else. ⚠️ **TanStack's own `hydrate` as the client is built**, from the phone's synchronous
  store (`@/api/QueryProvider`), never Wera's persister library: the first frame already has her kitchen, so a cold start with no
  signal goes straight to *Hoy*, and no dependency was added (an install here can move Wera's runtime). Saved at most every three
  seconds, at once when the app leaves the front, and at once when a queued send lands. Wera's rules kept: a refresh that failed is
  written as the success it last was (`asLastGood`); the kept reads are never collected (`gcTime`); the buster is a shape version
  (`CACHE_SHAPE`); ⚠️ **a `Date` is written as `{ "$fecha": iso }`** (`aTexto`/`deTexto`) — her orders' moments are `Date`s, and JSON
  alone brings them back as strings that throw on the first `getTime`. ⚠️ **Forgotten on *Cerrar sesión* alone** (`forgetCache` in
  `AuthProvider.signOut`, memory first), never on `session === null`, which a renewal that failed with no signal also is.
- ⚠️⚠️ **Her handover and her thumb are QUEUED, with signal or without** (`@/api/cola`, pure, pinned by `test/cola.test.ts`; bound by
  `@/lib/cola` and `@/lib/ColaProvider`): one path, Wera's C10.3. A write on a weak signal waits up to 30 s for its answer
  (`@/lib/plazo`) and a neighbour is at the counter, so the tap is written to the phone (`cocina.cola`, its own key) and drawn at once
  (`reservasConCola`, `vecinosConCola`), and sent now or when the signal returns, with her phone's moment (`p_at` — the database keeps
  it, and keeps the first handover). At most one of each per order (a second thumb replaces the first's content, keeping its moment and
  place; a handover clears a *No se presentó* waiting for the same order, and opens her thumb until her window's end plus 24 hours, as the
  database will once it lands). ⚠️ **A thumb never goes ahead of its handover**: sent in the order made, and an order whose send did not go
  keeps its later ones waiting — others go on; a new login ends a drain. ⚠️ **A landed send is drawn into the cached read and the cache saved
  BEFORE it leaves the queue** (`@/api/llegada`, awaited by the drain): her reservations' reads in flight are cancelled first — one that
  started before the send landed would write the list from before it — and each read keeps its age, which *Sin señal* reads
  (`test/llegada.test.ts`, against a real TanStack client). ⚠️⚠️ **Only the database's last word drops a send** (`desenlaceDe`): `22023`, `TD022`,
  and a `42501` whose message is the functions' own (*not at one of your kitchens*) — never a `42501` *permission denied for function*,
  which is what a call with NO session answers (supabase-js sends the publishable key when it could not renew hers; measured on the local
  stack), nor `PGRST301`–`303`; both stop the drain and wait. `docs/checks/10.5b-iv-a-handover-contract.sh` groups 11–13 ask a real
  PostgREST for each. ⚠️ **The queue outlives *Cerrar sesión***, per login: a send goes only while the login that made it is in — a
  handover is her record, and another session would sign it.
- **The signal is Wera's machine, copied** (`@/api/connectivity`, held to `app/src/api/connectivity.ts` code for code by
  `test/senal.test.ts`; `cocina-itacate.yml` fires on Wera's file), bound by `@/lib/connectivityMonitor`, **the only module that imports
  `expo-network`** — ⚠️ since `10.9j-ii-a` **Itacate copies `@/lib/connectivityMonitor`, `@/lib/useSenal`, `@/api/cola`'s `FlushStop`,
  `Drenado` and `CODIGOS_DE_SESION`, and `ES.cola.sinSenal`/`sinDatos`** for her *Ya lo tengo* with no signal, held code for code by
  `itacate/test/gemelos.test.ts`: a change here is copied there in the same PR: a listener plus a poll plus the app-state wake, a drop believed after two seconds, a retry ladder that outlasts the
  auth layer's 90 seconds. It drains her queue and is handed to TanStack's `onlineManager` (a read with no signal waits with its copy).
- **What the counter says** (`@/ui/SinSenal`, on *Hoy*, *Apartados* and *Entregar un apartado*): *Sin señal. Lo que ves se leyó a las
  13:05.* and *2 entregas y 1 calificación por enviar* with Wera's *Todavía están en este teléfono. Se envían solas cuando vuelve la
  señal.*; under *Entregado*, *Guardada en este teléfono. Se envía sola cuando vuelve la señal.*; and with no signal a code not on the
  phone is *Ese código no está en tus apartados de las 13:05. Sin señal no llegan los nuevos.* — never *Pídeselo otra vez* alone.
  A refusal that comes back later is drawn on its order (`rechazoDe`, a day).
- ⚠️⚠️ **Her ticket's QR, checked on this phone** (`10.9j-ii-b`; the owner's J2 and J3 of 2026-11-20; `@/api/sello`, pure, pinned by
  `test/sello.test.ts`). Every reservation still to collect carries a SEAL (`0088`): fourteen `|`-fields of printable ASCII — the order,
  the kitchen, the code, her hour, the dish's name percent-encoded, never her name — and an 80-bit HMAC-SHA1 under her kitchen's secret.
  **The secret is a read kept on the phone** (`kitchen_seal_keys` by `useLlavesDeSello`, mounted in the tabs' layout; `['cocina','sello']`
  on `@/api/persist`'s list): the current one, and a retired one until its `until` — a new one is made whenever someone stops working
  there. ***Escanear su código*** sits on *Entregar*'s keypad, always (`@/ui/Escaner`, the card's camera, opened on her tap): `leerSello`
  reads the QR's text, `revisarSello` checks it — this kitchen's, a version this phone holds and may still use, the MAC over the text AS
  SCANNED (`@/lib/codigo`'s `hmacSha1`) — and anything else stays *Ese código no es de un apartado de tu cocina.*; a version newer than
  this phone's, with signal, reads the secrets again and checks the same scan once more. An order the phone has read is drawn as if
  typed; ⚠️ **one it never read is drawn FROM THE SEAL** (`reservaDeSello`, `ordenDeSello`: what to prepare and charge, its day, *Revisado
  en este teléfono*, *Su nombre y su calificación aparecen cuando vuelva la señal.*) and handed over by id from her queue as any — the
  next read brings the order itself. **J3:** a typed code the phone never read is never handed over; with no signal the keypad says
  so and the QR is the way. `test/entregarSello.test.ts` pins the screen's rules in its source. ⚠️ **Held to the database by a seal it
  made**: `test/sello-de-la-base.json` (`0088` on a local stack, its `made_by`) is read field for field and its MAC checked with the
  secret the database handed a helper's phone; the shape is read out of the migration that defines `reservation_seal` last; the handover
  check's group 14 asks a real PostgREST for the secret by this file's names. ⚠️ **No device has seen *Escanear su código* yet** — it
  reaches phones with the final MVP version (his ruling of 2026-11-19); to see it on the emulator: a debug build carrying the camera
  (`10.9c`), the local shop, a reservation made through Itacate's names, its `seal` drawn as a QR (`@/lib/qr`) into the emulator's camera
  image (`-camera-back imagefile:<png>`, written before the camera opens — `itacate/CLAUDE.md`'s card notes).
- **To see it on the emulator**: the debug build against the local shop (above); **offline = airplane mode AND `adb reverse --remove
  tcp:54443`** (the local shop is reached through adb, not the emulator's network); read the queue and the cache with `run-as
  mx.wera.cocina cat files/SQLite/ExpoSQLiteStorage` (table `storage`, keys `cocina.cola` and `cocina.query-cache`).

## En una ventana ancha (tarjeta wera-mx/pendientes#54)

- **The code's box is one component, `ui/CajaDeEntrega`**: the screen `entregar.tsx` on the phone, and beside *Hoy* and
  *Apartados* in a wide window, where the keyboard writes in it with nothing focused. It listens only on the route it is
  drawn for (`enCaja`), because a tab stays mounted behind another screen.
- **A QR reader is a keyboard** (`lib/lector.ts`): the seal is known by its first letter and its fields, never by an Enter, and
  the separator is put back when a Spanish keyboard changed it. Not yet tried with a real reader.
- **A list never hands over.** A row of *Lo que sigue* opens *Apartados*; a row there picks the order drawn beside it
  (`ui/ApartadoDetalle`, the phone's own screen's body); its *Entregar* asks for the code, as every door does.
- Which columns fit is decided in `theme/ventanaAncha.ts` (`cabenTres`).
