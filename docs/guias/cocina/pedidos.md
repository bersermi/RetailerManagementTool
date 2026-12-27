# Wera Cocina — *Pedidos*

What was asked for at her counter, by telephone or in an app. Cards 135 to 138 of the board; ⚠️ off while Wera's switch `pedidos` is off.

- **Hers only if she turns it on** (*Lo que usas*, the feature `pedidos`): off, there is no tile, no row in the computer's menu, no
  address and no call. ⚠️ Turning it off hides her orders and deletes nothing. It enters under what she already had: after her dishes'
  tile and row. A helper sees it (`DEL_AYUDANTE`): she takes and hands over.
- **The list** (card 137, `/pedidos`; pure in `@/lib/pedidos`, `test/pedidos.test.ts`): *Por entregar*, the longest waiting on top, then
  *Terminados*, the latest first. An order never handed over stays in *Hoy* on the days after, with its day. ⚠️ *Hoy · Ayer* and the
  channels are drawn only when there is something to sort (more than five orders; the day also when today has none), and only the
  channels the day has, the delivery apps together. One order opens `/pedido` on a phone and beside the list in a wide window
  (`@/ui/DetalleDePedido`), with one button: its next step.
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
- **Cancelled** (card 136): the order says when, who and why; a line taken off stays struck through with its reason, *Cambiado por otro*
  when another took its place.
