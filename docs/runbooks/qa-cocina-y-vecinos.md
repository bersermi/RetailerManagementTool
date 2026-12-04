# The test script: Wera Cocina and Wera (the neighbours' app)

Plan task `10.5b-vi-c`. Two people run it. A **session** runs it on the Android emulator and the iPhone
Simulator, against the local database. **The owner and the third iPhone's tester** run it on real phones,
against the live database, with their own test accounts (`10.5b-vi-d`). A step is a thing to do and what
must be seen. The words in *italics* are the app's own: if a screen says something else, the step fails.

This file holds the steps, never a pass's results. Those go in the plan's status log, with the commit.

## What counts as a blocker

**A blocker loses a reservation, a stamp, money or an account, or is something a store would refuse.**
A blocker is fixed before the freeze, and the steps it touches are run again. Everything else is written
down and waits until after the launch. A part of a screen that does not appear is a blocker when it
holds one of those things: the order and its button in *Entregar*, for example.

## Where each step can be seen

| Mark | Meaning |
|---|---|
| **A** | The Android emulator, with a **release** build. A debug build does not show what ships |
| **i** | The iPhone Simulator, with a Release build |
| **T** | **A real phone only.** Never mark it passed from a computer |

What no computer can show, and why:

- **Google and Apple sign-in**: each needs a real account, and Apple's sheet needs a signed build.
- **A message from the server**: it needs Expo, Google and Apple in between.
- **The camera**: scanning any QR. On the emulator and the Simulator, type the number under the code.
- **An iPhone with no signal**: the Simulator uses the Mac's own network. Android is tested in full.
- **Google's map on Android**: the key accepts Expo's and Play's signatures, not a local build's. The
  address search and the postal code do work on a local build that has the key.
- **A tu-wera.com link opening the app**: each phone checks the store build's signature. Apple and Google
  check it, so a local build always opens the page.
- **Updating from version 3**: it needs a build signed by the store.

## Before starting

**A session**, on the local stack:

1. **Compare the number of migrations, not the newest one.** In a worktree at `origin/main`,
   `ls supabase/migrations/*.sql | wc -l` must equal
   `select count(*) from supabase_migrations.schema_migrations`. A local database can be missing one in
   the middle; then a function answers 404, and it looks like a bug in the app.
   `supabase migration up --local --include-all` applies what is missing, if no other session is using the
   stack.
2. Note `select name, is_on from servicio.feature_switch`. Set each one as it is on the live database, and
   put every one back as it was at the end.
3. Build **release** versions that point at the local proxy. Read the bundle: the local address once, no
   hosted project, and no probe left in it.
4. Check that the emulator can look up a name (`ping maps.googleapis.com`). A Wi-Fi icon with "!" means
   its DNS is stale, and every Google search will fail.
5. Use the phone in Spanish. Otherwise Apple's button and the system's own messages are in English.

**A real phone** (`10.5b-vi-d`): the store build, read inside first. Besides what the row lists, it must
carry **the owner's WhatsApp number** (`EXPO_PUBLIC_SUPPORT_WHATSAPP`). Without it these are hidden, and
nothing says so: *¿Olvidaste tu contraseña?*, *Escríbenos por WhatsApp*, *Ayuda por WhatsApp*,
*Reportar*, *Hubo un problema* and *¿Algo no cuadra? Escríbenos*. Use test accounts, never a real
customer's. Two phones are needed at once for section 4.

