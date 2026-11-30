# Wera Cocina and Itacate — Google Play's test versions, and Wera Cocina's App Store privacy answers

Written by plan task `10.2b` (2026-10-27), on the shape of [`google-play.md`](google-play.md), Wera's.
Paste from here, **once per app**: where the two differ, the field gives both. The handbook's
*Before the two new apps' first builds* is the order of work. Section 7, the App Store's privacy
answers for Wera Cocina, was added by `10.4g-ii` (2026-11-03) and waits for Wera Cocina's App Store record — **made at `13.1` (2026-11-22): Apple ID `6837963326`**; the neighbours' app's record, named *Wera*, is `6837963460`.

⚠️ **Since `13.1` (2026-11-22) Itacate's app name on Play is *Wera*** — the owner's naming ruling of that day (Itacate becomes Wera); changed in Play Console and sent for review that day. Its descriptions and feature graphic say *Wera* since `13.3` (2026-11-22), and Wera Cocina's description names it so; ✅ **pasted and sent for review on 2026-11-25** (`13.4`'s visit to Play Console, his word), with Wera Cocina's description — Google approved the title on 2026-11-23. Its two screenshots of 2026-10-27 showed the old skeleton's card naming *Itacate*; **`11.11-ii` (2026-11-29) replaced both apps' pictures** with the real screens in the new look (the table under *Graphics*) — Play's closed-test listing keeps the old ones until they are uploaded (`10.5b-vi-b` frames them, `10.5b-vi-d` uploads). The folder, the package and the headings below keep *itacate*.

**These are the listings for the CLOSED TESTS.** Only the testers you add see them. **Itacate's
store version is still the skeleton** — one screen, a map, nothing else — but its test build signs
people in since `10.5-iii-a` and deletes an account since `10.5-iii-b`, and the store version gets
both with its first `production` update: ⚠️ **section 4's Itacate answers go into Play Console
BEFORE that update** (*App access* and *Data safety — Itacate*, rewritten by `10.5-iii-b`).
**Wera Cocina makes accounts since `10.4b-iii`**
(sign-in, her kitchen with its address — her own point on the map optional since `10.4h` — and
publishing), so its section 4 answers changed with `10.4b-iv-b` (2026-10-31) and again with `10.4g-ii`
(2026-11-03), and they go into Play Console **before** the store version that brings sign-in to the
closed testers (version 5, section 6). The pictures were retaken by `11.11-ii` (2026-11-29) and go up with the release builds (`10.5b-vi-d`).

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

⚠️ **Since `10.5-v-a` (2026-11-06) no word here makes the food sound left over** (the owner's ruling of
2026-11-05): both full descriptions open on the app's line — *Vende hasta el último plato.* and *La
comida del día de tu colonia, a mejor precio.* — Wera Cocina's says *ofrece tu comida del día a mejor
precio*, the reviewers' note names the button *Publicar una oferta*, and version 5's release notes say
*tus ofertas del día*. Play still shows the old text until the owner pastes both descriptions
(*Main store listing → Full description*, each app) and section 4's *App access* note.

---

## 1. Create app

| Field | Wera Cocina | Itacate |
|---|---|---|
| App name | `Wera Cocina` | `Wera` (was `Itacate` until `13.1`) |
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
Versión de prueba de la app de Wera para fondas y cocinas.
```

**Full description**

<!-- max:4000 -->
```
Vende hasta el último plato.

Wera Cocina es la app de Wera para fondas y cocinas: ofrece tu comida del día a mejor precio para que los vecinos pasen por ella.

Esta es una versión de prueba, solo para quienes la están probando. Por ahora puedes crear tu cuenta, registrar tu cocina con su dirección —y, si quieres, su punto exacto en el mapa— y publicar platillos o bolsas sorpresa, con el horario en que pueden pasar. Lo que publicas lo ven los vecinos en Wera, la app para vecinos, que también está en prueba.

Usa la misma cuenta que Wera Tienda.

No tiene anuncios y no vende datos.

¿Dudas? ayuda@tu-wera.com

Aviso de privacidad: https://tu-wera.com/privacidad/cocina-e-itacate/
```

### Itacate

**App name**

<!-- max:30 -->
```
Wera
```

**Short description**

<!-- max:80 -->
```
Versión de prueba de Wera, la app para vecinos.
```

**Full description**

<!-- max:4000 -->
```
La comida del día de tu colonia, a mejor precio.

Wera es la app para vecinos.

Esta es una versión de prueba, solo para quienes la están probando. Te muestra las cocinas cercanas que tienen algo publicado —primero lo que puedes recoger ahora, y de la más cercana a la más lejana—, con lo que ofrecen, su precio y a qué hora pasar por ello. Tu ubicación se usa solo en tu teléfono; si no quieres darla, escribe tu código postal. La iremos llenando con actualizaciones.

No tiene anuncios y no vende datos.

¿Dudas? ayuda@tu-wera.com

