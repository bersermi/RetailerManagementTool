# Wera Cocina — *Impresora de tickets*

A charged order's ticket on 58 mm paper, by Bluetooth. Card 175 of the board, its first part: 80 mm, printers on the network, the
kitchen's *comandas* and the cash drawer are not here.

- **It is the ticket she sends** (`ticketDe`, `@/lib/ticket`), so what it may not say is said there, and *Este ticket no es una factura* is on it.
  `PAPEL_58` lays it out on 384 points, all in full ink.
- ⚠️ **It goes as a picture, never as letters** (`@/lib/escpos`, `test/escpos.test.ts` reads it back): each cheap printer has its own table
  of accents. Bands of 128 rows, sent no faster than it prints, and the line held open at the end. ⚠️ Those times are worked out and
  not measured: put them right with the first printer, and write here which one it was. No cut is asked for.
- **Two ways out, one set of answers** (`@/lib/impresora`): on Android the app's own module (`Impresora`), which enters with a store version
  — a build without it draws nothing —, and in a browser Web Serial (`impresora.web.ts`): Chrome or Edge on a computer, Chrome on Android from 137.
  ⚠️ **Not on an iPhone or an iPad**: these printers speak Bluetooth's old serial port, which Apple opens only to the makers it has approved.
- **Chosen once on each device** (`/impresora`, from *Mi cocina*, for whoever sells; `@/lib/miImpresora`), and *Cerrar sesión* leaves it: it is the
  counter's and names nobody. The row is there with *Pedidos* on, where the device can print; *Imprimir ticket* only once one is chosen.
- ⚠️ **The app does not pair.** Android's settings do. So it asks for *Dispositivos cercanos* alone, never to search and never a location.
- ⚠️ **It says *se mandó*, never *se imprimió***: most of these printers answer nothing. One that is off, or that stops taking the ticket
  because it has no paper, is told apart after 15 seconds.

## The module (`cocina/modules/impresora`)

- It lists what is paired and sends bytes; the permission and what the bytes say are JavaScript's. `test/impresora.test.ts` holds the names both halves use.
- ⚠️ A printer with no paper blocks the send for ever, so each step has a watch that closes the line, which is what makes it fail.
- It tries the ciphered line first and the plain one after: some cheap printers refuse the first.
- ⚠️ The permission alone would hide the app in Play from a device with no Bluetooth; the manifest says it is not required.
- **For Wera Tienda**: copy the folder with the Kotlin package renamed, and name the twin in both headers. It has no ticket of its own yet.