**How to run it:** once on each system at the normal text size. Then run section 7 in *Letra grande*
(the phone's own text size, at its largest) and section 6 with no signal.

---

## 1. Opening, in both apps

| # | Do | Must be seen | Where |
|---|---|---|---|
| 1.1 | Open each app for the first time | Its launch screen on the grey, then Wera Cocina's *Vende hasta el último plato* with *Crear cuenta* and *Ya tengo cuenta*, or the neighbours' *Tu cuenta* with *Descubre los sabores, a mejor precio* (his launch words of 2026-12-02) | A i T |
| 1.2 | **Close the app fully and open it again, 20 times; open a screen from a link, 20 times** (`mx.wera.cocina://numeros`, with *Así funciona* not closed) | **Every block is there every time.** On Android, count the dark pixels in the first block: a screen reading can miss what is invisible. A single blank start is a failure. Ten clean starts prove nothing: the fault of 2026-11-30 was about 1 in 25 | A T |
| 1.3 | Tap *Aviso de privacidad*, then go back | The page at tu-wera.com opens, and everything already typed is still there | A i T |

## 2. Wera Cocina

### Her account

| # | Do | Must be seen | Where |
|---|---|---|---|
| 2.1 | *Crear cuenta* with everything empty; then with 5 characters in the password; then with no name; then without accepting the notice | One refusal at a time: *Escribe tu correo.*, *La contraseña necesita al menos 6 letras o números.*, *Escribe tu nombre.*, *Para crear tu cuenta, acepta el Aviso de privacidad.* | A i T |
| 2.2 | Complete it | *¿Qué quieres hacer?*, with *Registrar mi cocina*, *Unirme a una cocina*, *Cerrar sesión* and *Eliminar mi cuenta*. From `10.5b-vi-a`, also the line about the *Términos de uso* and the *Aviso de privacidad*, and both links open | A i T |
| 2.3 | Sign out. Sign in with the wrong password, then with the right one | *El correo o la contraseña no son correctos.*, then the app | A i T |
| 2.4 | *Continuar con Google*, then *Continuar con Apple* (iPhone), each with a new account and again with the same one | The second time it enters the same account. Closing the sheet says nothing is wrong | T |
| 2.5 | *¿Olvidaste tu contraseña?*, with an email typed | WhatsApp opens to the owner with *Hola, olvidé mi contraseña de Wera Cocina. Mi correo es …* | T |

### Her kitchen

| # | Do | Must be seen | Where |
|---|---|---|---|
| 2.6 | *Registrar mi cocina*: press *Siguiente: tu dirección* with no name, then with a name and no trade | *Escribe el nombre de tu cocina.*, then *Elige qué es tu cocina.* Nine trades, *Paso 1 de 3* | A i T |
| 2.7 | Search for her address with the number and the colonia, and choose it | Suggestions with *Google Maps* under them; the five boxes filled; *Revisa que tu dirección esté bien*; the small map with its pin | A i T (map: i T) |
| 2.8 | Search for something outside Mexico City and the State of Mexico | *No encontramos esa dirección…*, and the five boxes can still be filled by hand | A i T |
| 2.9 | Tap the small map, move the pin, save | *Tu cocina queda donde está el pin*. *Mi cocina* shows it in the same place | i T |
| 2.10 | Step 3: choose the services that are on, and continue | Only services that are on, and no *Próximamente* unless its switch is on. Then *Así te **verán** tus vecinos* until she publishes, and *Ir a Hoy* | A i T |
| 2.11 | *Mi cocina* › *Tu página en Wera*: a cover photo, a color, a sentence, a Google Maps link that is not one, then a real one | The preview changes at once; *Ese enlace no es de Google Maps…*; after saving, a neighbour sees the same page | A i T |
| 2.12 | Change how she is paid, how it is eaten, the *desechable* ($5) and who may reserve | Each one saved, and shown on *Mi cocina*. The next offer carries them. An offer already published keeps its *desechable* | A i T |

### What she publishes

| # | Do | Must be seen | Where |
|---|---|---|---|
| 2.13 | *Publicar una oferta*: a dish with a photo, with its usual price **lower** than the price | *Platillo 1: lo que vale normalmente tiene que ser más que el precio.* The preview shows the photo, the price and the hours. Choosing a photo asks for no permission | A i T |
| 2.14 | Fix it and publish | *Hoy* shows *Quedan N de N* and the note has *Deshacer*. The first time, *¡Ya te ven en Wera!* and the phone's question about notifications | A i T |
| 2.15 | *Tomar foto*, and refuse the camera | *Wera Cocina no tiene permiso para usar la cámara…*, and the dish can still be published | T |
| 2.16 | Publish again with *Deshacer* pressed within 8 seconds | *Listo: ya no está en Wera.*, and no neighbour sees it | A i T |
| 2.17 | A *Bolsa sorpresa*; *Otro platillo*; − and + on *Tus ofertas*; *Repetir*; *Ya se terminó* | The bag is always *para llevar*. − never goes below what is reserved. A repeated offer takes today's hours | A i T |
| 2.18 | *Recordatorio diario*, in *Mi cocina* or when the app asks (from her third offer, once a weekday has two of her offers in the last weeks): choose an hour and wait. The sheet offers only the four half hours around her habit (*Sueles publicar hacia las …*), so the wait is short only when her habit is near the time of the test | *¿Qué ofreces hoy?* arrives at that time, on the days it says. Touching it opens *Publicar una oferta*. Her phone sends it by itself, so it also arrives on a day she has already published | A i T |

### Reservations and the handover

| # | Do | Must be seen | Where |
|---|---|---|---|
| 2.19 | With the app open, let a neighbour reserve | The order appears **within 60 seconds**, or at once with a message. *Vera S.*: her first name and one initial, never her surname. *Nueva en Wera*, *Empácala* or *Sírvela*, and how much to charge and how | A i T |
| 2.20 | *Entregar un apartado*: a code that is not hers | *Ese código no está en tus apartados de hoy. Pídeselo otra vez.* | A i T |
| 2.21 | The right code, then *Ya cobré y lo entregué* (or *Ya la serví*) | **The order and its button are there**; *Entregado* and what she charged. In the database, the moment it was handed over. With a card open, one stamp and only one | A i T |
| 2.22 | Scan the neighbour's ticket | The same order, and *Es de hoy* | T |
| 2.23 | The first time, *Antes de tu primera calificación*, with its two links; then 👍 and a tag; then change it | *Puedes cambiarla hasta mañana a las …*. An order left for 24 hours counts as *No se presentó* | A i T |
| 2.24 | Let a plate's window end without handing it over, then *Sí pasó* | It no longer counts as *No se presentó* | A i T |
| 2.25 | *Hubo un problema*, on an order | WhatsApp opens with the code and the kitchen's name | T |

### The card, her numbers and her stars

| # | Do | Must be seen | Where |
|---|---|---|---|
| 2.26 | Prepare the card: press *Activar* with everything empty | ***Escribe qué les das al completarla.*, next to the button, without scrolling** | A i T |
| 2.27 | Reward, 4 stamps, 1 month, *+ Agregar una condición*, *Activar* | The preview and its conditions repeat what she chose. *Listo, ya está en tu Hoy* | A i T |
| 2.28 | *Sellar*: give a stamp by typing the neighbour's number, then again the same day; then a number that does not exist | *Primer sello…* or *Sello para … · N de N*; *… ya tiene su sello de hoy*; a refusal that gives nothing | A i T (scanning: T) |
| 2.29 | The last stamp | *… completó su tarjeta: ganó …*. The neighbour sees *¡Ganaste …!* | A i T |
| 2.30 | Give the reward; then try to give it again with the same code | *Le diste …*; then *Ese código ya dio un premio…*. **One reward is given once** | A i T |
| 2.31 | *Editar tu tarjeta*: make it easier, then harder, with a neighbour part way through | Easier reaches the cards going; harder is only for new ones. The screen says which before saving. *Cambiaste tu tarjeta: imprímelo otra vez* on the poster when what it says has changed | A i T |
| 2.32 | *Tu cartel*: share it and print it | A PDF with the kitchen's name. Its QR opens her page | A i T (printing and the QR: T) |
| 2.33 | Close the card; open it again | Nobody new starts one. Whoever has one has 30 days. Then *Tu tarjeta está abierta otra vez* | A i T |
| 2.34 | *Tus números*: day, week and month | They agree with the database. Two plates from the same neighbour on one day are one visit. Nothing about returning neighbours below five | A i T |
| 2.35 | *Tus calificaciones*, with 4 ratings, then 5 | The average from the fifth, yesterday's ratings today, never who or the note. *Reportar* opens WhatsApp | A i T (*Reportar*: T) |

### Her helpers and leaving

| # | Do | Must be seen | Where |
|---|---|---|---|
| 2.36 | *Invitar a alguien*; a second account joins by typing the code; try the code again | *Listo: ya ayudas en …*. The second time, *Ese código no sirve…* | A i T (scanning: T) |
| 2.37 | As a helper: hand over, publish, stamp; then open the card and *Tus números* | She can do the first three. She cannot change the card, see the numbers, invite or delete | A i T |
| 2.38 | *Quitar a …*, with her phone open on the kitchen; then *Salir de esta cocina* from another helper | She loses the kitchen at once or on the next read, and keeps her account | A i T |
| 2.39 | *Eliminar esta cocina* while a plate is waiting | *Alguien tiene un apartado por recoger en esta cocina…*, and nothing is deleted | A i T |
| 2.40 | Delete it once there is nothing waiting, typing its name wrong and then right | The button stays off until the name matches. It says how many follow her and how many hold her card. A neighbour no longer sees it, and *Mis cocinas* says *dejó Wera* | A i T |
| 2.41 | *Cerrar sesión* with something still to send, and enter with **another** account | The other account sees nothing of hers, and what was waiting is still sent when the first comes back | A T |
| 2.42 | *Eliminar mi cuenta* on an account that owns a kitchen here **and** a shop in Wera Tienda | Both are listed, each name must be typed, and both are gone. With an account made with Apple, Apple's own sheet opens first | A i T (Apple: T) |

## 3. Wera, the neighbours' app

| # | Do | Must be seen | Where |
|---|---|---|---|
| 3.1 | Create an account, with the same refusals as 2.1; the forgotten password, as 2.5 | As in Wera Cocina | A i T |
| 3.2 | Allow the location | **The question comes after entering, never over the sign-up.** *Según tu ubicación*, and each kitchen's distance | A i T |
| 3.3 | Refuse it, then choose *Aproximada* (or turn off *Ubicación exacta*) | The reason, a postal code box and *Usar mi ubicación*. That button asks again, or opens the phone's settings | A i T |
| 3.4 | A postal code: 4 digits, `00000`, one from Monterrey (`64000`), and the kitchen's | *Escribe los 5 números…*, *No encontramos…*, *Wera aún no llega a esa zona.*, then *Cerca del código postal …* | A i T |
| 3.5 | A kitchen 2.9 km away and another at 3.1 km | The list shows the first only. The map shows both, and touching the second one's pin shows it | A i T |
| 3.6 | *Buscar en esta zona* more than 1 km away, then *Volver a donde estás*; *Ordenar* in its three ways | The list measures from there, then from her again | i T |
| 3.7 | *Google Maps* at the foot of the list; *Ver en Google Maps* and *Cómo llegar* on a kitchen's page | Google Maps opens on the right place | i T |
| 3.8 | Her first reservation | *Antes de tu primer apartado*, with two links. **In *Letra grande* on a small phone, *Acepto y sigo* can be reached.** The second time it is not shown | A i T |
| 3.9 | The hours offered, and the total with *desechable* | Every 15 minutes up to 15 minutes before the end; the total before confirming. The kitchen's ways to pay and no others | A i T |
| 3.10 | Reserve | *¡Listo, ya lo apartaste!*, her code, and the phone's question about notifications. Once allowed, *Te avisamos 15 minutos antes de tu hora.* | A i T |
| 3.11 | Try to reserve more than she may; then at her own kitchen; then below the kitchen's score | A refusal that says why. **It never takes a plate it did not confirm** | A i T |
| 3.12 | With the phone locked, wait for the reminder | It arrives **15 minutes before**: *Tu comida estará lista a las …*, the kitchen and the code. Cancelling or collecting removes it. Touching it opens her ticket | A i T |
| 3.13 | Her ticket: code, QR, hour, how to pay, how to get there; with *Transferencia*, the reference to write | All of it. When paying by transfer, *Wera* and her code as the reference | A i T |
| 3.14 | Cancel more than an hour ahead; then *No voy a poder ir* with less than an hour left | The plate is free again, and the kitchen sees which of the two it was | A i T |
| 3.15 | *Ya lo tengo*, sliding it only half way, then all the way | Half way does nothing. All the way: *Ya lo tienes. ¡Buen provecho!* and the kitchen sees it | A i T |
| 3.16 | Stars, a tag and a note; see what the kitchen sees the next day | *Gracias…*. The kitchen gets stars and tags **and never the note or her name** | A i T |
| 3.17 | *Seguir*, the bell on, *Dejar de seguir*; *Mis cocinas* | It appears with *Publicó hoy*, and the bell stays as she left it | A i T |
| 3.18 | *Mi código* (QR and six digits, changing every minute), and *Escanear* › *Escribir el número* with the kitchen's number | A stamp, once a day. *Ese código ya no sirve* for an old one | A i T (scanning: T) |
| 3.19 | The card: its condition, its conditions and the day it expires | The same as the kitchen wrote, and the day is the last stamp's plus the days she chose | A i T |
| 3.20 | Claim a reward | It asks which, and gives it once: *Cobraste … en …* | A i T |
| 3.21 | *Tú*: her score, *Lo que cada cocina ve de ti*, *Notificaciones* | Every line is true of what the kitchen gets. Offers have no switch while they are off. **Nothing says that this is a trial or early version** (`10.5b-vi-a`) | A i T |
| 3.22 | *Cerrar sesión* with a plate waiting, with signal and without; then open the app with no signal, and enter with another account | **No ticket appears**, and nothing of the first account | A T (with signal: i too) |
| 3.23 | *Eliminar mi cuenta* with stamps and a reward | It says what is lost, by kitchen. It is gone in the three apps. With an account made with Apple, Apple's sheet opens first | A i T (Apple: T) |
| 3.24 | *Reportar esta cocina* at the foot of a kitchen's page (his yes of 2026-12-02) | WhatsApp opens to Wera with *Hola, quiero reportar la cocina «…» en Wera.* and that kitchen's name. Not drawn on Wera Cocina's *Ver como la ven* | A i T |

## 4. The two apps together, with the Wera Tienda app

| # | Do | Must be seen | Where |
|---|---|---|---|
| 4.1 | Run it whole, **with each app on each system**: publish, see it, reserve, remind, hand over, stamp, complete the card, claim the reward. Then swap the phones | Each step on both phones and once in the database: one reservation, one handover, one stamp a day, one reward | A i T |
| 4.2 | Publish one plate, and let two neighbours try to reserve it at the same moment | One gets it. The other gets *Ya no queda de este platillo, o la oferta terminó.* | A i T |
| 4.3 | Open a kitchen's link (`tu-wera.com/cocina/?k=…&n=…`, from her poster's QR) from WhatsApp, with the app and without it | With it, the kitchen opens in the app. Without it, the page | T |
| 4.4 | With each app closed, wait for a message: *Nuevo apartado* on the kitchen's phone, the bell's on the neighbour's. Touch each one | It arrives, and opens what it names. With its switch off, it does not arrive | T |
| 4.5 | The same account in Wera Tienda, Wera Cocina and Wera | It enters all three. Each one shows only its own: the shop never appears in Wera Cocina, nor the kitchen in Wera Tienda | A i T |
| 4.6 | Update version 3 (the one the twelve testers have) to the store version, without deleting it | It opens, and can be used | T |

