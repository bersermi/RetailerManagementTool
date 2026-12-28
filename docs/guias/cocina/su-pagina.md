# Wera Cocina — Her page and her photos

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

- **Her page in Itacate and her photos** (`10.5-ii`, proposal B, the owner's ruling of 2026-11-01): *Tu página en
  Itacate* (`/pagina`, from *Mi cocina*) — the page's head live (`@/ui/Portada`), a cover, six colours, one
  sentence, her logo, her Google Maps link — and a photo per dish on *Publicar* (`@/ui/Renglon`), *Repetir* sending the
  same path again. `@/api/pagina` is the table and its door (`set_kitchen_page`, ⚠️ **sent only what she changed** —
  `pagePatch` — so a field a later build adds is never erased by this one) and every default: her trade's colour and
  drawing (`POR_GIRO`), her initials (`kitchenInitials`: *Fonda Doña Mari* is `DM`). `@/api/fotos` is the bucket and
  ⚠️⚠️ **the files' names, a contract with Itacate (`10.5-iv`)**: each picture is a folder `<kitchen>/<uuid>` of two
  JPEGs, `720.jpg` and `160.jpg`, the number the shorter side — the cover 16:9, the logo and a dish square. A new photo
  is a new path, made when it is taken, so a retry finds its file (409, `alreadyStored`); the files go up BEFORE what
  names them is sent. ⚠️ **`@/lib/foto` is the one module that opens the camera or the gallery** (Wera's
  `@/capture/photo`, twinned): the gallery is the system picker, which needs no permission (`photosPermission` stays
  `false`); every photo is cut, resized and re-encoded, which strips where it was taken; the bytes come back as base64
  from the manipulator, and `expo-file-system` only names the files sent (`@/lib/conNombre`). A saved photo is drawn by
  `expo-image` with her token in a header (`@/ui/Foto`, `photoRequest`), its disk cache never stale. Her trade's drawing
  (and, since `11.10-ii`, her screens' with nothing yet) is `brand/dibujos/`'s picture — black, at 1×–3×, tinted by
  the screen (no app has SVG): `src/marca/dibujos/`, byte for byte (`test/dibujos.test.ts`), drawn there by
  `brand/render-dibujos.sh`. The old flat ones (`render.sh giros`, never the script's default run, which re-draws the
  icon and the launch screen, both native) are the neighbours' map pins alone. ⚠️ **A deleted kitchen's photos stay in the bucket** until
  `docs/runbooks/delete-orphan-photos.sh` deletes them — the aviso promises within 30 days. ⚠️ **Since `10.9i-ii`
  (`0090`) a photo is opened outside her kitchen only while Itacate shows it, and her kitchen deletes one nothing
  names**: after *Guardar* lands, the cover or logo it replaced or removed (`picturesToDelete`, from the page the
  database answered); after *Deshacer*, the undone promotion's photo, once it is gone from her list — both through
  `deletePictures`, one call, never waited on and never throwing (the database refuses whatever something still names,
  and the runbook takes what is left after a day). A dish's photo is never deleted here: every offer keeps naming it.
- **Her menu** (card 75 of the board, `0111`; ⚠️ off for everyone while Wera's switch `menu` is off): *Tu menú*, a row in
  *Tu página* that opens `/menu` — ONE box where she writes, or pastes, what she already sends on WhatsApp, saved apart
  from the page's *Guardar*, with the section her neighbours will read live under it. ⚠️ **The text is what is kept, never
  its parts**: what a line is — a `#` section, a dish, what follows the dash, the price at the end — is worked out by
  Itacate's `src/lib/menu.ts`, copied to `src/vecinos/menu.ts` with its section (`src/vecinos/ui/SeccionMenu.tsx`) and held
  to it by `test/vecinos.test.ts`; a line it cannot read one way shows as she wrote it. ⚠️ **A menu over 4,000 letters is
  refused in words, never cut** — the box has no `maxLength`, since a cut paste would lose her last dishes in silence. An
  empty box removes it. Saving the same words moves its date. The owner or a manager writes it (`set_kitchen_menu`); while
  the switch is on, no screen calls it *Próximamente* (`@/lib/loQueUsas`, `seOfrece`). Read by `docs/checks/75-menu-contract.sh`.
  The same text read into dishes, sizes and choices she can correct is `@/lib/propuestaDeMenu` (`test/propuestaDeMenu.test.ts`): no
  line lost, no price guessed — *Pastor 18* comes back as a `pregunta`, never as a price.
  Whole menus as kitchens write them are in `test/menus/`; a new way of writing one goes there first.
- **Her dishes** (card 127, `0113`; ⚠️ off while Wera's switch `platillos` is off): `@/api/platillos`
  is her menu as rows — a name and a price are a dish; category, sizes, options, days and hours may be missing. ⚠️ **A dish, a
  group or a category is always sent whole, with the `version` this phone saw**: one changed since on another phone is
  `CAMBIO_EN_OTRO` and nothing of that save is kept, so read again and show her both, never send it over. Sending the same
  again is safe. ⚠️ *Hoy ya no hay* (`setDishOut`) is a date, never a switch: compare it with her kitchen's day. That file
  imports nothing on purpose: `docs/checks/127-dishes-contract.sh` runs it as it is. Her written menu stays apart.
- **Where she writes them** (card 129): *Menú* (`/platillos`) and one dish (`/platillo`), one editor for both (`@/ui/EditorDePlatillo`,
  pure in `@/lib/platillos`, `test/platillosEnPantalla.test.ts`). A new dish asks its name and its price; the rest waits under *Más*,
  which opens by itself on a dish that has something there, and one part of the menu alone draws no heading. In a wide window the editor
  sits beside the list (`DosLados`). ⚠️ **What this editor does not draw goes back as it came** (`resto`: days, hours): a new
  field of a dish goes there or it is wiped by the next *Guardar*. ⚠️ Changed on another phone, her words stay in the boxes and she is
  told how it stands (`trasOtroTelefono`); leaving with something unsaved asks first. The owner or a manager writes; a helper reads.
  ⚠️ **Very large letters** (`@/theme/useLetraGrande`, from 1.4 on; seen on an iPhone at its largest): `@/ui/PantallaConPie` lets the header and
  the button scroll with the rest, and what was side by side stacks; a title grows to 1.6 at most. *Chico* and *Grande* come written, and
  *¿Salir sin guardar?* gives the green button to staying (`HojaConfirmar`'s `quedarse`).
  Its tile on *Hoy* and its row in the computer's menu appear with her first dish; until then the way in is *Tu página*, whose *Tu menú*
  opens the dishes while they are offered, with her written menu one row below them
  only until she sells a dish: from then neighbours see her dishes, and the screen says so.
- **Options and extras** (card 130): a list (*Guisado*: mole, tinga) written once and ticked in as many dishes as she wants
  (`@/ui/SusOpciones` inside *Más*, `@/ui/HojaDeOpciones`, pure in `@/lib/opciones`, `test/opciones.test.ts`). ⚠️ The sheet saves by
  itself, apart from the dish under it, and says in how many dishes the list is before she touches it. ⚠️ Taking a list off moves the
  `version` of each dish that used it: `sinLista` follows it by that one step, or her next *Guardar* would read as another phone's. The
  most is never under the least (`limites`), and an option that costs nothing more shows no price. *Menú* lists them only once she has one.
- ***Hoy ya no hay*** (card 131): the switch at the end of each dish, size and option in *Menú* (`@/ui/HayHoy`), anybody's who works
  there. ⚠️ **It always goes through the queue** (`@/api/cola`'s `agotado`, one waiting per thing, the last tap with its own moment), and
  `usePlatillos` lays what waits over every read, so a switch never jumps back. Her dishes are kept on the phone (`@/api/persist`), so it
  works after a restart with no signal. Why a dish is out — marked, no size left, or a list they must choose from with nothing left — is
  `porqueNoHay` (`@/lib/agotados`, `test/agotados.test.ts`), the twin of the database's `servicio.dish_out`: change both or neither. A dish
  out for the last two draws its switch off and fixed, and says why. *Hoy*'s tile says how many are out, and nothing of it when none is.
- **Her menu in a table** (`@/ui/TablaDeMenu`, a tab of *Menú* in a wide window alone, whoever may change it): prices typed one under another
  (Enter and the arrows walk them), and one change to all in view or to those she ticked — prices by percentage or pesos, their part, *Se vende*.
  The rules are `@/lib/cambiosDeMenu`'s, pure (`test/cambiosDeMenu.test.ts`); the save and its *Deshacer*, `@/api/useCambiarMenu`. ⚠️ **A change is
  one field of one dish, with what it was**, laid over the menu read the moment before: a field somebody else changed is never written over, saving or
  taking back. Saving is all or nothing and asks; *Deshacer* takes back the rest and names what stayed. ⚠️ `save_dishes` refuses the whole save
  if a dish moved after the read, so nothing fits between the two. *Deshacer* is the last save's, half a day, on that computer, until she signs out;
  what she has not saved is the tab's. What another device changes is drawn at once (`useEnVivo`), under what she typed and never over it. In a small
  window (a browser made larger) the part goes under the name and what is over the rows goes up with them. ⚠️ **No *Quitar* for many**: a dish erased leaves its sales with no dish in her numbers.
- **Her menu in Excel** (*Bajar en Excel*, *Traer mi Excel*, in that table; `@/lib/menuEnExcel` on `@/lib/libroDeExcel`, which has no library): the file
  carries each row's *Clave* and, in *Así estaba*, the menu as it left with its kitchen and `FORMATO`. ⚠️ Only a cell she changed is a change; changed in
  both places, or a price that may be two (*1,250* as a word), she is asked. Another kitchen's file stops before anything is compared; a row erased erases
  nothing; what is wrong is said and the rest is saved. `@/ui/RevisarExcel` shows it all before *Guardar*, which is the table's own save, with its *Deshacer*.
  ⚠️ The headings are a format, since people keep these files: renaming one raises `FORMATO` and the old name is still read. The file is read on the
  computer and never uploaded. Photos, days and lists of options do not travel in it.
- ***Traer mi menú escrito*** (card 128, `/traer-menu`; opened from *Menú*, by the owner or a manager, only while
  `platillos` is offered): the text she already sends, read into dishes she corrects and saves. The rules are `@/lib/traerMenu`'s, pure
  (`test/traerMenu.test.ts`); the pieces, `@/ui/PorRevisar`; the save and its *Deshacer*, `@/api/useImportar`. ⚠️ **Nothing in doubt is saved,
  and it holds nothing else back**, except its own dish: one with a size still in doubt waits whole. ⚠️ **What was saved is closed there**
  (`guardado`), and a choice answered later is added to its dish, sent whole with the version just read. ⚠️ **Her menu is read right before
  the save**, and a save whose answer was lost is looked for by its ids, so neither a retry nor the same text twice repeats a dish. A dish
  she renamed is asked about again: only its name says it is the same. ⚠️ *Deshacer* reads the menu first and leaves what somebody changed
  since, with its category and choices, and names it. Her draft lives in this phone's store, per kitchen, until all of it is saved. A greeting
  or her hours (`pareceAviso` with no price) start under *Esto no se guarda*, never as a question.
- **She places her logo in its circle** (cards `wera-mx/pendientes#20` and `#21`; the owner's yes of 2026-12-25, no AI). *Tomar foto* or
  *Elegir* opens `@/ui/HojaLogo`: one finger moves it, two or *Más chico* · *Más grande* size it, *Color de atrás* fills what is behind,
  *Listo* saves the same `720.jpg` and `160.jpg`, so the neighbours' app changes nothing. It opens on a guess (`lugarInicial`): a sign on a
  plain ground or a logo with no background whole inside the CIRCLE, a photo filling it, as every logo was cut before. The cover and the
  dishes are still cut without asking. ⚠️ **`expo-image-manipulator` cannot add a margin on a phone** (`extent` is the browser's), so
  `@/api/logo` paints the square on the pixels: the phone cuts, shrinks and hands over a PNG (which keeps what is see-through), the pure
  module inflates it, lays it on the colour and writes a PNG back, and the phone makes the JPEGs. A picture that fills the square with
  nothing see-through never takes that road. ⚠️ **What she moves about is this phone's re-encoded copy, never the original** (it may carry where it was
  taken), and it is not uploaded: *Acomodar* is there while the form is open, and a saved logo is placed again by choosing the picture again.
  ⚠️ **What is behind it is kept as WHICH she chose** (`Fondo`: its own, white, her page's), not as a colour: her page's colour changed after
  (`ponerColor`) makes the square again. An iPhone's photo is Display P3 and the square keeps its profile, so a colour of the app's is written in it
  (`enP3`); the picture's own ground goes back as its numbers were. The circle takes the room the words and buttons leave, and the sheet scrolls.
  Her logo's nearest of the six colours is said under it (`masCercano`), never set for her. No new module: it ships by update.

## In a wide window (card wera-mx/pendientes#57)

- Her page is one sheet with the preview beside it and *Guardar* at the top. Cover and logo take a dropped photo; a dropped logo opens *Acomoda tu
  logo*, moved with the mouse.
