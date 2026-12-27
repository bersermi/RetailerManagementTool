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
- **Counting**: how many of each bill and coin, or the total. *Guardar sin cerrar* writes a count and leaves it open.
- ⚠️ **Everything goes through the queue** (`abre`, `mueve`, `cuenta` in `@/api/cola`), with signal or without, in the order she did it and
  with its moment. The phone draws what waits over what it last read (`conCola`). Counted with no signal, it says it will know whether it
  squares once it is sent: the phone does not work out a difference of its own. Money the database refuses is said with its amount
  (`rechazoTexto`), never dropped in silence.
- ⚠️ **With the team on, money in and out needs the PIN of whoever runs the kitchen** (`TD038`; `TD040`, not her post's). Until card 152 asks
  for it on the spot, that send is refused at once and said, and the count behind it goes.
- **More than one** (card 157): the second asks for a name. With two open, the phone says which one it charges into (*¿En cuál caja cobra
  este teléfono?*, kept on that phone); until it is said, what it charges in cash is of no till, and the screen says how much that is.
- **A sale says its till** (`p_till` on a charge, a refund and a handover). ⚠️ Selling never waits for a till: *Vender* says once a day on
  each phone that none is open (`@/ui/AvisoDeCaja`), and goes on.
- ⚠️ A reason or a note with what looks like a card's or an account's number is refused (`pareceCuenta`, and by the database).
- `docs/checks/156-till-contract.sh` runs `@/api/caja` as it is against the schema: that file imports nothing.
