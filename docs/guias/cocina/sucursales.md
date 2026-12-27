# Wera Cocina — *Sucursales*

A kitchen with more than one place. Cards 226 and 227 of the board, on `0144` and `0145`; ⚠️ off while Wera's switch `sucursales` is off.

- ⚠️ **With one place none of this is ever drawn**, but the row in *Mi cocina* that opens a second, and that only for the owner while Wera
  offers it. `dondeEsta` (`@/lib/sucursal`) answers `una` for one place and for places not read, and everything is then as it was.
- **One menu, one team, one card, one page for every place.** Orders, tables, tills, supplies, purchases and waste are each place's.
- **The phone is at a place, not the person** (`cocina.sucursal.<kitchen>`): the tablet of a counter stays at its counter. With several it is
  asked once, over every screen (`EligeSucursal`, in the root layout); one that is closed, or no longer hers, is asked again. *Hoy* says
  where it is (`EstasEn`).
- **Each read is cut to the place on the phone** (`deEstaSucursal` in `@/api/hooks`): the database answers every place where she works.
  ⚠️ What does not say whose it is stays in sight. A new read that carries a place needs the same line.
- ⚠️⚠️ **A sale says where it was made** (`PedidoNuevo.lugar`), kept in the queue with it: sent when this phone is at another place, or after
  that one closed, it is still written there, however late (`servicio.sold_there`). The same for its charge.
- ⚠️ **What is not kept is said** (`@/lib/noQuedo`, on *Hoy*): anything else that arrives more than seven days after she stopped working at a
  place is refused, and its order is on no screen by then. It says the day, what it was and its money, until she says she has read it.
  **A new kind of send belongs in `seDiceEnHoy`**, or it can be lost with no word.
- **Closing one** asks for nothing open there: orders, tables, tills, reservations (`why`). It deletes nothing, and it can be opened again.
- **A price of its own** (`/precios`, from the dish; rules in `@/lib/preciosDeLugar`): an empty box is the menu's price, and so is the same
  price written again, so that place follows the menu when it changes. ⚠️⚠️ **Only what sells reads `useMenuParaVender`.** `usePlatillos` keeps the
  menu's own price: saved from the other, one place's price would become everybody's.
- **What ran out is each place's** once there are several. The last tap wins, the menu's and a place's alike.
- ⚠️ **A neighbour reads the menu's own price**, and a dish as out only when every open place is out of it. She is told so where she writes
  the prices.
- **The ticket** says the place of the order, not of the phone.
- The names are held by `docs/checks/226-places-contract.sh` and its falsifier (`db.yml`, `kitchen-dishes`); who sees what, by
  `supabase/tests/0144_…` and `0145_…`; the rest by `test/sucursales.test.ts`, `test/noQuedo.test.ts` and `test/menuDeLugar.test.ts`.
