# Wera, the neighbours' app — Reserving, her hour, collecting, after the plate

Moved word for word from `itacate/CLAUDE.md` on 2026-12-25; that file says when to read this one.

- **Reserving and collecting** (`10.5b-iii-a`; slice 3's design of 2026-11-05 and `10.5b-ii`'s final design of
  2026-11-10). A dish's page says how it is eaten and how she pays at the kitchen, and **its foot is the route's, never the
  page's** (`pie`, a slot `@/ui/PaginaDePlatillo` takes and Wera Cocina's copy leaves empty): `@/ui/PieDeApartar`, *Apartar · $60*
  or why not, chosen by `@/lib/apartar`'s `pieDe`. The sheet (`@/ui/HojaApartar`): her yes once, then how she eats it, her hour
  in quarter hours (a row that opens the wheels since `10.9o-iii`, below), how she pays, the total, her code. Every rule in `@/lib/apartar` is one `reserve_plate` also enforces, worked
  out again so the phone offers only what will be taken; the database answers last. ⚠️ **The reservation's id is made on the
  phone** (`@/lib/ids`), new for each changed choice, so a tap sent again after a lost answer is the same reservation — and so
  **her code's hour is the one the database kept under that id**, never only the hour she picked. ⚠️ **The sheet keeps the dish
  it opened on**: once the LAST plate is hers the door stops sending the dish, and the page must not take her code with it.
  *Apartados* (`(vecino)/apartados` — a tab until `10.9d-ii`, now pushed over the tabs at the same address; `@/ui/BoletoApartado`,
  `@/lib/apartados`): her tickets, a kitchen's cancel while its
  window is open, ⚠️ **a plate that *se liberó* less than a day ago, which keeps its swipe** (`confirm_my_pickup` takes *Ya lo
  tengo* for that day, and it keeps the clock's *No se presentó* off her score), and *Anteriores*. Her reservations are read
  every minute while one is pending, and ⚠️ **her standing (`my_standing`) again whenever what is pending changes** — a handover
  on the kitchen's phone changes her limit. *Ya lo tengo* is a swipe (`@/ui/Deslizar`, `@/lib/deslizar`): how far is Wera's
  slide that sells (`app/src/cart/commit.ts`'s `COMMIT_AT`, read by `test/apartados.test.ts`). *Tú* shows her score from her
  third thumb, rounded down. Both reads are keyed on the login and held in memory only, as every read here.
- **Which guisado** (card 133, `0123`; ⚠️ off while Wera's switch `guisados` is off): a dish that asks draws its list on *Apartar*
  (`@/ui/EligeGuisado`), each with how many are left. `useSeElige` reads it as the dish's page opens, never with the list. ⚠️ **It never
  stands in her way**: unread, or with none left of any, she reserves as always and chooses at the kitchen. ⚠️ **The last one taken
  meanwhile is `TD035`**: nothing was reserved, the list is read again, and what she wanted is never changed for another
  (`guisadoVigente`). With a choice the call is `reserve_plate_choosing`; with none, `reserve_plate`. Her ticket says it: `my_choices` is
  read after her reservations and written on each row, so the copy her phone keeps carries it.
- **Her hour on the wheels** (`10.9o-iii`, the owner's ask of 2026-12-13; `@/ui/HoraDeRecoger`). `FilaDeHora` is the row in *Apartar*,
  `RuedasDeHora` what it opens: *Hora · Minutos*, no wheel for the day (the offer has it; the hours come in order, 22 · 23 · 0). Which
  hours and quarters there are is `@/lib/apartar`'s (`enPuntoDe`, `cabeElCuarto`, `cercanaDe`). ⚠️ **`@/ui/Rueda` is Wera Cocina's, code
  for code** (`test/gemelos.test.ts`; its rules are in `cocina/CLAUDE.md`, *The wheels*): a fix to one is a fix to both. ⚠️ **A sheet over
  a sheet is `Hoja`'s `encima`, in the same `Modal`**, never a second one, and Android's back goes to the upper one. ⚠️ ***Listo* on the hour she had keeps
  the reservation's id**, and the clock stands still while she turns.
- **After the plate** (`10.5b-iii-b`; `10.5b-ii`'s final design, *After Ya lo tengo*). **Her stars about the kitchen**
  (`@/ui/Calificar`): under *Ya lo tienes* the moment she swipes, and *Calificar* on a past plate she collected until the day
  after its window (`rate_until`, `porCalificar`); one tap of the stars is SENT AT ONCE (a rating is never lost to a screen she
  leaves), then the tags of their band — the good four after four or five, the other four after one to three (`etiquetasPara`) —
  and a note only Wera reads, sent again on *Listo* (each `rate_kitchen` call sets all three). ⚠️ **A row she opened stays open
  until *Listo***: her tap is saved and her list read again, and the row must not turn into her stars at once (found on the
  emulator). It is not a sheet: *Apartados* is a `Formulario`, so the note stays above the keyboard. Once given, her stars stay on
  the row; the phone never changes them (the database would, until the day after). **The terms of use are accepted with her yes**
  (`@/ui/HojaApartar`: *Aviso de privacidad* and *Términos de uso* above *Acepto y sigo*), before her first reservation and so
  before any rating; her yes keeps its moment (`0080`) — whether that is the record he wants is his question (the plan's
  decisions block). **Her reminder, 15 minutes before her hour** (`@/lib/recordatorio`, pure; `@/lib/avisos`, the one module that
  imports `expo-notifications`; `@/lib/Recordatorios`, mounted with the tabs): her phone holds one per reservation still to
  collect whose hour has not come, ⚠️ **kept by id** — at each read of her reservations those no longer wanted are cancelled and
  the new ones still ahead scheduled, never "cancel all, schedule again", which would cancel one Android has not delivered yet
  (the review of `10.5b-iii-b`); all cancelled when the tabs leave; shown while Itacate is open too (`mostrarAvisosEnFrente` — since
  `10.5c-iii` the one handler for the front, the database's messages included); a tap opens *Apartados*. ⚠️ **What it cannot know:**
  a plate the kitchen hands over while her app is closed keeps its reminder until her next read — no message tells her phone (no kind
  for it). ⚠️ **Its words — the kitchen, her hour, her
  code — are held by her phone's scheduler** until it shows or is cancelled: the one thing of a read this app leaves on the disk,
  by the design's ruling (the aviso says so before Itacate reaches people, `10.5b-vi`). Asked after a
  reservation goes through, while the phone still lets Itacate ask — ⚠️ **never "only while undetermined"**: on Android 13 and
  later `expo-notifications` 57.0.17 reports a permission never asked as `denied`, and such a check never asked (found on the
  emulator). ⚠️ **Android 12 and later deliver it late, never early**: an inexact alarm, its window three quarters of the time
  until it, up to an hour (`dumpsys alarm` on the emulator: 9:45, 10:00 and 10:15 with windows of 5, 16 and 28 minutes); the
  exact-alarm permission is native (`10.8`). **`TD014` has its sentence** on *Eliminar mi cuenta* (`deleteErrorMessage`): a plate
  still to hand over at a kitchen that would go with her account.

## Her kitchen says it is ready (card `wera-mx/pendientes#145`, `0155`)

Off until `servicio.notification_kind`'s `listo` is on (Wera Cocina's `docs/guias/cocina/apartados.md`, *Ya está listo*).
`my_reservations` answers `ready_at`, while it is on (`0156`), once the kitchen's minute to take it back passed: her ticket then says *ya está lista* beside her hour
and *Tu pedido está listo desde las 14:20. La cocina lo guarda hasta las 16:00.* under it (`notaTexto`). The message arrives on the
channel of her reminders (`apartados`, *Tus apartados*), reads her reservations again and opens them; its switch appears in
*Notificaciones* by itself. ⚠️ Her reminder 15 minutes before her hour stays as it is: it is her phone's own.
