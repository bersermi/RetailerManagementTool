# Wera, the neighbours' app — What each module in `src/api/` claims, and the check that holds it

Moved word for word from `itacate/CLAUDE.md` on 2026-12-25; that file says when to read this one.

- **A module in `src/api/` is a claim about the applied schema**, as in Wera and Wera Cocina:
  `db.yml` fires on `itacate/src/api/**` since `10.5-iii-a`. ⚠️ **Her way out's names
  (`src/api/account.ts`) are Wera Cocina's, one by one**: the first group of
  `docs/checks/10.4b-iii-a-cocina-contract.sh` refuses any that differs before a request is sent,
  so its deletions are this app's too — one check over one engine, not a copy (its falsifier breaks
  both files at once). A change to the read or the body is made in both apps. ⚠️ **The door's claim
  is `src/api/cocinas.ts`** (`10.5-iv-a-i`): `on_offer_now` and every key the list reads, at every level
  of one jsonb answer, by the database's names — where a misspelt key is a 200 with that part missing.
  `docs/checks/10.5-iv-a-door-contract.sh` (its own job in `db.yml`, `itacate-door`) reads them out of
  that file and asks a real PostgREST as a neighbour, a fonda set up through Wera Cocina's own names;
  money and quantities arrive as decimal text and are read by `parseDecimal` (`@tienda/money`, this
  app's one workspace package since `10.5-iv-a-i`); a kitchen it cannot read is dropped, never the list.
  ⚠️ **Since `10.5-iv-a-ii` the same file names `kitchen_giros()` and its two keys** (Wera Cocina's
  names, held to `cocina/src/api/kitchen.ts` by `test/gemelos.test.ts`), and the same check asks for them
  as a neighbour and refuses them signed out (its group 8; its falsifier's C13 and C14).
  ⚠️ **Since `0079` (`10.5b-i`) a line's `quantity` is what is LEFT** once neighbours reserve — what this app
  has always drawn as *Quedan N* — and a line with nothing left is not sent, because `countOf` refuses 0; the
  door also sends each line's `para_llevar` and `para_aqui`, each offer's `container_price` and each kitchen's
  `payment` and `eat`, which this app reads since `10.5b-iii-a` (with `0080`'s `min_score`) — and since `10.5b-iii-b` `0080`'s
  `stars` (from five ratings, good tags only: `estrellasOf`; its keys held to the door's text by `test/calificar.test.ts`, the
  door check asking for the key itself). ⚠️ **Since `10.9a-i` the door's `features`** (`0081`): the services a kitchen uses that a neighbour
  sees — `SERVICIOS_VISTOS`, the card and promotions, in that order — read into `Kitchen.servicios` by `serviciosOf`, ⚠️ **a name this build does
  not know ignored, never an error**, so a build in her hand survives the service after it — the card and promotions are drawn from their own keys
  (`card`, `promotions`) since `10.9e-iii` and `10.9g-iii`. Asked by
  `docs/checks/10.9a-i-features-contract.sh` (its own job in `db.yml`, `cocina-features`) by this file's key, beside Wera Cocina's names; a kitchen
  built from `my_reservations` (`cocinaDe`) uses none. ⚠️ **Reserving's
  claim is `src/api/apartados.ts`** (`10.5b-iii-a`): `0079`'s `reserve_plate`, `my_reservations`, `cancel_my_reservation`,
  `confirm_my_pickup` and `0080`'s `give_my_yes`, `my_standing` — and since `10.5b-iii-b` `rate_kitchen` (`supabase/README.md`'s
  rows) — every argument and key read,
  the states drawn, the refusals turned into sentences — asked as a neighbour against a real PostgREST by
  `docs/checks/10.5b-iii-a-reserving-contract.sh` (its own job in `db.yml`, `itacate-reserving`; its falsifier breaks the file).
  ⚠️ **Following's claim is `src/api/siguiendo.ts`** (`10.9d-i`): `0084`'s `set_my_follow` (following and the bell, two switches, either
  `null` to leave it) and `my_follows` (her kitchens — **every one she follows, not only those the door sends today** — and those that left
  in 30 days, *dejó Itacate*), every argument and key, and `TD026` — asked as a neighbour by `docs/checks/10.9d-i-following-contract.sh`
  (its own job, `itacate-following`; its falsifier breaks the file), held to `0084`'s text by `test/siguiendo.test.ts`. **Drawn since
  `10.9d-ii`** (`useSiguiendo`, `useSeguir` — the next section's *Following*); the bell is stored, and since `0094` (`10.9h-i`) the
  database queues its message (kind `publico`), and since `10.5c-iii` her phone receives it (the next paragraph).
  ⚠️ **Her phone's messages from the server are `src/api/push.ts`** (`10.5c-iii`, Wera Cocina's `10.5b-v-ii` cut to Itacate):
  `0092`'s five — this phone's token on each open and retired at *Cerrar sesión*, her kinds (each kind's channel, class, switch's
  words, what a tap opens, her switch), `set_notification_switch` (service and on-request kinds; `0094`), a tap counted with nobody —
  and `0093`'s three: `my_consent` and `set_my_consent` (her answer to offers, given only on the sheet's version `PALABRAS`, which the
  runbook's *on 1* inserts — refused with 22023 until then) and `count_campaign_tap` (a campaign's tap, with its send). Asked against a
  real PostgREST by `docs/checks/10.5b-v-ii-push-contract.sh` (run on this file with `PUBLICO`, in `cocina-push`) and
  `docs/checks/10.5c-iii-consent-contract.sh` (its own job, `campaigns-in-the-apps`), each with its falsifier; held to the migrations'
  text, and the sheet's words to the runbook's, by `test/push.test.ts`.
  ⚠️ **The loyalty card's claim is `src/api/tarjeta.ts`** (`10.9e-i`): `0085`'s `register_my_key` (her phone's secret, handed once),
  `my_cards` (every kitchen where she has stamps going or a reward to claim, in its colour and logo — her mark in *Cerca*, G38, is read
  from it by kitchen id), `stamp_with_code` and `claim_with_code` — every argument and key, and `TD027`; a kitchen's terms before her
  first stamp come through THE DOOR (`on_offer_now`'s `card`, declared in `src/api/cocinas.ts`'s `KitchenRow`, parsed by
  `10.9e-iii`), never a function of their own (ADR-035 §2.7). A scan is ANSWERED with a `result`. Asked against a real PostgREST by `docs/checks/10.9e-i-card-contract.sh` (its own job, `loyalty-card`), held to `0085`'s text by `test/tarjeta.test.ts`.
  *Mi código* is `src/lib/codigo.ts`, a copy of Wera Cocina's held to it by `test/gemelos.test.ts` and to the RFCs by `test/codigo.test.ts`.
  ⚠️ **Promotions reach her through THE DOOR too** (`10.9g-i`, `0087`): `src/api/cocinas.ts` declares `KitchenRow.promotions` — each
  kitchen's promotions shown now, newest first, `DoorPromotionRow`'s nine keys (kind, what, more, photo, ISO weekdays, its first and last
  day, the conditions) — and `OfferRow.promotion_id`, the offer's mark while its promotion is shown. Declared so the door's checks hold
  every key (`10.5-iv-a-door-contract.sh` by presence, `docs/checks/10.9g-i-promotions-contract.sh` exactly — its own job, `promotions`);
  ✅ **read and drawn since `10.9g-iii`** — `promocionesOf` into `Kitchen.promociones` (a kind this build does not know is left out, never the
  kitchen) and `Offer.promocion` (only while its promotion is one of hers — a mark with no band is never drawn); the section *Promotions* below.
  Never moving a dish up the list: no order reads it (`test/promocionesVecina.test.ts` sorts the same kitchens with and without). No function of hers: she belongs to no kitchen (ADR-035 §2.7).
  ⚠️ **Since `10.9e-ii` her *Cobras: …* QR names the reward she chose** — `textoDelQR('v', key, code, rewardId)`, a fifth part — and
  Wera Cocina's scan gives that one at once (`give_reward`); *Mi código* without a chosen reward writes four parts.
  **Drawn since `10.9e-iii`** — the section *The loyalty card* below; the calls are `@/api/calls`' four, the reads and writes
  `@/api/hooks`' `useTarjetas`, `useMiLlave` and `useEscanearCodigo`, the door's terms `cocinas.ts`' `tarjetaOf` (`Kitchen.tarjeta`).
  ⚠️ **Since `10.9j-ii-a` reserving's claim carries the handover with no signal** (`0088`): `ReservedRow.seal` and
  `ReservationRow.seal` — the QR on her ticket while it is still to collect, taken only in the shape this build knows
  (`SELLO_FORMA`, `selloOf`) — and `ConfirmArgs` (`p_id`, `p_at`: *Ya lo tengo* with her minute). The reserving check's
  group 13 checks the seal's MAC with Python's `hmac` under the kitchen's secret as a fonda's phone is handed it; its
  falsifier's C18–C20 break the three claims.
- **A kitchen's menu is `src/api/menu.ts`** (card 75 of the board, `0111`): `menu_of`, asked for ONE kitchen as its page opens
  (`useMenu`, in memory only) and ⚠️ **never in the door**, which answers every kitchen at once. The answer is her text and the day
  she saved it; ⚠️ both `null` for a kitchen with none, for an id that is no kitchen and while Wera's switch `menu` is off, all alike.
  Unread or failed, her page draws no menu and says nothing: it is not what a neighbour came for. What each line is, is
  `src/lib/menu.ts`'s (`test/menu.test.ts`): no line lost, no price guessed. Drawn by `@/ui/SeccionMenu` after *Hoy*, handed by the
  route, to read and never to tap. Asked of a real PostgREST by `docs/checks/75-menu-contract.sh` (its own job, `kitchen-menu`).
- **A kitchen's dishes are `src/api/platillos.ts`** (card 132 of the board, `0113`): `dishes_of`, asked for ONE kitchen as its page opens
  (`usePlatillos`, in memory only). ⚠️ **Her dishes take the place of her text, and the page waits for this answer before it draws
  either**: three empty lists — none written, her menu off, or Wera's switch `platillos` off — and a failed read both leave her text.
  ⚠️ One field this build cannot read is the whole answer unread. The words (a price, *Elige de 1 a 2*, when it is served) and the search
  are `src/lib/platillos.ts`'s; drawn by `@/ui/SeccionPlatillos` (her first six) and `@/ui/MenuCompleto` (its route, `/menu/[id]`), each
  dish unfolding where it is (`@/ui/FilaDelMenu`), to read and never to choose. Wera Cocina copies all five for *Ver como la ven*
  (`cocina/test/vecinos.test.ts` holds them). This file is run against a real PostgREST by `docs/checks/127-dishes-contract.sh`.
