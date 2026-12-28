# Wera Cocina — What each module in `src/api/` claims, and the check that holds it

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

- **A module in `src/api/` is a claim about the applied schema**, as in Wera: `db.yml` fires on
  `cocina/src/api/**` and runs `docs/checks/10.4b-iii-a-cocina-contract.sh` and its falsifier, which
  read the names out of `src/api/kitchen.ts`, `src/api/place.ts` and `src/api/account.ts` — and, in its own
  job (`cocina-listings`), `docs/checks/10.4b-iv-a-listing-contract.sh` and its falsifier, which read
  `src/api/listing.ts`. ⚠️ **Cocina opens kitchens only**:
  its read filters on `kind = 'cocina'`, so a shop's owner who signs in here lands where a kitchen is
  made, and her shop stays Wera's. ⚠️ **Since `10.5b-iv-a`, `src/api/apartados.ts`** — her kitchen's reservations
  read from `0079`'s table, `0080`'s `reservation_neighbours` and `rate_neighbour`, `hand_over_reservation` — is a
  claim of its own, asked by `docs/checks/10.5b-iv-a-handover-contract.sh` and its falsifier (its own job in `db.yml`,
  `cocina-handover`), a neighbour reserving through Itacate's names. ⚠️ **Since `10.5b-iv-c`, `src/api/ajustes.ts` and
  `src/api/calificaciones.ts`** — her six settings on `kitchen_page` and the keys `set_kitchen_page` reads, `0080`'s `my_kitchen_ratings`
  and every key of its answer — **with `listing.ts`' − and + and each dish's ways, and `account.ts`' pending read**, are asked by
  `docs/checks/10.5b-iv-c-settings-contract.sh` and its falsifier (its own job, `cocina-settings`). ⚠️ **Since `10.9a-i`, `src/api/servicios.ts`** —
  `0081`'s `my_kitchen_features`, `set_kitchen_features` and `send_menu_request`, every argument and key of their one answer, the four features,
  the three states and `TD024` — is asked by `docs/checks/10.9a-i-features-contract.sh` and its falsifier (its own job, `cocina-features`), with
  the door's `features` by Itacate's names. ⚠️ **Since `10.9b-ii`, `src/api/equipo.ts`** — her role (`my_role`), the memberships' table, its
  columns and the filters the owner's list and *Quitar a …* send, and `leave_kitchen` with `TD025` — is asked by `docs/checks/10.9b-ii-team-contract.sh`
  and its falsifier (its own job, `cocina-team`), as a real owner and a real helper (the section *Helpers* below) — ⚠️ and since `10.9b-iii`
  `src/api/invitar.ts` too (`0083`'s `invite_helper` and `kitchen_of_code`, `redeem_invite`, every argument and key of their answers, `TD005`
  and `TD003`), the same check's second file: the helper joins by her owner's code. ⚠️ **Since `10.9d-i`, `src/api/seguidores.ts`** — `0084`'s
  `kitchen_followers` (*Te siguen N*: any member reads it, a count of followers and never who) — is asked as the fonda by
  `docs/checks/10.9d-i-following-contract.sh` beside Itacate's `siguiendo.ts` (its own job, `itacate-following`). ⚠️ **Since `10.9e-i`,
  `src/api/tarjeta.ts`** — `0085`'s seven for the loyalty card: `set_card_terms` and `close_card` (the owner's, `42501` for a helper),
  `kitchen_card` (the counts and today's lines), `register_kitchen_key` (this phone's secret, handed once), `card_of_code`, `give_stamp`
  and `give_reward` (any member; a scan from the queue carries its moment, `p_at`, up to 7 days back) — every argument and key, `TD027`;
  a scan is ANSWERED with a `result`, never refused. Asked against a real PostgREST by `docs/checks/10.9e-i-card-contract.sh` beside
  Itacate's (its own job, `loyalty-card`; its falsifier breaks the file), held to `0085`'s text by `test/tarjeta.test.ts`. ⚠️ **Since `10.9f`,