## 5. What a store's reviewer sees, from outside Mexico

| # | Do | Must be seen | Where |
|---|---|---|---|
| 5.1 | A phone in Cupertino (`37.3349,-122.0090`), a new account in the neighbours' app, location allowed | **Never an empty screen.** The map of Mexico City, *Wera aún no llega a tu zona.*, *Por ahora está en la Ciudad de México y el Estado de México.* and the postal code box | A i |
| 5.2 | Type `94103`, then the demo kitchen's code | *Wera aún no llega a esa zona.*, then that kitchen | A i |
| 5.3 | **On the live database, every day of the review** | The demo kitchen is there, **with an offer that can be reserved**. An offer lasts 12 hours at most, so somebody publishes one every day | T |
| 5.4 | Follow the review notes exactly as they are written (`store/cocina-itacate-app-store.md`, from `10.5b-vi-b`) | Each step gives what the notes say | A i T |

## 6. With no signal

On the emulator, use **airplane mode and also** `adb reverse --remove tcp:54443`. Airplane mode alone does
not cut the local database. On a real phone, airplane mode with Wi-Fi off.

| # | Do | Must be seen | Where |
|---|---|---|---|
| 6.1 | Wera Cocina: with an order already read, cut the signal, **close the app and open it** | *Sin señal. Lo que ves se leyó a las …*, with the order, its code and its offer | A T |
| 6.2 | Hand it over and rate it; **close the app before the signal comes back** | *Guardada en este teléfono…* and *1 entrega y 1 calificación por enviar*. Nothing in the database yet | A T |
| 6.3 | Bring the signal back, at least a minute later | Both are sent by themselves, **each once**. **The handover keeps the moment it happened**, to the second, not the moment it was sent. Still one stamp that day | A T |
| 6.4 | Cut the signal before a new order arrives, then scan its ticket | It is checked on the phone: *Revisado en este teléfono*. *Guardada…*, then sent | T |
| 6.5 | Scan a stamp and a reward with no signal; scan the same one twice | Each is saved once and sent once, and the second says that it was already saved | T |
| 6.6 | The neighbours' app: cut the signal with a plate waiting, close the app and open it | Her ticket, with its code and QR | A T |
| 6.7 | *Ya lo tengo* with no signal, close the app, and bring the signal back | *Guardado en este teléfono…*, then sent once, with its moment | A T |
| 6.8 | Anything else with no signal: publish, reserve, save the page, change the card | It says that there is no connection, and **nothing she typed is lost** | A T |

