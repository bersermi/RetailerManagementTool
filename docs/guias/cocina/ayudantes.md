# Wera Cocina — Helpers, their codes, and joining a kitchen

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

## Helpers — what a helper sees, and who works at a kitchen (`10.9b-ii`)

The owner's rulings of 2026-11-16 and 17 (G13 everyone on her own phone; G18 two roles, the owner and a helper — the database's
`owner` and `staff`, `manager` left free; G19 the owner removes a helper from *Quién trabaja aquí*; G36 a helper publishes too) and
the family-shell page's *Ayudante*. No migration: `my_role` (`0001`), the owner's update policy on `workspace_member` (`0001`) and
`leave_kitchen` (`0082`) answer everything. The claims are `@/api/equipo`; what each role sees, `@/lib/ayudante`.

- **Her role, per kitchen, kept on the phone** (`useSuRol`, `my_role`): ⚠️ **unread or `null`, nobody is the owner** (`esDuena`) — what is
  the owner's fades in, and is never shown to a helper and taken away; a role this build does not know reads as a helper's (`rolFrom`).
  *Mi cocina* is the owner's, a helper's, or a wheel with her way out while the role is unread (`miCocinaPara`).
- **A helper's *Hoy*:** *Ayudas en esta cocina*, the day's card, *Lo que sigue*, *Publicar* and *Repetir* — and the invitation and
  *Publicar*'s glow, which are publishing's. ⚠️ **Never** the nudge line (`verHoy`'s `duena`), the owner's tiles (`mosaicosPara`: the card's
  alone, drawn by `10.9e` with *Sellar*), the reminder's question or *Cuéntanos*. `test/ayudante.test.ts` reads each gate out of the screen.
- **A helper's *Mi cocina*** (`MiCocinaDeAyudante`): her name, address and how she signs in (`@/auth/quien`' `cuentaDe`); the kitchen with
  *Ayudas aquí* — ⚠️ **true today**, *entregas y publicas ofertas*; *das sellos y premios* only once her kitchen uses the card this build
  carries (`conTarjeta`); help; *Salir de esta cocina* behind a sheet (`@/ui/HojaConfirmar`; `leave_kitchen` — her kitchen leaves her
  list at once, as *Eliminar esta cocina*'s does); *Cerrar sesión*; *Eliminar mi cuenta*, which names nothing (she owns no business —
  `@/api/account`' `businessesThatGo`, held by both apps' `account.test.ts`) and never offers *Eliminar esta cocina*.
