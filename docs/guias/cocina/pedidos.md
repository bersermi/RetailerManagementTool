# Wera Cocina — *Pedidos*

What was asked for at her counter, by telephone or in an app. Cards 135 to 143 of the board; ⚠️ off while Wera's switch `pedidos` is off.

- **Hers only if she turns it on** (*Lo que usas*, the feature `pedidos`): off, there is no tile, no row in the computer's menu, no
  address and no call. ⚠️ Turning it off hides her orders and deletes nothing. It enters under what she already had: after her dishes'
  tile and row. A helper sees it (`DEL_AYUDANTE`): she takes and hands over.
- **The list** (card 137, `/pedidos`; pure in `@/lib/pedidos`, `test/pedidos.test.ts`): *Por entregar*, the longest waiting on top, then
  *Terminados*, the latest first. An order never handed over stays in *Hoy* on the days after, with its day. ⚠️ *Hoy · Ayer* and the
  channels are drawn only when there is something to sort (more than five orders; the day also when today has none), and only the
  channels the day has, the delivery apps together. One order opens `/pedido` on a phone and beside the list in a wide window
  (`@/ui/DetalleDePedido`), with one button: its next step (with no *Comandas*, *Ya lo entregué* at once: preparing and ready are the kitchen screen's).
- ⚠️ **A step always goes through the queue** (`@/api/cola`'s `pedido`): on the phone at once, never asked twice, *Deshacer* takes it
  back. Its identity is the order AND the state, so two steps tapped with no signal are both sent, each with its moment; the database
  keeps the later tap. `usePedidos` lays what waits over every read (`conEstado`, the twin of `set_order_state`: change both or
  neither). Today's list is kept on the phone, another day's never.
- ⚠️ **The reader outlives new words** (`@/api/pedidos`): a state it does not know is `otro` and has no button, a channel it does not
  know is *Otro*, a key it does not know is passed over. That file imports nothing: `docs/checks/137-orders-contract.sh` runs it as it is.
- ⚠️ **An *apartado* is drawn in the list and is not a *pedido*** (card 138): it is the row *Apartados* already read (`useApartados`),
  under the channel *Wera*, in its place by its hour. Never a second read (`kitchen_day` answers one, and this screen does not call it)
  nor a copy, so the two screens cannot disagree. It opens `/apartado/[id]` and is handed over there, with its code; no button here
  moves it, *Hoy*'s tile counts orders alone, and its rating stays in *Apartados*. Tomorrow's wait there too.
- **Selling** (cards 140, 141 and 143, `/vender`; pure in `@/lib/vender`, `test/vender.test.ts`): opened from *Hoy*'s tile and from
  *Pedidos*. ⚠️ **Three taps from a dish to sold**: the dish, *Cobrar*, *Cobrar*. Nothing goes between them; a name, an hour, a note, a
  tip or a bill are there for who needs one. A dish with sizes or options asks for them first. What there is none of, or is out of its
  days or hours, is drawn and cannot be touched (`porqueNoSeVende`, the twin of `servicio.dish_sellable`: change both or neither). It
  works with no menu written: *Algo que no está en el menú* asks what it is and how much.
- ⚠️ **A sale, a charge and a cancel always go through the queue** (`toma`, `cobro`, `cancela`), with signal or without, and nothing about
  an order goes ahead of the order. A sale and a charge the database refuses WAIT and stay drawn, unless the kitchen is not hers any
  more: the food went out and the money came in. The price is the one she saw. ⚠️ On a phone with no signal the order is numbered by the
  phone, its letter and its count (`@/lib/folio`, *B12*); the database numbers the rest. In a browser, no internet stops the whole app; a send
  the database read and refused does not (`Drenado.cortado`): it waits, drawn where she made it, and she goes on.
- ⚠️⚠️ **What waits for a PIN** (card 153, `@/ui/PorAutorizar`, pure in `@/lib/porAutorizar`): with the team on, a refund, a discount,
  cancelling what is paid, taking a line off it and money moved in a till may come back `TD038`. The queue KEEPS the send, marked
  `pidePin`, and never tries it again on its own; it is NOT drawn as done, and a charge or a step behind it goes on. The sheet opens on its
  own once, where she just tapped; closed, or back with the signal later, a card stays over the order, *Pedidos*, *Caja* and *Hoy*, with
  *Poner el PIN* and *Mejor no*. ⚠️ The permission names the ids and the amount the send itself carries (`permisoDe`: change both or
  neither), and one PIN is asked for what goes together on one order: as soon as the first is refused, with those still on their way.
  ⚠️ One sheet in the whole app (`laQuePide`): the screen under this one is alive, and would ask again for what is being allowed here. When the app opens, what waits is asked of the database once more.
  ⚠️⚠️ **What waits is not offered again** (`loYaPedido`, `@/lib/pedidos`): the same money was asked for twice, $188 of $94, because the order is
  drawn as if nothing had been asked. *Devolver dinero* asks only for what no refund waiting covers, and is read from the queue at the tap too;
  a discount, a line taken off and a cancelling that wait hide their button, and a second discount takes the place of the first (`encolar`).
  ⚠️ From another phone in the same second it is the database that refuses it (`TD044`): each discount says what was already off when she gave it (`visto`), or, with a PIN, what
  the sheet said was. The order says so, and she may still give it, now knowing.
  The card says how it goes back. The sheet closes with *Pedirlo después* (it keeps waiting) or *Mejor no* (it is taken back). A discount
  another phone gave meanwhile is said on the card and the sheet (`otroDescuentoTexto`), read again as it opens. Two movements of a till may both
  be real: each has its own card, with its reason, and its own PIN.
  A button is hidden only when her post may never do it (`sePuede`); not read yet, it is drawn, and the database decides.
- **How it goes** (card 141): *Para llevar*, *Comer aquí*, *Por teléfono* with a day and an hour, up to `DIAS_ADELANTE` days ahead (today at an hour already past is tomorrow). ⚠️ One for another day
  says which wherever it is drawn (`cuandoTexto`, *Comandas*' clock), or it is made today. **How many is typed or tapped** (`Cuantos` in `@/ui/ElegirPlatillo`): each number counts as she types it. By telephone the
  button that stands out is *Anotar el pedido*. **To charge later**, the order is marked *Por cobrar* and *Pedidos* has that filter with its
  amount: today's orders and `kitchen_orders_owed`'s from any day before, each once (`losPorCobrar`).
- **Handed over as it is charged** (`seEntregaAlCobrar`): with no *Comandas*, what *Vender* charges whole to take away or eat there is *Entregado* by
  itself, and *Todavía no lo entrego* puts it back until the next dish. ⚠️ Not by telephone, by an app, for a table, to charge later, nor with a name
  written: whoever charges first and cooks after needs *Por entregar*.
- **By a delivery's app** (card E2-12): *App de reparto* asks which one and has one button, *Anotar el pedido*: the order goes in with the app's
  channel and a payment `plataforma` for all of it, so nothing is owed and none of it is cash. Her promotions do not go on it, and the account says so when one would (`sinPromo`). Only such an order offers *App de reparto* to charge
  or to give back (`metodosDe`). What the app keeps for itself is estimated in *Ventas y cortes* (`caja.md`).
- **Charging** (card 143, `@/ui/Cobro`): cash with its change, card, transfer, a tip apart, or in parts, each part sent as it is taken.
  **In parts** (card 198; pure in `@/lib/dividir`, `test/dividir.test.ts`): equal ones, *Por platillo* or a *Monto*, one person after another on the
  same sheet, which says what is left and keeps how it is split. Equal parts begin with the people of the table less those who paid, in whole
  pesos. By dish, each payment says the lines it covers (`lines` of `pay_order`). ⚠️ **That is a note and never a check**: what is owed is the
  order's `due`. A dish is worth its part of what its order comes to, so a discount falls on each alike, and whoever pays the last dishes pays
  the `due`. ⚠️ One payment for several orders goes as one `pay_order` each, the oldest first, the tip and the change with the last
  (`repartir`). ⚠️ What is left after this one is said UNDER the dishes: over them it moved the next one from under her finger. Not offered by dish on an answer with no `covered` (older than `0134`), whose `pay_order` would refuse the lines.
  ⚠️ There is no field for an account, a card's number or a proof, and none is added. An answer with no `due` (older than `0117`) draws
  nothing of what is owed.
- **An order put right** (cards 136 and 142, `@/ui/CambiosDePedido`; pure in `@/lib/pedidos`): dishes added (`/vender?pedido=…`, an
  account of its own that never mixes with a sale's), some or all of a line taken off, an amount off, the whole order cancelled. Each of
  the last three asks why. ⚠️ **Money is given back in one place**: those steps only move what is owed, and when more was charged than
  the order comes to, it says *Falta devolver* and has *Devolver dinero*; why was already said and is not asked again. One cancelled opens
  that step by itself, with the tip to choose. A refund goes on the latest payment first, never for more than is left of it
  (`devolucionesDe`). Wera moves no money: she gives it back and marks it.
- ⚠️ **What is left of a line is a new line in its place** (`quitarDe`): it was already cooked, so the order's step stays. A dish ADDED
  puts one ready or handed over back in *Preparando*, as `change_order` does. The last line taken off cancels the order. A discount can
  also be put on the account before it is taken, and follows it as it changes.
- ⚠️ **What comes off by itself** (card 159, `/descuentos`, *2×1 y descuentos* in *Mi cocina*; `@/api/promos`, pure in `@/lib/promos`,
  `test/promos.test.ts`): 2×1, 3×2, so much per cent or so many pesos, on all her menu or some dishes, always or some days and hours. They
  are NOT *Promociones*, which are announced to the neighbours and take nothing off. ⚠️ **One per order**, so two never add up: the account
  puts the one that takes the most off, she may choose another or none, and a discount by hand is counted over what is left. None on an app's
  order. `quitaDe` and `cuenta` are the twins of `servicio.promo_off` and `servicio.promo_counts`: change both or neither. The dearest is paid
  and so is what was added to a dish. Which lines count is settled when each was asked for (`enPromo`), so one part of a line taken off after
  happy hour keeps it, and the sale goes with the moment its price was seen. ⚠️ One is never edited: it is ended and another made. The order
  and the ticket say its name and its amount; *Quitar «its name»* takes it off (`descuenta` with `promo`, sent as `promo_on_order`). They are
  kept on the phone, so a sale with no signal takes them off too.
- ⚠️ **Money goes back the way it came** (`comoSeDevuelve`, `devolucionesDe`): paid in two ways, each part is a refund of its own payment by its own
  way, said before she confirms (*Efectivo $45 · Tarjeta $25*). All of it in cash or by transfer is hers to say. A card or an app is offered for all of
  it only when all of it was paid so, or its sales come out short and the till long. The database takes any way: this is the app's to hold.
- **The order she is making is kept on the phone** (`@/lib/carro`, `@/lib/aMedias`) until it is sold or emptied, for half a day: a phone closes an app it
  does not see. ⚠️ It goes before the sale is drawn, never after, and in a browser it is the tab's alone: two windows are two people selling.
- ⚠️ **These go through the queue too** (`cambia`, `descuenta`, `devuelve`). Refused because another phone got there first (`TD034`,
  `TD036`, `TD037`) they are dropped and the order says so (`rechazoDePedido`); refused for a word this build does not know, they wait.
- **The ticket** (card E2-10, `@/ui/CompartirTicket`; what it says in `@/lib/ticket`, `test/ticket.test.ts`): *Compartir ticket* once
  something was charged, after the sale and in the order. ⚠️ **The app draws the picture itself** (`@/lib/dibujo`, from Archivo's outlines in
  `letrasDelTicket.json`, written by `scripts/letras-del-ticket.py`): no build carries a module that turns a screen into one. A phone opens its
  share sheet; a computer copies it, to paste in WhatsApp, or downloads it (`@/lib/compartirImagen`). ⚠️ It carries nobody's name, no note
  and no reason of a discount, and always says it is not a *factura*. An emoji is left out.
- The steps of a sale are never a `Modal`: a phone gives each the screen, a wide window the box beside the list (`@/ui/Paso`).
- **Cancelled** (card 136): the order says when, who and why; a line taken off stays struck through with its reason, *Cambiado* when
  another took its place.

- ⚠️⚠️ **An order refused something is read again before the refusal is drawn** (`setAlRechazar` in `@/lib/ColaProvider`): two phones discount
  at once, the second is refused, and the total from before would be charged. A drain that only refused reads again as one that landed.
- ⚠️ **What the database will never take as it is does not wait as if it were the signal** (`NUNCA` in `@/api/cola`: `22…`, `23502`, `23514`). An
  order or a charge is kept and marked (`noEntra`), is not drawn as charged (`noEntroDe`: *Vender* leaves it to the notice, and the order's screen shows only what it held), is asked again only when the app opens or she says so, and
  `@/ui/NoEntro` says it with a way to put it right. Anything else is refused for good.
- **Each amount goes up to `LO_MAS`**, the tip and what she was handed too (`noSeCobra`); more is charged in parts. A new money box asks the same.
- **On a phone, seating a table leaves its sheet open**, with *Tomar pedido* as its next tap; with no orders to take it closes as before (`@/ui/SalaDelDia`).
- **The sale just made says when it is still on the phone** (`sigueAqui`): at once with no signal, and with it once it takes longer than a send, as when the
  database refuses it for something that clears by itself.