## 7. *Letra grande*

Android: `adb shell settings put system font_scale 2.0` (and back to what it was). Simulator:
`xcrun simctl ui <udid> content_size accessibility-extra-extra-extra-large` (and back). On a small phone too.

| # | Do | Must be seen | Where |
|---|---|---|---|
| 7.1 | Go through: sign-up; her address; *Publicar*; *Hoy*; *Apartados*; ***Entregar*** with the code and the order; the card and its conditions; *Tus números*; *Mi cocina* | Nothing cut off or on top of something else. **Every button can be reached by scrolling** | A i T |
| 7.2 | The neighbours' app: sign-up; *Cerca* and its postal code; a dish; ***Antes de tu primer apartado***; the reserving sheet; her ticket; the stars; *Mis cocinas*; a kitchen's page with its card; *Tú* | The same | A i T |
| 7.3 | The keyboard up in each form, normal and large | The box being typed in is never behind the keyboard | A i T |

---

## La lista para los probadores

*Para que Bernardo la mande con la versión de la tienda. Va en español y no nombra a nadie. Se manda cuando
la versión ya está en la prueba cerrada, nunca antes.*

> **¡Gracias por probar Wera Cocina y Wera!** Ya pueden usar las dos apps completas. Con 15 minutos nos
> ayudan mucho.
>
> **En las dos apps**
> 1. Actualízalas desde Google Play (no las borres) y ábrelas.
> 2. Crea tu cuenta. Es la misma en las dos.
>
> **En Wera Cocina**
> 3. Registra una cocina **de prueba**. Ponle «Prueba» en el nombre, para que nadie la confunda con una de verdad.
> 4. Publica un platillo con foto, para hoy.
>
> **En Wera**
> 5. Busca con tu ubicación o con un código postal.
> 6. Aparta **solo en una cocina que diga «Prueba»**. Revisa la hora, el precio y tu código.
> 7. Cancela tu apartado si nadie te lo va a entregar.
>
> **Si puedes, con alguien más**
> 8. Una persona publica y la otra aparta. En Wera Cocina, entrega el apartado con el código.
> 9. Pon tu teléfono en modo avión y abre las apps otra vez. ¿Sigue ahí lo que tenías?
> 10. Pon la letra de tu teléfono en lo más grande. ¿Se lee todo? ¿Alcanzas todos los botones?
>
> **Cuéntanos qué pasó**, aunque sea poco: en qué pantalla estabas, qué tocaste y qué esperabas. Una
> captura de pantalla ayuda mucho; antes de mandarla, tapa tu correo si se ve. **Si algo se queda en
> blanco o desaparece, dinos aunque después se arregle solo.**
>
> Por favor, **no salgas de la prueba hasta que te avisemos**: Google cuenta los días seguidos de todos.
