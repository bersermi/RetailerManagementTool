# Wera Cocina — *Sucursales*

A kitchen with more than one place. Cards 226, 227 and 228 of the board, on `0144`, `0145` and `0146`; ⚠️ off while Wera's switch `sucursales` is off.

- ⚠️ **With one place none of this is ever drawn**, but the row in *Mi cocina* that opens a second, and that only for the owner while Wera
  offers it. `dondeEsta` (`@/lib/sucursal`) answers `una` for one place and for places not read, and everything is then as it was.
  ⚠️ **One place she works at is not one place there is** (`varias`, `kitchen_places`' `several`): she is asked nothing and sees no name, and what
  she sells, charges and runs out of is of that one.
- **One menu, one team, one card, one page for every place.** Orders, tables, tills, supplies, purchases and waste are each place's.
- **The phone is at a place, not the person** (`cocina.sucursal.<kitchen>`): the tablet of a counter stays at its counter. With several it is
  asked once, over every screen (`EligeSucursal`, in the root layout); one that is closed, or no longer hers, is asked again. *Hoy* says
  where it is (`EstasEn`).
- **Each read is cut to the place on the phone** (`deEstaSucursal` in `@/api/hooks`): the database answers every place where she works.
  ⚠️ What does not say whose it is stays in sight. A new read that carries a place needs the same line.
  ⚠️ **A total that comes already added up is every place's**: cutting the rows does not cut it. The cash in no till is told by place (`outside_by_place`,
  `cajasDe`), and where the database does not say it by place, the screen says none.
  ⚠️ **One read by pages is cut by the database** (`p_location_id`: *Compras*, *Lo que se tiró*), or a page of another place's comes out empty.
  ⚠️ **What is opened by its id is not cut** (`/pedido`, `/apartado`), nor a code typed at *Entregar*: it is found, and says of which place it is.
- **An account left half made is of its place too** (`vender`'s `cual`): it has that one's prices.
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
  the prices. ⚠️⚠️ **What she reserves is charged what the offer said**, whatever that place charges for the dish (`0145`'s suite, 4.5).
- **The ticket** says the place of the order, not of the phone.
- **The numbers are of one place or of all** (`DeCualSucursal`, over *Ventas*, *Lo que deja*, *Quién hizo qué* and the closed tills): it opens
  on all. `null` is all, and then the place is not sent, so a database from before `0146` still answers. ⚠️ Of all, each till and each fact
  says its place; of one, the sheet of a till and of the month carry its name.
- ⚠️ **A manager who works at one place reads that one's**, and *all* means where she works. What a supply costs is worked out over the whole
  kitchen, and what an app keeps is the same everywhere: neither is hers to change (`comisiones.cambia`).
  ⚠️ `my_role` calls her `staff`: what is drawn for whoever runs the kitchen asks `llevaSuLugar` (`@/api/poderes`) when it is by place, or she
  never sees the door.
- The names are held by `docs/checks/226-places-contract.sh` and its falsifier (`db.yml`, `kitchen-dishes`); who sees what, by
  `supabase/tests/0144_…` and `0145_…`; the rest by `test/sucursales.test.ts`, `test/noQuedo.test.ts`, `test/menuDeLugar.test.ts` and `test/ventas.test.ts`.
- **What a neighbour sees** (card 249, `0158`): her page keeps the address of the first place still open; an offer of another carries its own
  (`Offer.lugar`), and `cocinaEn(cocina, oferta)` is the one answer to *where is this picked up* — address, directions, *Cómo llegar*. Her page and
  the reserving sheet say *Se recoge en …* (`seRecogeEn`); the distance is to that place, and it has its own pin while something is picked up
  there (`Pin.cocina`: a tap picks the kitchen). *Ver como la ven* and *Así la ven* say the same whichever place the phone is at (`useLugares`).
  ⚠️ Never one place's point for another: with its own unknown, no distance and no pin. ⚠️ Nothing says at which places there still is some.
