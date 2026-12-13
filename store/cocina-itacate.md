# Wera Cocina and Wera (the neighbours' app, *itacate* in file names) — Google Play's listings, and the App Store privacy answers

⚠️ **Since `10.5b-vi-b` (2026-11-30) section 2's texts, graphics and pictures are the PUBLIC listings'**, for the release builds of `10.5b-vi-d`, and Play still shows the closed tests' until then. Paste them and press *Save* any day; **send them for review only in the same send as those builds** (*Publishing overview*), never before: they describe what version 3, on the closed tests today, does not do, and a second send while the first is in review moves the app to the back of Google's queue. The App Store's texts, the review notes, the demo kitchen and Apple's nomination are in [`cocina-itacate-app-store.md`](cocina-itacate-app-store.md).

Written by plan task `10.2b` (2026-10-27), on the shape of [`google-play.md`](google-play.md), Wera's.
Paste from here, **once per app**: where the two differ, the field gives both. The handbook's
*Before the two new apps' first builds* is the order of work. Section 7, the App Store's privacy
answers for Wera Cocina, was added by `10.4g-ii` (2026-11-03) and waits for Wera Cocina's App Store record — **made at `13.1` (2026-11-22): Apple ID `6837963326`**; the neighbours' app's record, named *Wera*, is `6837963460` (*Wera, para vecinos* once the owner renames it, his ruling of 2026-12-02).

⚠️ **Since `13.1` (2026-11-22) Itacate's app name on Play is *Wera*** — the owner's naming ruling of that day (Itacate becomes Wera); changed in Play Console and sent for review that day. Its descriptions and feature graphic say *Wera* since `13.3` (2026-11-22), and Wera Cocina's description names it so; ✅ **pasted and sent for review on 2026-11-25** (`13.4`'s visit to Play Console, his word), with Wera Cocina's description — Google approved the title on 2026-11-23. Its two screenshots of 2026-10-27 showed the old skeleton's card naming *Itacate*; **`11.11-ii` (2026-11-29) replaced both apps' pictures** with the real screens in the new look (the table under *Graphics*) — Play's closed-test listing keeps the old ones until they are uploaded (`10.5b-vi-b` frames them, `10.5b-vi-d` uploads). The folder, the package and the headings below keep *itacate*.

**One listing serves the closed test and the public release**: Play has one *Main store listing* per app. ⚠️ **Section 4's answers go into Play Console BEFORE a version that needs them reaches anyone.**

⚠️ **The upload in section 6 makes the id permanent**: `mx.wera.cocina` and `mx.wera.vecino`,
the owner's yes of 2026-10-27.

⚠️⚠️ **WHEN A LATER VERSION STARTS COLLECTING ANYTHING ELSE — an account, the location, photos,
notifications — section 4's *Data safety* changes FIRST, with the privacy page, before that
version ships.** An over-the-air update passes no Google review, so nothing else will remind
anyone. Google: *"Your Data safety form responses must remain accurate and complete at all
times"* (Play Console Help, answer 10787469, read 2026-10-31).
⚠️ **Checked for `10.5-v-c-ii` (2026-11-07): Wera Cocina's daily reminder changes no answer here.** Her
own phone schedules it, from her own publications already on the phone, and keeps the hour and the days
on the phone: nothing is collected or shared, no push token is asked for, no server sends it — so
*Data safety* (section 4) and Apple's privacy answers stay as they are; the privacy page says it (its
section 3). What will change them is a notification SENT to a phone — the fonda's per reservation
(`10.5b`): the device's push token, kept and used by us, with Expo named as a processor.

⚠️ A block marked `<!-- max:N -->` has a limit of N characters. After editing one, run
`python3 store/limits.py`.