`src/api/numeros.ts`** — `0086`'s `kitchen_numbers` (the owner's: `42501` for anyone else, `TD013` a shop), its argument and every key of its
answer at three levels — is asked by `docs/checks/10.9f-numbers-contract.sh` and its falsifier (its own job, `cocina-numbers`), after a plate
reserved through Itacate's names and handed over through this app's, its stamp and its reservation one visit — and since `10.9l` the
card's figures in the same answer (`0091`), that one stamp counted as given at a handover; held to `0086`'s and `0091`'s text by
`test/numeros.test.ts` (the section *Her numbers* below). ⚠️ **Since `10.9g-i`, `src/api/promociones.ts`** — `0087`'s four for
promotions: `kitchen_promotions` (any member: a helper publishes and *Publicar* asks her which runs), `create_promotion`, `end_promotion`
(*Terminarla hoy*) and `undo_promotion` (*Deshacer*, two minutes) — the owner's, `42501` for a helper — every argument and key of their one
answer (since `0108` its hours, `p_from_minute` and `p_to_minute`, sent only when she set them), `TD029` (three at once), `TD030` (*Para tus clientes* with no card), `TD032` (too late to undo) — ending or undoing one not there answers her list — and since `10.9h-ii` `0094`'s two for *Avisar a quienes te siguen*: `promotion_alert_offered` (any member; `true` only while the kind `promocion_cocina` is on — dark until his product analyst rules) and `alert_promotion` (the owner's, once; `{offered, alerted}`, never how many); and `src/api/listing.ts`'
optional `p_promotion_id`, sent only when she picks one (`publish_listing`'s sixth, defaulted; `TD031` when it cannot join). Asked against
a real PostgREST by `docs/checks/10.9g-i-promotions-contract.sh` beside Itacate's door (its own job, `promotions`; its falsifier breaks the
three files), held to `0087`'s and `0108`'s text by `test/promociones.test.ts`. ⚠️ **Since `10.5b-v-ii`, `src/api/push.ts`** — `0092`'s five: `register_push_token` (this phone's token on each open, its channels and those she silenced, the token it replaces), `retire_push_token` (*Cerrar sesión*), `my_notification_kinds` (each kind's channel, its switch's words, what a tap opens, her switch), `set_notification_switch` (service kinds only) and `count_notification_tap` — every argument, the app's name, its kind and every key of a kind; asked against a real PostgREST by `docs/checks/10.5b-v-ii-push-contract.sh` and its falsifier (its own job, `cocina-push`), held to `0092`'s text by `test/push.test.ts`. What the phone does on each open is `@/lib/useAvisosDelTelefono`'s (the rules `@/lib/avisosPush`'s, the phone's calls `@/lib/avisos`'): ⚠️ asking Expo for the token makes the phone announce it, so only a DIFFERENT token counts as a change (measured on the emulator — the first version looped and never registered). ⚠️ **Since `10.5c-iii` a permission granted from a screen** (*Mi cocina*'s switch, her reminder's question, the *Novedades* sheet) **runs those steps at once** (`@/lib/avisos`' `alConcederPermiso`) — Android's dialog is no open, and until then such a phone reached the database only at the next one (found on Itacate's emulator). ⚠️ **And `0093`'s three** in the same file: `my_consent`, `set_my_consent` (her answer to *Novedades de Wera Cocina*, given only on the sheet's version `PALABRAS` = `cocina-hoja-1`, which the runbook's *on 1* inserts — refused with 22023 until then) and `count_campaign_tap` — asked by `docs/checks/10.5c-iii-consent-contract.sh` (its own job, `campaigns-in-the-apps`, and its falsifier), the sheet's words held to the runbook's by `test/push.test.ts`. *Novedades* is drawn in *Mi cocina* only while a promotion kind comes in her kinds (`novedadesDe` — his test accounts until the analyst turns it on): on opens `@/ui/HojaOfertas`, off is her no; the sheet also rises once when she leaves *Entregar* after a handover (`@/lib/ofertas`' `hayQuePreguntar`), its words a draft for the analyst. A tap opens what its kind says (`@/lib/avisosPush`' `RUTAS`, anything else nothing — since `10.5c-iii` still counted): *Apartados*, and since `10.9h-ii` *Publicar* for the nudge to a kitchen with no offer yet (`0094`'s `primera_oferta`, *¿Tienes alguna oferta?*, at 12:00 on her kitchen's second day) — whose switch *Mi cocina* draws from its row, as every service kind's. **Drawn since `10.9g-ii`** — the section *Promotions* below; Wera's
switch `promociones` keeps them off for everyone. The code on
  *Sellar* is `src/lib/codigo.ts` — HOTP over the minute in plain TypeScript (no crypto package: a dependency moves Wera's runtime),
  held to RFC 4226 and RFC 6238 by `test/codigo.test.ts`, and Itacate's copy to it by `itacate/test/gemelos.test.ts`. **Drawn since
  `10.9e-ii`** — the section *The loyalty card* below. ⚠️ **Drawn since
  `10.9d-ii`** (`useSeguidores`, never on the phone's disk): *Te siguen 38 vecinos* on *Hoy*'s day's card, on offer or not, from the first
  follower (`@/ui/DiaDeHoy`' `teSiguen` — `null` while unread or with no signal draws nothing, never a 0 that is not one); and before
  *Eliminar esta cocina* — and *Eliminar mi cuenta* when the kitchen open here goes with it — *Te siguen 12 vecinos en Itacate. Dejarán de
  ver tu cocina, y durante 30 días su lista dirá que dejó Itacate.* (`@/ui/Salidas`), warned and never blocked (G23). Itacate's kitchen
  page takes *Seguir* as a slot (`seguir`), and `vecinos/ui/PaginaDeCocina.tsx` carries the slot code for code and hands it nothing —
  ⚠️ as, since `10.9e-iii`, the loyalty card's (`tarjeta`, her card or the kitchen's invitation after *Hoy*), the list card's mark of her
  card (`vecinos/ui/TarjetaPlatillo.tsx`' `marca`, *3/8*) and the door's `Kitchen.tarjeta` (`comoLaVen` sets it `null`): Itacate's to fill,
  never drawn here — *Así la ven* is the page with no neighbour's card on it, and the card's own screen shows her how it looks. Her choices are **per kitchen, never per phone**: every member reads them, only the owner writes them
  and what she tells Wera about the menu; a feature Wera has switched off (`available`) is offered nowhere and refused `on`; a feature or a state
  this build does not know is left out (`loQueUsaFrom`). Read by `useServicios`; written since `10.9a-ii` by `useElegirServicios` and `useContarMenu` (the section *Her choices* below). ⚠️ **And a kitchen's place is read by the kitchen's id**
  (`firstPlace`): the walls show a shop's owner her shop's store too, and an unfiltered read's first
  row is that store — her kitchen's address and pin would land on her shop (`10.4b-iii-b`).
