# Wera Cocina — *Insumos*

What her kitchen uses, whether there is any, and what is missing to buy. Cards 202 to 204 of the board, on `0131`; ⚠️ off while
Wera's switch `insumos` is off.

- **Hers only if she turns it on** (*Lo que usas*, the feature `insumos`), and it works alone: with no menu, no *Pedidos* and no *Caja*.
  Turned off, it deletes nothing, and what was already said still lands. A helper marks and counts too (`DEL_AYUDANTE`); the list itself
  is changed by whoever runs the kitchen (`cambia`, the database's word).
- **The screen** (`/insumos`; pure in `@/lib/insumos`, `test/insumos.test.ts`; the steps in `@/ui/PasosDeInsumo`, never a `Modal`): the list
  is written once, one a line or tapped among the usual ones, and after that each is *Hay*, *Queda poco* or *No hay* in one tap. ⚠️ The
  rows never move as she taps, not even at the first: *Así funciona* stays until she leaves (`usadoAqui`) and *Lo que falta (0)* is already there: the order is the name's, and *Lo que falta* is another view.
- ⚠️ **Nobody is asked for a number she did not want to keep.** *Llevar la cantidad* is each supply's own, and off. On, it asks for a count,
  then *Entró* and *Salió* move it, in any unit of the same measure. While she counts, nothing says how much there should be; *Lo que se
  anotó* says it after, to whoever runs the kitchen, and only when it was not that.
- ⚠️ **In kilos and litres *1,250* is 1.250, as a scale writes it; of anything else it is a thousand** (`mideDe`, `cuantoDice`, `@/format/escrita`; as
  Wera Tienda reads it). The box says how it was read, and says it again when she changes the unit.
- **What there is is the database's** (`servicio.supply_now`): the last count with what came in and went out after it, by when each was tapped.
  The phone draws what waits over it with the same rules (`insumosConCola`). ⚠️ Below nothing it says no quantity, asks for a count and says how
  much more went out than was written: something that came in was not. What comes in next is then all there is, never less. The database
  works it out each time and writes nothing for it, so what lands late or is taken back is right by itself. Said by eye after a count, how much there is is no longer
  known, and the screen says what there was.
- ⚠️ **Everything said goes through the queue** (`insumo` in `@/api/cola`), with signal or without. Of *Hay*, *Queda poco* and *No hay* tapped in a row
  only the last waits; counts and movements all do. Each carries when it was tapped **and when it is sent**, both by the phone's clock: that is
  how a phone with the wrong hour still falls in its place. Never send one without the other. Changing the list needs signal, and says so.
- **Taken off the list** it is put away, not deleted; writing its name again brings it back with all that was said of it (`paraAgregar`).
- **What is missing is sent as plain words** (`listaParaMandar`, `@/lib/compartirTexto`): the phone's share sheet, or copied on a computer. It names nobody.
- ⚠️ *Lo que se anotó* names people: it is read each time and never kept on the phone. The list itself is.
- `docs/checks/203-supplies-contract.sh` runs `@/api/insumos` as it is against the schema: that file imports nothing.

## What each dish takes

Cards 206 and 207, on `0137`. ⚠️ No switch of its own: it is there while she uses *Insumos* and has dishes.

- **Written in the dish** (*Qué lleva*, `/que-lleva`; pure in `@/lib/recetas`, `test/recetas.test.ts`), by whoever runs the kitchen: what it always takes, what each
  size adds and what each option adds. A sale adds the three. A supply bought by the kilo is asked by the gram. ⚠️ How much is never compulsory:
  without it the supply is only named, and selling takes nothing off.
- ⚠️ **Selling writes nothing about supplies.** What went out is worked out when somebody asks, from the orders and the recipe there was at the
  moment of each: a recipe changed counts from then on. What was cancelled before anybody began it comes back; once made, it is told apart.
- **What sales took is said** under what there is (*Desde que se contó*) and under each count of *Lo que se anotó*. ⚠️ An apartado takes off
  what its dish takes when the offer said which one it is (`publicar.md`, `0148`), from the moment it is reserved; cancelled, or not collected in
  time, it comes back. Of one that did not say it, the screen says to use *Salió*.
- ⚠️ **No dish is ever taken off sale by itself.** With *No hay*, the list says what is still sold with it, and the supply's page has each one's *Hoy ya no hay*,
  the same switch as the menu's, through the same queue. When there is again, those she turned off are offered back (`loLlevan`).
- ⚠️ The line of what takes a supply is there whether there is any or not: one that came and went would move the rows under her finger.
- `docs/checks/206-recipes-contract.sh` runs `@/api/recetas` and what sales took in `@/api/insumos` against the schema.

## What she buys

Card 185, on `0141`. ⚠️ Off while Wera's switch `compras` is off; on, it is there for a kitchen that uses *Insumos*, with nothing else to turn on.

- **Only what was bought is asked for** (`/compras`; pure in `@/lib/compras`, `test/compras.test.ts`; the parts in `@/ui/PasosDeCompra`). How much, for how much,
  in how many packs, from whom, the ticket's total and its tax are each hers to leave out. ⚠️ What she leaves out is never guessed: a total is not
  the sum of what has a price, and the tax is only what the ticket says, never worked out.
- **What comes in is added to what there is** by the database, as *Entró* is; bought with no quantity, what was low or gone reads *Hay*.
  ⚠️ Taking a purchase back takes off what it added and keeps it on the list as *Quitada*; a *Hay* it caused goes with it (`because_of`), so it
  reads as before: *No hay*, or nothing said. What somebody said since stands.
  ⚠️ One taken off while it still waits on the phone is told to the database too (`quita`, `@/api/cola`): it may have arrived and its answer been lost.
- ⚠️ **Amounts are told to whoever sees the kitchen's numbers** (`numeros`), and to who wrote a purchase, hers of that day. Anybody else reads
  it without them (`montos`), and the screen says so. The database leaves them out; the screen hides nothing it was given.
- ⚠️ **A supplier is a name and nothing else**: no phone, no account, no photo of the ticket. A name that reads as a phone number is refused by the
  screen and by the database. It lives in the kitchen's own `provider` rows, which a shop's *Proveedores* never shows: they are two businesses.
- ⚠️ **Purchases are never kept on the phone.** What was not sent is, in the queue (`compra`), and it is never dropped: a refusal waits, says why
  and is hers to take off. What she was writing is kept half-made until she saves or leaves it.
  ⚠️ On the kitchen's own device each person has her own, and one that waits, written by another, says no amount (`esDeOtra`, `sinMontos`).
- `docs/checks/185-purchases-contract.sh` runs `@/api/compras` as it is against the schema: that file imports nothing but types.

## What she throws away

Card 185, on `0142`. ⚠️ No switch of its own: it is there wherever *Insumos* is.

- **What, how much and why** (`/merma`; pure in `@/lib/merma`, `test/merma.test.ts`; the parts in `@/ui/PasosDeMerma`): a supply, or a dish already made with its
  size. Why is one of four, never her own words. How much of a supply is hers to leave out, and then nothing is taken off; of a dish it is how many.
- **It is taken off what there is** by the database: a dish, by its recipe of now. Taken back, it is there again as of that same moment, so a count made
  since stands. ⚠️ An order cancelled once it was made is NOT said here: it is taken off by itself, and the screen says so.
- ⚠️ **Whoever runs the kitchen reads it all; anybody else, what she wrote that day.** It is never kept on the phone; what was not sent is, in the queue (`merma`).
- ⚠️ **The screen never says *merma* nor *sobró*** (`test/palabras.test.ts`): it is *Lo que se tiró*, and what nobody bought *No se vendió*.
- `docs/checks/185-waste-contract.sh` runs `@/api/merma` as it is against the schema: that file imports nothing but types.

## What a dish costs and what it leaves

Card 185, on `0143`. ⚠️ Off with `compras`: with no price of what she buys there is nothing to say. Only whoever may see the numbers reads it; for
anybody else the database refuses and nothing of it is drawn.

- **Today's cost** (`@/lib/costos`, `test/costos.test.ts`; `@/ui/CuantoCuesta` under *Qué lleva*, and in the dish's own line): what it takes, each at
  what was last paid for it, by size, and from the least to the most by what they may choose. It is of what is saved: while she has something else
  written it is not drawn.
- **What the past days left** (`@/ui/LoQueDeja`, in *Ventas y cortes*): the database's, each sale by the recipe of then and at its own day's price, with
  the discounts off. A purchase written late, or taken back, puts it right.
- ⚠️ **A cost with something missing is never said as if it were whole.** A supply with no price, or a dish with no recipe: no cost, and it says what is
  missing. The amount at the top counts only what has its whole cost, and says how much was sold beside it. What was lost is *Al menos* then.
- ⚠️ **What a recipe only names (*Sal*) is not in the cost, and it always says so.** Asking for its price would stop every dish for a pinch of salt.
- ⚠️ **It counts supplies alone**, and says so: not gas, rent, wages, containers nor what the apps charge. What was set aside and handed over is in it (`0148`), by the dish each offer says it is. The screen says *te deja*, never *margen* nor *utilidad*.
- `docs/checks/185-costs-contract.sh` runs `@/api/costos` as it is against the schema: that file imports nothing but types.