⚠️ **No word here makes the food sound left over** (the owner's ruling of 2026-11-05), talks down to whoever reads it (2026-11-20), or says *gratis* of Wera Cocina. Google's own rules for the short description, the graphic and the pictures' lines (Play Console Help 9866151, read 2026-11-30): no price or promotion, no ranking, no call to action (*download now*), nothing that dates. And for the whole listing, Google's best practices (13393723, read the same day): *"your images and text should not indicate the price and promotional information"*. So Wera's line here and on its feature graphic is ***Los mejores sabores de cada colonia.*** — the owner's ruling of 2026-12-02 (L7; it was *La comida del día de tu colonia.*), with no price; its full slogan, *Descubre los sabores, a mejor precio.* (L6, ruled the same night), is for the app and tu-wera.com only. ⚠️ Google's examples of words to avoid in the short description, the graphic and the pictures' lines include *"Best"* (9866151, read 2026-12-02: *highly recommended*, not a requirement, and tied there to Google Play performance and ranking) — *mejores* speaks of the food, not of the app's rank, and it is ruled as written. **Since the same ruling no listing text says *No vendemos tus datos.*** (P6) — the privacy forms below keep their answers — and the neighbours' app's store title is ***Wera, para vecinos*** in both stores (N5), changed by the owner by hand in each console; the name under its icon stays *Wera*.

---

## 1. Create app

| Field | Wera Cocina | Itacate |
|---|---|---|
| App name | `Wera Cocina` | `Wera, para vecinos` since the owner's ruling of 2026-12-02 (`Wera` from `13.1`, `Itacate` before) — the listing's title; the name under the icon stays *Wera* |
| **Package name** | **`mx.wera.cocina`** | **`mx.wera.vecino`** |
| Default language | **Spanish (Latin America) – es-419** | same |
| App or game | **App** | same |
| Free or paid | **Free** | same |
| Declarations | tick both | same |

If the form asks for the **package name**, type it exactly as above — lowercase, with the dots. If it does
not, the first upload (section 6) fixes it from the `.aab`, which carries these same two (read with `aapt2`,
2026-10-27). Either way it can never change afterwards.

## 2. Main store listing

### Wera Cocina

**App name**

<!-- max:30 -->
```
Wera Cocina
```

**Short description**

<!-- max:80 -->
```
Para las cocinas: ¡Aparece en el mapa! Tus ofertas y tu tarjeta de lealtad.
```

**Full description**

<!-- max:4000 -->
```
Vende hasta el último plato, y que tus clientes regresen.

Wera Cocina es la app de Wera para fondas y cocinas. Publicas lo que ofreces hoy, los vecinos lo apartan en Wera, para vecinos, y pasan por ello a tu mostrador.

TU OFERTA DEL DÍA
Un platillo o una bolsa sorpresa: tú pones el precio, cuántos hay y entre qué horas pueden pasar. Con Repetir vuelves a publicar lo de otro día.

TUS APARTADOS
Ves a qué hora pasa cada quien, si es para llevar o para comer ahí, y cómo te paga. Entregas con un código de tres números o escaneando su QR.

TAMBIÉN SIN SEÑAL
Los apartados que tu teléfono ya leyó siguen ahí. Lo que entregas sin señal se guarda en tu teléfono y se envía cuando vuelve.

TE PAGAN A TI
En tu mostrador: en efectivo, o con tarjeta o transferencia si las aceptas. Wera Cocina no toca ese dinero.

TARJETA DE LEALTAD
Tú eliges el premio y cuántos sellos. Se sella con un código QR, y puedes imprimir un cartel para tu mostrador.

TUS NÚMEROS
Cuántos platos entregas por Wera, cuántas visitas tienes y cuántos vecinos ya habían venido antes.

TU PÁGINA
Tu color, tus fotos, tu frase y cómo llegar, para los vecinos que usan Wera.

TU EQUIPO
Invita con un código a quien te ayuda a entregar.

Usa la misma cuenta que Wera Tienda y Wera. La puedes eliminar desde la app.

Ayuda: ayuda@tu-wera.com

Aviso de privacidad: https://tu-wera.com/privacidad/cocina-e-itacate/
Términos de uso: https://tu-wera.com/terminos/cocina-e-itacate/
```

### Itacate

**App name** — ⚠️ ***Wera, para vecinos*** since the owner's ruling of 2026-12-02 (it was *Wera*); he changes it by hand in Play Console. The name under the icon stays *Wera*

<!-- max:30 -->
```
Wera, para vecinos
```

**Short description**

<!-- max:80 -->
```
Comida del día en las cocinas de tu colonia, para apartar y recoger
```

**Full description**

<!-- max:4000 -->
```
Los mejores sabores de cada colonia.

En Wera ves lo que las cocinas cercanas ofrecen hoy, apartas tu platillo y pasas por él a la hora que elijas.

CERCA DE TI
Un mapa y una lista, con cada platillo, su precio y lo que vale normalmente. Usa tu ubicación o escribe un código postal.

APARTA SIN PAGAR POR ADELANTADO
Eliges tu hora y, según la cocina, si es para llevar o para comer ahí y cómo pagas. Puedes cancelar hasta una hora antes.

RECOGE CON TU CÓDIGO
Dices tu código o lo enseñas, y le pagas directo a la cocina. El apartado que tu teléfono ya leyó se ve también sin señal. Te recuerda tu hora 15 minutos antes, si tu teléfono permite notificaciones.

JUNTA SELLOS
En las cocinas con tarjeta de lealtad, juntas sellos cuando vas. Al completarla, la cocina te da su premio.

TUS COCINAS
Sigue las que te gustan y mira cuál publicó hoy. Después de recoger, puedes calificar a la cocina.

Sin esperar al repartidor: pasas por tu comida a la hora que tú eliges, con las cocinas que usan Wera Cocina.

Usa la misma cuenta que Wera Tienda y Wera Cocina. La puedes eliminar desde la app.

Ayuda: ayuda@tu-wera.com

Aviso de privacidad: https://tu-wera.com/privacidad/cocina-e-itacate/
Términos de uso: https://tu-wera.com/terminos/cocina-e-itacate/
```

**Graphics** — the files are in [`cocina-itacate/`](cocina-itacate/):

| The store asks for | Wera Cocina | Itacate |
|---|---|---|
| App icon, 512 × 512 PNG (Play) | `cocina-icono-512.png` | `itacate-icono-512.png` |
| Feature graphic, 1024 × 500 (Play) | `cocina-grafico-1024x500.png` | `itacate-grafico-1024x500.png` |
| Phone screenshots, Play (2 to 8), 1080 × 1920 — **upload these, the framed ones** | `marcos/play/cocina-captura-1-hoy.jpg` … `-7-pagina.jpg` (seven) | `marcos/play/itacate-captura-1-cerca.jpg` … `-6-mis-cocinas.jpg` (six) |
| App Store, iPhone 6.9″ (1320 × 2868), 6.5″ (1284 × 2778) and 6.3″ (1206 × 2622) — **the framed ones** | the same seven in `marcos/iphone-6.9/`, `-6.5/`, `-6.3/` | the same six there |
| The captures the frames are drawn from — never uploaded | `cocina-captura-*.jpg` here, and `app-store/iphone-*/` | `itacate-captura-*.jpg`, and the same folders |

**The frames (`10.5b-vi-b`, 2026-11-30)** are drawn by `python3 store/marcos.py` from [`marcos.json`](marcos.json): each picture is a ticket, its stub in the app's colour with one short line and its perforation's notches at the picture's edges, over the app's real screen with the status bar cut off. No phone is drawn (Google advises against device imagery). The stub is 17.2 % of the height: Google's limit for a line is 20 %. The script refuses a line that does not fit, a capture of the wrong size, and a picture with alpha or over 8 MB. `5R-q` adds Wera Tienda's block and runs the same script. **The feature graphics** are `render.sh graficos`'s: a ticket with the app's line, its name and the card's cow stamp, kept inside Play's safe area (15 % off each edge, from Google's diagram). Neither says *Versión de prueba* or a price any more.

**Play's question on AI in the listing's images: answer it from what is true, read in the form itself.** Google's pages read on 2026-11-30 do not give its wording; a third party's article says it became mandatory on 2026-08-02 and adds a label to the listing (Phiture, *EU AI Act ASO strategy* — not confirmed by Google). How these were made: the screenshots are real captures, framed by a script; the icon, the feature graphics and their drawings are vector code **written with an AI assistant**, with no image generator and no photograph. If the form asks whether images were created or edited **with AI**, the true answer is **yes** for the icon and the graphics, and for the frames around the screenshots. If it asks only about an image **generator**, it is **no**.

**Alt text** (Play asks for at most 140 characters): the line on each picture, as `marcos.json` has it, without the asterisks.

Wera's cow on each app's own ground (green, blue) — **Wera Cocina's ruled by the owner on 2026-11-02**, as its app icon; Itacate's still provisional.
**The pictures (`11.11-ii`, 2026-11-29)** are each app's real screens in Step 11's look, from the local stack's invented
kitchens (`11.5-ii`'s fixtures: *Fonda Doña Mari*, *Tacos El Güero*, *Panadería La Espiga* in Santa María la Ribera, and
invented neighbours) — no real fonda's or neighbour's data. **Wera Cocina**, as Doña Mari: *Hoy*, her offer repeated on
*Tu oferta de hoy*, *Apartados*, a code found on *Entregar*, her *Tarjeta de lealtad*, *Tus números*, and her page as the
neighbours see it. **Wera (the neighbours' app)**, as a neighbour holding a plate: *Cerca de ti*, a kitchen's page, the
sheet that reserves a dish, her code, her card on the kitchen's page, and *Mis cocinas*. Only what is switched on in the
hosted database shows (the card and her numbers; no promotion, no *Próximamente*). Play's are the Android emulator at
`wm size 1080x1920` (9:16, the size Google asks for to recommend an app; its limit is a long side 2.3 times the short, read 2026-11-30 — this said twice), each app's debug build of the commit on Metro, the
list pulled over the map on *Cerca* (a local Android build cannot draw Google's map — its key is held to the stores'
signatures); the App Store's are the iPhone Simulator, each app's Release build with the iPhone map key, which draws the
map. The 6.5″ set is the 6.9″ one scaled to 1284 wide and cut 6 px top and bottom, as Wera's. Leave the tablet and
Chromebook fields empty. **The video** (a YouTube link, the owner's upload): none at the launch — `10.5b-vi-b`'s
recommendation of 2026-12-03, his to rule (the plan's decisions block). Play's video is a listing change, so it can be
added any day after, with no release; leave the field empty.

## 3. Store settings — the app's category, and *Store listing contact details*

| Field | Wera Cocina | Itacate |
|---|---|---|
| App category | **Business** | **Food & Drink** |
| Email address | `ayuda@tu-wera.com` | same |
| Website | `https://tu-wera.com/` | same |
| Phone number | leave empty | same |
| External marketing | off | same |

## 4. App content

Where the two apps answer alike, once; where they differ, each app's own.

⚠️ **Where Play Console keeps it (read 2026-12-09):** *App content* is under ***Monitor and improve*** (the pulse icon in the rail), not *Policy and programs*; the shield in the rail is *Protected with Play*. *App access* is now called ***Sign in details***. Answered forms sit under the *Actioned* tab.

⚠️⚠️ **Rewritten by `10.5b-vi-a` (2026-11-30) for the release builds of both apps** (`10.5b-vi-d`): reservations,
scores, ratings, the loyalty card, her numbers, helpers, following and notifications. **Paste both apps' forms in one
sitting** (the owner's ruling of 2026-11-09), **before either store version reaches a tester** — and after the new
aviso is live, because the forms repeat it. Google's and Apple's definitions were read on their own pages on 2026-11-30
(Play Console Help, answer 10787469; Apple, *App privacy details*).
⚠️ **No promotion is declared, because none is sent**: both apps carry the question for it, dark. **Before one is ever
switched on**, both stores' forms gain *Advertising or marketing* (Apple: *Developer's Advertising or Marketing*) on
*User IDs*, *Device or other IDs*, *Purchase history* and what is counted about each message — with the aviso, first.

### Privacy policy

The same page for both:

```
https://tu-wera.com/privacidad/cocina-e-itacate/
```

### App access — *Sign-in details*

**Wera (the neighbours' app)** — everything is behind its sign-in: **All or some functionality is restricted** → *Add instructions*. Rewritten by `10.5b-vi-b` (2026-11-30) for the release builds; paste it with them.

| Field | Answer |
|---|---|
| Instruction name | `Cuenta de demostración` |
| Username | the Wera demo account's email — **an account that owns nothing**, made 2026-12-03 (`docs/runbooks/cocina-demo.mjs crear`): the keychain item *Wera revisión — Wera, para vecinos* on the owner's Mac. Not Wera Tienda's or Wera Cocina's demo account: in Wera, *Eliminar mi cuenta* would delete the shop or the kitchen it owns |
| Password | its password, in the same keychain item. **Never write it in this repository** |
| No other information is required | tick it |

`04510` is the demo kitchen's postal code: [`cocina-itacate-app-store.md`](cocina-itacate-app-store.md), section 5, has the kitchen and how its offer is published at every hour of the review.

⚠️ **Since 2026-12-07 (pull request 733, over the air to 1.0.0 and built into 1.0.1) the first screen is Wera Cocina's opening — *Crear cuenta* and *Ya tengo cuenta*.** Until then this text said *«¿Ya tienes cuenta? Entrar»*, a line the opening removed.

<!-- max:500 -->
```
On the first screen tap "Ya tengo cuenta" and sign in. No second factor. Wera covers Mexico City and the State of Mexico only: from elsewhere, "Cerca" shows a postal code box. Type 04510 (codes from other countries do not work) and our demo kitchen, "Cocina Demo", appears, with a dish to reserve at any hour. No payments are made in the app. The app is in Spanish.
```

⚠️ **Keep the demo account.** Deleting it, or changing the password without changing it here,
breaks Google's way in.

**Wera Cocina** (since `10.4b-iii`): **All or some functionality is restricted** → *Add
instructions*, as Wera's is (`google-play.md`, *App access*). Google: *"you must provide the
necessary information for our team to log in and access all app functionality"* — *"an active
demo account … for a pre-configured account"* — and the details must be *"accessible at all
times, reusable"* and *"provided in English"* (answer 15748846, read 2026-10-31).

| Field | Answer |
|---|---|
| Instruction name | `Cuenta de demostración` |
| Username | the Wera Cocina demo account's email — made 2026-12-03 with its demo kitchen, *Cocina Demo* (`docs/runbooks/cocina-demo.mjs crear`): the keychain item *Wera revisión — Wera Cocina* on the owner's Mac. Not Wera Tienda's demo account, which owns a shop, nor the neighbours' |
| Password | its password, in the same keychain item — and the repository secret `COCINA_DEMO_PASSWORD`, which publishes the kitchen's daily offer: change the three together. **Never write it in this repository** |
| No other information is required | tick it |

<!-- max:500 -->
```
On the first screen tap "Ya tengo cuenta" and sign in. No second factor. The account owns a demo kitchen, so the app opens on it: "Publicar una oferta" publishes dishes, "Apartados" shows reservations, and "Mi cocina" holds its page and settings. Neighbours see what it publishes in our other app, Wera. No payments are made in the app. The app is in Spanish.
```

⚠️ **Keep the demo account and its kitchen.** Deleting either, or changing the password without
changing it in Play Console, App Store Connect and the repository's secret
(`bash docs/runbooks/set-cocina-demo-secrets.sh`), breaks the reviewers' way in and the daily offer.

### Ads

**No, my app does not contain ads.** Both.

### Content rating

The same answers for both:

| Question | Answer |
|---|---|
| Email | `ayuda@tu-wera.com` |
| Category | **All other app types** |
| Violence, blood, fear; sexuality, nudity; offensive language; gambling; drugs; tobacco | **No** to all |
| Alcohol | ⚠️ **Yes, references, in both** — since his ruling of 2026-12-12 (`10.9o`; until then *No*): a kitchen with its licence may offer a drink, or give one as its card's reward, to people of 18 or more (the terms, section 5). The apps sell none: it is paid for and handed over at the kitchen's counter. **Answer the questionnaire again before any kitchen publishes alcohol**, by the form's own wording; the rating may go up, and both apps are already for 18 and over |
| Users interact or exchange content with other users | **Yes, both**: what a kitchen publishes, her page and her photos reach the neighbours who sign in; a neighbour reserves at a kitchen; each rates the other (a kitchen with 👍 or 👎 and labels from a fixed list, a neighbour with stars and labels from a fixed list). Neither app has messages or public comments: a neighbour's note goes to Wera alone |
| Shares the user's location with others | ⚠️ **Wera Cocina: Yes, since `10.5-iv-a-i`** (was *No*) — her kitchen's address and its point (hers, or where Google places her address) reach the neighbours, and a kitchen may be her home. **Itacate: No** — her location never leaves her phone |
| Lets users buy digital goods | **No** |
| Is a web browser or a search engine | **No** |

### Target audience and content

| Question | Answer |
|---|---|
| Target age | **18 and over**, and no other group |
| Could it appeal to children | **No** |

### Data safety — Wera Cocina

For the release build. What each answer stands on is the aviso (`site/privacidad/cocina-e-itacate/`, sections 3 to 7)
and `site/README.md`'s table.

**Data collection and security**

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** |
| Which methods of account creation does your app support? | **Username and password**, and **OAuth** (Google — the Android app has no Apple button) |
| Delete account URL | `https://tu-wera.com/eliminar-cuenta/cocina/` — it names Wera Cocina, as Google requires (*"reference the app or developer name … as it appears on your store listing"*, answer 13327111, read 2026-10-31) |
| Can users ask for some data to be deleted without deleting the account? | **Yes** — her kitchen alone (*Eliminar esta cocina*, or by email): `https://tu-wera.com/eliminar-cuenta/cocina/#solo-la-cocina` |
| *Can users login to your app with accounts created outside of the app?* | **Yes** — one login serves the three apps (ADR-035 §2.7) |

**Data types** — tick exactly these thirteen (*Purchase history* and *Other actions* are new in the release build):

| Section | Data type | What it is in Wera Cocina |
|---|---|---|
| Personal info | **Name** | The name and surname typed at sign-up, or Google's; her name, and each helper's, at their kitchen |
| Personal info | **Email address** | The account's email |
| Personal info | **User IDs** | The account id, and Google's account id for a sign-in with Google; who published, handed over, rated, stamped or rewarded |
| Personal info | **Address** | Her kitchen's address — a home when the kitchen is in one — and what she types to find it, which goes to Google's address search |
| Location | **Precise location** | The point where Google places her kitchen's address (kept up to 30 days) or, if she sets one, her own pin. ⚠️ Not the phone's location — the app asks for none — but Google's definition is the *"user or device physical location within an area less than 3 square kilometers"*, and her kitchen may be her home |
| Financial info | **Purchase history** | The reservations at her kitchen: what, how many, the price and the container's, how it will be paid, its hour and how it ended. No payment passes through the app. ⚠️ Declared as Wera Tienda declares a shop's records (the owner's ruling of 2026-10-10): *"Information about purchases or transactions a user has made"* |
| App activity | **Other user-generated content** | What she publishes — each dish or bag, its description, tags, price, count and window —, her promotions, her card's terms, her kitchen's name, directions and page, how she works (what she accepts, who may reserve), and what she writes about her menu |
| App activity | **Other actions** | Her kitchen's handovers, its 👍 or 👎 about who reserved, the stamps and rewards it gives, what she chooses to use, and the notifications she turns off; a code that matches nothing, counted to stop guessing |
| Photos and videos | **Photos** | Her page's cover and logo, each dish's photo and each promotion's — taken with the camera, or ONE photo she picks in the phone's own picker — cut, made smaller and stripped of where and when it was taken before it is uploaded. Scanning a code reads it on the phone: no photo |
| Device or other IDs | **Device or other IDs** | Expo's push token, while she allows notifications; each phone's *Sellar* key; the random install id sent with each update check; the Maps SDK's own pseudonymous id; Firebase's installation id and token (Android) |
| App activity | **App interactions** | The map's panning and zooming, which Google's Maps SDK reports; and one more on a daily total, with nobody attached, when a notification is tapped |
| App info and performance | **Crash logs** | The Maps SDK's stack traces when it crashes |
| App info and performance | **Diagnostics** | The Maps SDK's crash metrics and request metadata (phone model, Android version) |

**For every one of the thirteen:**

| Question | Answer |
|---|---|
| Is this data collected, shared, or both? | **Collected.** Supabase, Expo and Google (the map, the address search, Firebase) are the app's service providers. What neighbours see of a kitchen is what she publishes for them to see: Google's exception for a transfer *"based on a specific user-initiated action, where the user reasonably expects the data to be shared"*. ⚠️ The aviso calls what Google's map and search receive a *transferencia*: Mexican law asks a different question |
| Is this data processed ephemerally? | **No** |
| Is this data required, or can users choose? | **Required** for twelve: a kitchen cannot be registered without its address or its point, reservations are what the app is for, and the rest comes with the account, the map and her work. ***Photos*: Users can choose** — none is asked for to register or to publish |

**Why it is collected:**

| Data type | Purposes |
|---|---|
| Name | App functionality · Account management |
| Email address | App functionality · Account management · Developer communications |
| User IDs | App functionality · Account management |
| Address | App functionality |
| Precise location | App functionality |
| Purchase history | App functionality · Analytics |
| Other user-generated content | App functionality |
| Other actions | App functionality · Analytics · Fraud prevention, security, and compliance |
| Photos | App functionality |
| Device or other IDs | App functionality · Analytics |
| App interactions | Analytics |
| Crash logs | Analytics |
| Diagnostics | Analytics |

*Developer communications* on the email: the aviso promises an email before a change to which data is used, or for
what (its section 11). *Analytics* on *Purchase history* and *Other actions*: her numbers, and the weekly counts per
kitchen with no person's name (`servicio.apartados_por_semana()`, the aviso's section 5). *Fraud prevention* on *Other
actions*: the codes that match nothing.

**Not ticked, and why:** *Phone number* — no account or kitchen carries one. *Other financial info* — nothing is paid in
the app and no card or bank detail is asked; how she is paid is a yes or a no. *In-app search history* — what she
searches is her own address, declared as *Address*. *Approximate location*, *Videos*, *Contacts*, *Messages*, *Files*,
*Health*, *Web browsing* — none read. ⚠️ `10.5d-i`'s location module asks nothing and sends nothing, so it adds no
answer here until `10.5d-iii`.

### Data safety — Itacate

The neighbours' app, named *Wera* on Play (*Wera, para vecinos* once the owner renames it, his ruling of 2026-12-02). For the release build. What each answer stands on is the aviso's section 10
and `site/README.md`'s table.

**Data collection and security**

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** |
| Which methods of account creation does your app support? | **Username and password**, and **OAuth** (Google — the Android app has no Apple button) |
| Delete account URL | `https://tu-wera.com/eliminar-cuenta/itacate/` — it names *Wera, para vecinos*, as Google requires |
| Can users ask for some data to be deleted without deleting the account? | **Yes** — by email, as the same page says (*Para borrar otros datos sin eliminar tu cuenta…*); give the same link. ⚠️ **Until 2026-11-30 this row said No**, while the page already offered it |
| *Can users login to your app with accounts created outside of the app?* | **Yes** — one login serves the three apps (ADR-035 §2.7) |

**Data types** — tick exactly these eleven (*Purchase history*, *Other user-generated content* and *Other actions* are
new in the release build):

| Section | Data type | What it is in the neighbours' app |
|---|---|---|
| Personal info | **Name** | The name and surname typed at sign-up, or Google's. The kitchen where she reserves, or that gives her a stamp or a reward, sees it cut short (*Ana R.*) |
| Personal info | **Email address** | The account's email |
| Personal info | **User IDs** | The account id, and Google's account id for a sign-in with Google |
| Location | **Approximate location** | The postal code she types when she searches from one: her phone sends it to Google's Geocoding and forgets it when the app closes; Wera never receives it. ⚠️ **Her location itself is not declared**: it is used on her phone alone and never sent (*"only processed locally on the user's device"*) — until `10.5d-iii`, whose forms change first |
| Financial info | **Purchase history** | Her reservations: at which kitchen, what, the price and the container's, how she will pay, her hour and how each ended. No payment passes through the app. ⚠️ Declared as Wera Tienda declares a shop's records (the owner's ruling of 2026-10-10): *"Information about purchases or transactions a user has made"* |
| App activity | **Other user-generated content** | Her stars and labels about a kitchen, and the note she may write, which only Wera reads |
| App activity | **Other actions** | Her yes before her first reservation; the 👍 or 👎 kitchens give her, and the score worked out from them; her stamps and rewards; the kitchens she follows and the bells she turns on; the notifications she turns off; a code that matches nothing, counted to stop guessing |
| Device or other IDs | **Device or other IDs** | Expo's push token, while she allows notifications; each phone's *Mi código* key; the random install id sent with each update check; the Maps SDK's own pseudonymous id; Firebase's installation id and token (Android) |
| App activity | **App interactions** | The map's panning and zooming, which Google's Maps SDK reports; and one more on a daily total, with nobody attached, when a notification is tapped |
| App info and performance | **Crash logs** | The Maps SDK's stack traces when it crashes |
| App info and performance | **Diagnostics** | The Maps SDK's crash metrics and request metadata (phone model, Android version) |

**For every one of the eleven:**

| Question | Answer |
|---|---|
| Is this data collected, shared, or both? | **Collected.** Supabase, Expo and Google are the app's service providers. What a kitchen sees of her falls under Google's exceptions: her name, her reservation and her stamps reach it *"based on a specific user-initiated action, where the user reasonably expects the data to be shared"* (she reserves there, or asks for her stamp or reward), and her score only after *"a prominent in-app disclosure and consent"* (*Antes de tu primer apartado*, her yes kept with its moment — `0080`). ⚠️ The aviso calls both *transferencias*: Mexican law asks a different question |
| Is this data processed ephemerally? | **No** — but **Yes for *Approximate location***: her phone sends the postal code for the one answer and keeps it in memory while the app is open; nothing on Wera's side stores it |
| Is this data required, or can users choose? | **Required** for nine — the account is the way in, and reserving is what the app is for. **Users can choose** for *Approximate location* (typed only if she wants to search from a postal code) and *Other user-generated content* (rating is never asked for to use the app) |

**Why it is collected:**

| Data type | Purposes |
|---|---|
| Name | App functionality · Account management |
| Email address | App functionality · Account management · Developer communications |
| User IDs | App functionality · Account management |
| Approximate location | App functionality |
| Purchase history | App functionality · Analytics |
| Other user-generated content | App functionality · Analytics |
| Other actions | App functionality · Analytics · Fraud prevention, security, and compliance |
| Device or other IDs | App functionality · Analytics |
| App interactions | Analytics |
| Crash logs | Analytics |
| Diagnostics | Analytics |

The notes under Wera Cocina's table hold here. *Analytics* on her stars: the same weekly counts, with no person's name.
Google's page for the Maps SDK for Android (*Prepare for Google Play's data disclosure requirements*, read 2026-11-08)
lists request metadata, crash data, the IP address, its pseudonymous id and map interaction events, and **no location**:
the app draws her dot itself and never turns on Google's *My Location* layer (`itacate/test/mapa.test.ts`). *Collected*
rather than *shared* treats Google and Expo as service providers, as Wera Tienda's answers do.

**Not ticked, and why:** *Precise location* — her location never leaves her phone. *Photos* — the kitchens' photos are
theirs, and the camera only scans a code, read on the phone. *Phone number*, *Address*, *Other financial info*,
*Contacts*, *Messages*, *Files*, *Health*, *Web browsing* — none read.

### Precise location — Play's declaration (new, December 2026)

Play Console asked it while the release builds' forms were pasted (2026-12-07). Google's page (Play Console Help, answer
17033915, *Minimum Scope: Foreground Location Access and the Location Button*, read 2026-12-07): the declaration opens in
December 2026 for every app that declares `ACCESS_FINE_LOCATION`; **compliance is mandatory from 2027-01-27**, with 60-day
self-extensions in Play Console. **Left unanswered at the launch, by his word** (*«Hay que intentar dodgear esto»*): it
was not among the changes *Publishing overview* listed for review. Nothing untrue goes on it. The dates block's
2027-01-27 row holds the rest.

**The neighbours' app** — tick ***Search nearby*** alone; *Precise location reason*:

```
Wera shows the food kitchens near the user, nearest first, with the distance to each, on a map with her dot. Kitchens are a few streets apart, within walking distance (the list reaches 3 km), so approximate location (about 3 km²) would put them all at the same distance and in the wrong order. While the app is open, her dot and the distances update as she walks. Her location is used on the phone only: it is never sent to Wera's servers, and no background location is declared.
```

**Wera Cocina** — its bundle declares the permission (`10.5d-i`, kept for `10.5d-iii`'s reading at the counter) and
nothing asks for it. **Its first Android build after the launch drops it** (`blockedPermissions`), or `10.5d-iii` moves to
the location button. ⚠️ Not done for the launch: any config change moves both runtimes, and Wera Cocina's iPhone 1.0
would get no update until a new build. If Play requires the form before then: ***Other***, the feature
`None in this version. Planned: placing the cook's kitchen at its exact door on the neighbours' map, from one reading at her counter while the app is open.`, and:

```
This version of Wera Cocina never requests location: no screen asks for it and no code reads it. The permission is declared for a planned feature: one reading at the cook's counter, with the app open, to place her kitchen at its exact door on the neighbours' map. It must be accurate to 50 m; approximate location (about 3 km²) cannot tell her door from the next street. No background location is declared. Until that feature ships, the permission is unused.
```

### Government apps · Financial features · Health · Advertising ID

**No** · **No financial features** · **No health features** · **No advertising ID** — neither APK
declares `AD_ID` (read with `aapt2`, 2026-10-27). The same for both.

## 5. Closed testing — the track

| Field | Answer |
|---|---|
| Track | the default closed track |
| Countries / regions | **Mexico** only |
| Testers | the same email list as Wera's (`Wera – prueba cerrada`) if Play offers it; otherwise the same twelve Gmail addresses. **Not in this repository** |
| Feedback URL or email | `ayuda@tu-wera.com` |

## 6. Closed testing — the releases

### The first — both apps, version 3 (`10.2b`, sent 2026-10-28)

Upload the app's `.aab` — `~/RetailerToolDev/wera-builds/cocina-1.0.0-3-produccion.aab` for Wera Cocina,
`itacate-1.0.0-3-produccion.aab` for Itacate. Accept Play App Signing when it offers. Then *Next →
Save → Send for review*.

| Field | Answer |
|---|---|
| Release name | leave what Play fills in from the upload — **`3 (1.0.0)`**, the build's version code and version. Only you see it |

**Release notes** (es-419):

<!-- max:500 -->
```
Primera versión de prueba: por ahora, un mapa.
```

**After the first upload:** *Test and release → App integrity → App signing* shows the app
signing key's **SHA-1**. Give it to the session: it goes, with the upload key's, into the map
key's *Application restrictions* in Google Cloud, so the key works only for these two apps.

### Wera Cocina's second — version 5 (`10.4g-ii`, built 2026-11-03)

Everything since the first: the account, her kitchen with its address, publishing, and Google's map
and address search on both phones. ⚠️ **Version 4 (`10.4d-ii`) was never sent and never will be** —
it searched with the phone's own geocoder, which Google's replaced. Play only needs each upload's
version code to be higher than the last one it received (3), so the unused 4 changes nothing.
**Before it, the handbook's *Before Wera Cocina reaches your testers***:
this file's section 4 goes into Play Console first, because this version brings the account.

Play Console → **Wera Cocina** → *Closed testing* → its track → **Create new release** → upload
`~/RetailerToolDev/wera-builds/cocina-1.0.0-5-produccion-google.aab` → *Next* → *Save* →
*Publishing overview* → send the changes for review.

| Field | Answer |
|---|---|
| Release name | leave what Play fills in from the upload — **`5 (1.0.0)`** |

**Release notes** (es-419):

<!-- max:500 -->
```
Ya puedes crear tu cuenta, registrar tu cocina con su dirección y publicar tus ofertas del día: platillos o bolsas sorpresa, con el horario en que pueden pasar por ellos. El mapa y la búsqueda de direcciones ahora son de Google. Los vecinos todavía no ven lo que publicas.
```

**The map key needs nothing new.** Play re-signs version 5 with the same app signing key as
version 3, already on the key's list (`10.2b`); and the search's requests name the upload key's
fingerprint (`cocina/src/lib/google.ts`, `FIRMA_ANDROID`), the other one on it — the key `10.4g-ii`
read off this bundle's signature.

### The release builds — both apps (`10.5b-vi-d`)

The closed track's release is the one promoted to production, so its notes must be true in both. Google: *"Do not use release notes for promotional purposes or to solicit user actions"* (answer 9859348, read 2026-11-30).

**Wera Cocina — Release notes** (es-419):

<!-- max:500 -->
```
En esta versión:
• Tu oferta del día, con Repetir, y los apartados de tus vecinos.
• Entregas con un código o un QR. Lo que entregas sin señal se envía cuando vuelve.
• Tu tarjeta de lealtad, con cartel para imprimir, y tus números.
• Tu página, con tus fotos y tu color.
• Invitas con un código a quien te ayuda.
```

**Wera — Release notes** (es-419):

<!-- max:500 -->
```
En esta versión:
• Las cocinas cercanas en un mapa y en una lista, con su oferta de hoy.
• Apartas a la hora que elijas, recoges con tu código y pagas en la cocina.
• Sellos en las cocinas que tienen tarjeta de lealtad.
• Las cocinas que sigues, y cuál publicó hoy.
```

## 7. The App Store — Wera Cocina's privacy answers

**Nothing here has been entered anywhere.** For its record (`6837963326`, made at `13.1`) and the release build
(`10.5b-vi-d`); rewritten by `10.5b-vi-a` on 2026-11-30, with section 4. Apple's definitions are its *App privacy
details* page, read that day. Privacy Policy URL: `https://tu-wera.com/privacidad/cocina-e-itacate/`.

*Do you or your third-party partners collect data from this app?* **Yes.**

| Data type | Purposes | Linked to the user | Tracking | What it is in Wera Cocina |
|---|---|---|---|---|
| Contact Info → **Name** | App Functionality | Yes | No | The name at sign-up, or Apple's or Google's; her name and each helper's at their kitchen |
| Contact Info → **Email Address** | App Functionality | Yes | No | The account's email — Apple's relay address included |
| Contact Info → **Physical Address** | App Functionality | Yes | No | Her kitchen's address — a home when the kitchen is in one — and what she types to find it, which goes to Google |
| Location → **Precise Location** | App Functionality | Yes | No | The point where Google places her kitchen's address (up to 30 days) or her own pin, and the point under the pin sent to Google while she sets it. Never the phone's location |
| Purchases → **Purchase History** | App Functionality · Analytics | Yes | No | The reservations at her kitchen, with their prices; no payment passes through the app. Declared as Wera Tienda declares a shop's records |
| User Content → **Photos or Videos** | App Functionality | Yes | No | Her page's cover and logo, each dish's photo and each promotion's |
| User Content → **Other User Content** | App Functionality | Yes | No | What she publishes, her promotions and her card's terms; her kitchen's name, directions and page; how she works; what she writes about her menu |
| Identifiers → **User ID** | App Functionality · Analytics | Yes | No | The account's id, and Apple's or Google's for their sign-in; and the user id Google's map declares, for its analytics |
| Identifiers → **Device ID** | App Functionality · Analytics | Yes | No | Expo's push token, while she allows notifications, and each phone's *Sellar* key, kept with her account; the random id sent with each update check; and the Maps SDK's own |
| Usage Data → **Product Interaction** | Analytics | No | No | Google's map: how it is used; and one more on a daily total, with nobody attached, when a notification is tapped |
| Usage Data → **Other Usage Data** | App Functionality · Analytics | Yes | No | Her kitchen's handovers, its 👍 or 👎, stamps and rewards, with who did each; what she chooses to use; the notifications she turns off; a code that matches nothing |
| Diagnostics → **Crash Data** | Analytics | No | No | Google's map: its crash reports |
| Diagnostics → **Performance Data** | Analytics | No | No | Google's map |
| Other Data → **Other Data Types** | Analytics | Yes | No | Google's map — its manifest names nothing more |

**What the Google rows stand on:** the two privacy manifests of the Maps SDK for iOS, `GoogleMapsPrivacy.bundle` and
`GoogleMapsResources.bundle/GoogleMaps.bundle`, read inside Wera Cocina's build 4 (2026-11-03) and the neighbours' app's
first iPhone build (2026-11-09). Between them: crash data, performance data and product interaction, not linked; a user
id and "other data", linked; a device id — linked in one and not in the other, so declared linked; neither declares
tracking. ⚠️ **Read them again inside each release build** (`10.5b-vi-d`): a newer SDK can declare more. The other
manifests in those builds declared no data.

⚠️ **Apple's form asks nothing about *optional*.** Her kitchen's point is declared because it has six decimals — Apple
counts three or more as precise — and her kitchen may be her home.

**Not declared, and why:** *Search History* — what she searches is her own address, declared as *Physical Address*.
*Customer Support* — help opens WhatsApp or her mail, outside the app. *Coarse Location* — the app reads no location.
*Phone Number* — no account or kitchen carries one. *Financial Info* — nothing is paid in the app. *Contacts*,
*Health*, *Browsing History*, *Sensitive Info*, *Other Diagnostic Data* — none.

**For the App Review notes, when `10.5b` writes them** (English, first line): *"No widgets and no widget
extension: WidgetKit is linked only by Expo's UI library (pulled in by expo-router), unused."* — build 4's
binary links `WidgetKit.framework` and has no `PlugIns/` folder, as Wera's did when Apple's first review
of Wera stopped on *"Does the app include widgets?"* (2.1, 2026-10-31).

## 8. The App Store — the neighbours' app's privacy answers

**Nothing here has been entered anywhere.** For its record, named *Wera* (`6837963460`, made at `13.1`; *Wera, para vecinos* once the owner renames it), and the release
build (`10.5b-vi-d`); written by `10.5b-vi-a` on 2026-11-30, with section 4. Privacy Policy URL:
`https://tu-wera.com/privacidad/cocina-e-itacate/`. Section 7's notes — what the Google rows stand on, and reading the
manifests again inside the release build — hold here too.

*Do you or your third-party partners collect data from this app?* **Yes.**

| Data type | Purposes | Linked to the user | Tracking | What it is in the neighbours' app |
|---|---|---|---|---|
| Contact Info → **Name** | App Functionality | Yes | No | The name at sign-up, or Apple's or Google's; cut short for the kitchen where she reserves or gets a stamp or a reward |
| Contact Info → **Email Address** | App Functionality | Yes | No | The account's email — Apple's relay address included |
| Location → **Coarse Location** | App Functionality | No | No | The postal code she types to search from one: her phone asks Google where it is, with no account in the request, and Wera never receives it. ⚠️ Declared because it leaves her phone and how long Google keeps it is Google's to say. **Her own location is not declared**: it is *"processed only on device"* |
| Purchases → **Purchase History** | App Functionality · Analytics | Yes | No | Her reservations, with their prices; no payment passes through the app |
| User Content → **Other User Content** | App Functionality · Analytics | Yes | No | Her stars and labels about a kitchen, and the note only Wera reads |
| Identifiers → **User ID** | App Functionality · Analytics | Yes | No | The account's id, and Apple's or Google's for their sign-in; and the user id Google's map declares |
| Identifiers → **Device ID** | App Functionality · Analytics | Yes | No | Expo's push token, while she allows notifications, and each phone's *Mi código* key, kept with her account; the random id sent with each update check; and the Maps SDK's own |
| Usage Data → **Product Interaction** | Analytics | No | No | Google's map: how it is used; and one more on a daily total, with nobody attached, when a notification is tapped |
| Usage Data → **Other Usage Data** | App Functionality · Analytics | Yes | No | Her yes before her first reservation; the 👍 or 👎 kitchens give her and her score; her stamps and rewards; the kitchens she follows and their bells; the notifications she turns off; a code that matches nothing |
| Diagnostics → **Crash Data** | Analytics | No | No | Google's map: its crash reports |
| Diagnostics → **Performance Data** | Analytics | No | No | Google's map |
| Other Data → **Other Data Types** | Analytics | Yes | No | Google's map — its manifest names nothing more |

**Not declared, and why:** *Precise Location* — used on her phone alone (`10.5d-iii` changes this, with its forms
first). *Photos or Videos* — the camera only scans a code, read on the phone. *Customer Support* — help opens WhatsApp
or her mail, outside the app. *Physical Address*, *Phone Number*, *Financial Info*, *Contacts*, *Health*, *Browsing
History*, *Search History*, *Sensitive Info*, *Other Diagnostic Data* — none. No purpose of *Developer's Advertising or
Marketing*: no promotion is sent.

## 9. Google Play — the production access application (both apps)

**Applied 2026-12-11, night, Mexico City** (the owner's word: *"Applied to both"*). The form is `google-play.md` §7's:
two answers picked from a list and six written, 300 characters or less each. These are the drafts he was given; he did
not say whether he changed any, so **if Google asks for more testing, ask him what he sent** before answering from here.

⚠️ **They say what is true:** his twelve had version 3, the map alone, and had not used version 7 when he applied. If
Google asks for more testing, the next application needs what they did with version 7 and what they said — write it down
as it comes. Three facts are only his: that they are the same twelve who tested Wera Tienda, that they write to him on
WhatsApp, and that the map drew little feedback.

**How easy was it to recruit testers** — *easy*: twelve within about two days. **Installs in the first year** — the lowest range.

### Wera Cocina

**Tester engagement**

<!-- max:300 -->
```
12 testers opted in since 28 Nov, the same group that tested our first app, Wera Tienda. They had an early build with only the map, so they did not use every feature and usage was light. We sent the full version to the closed track on 8 Dec and will keep the test running with it.
```

**Feedback, and how it was collected**

<!-- max:300 -->
```
Collected by WhatsApp. The early build had only a map, so it drew little feedback. The most useful came outside the closed test: a taco shop owner asked for more flexible expiry dates on the loyalty card. This group's feedback on Wera Tienda also guided this app.
```

**Intended audience**

<!-- max:300 -->
```
Owners and staff of small independent kitchens in Mexico: fondas (home-style lunch restaurants), taco stands, bakeries and similar. Adults who speak Spanish and run the counter from their own phone, often with weak signal. Published in Mexico only.
```

**How the app provides value**

<!-- max:300 -->
```
A kitchen posts today's dish with its price, quantity and pickup hours. Neighbours reserve it in our other app and pay at the counter; the kitchen hands it over with a code or QR, even without signal. It also gets a digital loyalty card and simple counts of visits.
```

**Changes made because of the closed test**

<!-- max:300 -->
```
From the taco shop owner: stamps can now expire after 2 weeks to 3 months, a custom number of days, or never. From this group's test of Wera Tienda: a show-password button and forms that stay above the keyboard. From our own testing: a screen that could open blank was fixed.
```

**How it was decided the app is ready**

<!-- max:300 -->
```
We ran our test script on emulated Android and iPhone devices and no blocking issue was left. Every change passes more than 1,300 automated tests. Apple reviewed the iPhone version and it has been public in Mexico's App Store since 7 Dec.
```

### Wera, para vecinos

**Tester engagement**

<!-- max:300 -->
```
12 testers opted in since 28 Nov, the same group that tested our first app, Wera Tienda. They had an early build with only the map, so they did not use every feature and usage was light. We sent the full version to the closed track on 9 Dec and will keep the test running with it.
```

**Feedback, and how it was collected**

<!-- max:300 -->
```
Collected by WhatsApp. The early build had only a map, so it drew little feedback on this app. What guided us most was the same group's feedback on Wera Tienda, which shares its account and sign-in: they couldn't see the password they typed, and the keyboard covered some boxes.
```

**Intended audience**

<!-- max:300 -->
```
Adults in Mexico who buy lunch near home or work and want to reserve a dish from a small local kitchen and pick it up themselves. Spanish speakers with an ordinary phone and no delivery budget. Published in Mexico only.
```

**How the app provides value**

<!-- max:300 -->
```
It shows what small kitchens nearby offer today, on a map and a list, with price and pickup hours. People reserve a dish without paying in advance, pick it up with a code and pay the kitchen directly. They can also collect loyalty stamps and follow the kitchens they like.
```

**Changes made because of the closed test**

<!-- max:300 -->
```
From this group's test of Wera Tienda: a show-password button and forms that stay above the keyboard. From our own testing: parts of a screen that could stay blank were fixed, and signing out now closes only that phone. It also covers all of Mexico now, not just two states.
```

**How it was decided the app is ready**

<!-- max:300 -->
```
We ran our test script on emulated Android and iPhone devices and no blocking issue was left. Every change passes more than 700 automated tests. Apple reviewed the iPhone version and it has been public in Mexico's App Store since 7 Dec; its update was approved on 9 Dec.
```
