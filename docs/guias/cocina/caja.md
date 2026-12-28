# Wera Cocina — *Caja*

The cash in her drawer: what it starts with, what goes in and out, and whether it squares. Cards 156 and 157 of the board; ⚠️ off
while Wera's switch `caja` is off.

- **Hers only if she turns it on** (*Lo que usas*, the feature `caja`), and it works alone: with no menu and no *Pedidos* it is a drawer
  she opens, moves and counts. Turned off, it deletes nothing. A helper uses it too (`DEL_AYUDANTE`).
- **The screen** (`/caja`; pure in `@/lib/caja`, `test/caja.test.ts`; the steps in `@/ui/PasosDeCaja`, never a `Modal`): with none open it
  asks how much it starts with, and nothing else. Open: *Meter dinero*, *Sacar dinero*, each with why, and *Contar y cerrar*. In a wide
  window the steps sit beside the till.
- ⚠️ **What there should be is never drawn while she counts**, in a wide window either: a count made looking at the answer finds nothing.
  Before, it waits behind *Ver cuánto debe haber*. After, the difference is said. A helper is never told it: the database leaves `expected`
  and `difference` out of what she is answered, and the reader keeps what was left out as `null`. ⚠️ Never draw it as 0.
- **Counting**: how many of each bill and coin, or the total; who works alone is asked the total first (`porTotal`), and the bills are a tap away. *Guardar sin cerrar* writes a count and leaves it open.
- ⚠️ **Everything goes through the queue** (`abre`, `mueve`, `cuenta` in `@/api/cola`), with signal or without, in the order she did it and
  with its moment. The phone draws what waits over what it last read (`conCola`). Counted with no signal, it says it will know whether it
  squares once it is sent: the phone does not work out a difference of its own. Money the database refuses is said with its amount
  (`rechazoTexto`), never dropped in silence.