- **The owner's *Quién trabaja aquí*** (`@/ui/QuienTrabajaAqui`, after her settings): the kitchen's active memberships, read on her phone
  alone (`useEquipo` — ⚠️ every member MAY read them, `workspace_member_select`; a helper's phone never asks), her own row *Dueña · tú*, a
  name blank or missing drawn as the role's word, and *Invitar a alguien* under it — ⚠️ **drawn always since `10.9b-iii`** (only while
  someone else worked there before it; the section *Joining* below).
  A helper's row opens *¿Quitar a … de tu cocina?*; *Quitar* is the table's own update of `is_active` (`setMemberActive`), asked back with
  `.single()` (an RLS refusal is a 200 with no row → `PGRST116`), ⚠️ **its filter `role=neq.owner`, so it never ends an owner's
  membership** (the falsifier's C11: on the wrong column it ends the owner's own); then *Quitaste a …* with *Deshacer* for 8 seconds (the
  same update, `true`; the toast takes its own words after an undo, `@/lib/NotaProvider`'s `palabras`).
- ⚠️⚠️ **A helper removed or gone is read as no kitchen — by the walls**: `my_workspaces()` asks `is_active`, so her kitchens read `[]`.
  Her role answering `null` reads her kitchens again from ONE place (`useSiYaNoEstaAqui`, the tabs' layout), and the guard sends her where
  a kitchen is made — the next time a read goes out: on a return to the front a minute on.
- **To see it on the emulator**: the debug build against the local shop (*Apartados*' section); since `10.9b-iii` a helper joins through
  the app (*Invitar a alguien* on the owner's phone, *Unirme a una cocina* on hers — the section *Joining*). ⚠️ **Tap *Deshacer* in the same
  command as *Quitar***: reading a screenshot between the two outlasts the toast's 8 seconds (the first walk's miss).

## What each post sees and may do (`0121`, `0149`)

The coordinator's list of 2026-12-27, to be shown to the owner: each post sees what it needs, and several add up.

- **One list decides**: `servicio.post_powers` answers `my_powers`; the screens ask `leToca` (what is drawn on *Hoy* and in the menu) and `sePuede`, both in
  `@/api/poderes`. ⚠️ With no posts, unread, or with the team not offered, everything is drawn as before there were posts.
- `publicar` is the post *Ofertas*' and `insumos` the cook's and the buyer's (`0149`): publishing, taking off, changing how many, marking supplies and writing waste are
  refused by the database too (`servicio.must`). The owner lets a cook publish by giving her *Ofertas* as well. Selling was refused already.
- ⚠️ A repeated send of what was kept is answered before the post is asked, so taking a post away loses nothing that waits on a phone.
- **Who reads the orders** (`0151`): who takes, charges, delivers or cooks. Offers and purchases are refused, `TD040`, by `kitchen_orders`, what is owed,
  the day, the tables and a sitting; `veLosPedidos` asks the same in the app. `kitchen_tickets` has no price and stays everybody's.
- ⚠️ An address typed on a computer opens any route: `@/lib/cuartos` says which are not hers, for the root's stack (`@/ui/SoloLoSuyo`). A new room of the
  owner's, or one that says what orders owe, goes on its lists.
- ⚠️ **What is kept of her post gets old** (card wera-mx/pendientes#235). A read refused with `TD040` asks `my_powers` again (`QueryProvider`), so a list
  open when the post was taken away goes, within the minute it is read each time. And nobody is sent away on what was kept: `SoloLoSuyo` asks once more first, by itself
  (`useReleerPuesto`), and decides on the answer: just opened by an address, no query is listening yet (a phone's width shows it, a computer's menu hides it).
- ⚠️ **On the shared device her powers are read before she is inside** (`entrarConPin`): read after, *Hoy* was drawn for the device, with what the tables owe.
  By her name alone, with no signal: the device's, without what was last read as not hers (`mientrasSeLeen`).
- A `42501` a function says itself is *Solo quien lleva la cocina…*, not a session gone (`@/api/errors`).
- A room a post has no use for sends her to *Hoy*, however she reached it. A database that does not name the two new powers yet is read as a yes (`NUEVAS`).

## Joining — a helper's code (`10.9b-iii`)

The owner's ruling of 2026-11-18 (*"Agree with your recommendation."*): **a code for one person, good for 24 hours, sixteen characters
in four groups of four (Wera's own invitation), no address asked, and she joins as a helper at once** — no one confirms her by name; the
owner removes her from *Quién trabaja aquí*. G18: inviting is the owner's. `0083` is the database's half; the claims are `@/api/invitar`.

- ***Invitar a alguien*** (`@/ui/HojaInvitar`, from *Quién trabaja aquí*): ⚠️ **a new code each time the sheet opens** (`useInvitar`,
  `invite_helper`) — one per person; an earlier one keeps its 24 hours, and the code is shown once (only its hash is kept). The sheet:
  *Que abra Wera Cocina…*, the code in four groups, *Sirve para una persona, hasta mañana a las …*, what she will do there (`@/lib/
  ayudante`' `podraTexto` — true today: stamps and rewards once her kitchen uses the card), and ***Compartir el código*** — React Native's own `Share`, as Wera's
  invitation is shared: no module, no native change. With no signal it says so, with *Intentar de nuevo*. ⚠️ **Since `10.9c`
  the code is a QR above the typed code** (`@/ui/CodigoQR`, the next section): the sixteen the database hashed, never the
  grouped rendering.
- ⚠️⚠️ **The code is Wera's, copied** (`normalizarCodigo` ← `app/src/api/redeem.ts`' `normalizeCredential`; `codigoAgrupado` ←
  `app/src/api/invites.ts`' `groupedToken`): the grouping is a rendering; `I`/`L` → `1`, `O` → `0`, as `normalize_workspace_code` does
  inside the hash; what is SENT is the normalised sixteen. `test/invitar.test.ts` holds both copies to Wera's files code for code
  (`cocina-itacate.yml` fires on them).
- **The fork** (`(onboarding)/empezar`, *¿Qué quieres hacer?*): ⚠️ **the guard sends every login with no kitchen here** (`/empezar`, no
  longer `/registro`) — *Registrar mi cocina* (her three steps) or *Unirme a una cocina*; *Cerrar sesión* and *Eliminar mi cuenta* at its
  foot, as on the form; the form has *Volver*.
- ***Unirme a una cocina*** (`(onboarding)/unirme`): she types the code — or pastes the whole message *Compartir* sent her: the box finds
  the LAST four groups of four in it (`codigoAlEscribir`), so no `maxLength` — and once it is whole the database is asked the kitchen's name
  (`useCocinaDelCodigo`, `kitchen_of_code`; its refusals never retried), and the button says *Unirme a Fonda Doña Mari*. `TD005` (none, or
  used) and `TD003` (expired) each say to ask for another. The tap is `redeem_invite`; the kitchen enters her list at once (`useUnirme`).
- ⚠️⚠️ **The guard decides by the screen** (`@/auth/guard`' `screenOf`, `DONDE_SE_REGISTRA`): a kitchen that appears in the sign-up goes on
  to the first run's last screens ONLY on `/donde`, where *Registrar mi cocina* makes it; anywhere else — she joined on `/unirme`, or her
  owner's *Deshacer* gave her kitchen back while she sat on the fork — she goes to *Hoy* (a helper skips the set-up), and *Listo: ya ayudas
  en …* shows there.
- **To see it on the emulator**: two logins on two phones, or one phone signed in as each in turn — the owner's *Invitar a alguien*, then
  the helper's *Unirme a una cocina* with the code read off the owner's screen (or `invite_helper` called as the owner through the local
  API, the contract check's way). To SCAN it there, the next section.

## La computadora del mostrador (`0139`, tarjeta wera-mx/pendientes#52)

- It signs in with nobody's account, shows six digits (`(auth)/mostrador.tsx`) and becomes a helper of the kitchen when the owner
  or an Encargado types them (*Mi cocina* › *Abrir una computadora*, `(cocina)/computadora.tsx`). Wera Tienda's, over the same
  functions; the contract is `api/computadoras.ts`.
- ⚠️ **One opening is one login**, closed for good from either's phone (no *Deshacer*). ⚠️ The rows are `ui/useFilasDeComputadoras`' and every
  *Mi cocina* draws them, the owner's with a team too: nowhere else closes a lost one. What it left unsent stays on it: while closed
  the queue does not take the database's refusal as final (`api/cola`'s `esMostrador`), and the next opening AT THAT KITCHEN sends it
  (`adoptar`). A person's login never takes it.
- It is a row of its own in the list, never one of the people (`sinComputadoras`), and it has no account to leave or delete: its
  *Mi cocina* only says whose it is.

## ¿Quién eres? en el aparato del local (tarjeta wera-mx/pendientes#151)

- A phone or a tablet can be the kitchen's device too: *Ya tengo cuenta* › *Es el aparato del local*, offered only where the server lets
  a device in with nobody's account.
- ⚠️ **It asks only on that device, and only with *Equipo* on and somebody with a PIN.** Otherwise it works as `0139` left it.
- Two minutes with nobody touching it and it asks again (`api/turno`'s `SE_BLOQUEA_MS`), over what was open: the same person finds it as it
  was, another starts at *Hoy*. The kitchen's screen (*Comandas*) and *Para tus clientes* are never covered.
- ⚠️ **Every sheet is `@/ui/Encima`'s**, never React Native's `Modal`: that one is a window of its own and stays over the question.
- With nobody to check her PIN she goes in by her name (`sin_revisar`): what her post does, never what needs a permission.
- ⚠️ **A purchase or a waste taken off from its list is not the queue's**: it carries the turn of whoever is inside (`cancelPurchaseYa`,
  `cancelWasteYa`), and the queue's own sends the one each was done in. What the last one could see of them is dropped (`useRelevo`).
- ⚠️ A turn is sent before what was done in it, and closed only after the last of it: closed first, a refund still waiting is refused.
- ⚠️ **What one leaves half done is hers alone.** Every screen is begun anew when another person enters (`@/ui/DeCadaQuien`, which each navigator
  hands its screens to: **a new navigator needs it too**), and what is kept half done is kept by person (`@/lib/persona`, inside `@/lib/aMedias`).
  The same one coming back finds it as it was. An import of a menu half read (`traer-menu`) is the kitchen's: whoever runs it may go on.
- ⚠️ **What waits to be sent goes in the turn of who did it**, whoever is there by then, and waits for nobody to come back. On the screen it says
  money only as a saved one would (`esDeOtra` in `@/lib/turno`; `soloCuales` for a till).