Aviso de privacidad: https://tu-wera.com/privacidad/cocina-e-itacate/
```

**Graphics** — the files are in [`cocina-itacate/`](cocina-itacate/):

| The store asks for | Wera Cocina | Itacate |
|---|---|---|
| App icon, 512 × 512 PNG (Play) | `cocina-icono-512.png` | `itacate-icono-512.png` |
| Feature graphic, 1024 × 500 (Play) | `cocina-grafico-1024x500.png` | `itacate-grafico-1024x500.png` |
| Phone screenshots, Play (2 to 8), 1080 × 1920 | `cocina-captura-1-hoy.jpg` … `cocina-captura-7-pagina.jpg` (seven) | `itacate-captura-1-cerca.jpg` … `itacate-captura-6-mis-cocinas.jpg` (six) |
| App Store, iPhone 6.9″ (1320 × 2868), 6.5″ (1284 × 2778) and 6.3″ (1206 × 2622) | the same seven in `app-store/iphone-6.9/`, `-6.5/`, `-6.3/` | the same six there |

Wera's cow on each app's own ground (green, blue) — **Wera Cocina's ruled by the owner on 2026-11-02**, as its app icon; Itacate's still provisional.
**The pictures (`11.11-ii`, 2026-11-29)** are each app's real screens in Step 11's look, from the local stack's invented
kitchens (`11.5-ii`'s fixtures: *Fonda Doña Mari*, *Tacos El Güero*, *Panadería La Espiga* in Santa María la Ribera, and
invented neighbours) — no real fonda's or neighbour's data. **Wera Cocina**, as Doña Mari: *Hoy*, her offer repeated on
*Tu oferta de hoy*, *Apartados*, a code found on *Entregar*, her *Tarjeta de lealtad*, *Tus números*, and her page as the
neighbours see it. **Wera (the neighbours' app)**, as a neighbour holding a plate: *Cerca de ti*, a kitchen's page, the
sheet that reserves a dish, her code, her card on the kitchen's page, and *Mis cocinas*. Only what is switched on in the
hosted database shows (the card and her numbers; no promotion, no *Próximamente*). Play's are the Android emulator at
`wm size 1080x1920` (Play refuses a long side over twice the short), each app's debug build of the commit on Metro, the
list pulled over the map on *Cerca* (a local Android build cannot draw Google's map — its key is held to the stores'
signatures); the App Store's are the iPhone Simulator, each app's Release build with the iPhone map key, which draws the
map. The 6.5″ set is the 6.9″ one scaled to 1284 wide and cut 6 px top and bottom, as Wera's. `10.5b-vi-b` puts them in a
frame with a line each; until then Play's closed tests show the old two. Leave the tablet, Chromebook and video fields empty.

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

**Itacate** (since `10.5-iii-b`, for its store version's first sign-in — paste it before that
update; until then Play holds **No**, true of version 3): **All or some functionality is restricted**
→ *Add instructions*, as Wera Cocina's is below. Everything in Itacate is behind its sign-in.

| Field | Answer |
|---|---|
| Instruction name | `Cuenta de demostración` |
| Username | the Itacate demo account's email — **an account that owns nothing**, which you make in Itacate itself (*Crear cuenta*, on your Android test build) with an address of yours. Not Wera's or Wera Cocina's demo account: in Itacate, *Eliminar mi cuenta* would name their shop or kitchen, and a reviewer who deleted it would end that app's way in too |
| Password | its password. **Never write it in this repository** |
| No other information is required | tick it |

<!-- max:500 -->
```
On the first screen tap "¿Ya tienes cuenta? Entrar" (under the "Crear cuenta" button), then sign in with the email and password. No second factor. The account owns nothing, so the app opens on its one screen: a map and a note that this is a test version. Nothing else is shown to anyone yet. The app is in Spanish.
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
| Username | the Wera Cocina demo account's email — you make it, with its demo kitchen (the handbook, *Wera Cocina's demo account for Google*). Not Wera's demo account, which owns a shop |
| Password | its password. **Never write it in this repository** |
| No other information is required | tick it |

<!-- max:500 -->
```
On the first screen tap "¿Ya tienes cuenta? Entrar" (under the "Crear cuenta" button), then sign in with the email and password. No second factor. The account owns a demo kitchen, so the app opens on it; "Publicar una oferta" publishes dishes. Nothing a kitchen publishes is shown to anyone yet. The app is in Spanish.
```

⚠️ **Keep the demo account and its kitchen.** Deleting either, or changing the password without
changing it here, breaks Google's way in.

### Ads

**No, my app does not contain ads.** Both.

### Content rating

The same answers for both:

| Question | Answer |
|---|---|
| Email | `ayuda@tu-wera.com` |
| Category | **All other app types** |
| Violence, blood, fear; sexuality, nudity; offensive language; gambling; drugs; alcohol or tobacco | **No** to all |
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

The neighbours' app, named *Wera* on Play. For the release build. What each answer stands on is the aviso's section 10
and `site/README.md`'s table.

**Data collection and security**

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** |
| Which methods of account creation does your app support? | **Username and password**, and **OAuth** (Google — the Android app has no Apple button) |
| Delete account URL | `https://tu-wera.com/eliminar-cuenta/itacate/` — it names *Wera, la app para vecinos*, as Google requires |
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

**Nothing here has been entered anywhere.** For its record, named *Wera* (`6837963460`, made at `13.1`), and the release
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