- ⚠️ **With the team on, money in and out needs the PIN of whoever runs the kitchen** (`TD038`): it waits in the queue and is asked for
  here (*What waits for a PIN*, `pedidos.md`): each movement on its own card with its reason, never two as one sum. What her post does not do at all (`TD040`) is said at once with its amount. Neither holds
  back the count behind it: what should be there is worked out from each movement's own moment, so one allowed after closing still counts. While she
  counts, that card is there too, and says the count will not come out if the money already moved.
  Who does not open tills (`my_powers`' `caja`) has neither its tile nor its row in the menu, and no button here.
- ⚠️ **Two phones that open at once** (`fresh` in `openTillArgs`): sent within ten seconds of the tap, one of that name already open there is
  the one to use, what waited for hers goes to it (`enLaCaja`), and she is told. Opened with no signal, each may be a drawer with its own
  cash: both stay until somebody says they are one, at their real hours, and *Vender* and *Caja* say on every phone that two share a name, whose and since when (`repetidas`).
- **More than one** (card 157): the second asks for a name. With two open, the phone says which one it charges into (*¿En cuál caja cobra
  este teléfono?*, kept on that phone); until it is said, what it charges in cash is of no till, and the screen says how much that is.
- **A sale says its till** (`p_till` on a charge, a refund and a handover), with one open too; with more and none chosen, whoever charges
  or hands over in cash is asked which, there and once on that phone (`useFaltaCualCaja`; a table's bill was not, and a dinner's cash was left over in the
  count). ⚠️ With NO till open selling never waits: *Vender* says once a day on
  each phone that none is open (`@/ui/AvisoDeCaja`), and goes on.
- **Two that were one drawer are joined** (card 211, `/juntar-cajas`, on `0147`; asked on *Caja* and *Ventas y cortes* by `@/ui/CajasJuntas`, only of two of
  one place and one name that were open at once, `parejas`): she says what the drawer started with, sees what is missing or left over in each as it is and in the one
  they would be, side by side, and says yes. ⚠️ **It can hide money that is missing**: only whoever may see what there should be has the question, two that were each
  closed with money in them are said to look like two drawers, it is in *Quién hizo qué*, and the card, the sheet and its picture say it was two, by whom and when.
  ⚠️ The figures are the database's (`preview`); the phone adds none up. It needs signal, and says what waits here for a PIN or to be sent; of another phone it cannot know, and says that.
  The closing that no longer closes it stays in sight (`cerroLaOtra`). *Separar*, until somebody counts it, leaves every figure as it was: no till is written over.
- **Two that share a name never read alike** (`nombreDeCaja`): whose and since when, then what it started with, then a number that is the same on every phone.
- ⚠️ **Cash given back says its till**: with more than one open and none chosen, *Devolver dinero* asks which and waits (`useFaltaCualCaja`).
- **Cash charged with no till** (`fueraDeCaja`) is said only while none is open, less what there was when this phone opened one: she counted it in. *Ventas* keeps saying all of it.
- *Caja* sends back who neither opens it, moves money nor charges.
- **A count half done is kept on the phone** (`@/lib/aMedias`), written as she types, until it is saved or she starts over; it says at what time she left it, and
  half a day later it is gone.
- ⚠️ A reason or a note with what looks like a card's or an account's number is refused (`pareceCuenta`, and by the database).
- `docs/checks/156-till-contract.sh` runs `@/api/caja` as it is against the schema: that file imports nothing.

## *Quién hizo qué*

What was cancelled, taken off, given back, discounted, moved in a till, counted with a difference or done by who it was not for; who,
when and why. Card 154 of the board, on `0125`.
Since `0149`, too, who published, who took an offer down and who changed the menu, with the first dishes. ⚠️ Kept only while the team is on; a − or + of how many are left is not listed.
Since `0154`, a delivery said again for less than it was, or taken off (*Bajó el envío*, *Quitó el envío*), by how much; and a cancelled order counts its delivery.

- **Its door is one row in *Mi cocina*** (`tieneHistorial`), the owner's and her manager's, once she uses *Pedidos* or *Caja* ⚠️ **and somebody else works
  there** (`trabajanVarios`, whether Wera offers the team or not). Alone, or after her only helper left, it is reached from the foot of *Ventas y cortes*,
  which is always there: what was done is never out of reach. A helper has none, and the database refuses her.
- **The screen** (`/quien-hizo-que`; pure in `@/lib/historial`, `test/historial.test.ts`): *Hoy*, *Ayer*, *7 días*, *30 días*, and whose,
  once there is more than one person. The latest first, a hundred at a time. An order's line opens the order. ⚠️ It says what happened
  and judges nobody, and nothing in it erases or hides a line.
- In a wide window *Tu equipo* shows, under its list, the last five things the person she opened did in seven days (`@/ui/LoQueHizo`), only to who has this
  door, and from there this screen opens with that person chosen (`?persona=`).
- ⚠️ **It is never kept on the phone**: it names people. With no signal it says so.
- Who let her, whose account it was, and a PIN nobody has checked are said only when there is something to say. A `what` this build does
  not know is left out, and the next page still goes on from it.
- `docs/checks/154-history-contract.sh` runs `@/api/historial` as it is against the schema: that file imports nothing.

## *Ventas y cortes*

What was charged, how, from where and by whom; and each till closed. Cards E2-12 and E3-11, on `0126`.

- **Its doors** are a row in *Mi cocina* and the foot of *Caja*, for whoever runs the kitchen (`tieneHistorial`): the cash charged says what
  should be in the till, so a helper has none and the database refuses her. ⚠️ To a manager the owner has not let see the numbers, `sales` is
  `null`: she reads the tills alone, and that is never drawn as *No se cobró nada*.
- **The screen** (`/ventas`; pure in `@/lib/ventas`, `test/ventas.test.ts`): *Hoy*, *Ayer*, *7 días*, *30 días*. ⚠️ Every way of adding it up
  comes to the same: what was given back is off all of them, and the tips are said apart. *De dónde vino* and *Quién cobró* are drawn only with more than one.
- **When and what** (cards 199 and 200, `@/ui/NumerosDeVentas`, on `0130`, a read of its own asked only once `sales` was answered): how many sales
  and what each came to on average, her strongest day and hour in one line with the rest behind *Ver día por día*, the five most sold, and in a week or
  more the five of her menu that sold least. ⚠️ A charge is of the day it was made and a refund of the day it was given back, but of the hour of its
  sale: the days, the hours and `kitchen_sales` always come to the same, and the open list says it. The charges
  are more than the sales when one was paid in parts or cancelled and given back: the list says what they count (`notaDeCobros`), and the PDF too. A till open past midnight says its two days.
  ⚠️ Dishes are in pieces, never in pesos: a line's price is before its order's discount.
- ⚠️ **What a delivery's app charged is a line of its own**, never cash.
- **A closed till opens with *Ver el corte*** (`till_sheet`, one till at a time) and is sent as a picture (`corteDe`, drawn as the ticket is). It
  always adds up: the float, the cash charged with its tips, each movement, what there should have been, what was counted. Under it, what was
  charged some other way at that place while it was open, ⚠️ never in the drawer, and who charged when it was more than one: the two come to the
  same (`restoDelCorte`). To who was not told what there should have been there is no sheet.
- **In a wide window** (`@/ui/CortesDeCaja`) the tills are a table and the chosen one stands whole beside it, the latest until she chooses; what there should
  have been is a dash to who may not see it, never a zero. Under it, the month's PDF. A narrower window drops two columns, not the table.
- **What each delivery's app keeps** (card 159, `@/ui/ComisionDeApps`, `@/lib/comisiones`, on `0127`), only with an app's order in those days: a
  percentage she types once per app, copied on each order when it is taken, so it counts from the next one; and what it really was, on any
  order. ⚠️ It is an estimate and says *aprox.* until she corrects it, it is never taken off what was charged, and an order it is not known of says so.
- **The month as a PDF** (card 201, `@/ui/EstadoDelMes`; the page is `@/lib/estado`, pure, `test/estado.test.ts`), at the foot, for who may see the
  numbers: this month so far or any of the twelve before. A phone's share sheet, or a browser's print window (`compartirPdf.web`: `expo-print` in a
  browser prints the app's screen). ⚠️ It is made to be sent, so it names nobody of the team and carries no note. ⚠️ Its sheets are cut by counting rows of one
  height, in `pt`: a size changed there is changed in `HOJA` too. On a phone it is sent as *Ventas diciembre 2026.pdf* (`@/lib/conNombre`: `expo-print` names it at random).
- It is never kept on the phone, and `0126` stores no total: it adds up the payments each time.
