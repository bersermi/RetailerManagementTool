# Google Play — every field, in the order Play Console asks

Written by plan task `5R-d-iv-a` (2026-10-13). Paste from here; the handbook's *Putting Wera on
Google Play's closed test* says which screen each block goes on. Why each answer is what it is:
[`README.md`](README.md), *What each answer stands on*.

**Written for the closed test; the public listing in Mexico since 2026-11-11** (`5R-e`). The
screenshots are of 2026-11-29 (`11.11-i`, the new look); styled ones, and the words read again with him, are `5R-q`'s.
⚠️ **The first upload is the bundle built with the cow on its icon** (the owner's rulings of 2026-10-13); `store/README.md` says which one.
⚠️ **Since `13.1` (2026-11-22) the app name is *Wera Tienda*** — the owner's naming ruling of that day; was *Wera: tu tienda*, changed in Play Console and sent for review that day. The other texts and the feature graphic are rewritten by `13.3` (2026-11-22) — the full description says *Wera Tienda* where the app names itself, and its last line no longer says the app is *en prueba* (it is public); ⚠️ **they reach Play only when the owner pastes them** — Google approved the title on 2026-11-23 (his word; the public listing read *Wera Tienda* that day), and they go with `13.4`'s release, in one visit to Play Console, both apps' listings in the same visit; a release or listing change sent while another is in review moves the app to the back of the queue. The screenshots still show the welcome saying *Wera* until `13.4` retakes them from the build that carries the new words. The release notes of section 8 are history.

⚠️ A block marked `<!-- max:N -->` has a limit of N characters in Play Console. After editing
one, run `python3 store/limits.py`.

---

## 1. Create app

| Field | Answer |
|---|---|
| App name | `Wera Tienda` (was `Wera: tu tienda` until `13.1`) |
| Default language | **Spanish (Latin America) – es-419** |
| App or game | **App** |
| Free or paid | **Free** |
| Declarations | tick both (Developer Program Policies, US export laws) |

⚠️ **Nothing here fixes the package name.** That happens in step 6, when the app bundle is
uploaded: from that moment `mx.wera.app` belongs to this app for ever.

## 2. Main store listing

**App name**

<!-- max:30 -->
```
Wera Tienda
```

**Short description**

<!-- max:80 -->
```
Registra las ventas, compras y merma de tu tienda. Funciona sin señal.
```

**Full description**

<!-- max:4000 -->
```
Wera Tienda es la app para llevar tu tienda desde el teléfono: lo que vendes, lo que compras y lo que se echa a perder.

Está hecha para tiendas pequeñas en México: pollerías, carnicerías, verdulerías, fruterías, abarrotes, cremerías y materias primas. Pesos, IVA y venta por kilo, por pieza, por litro o por manojo.

VENDER
Busca el producto, pon la cantidad y registra la venta en segundos. Funciona sin señal: Wera Tienda guarda las ventas en el teléfono y las envía cuando vuelve la conexión.

COMPRAR
Registra lo que te entrega cada proveedor y cuánto te costó. En Costos ves cómo ha cambiado lo que pagas por cada producto, y lo puedes compartir en PDF.

MERMA
Anota lo que ya no vas a vender y por qué, para saber cuánto se pierde.

PRODUCTOS
Tu catálogo con sus precios. Para empezar, Wera Tienda te pone los productos de tu giro y tú quitas los que no vendes.

NÚMEROS
Lo que vendiste por día, por semana o por mes, con IVA. Compara el precio de compra y el de venta de cada producto, y descarga el mes en hoja de cálculo o en PDF.

TU EQUIPO
Invita con un código a quien trabaja contigo. Cada persona entra con su cuenta, y la tienda sabe quién registró cada venta, compra o merma.

SI TE EQUIVOCAS
Corrige o elimina una venta, una compra o una merma de los últimos siete días. El registro se conserva.

TUS DATOS
Tus datos son tuyos y puedes eliminar tu cuenta desde la app.

Cuéntanos qué le falta a Wera Tienda: ayuda@tu-wera.com

Aviso de privacidad: https://tu-wera.com/privacidad/
```

⚠️ **Since 2026-12-02 (the owner's rulings, points 14 and 15), not yet in Play Console:** *TUS DATOS* says *Tus datos son tuyos y puedes eliminar tu cuenta desde la app.* (it said *Sin anuncios. No vendemos tus datos. Puedes eliminar tu cuenta desde la app cuando quieras.*), and the feature graphic's line *Tu tienda, en tu mano* (it said *Tu tienda, en tu teléfono*), redrawn inside Play's safe area. Both change with no release: *Main store listing*, then *Send changes for review* in *Publishing overview*.

**Graphics** — the files are in [`google-play/`](google-play/):

| Play asks for | File | What it is |
|---|---|---|
| App icon, 512 × 512 PNG | `icono-512.png` | The app's icon since 2026-10-13: a cream cow on a rust square, drawn by `brand/render-icons.sh` |
| Feature graphic, 1024 × 500 | `grafico-1024x500.jpg` | The mark and the name *Wera Tienda*, in rust on cream (*Wera* until `13.3`). Its source is `grafico.html` |
| Phone screenshots (2 to 8) | `captura-1-bienvenida.jpg` … `captura-6-productos.jpg`, in that order: the welcome, Inicio, Vender, Números, Lo último (on *Compras*), Productos | 1080 × 1920, **retaken 2026-11-29 (`11.11-i`) in the new look**, from the Android emulator on the local demo pollería, *Pollería y Recaudería La Güera* (invented: `docs/runbooks/demo-polleria.sh --local`). No real shop's data. Until his upload, the listing shows 2026-10-21's (*Abarrotes Lupita*) with `13.4`'s welcome |

Leave the tablet, Chromebook and video fields empty.

## 3. Store settings

| Field | Answer |
|---|---|
| App category | **Business** |
| Tags | *Business*, and *Productivity* if offered |
| Email address | `ayuda@tu-wera.com` |
| Website | `https://tu-wera.com/` |
| Phone number | leave empty |
| External marketing | off |

## 4. App content

Play Console lists these under *Policy → App content*. Each has to read *Completed*.

### Privacy policy

```
https://tu-wera.com/privacidad/
```

### App access

**All or some functionality is restricted** → *Add instructions*:

| Field | Answer |
|---|---|
| Instruction name | `Cuenta de demostración` |
| Username | the demo account's email — you make it (handbook, step 2) |
| Password | its password. **Never write it in this repository** |
| No other information is required | tick it |

<!-- max:500 -->
```
On the first screen tap "¿Ya tienes cuenta? Entrar" (under the two large buttons), then sign in with the email and password. No second factor. The account owns a demo shop with products already loaded. The app is in Spanish.
```

### Ads

**No, my app does not contain ads.**

### Content rating

| Question | Answer |
|---|---|
| Email | `ayuda@tu-wera.com` |
| Category | **All other app types** (not a game, not social or communication) |
| Violence, blood, fear | **No** to all |
| Sexuality, nudity | **No** to all |
| Offensive language | **No** |
| Gambling, real or simulated | **No** |
| Illegal drugs | **No** |
| Alcohol or tobacco | **No.** Since `0066` (2026-10-20, the owner's correction) the starter catalog carries no beer, liquor, cigarettes or pet products (it named them before, and this answer was *Yes, references*). Wera records what a shop sells; it sells nothing |
| Users interact or exchange content with other users | **No** — people in one shop share its records; there is no messaging and nothing public |
| Shares the user's location with others | **No** |
| Lets users buy digital goods | **No** |
| Is a web browser or a search engine | **No** |

### Target audience and content

| Question | Answer |
|---|---|
| Target age | **18 and over**, and no other group |
| Could it appeal to children | **No** |

### Data safety

**Data collection and security**

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** |
| Which methods of account creation does your app support? | **Username and password**, and **OAuth** |
| Delete account URL | `https://tu-wera.com/eliminar-cuenta/` |
| Can users ask for some data to be deleted without deleting the account? | **No** — leave the optional link empty |

**Data types** — tick exactly these ten:

| Section | Data type | What it is in Wera |
|---|---|---|
| Personal info | **Name** | The name and surname typed at sign-up, or Google's; the name shown in the shop |
| Personal info | **Email address** | The account's email |
| Personal info | **User IDs** | The account id, and Google's account id for a Google sign-in |
| Financial info | **Purchase history** | Every sale, purchase and write-off the shop records |
| Financial info | **Other financial info** | Prices, costs and the shop's takings |
| App activity | **Other user-generated content** | The catalog, and each supplier's name, contact, phone and address |
| Device or other IDs | **Device or other IDs** | The random id each install sends to Expo when it checks for an update |
| Photos and videos | **Photos** | The photo an owner or Encargado takes of a product the shop created, for its own list (since `8o`). ⚠️ *Te lo compro*'s photos (`8m`) are paused since `10.0a` — paused, not removed, and it can come back by an update — so the row stays ticked |
| Personal info | **Address** | The store's address, which is a home when the shop is in one (`8k`). ⚠️ **Since `10.0a` nothing asks for it first:** a shop gives it in *Ajustes* when it wants to (`8q`), and nothing uses it while *Te lo compro* is paused. Still collected, so still ticked |
| Personal info | **Phone number** | ⚠️ **His ruling of 2026-10-21, declared ahead of use** (*"for future additions"*), as on the App Store. Today no account carries one; a supplier's phone is the shop's own record, above |

**For every one of the ten** — ⚠️ the two `8m` rows apply from the first store build that carries the camera:

| Question | Answer |
|---|---|
| Is this data collected, shared, or both? | **Collected** only — Supabase and Expo are service providers — ⚠️ **except Photos: collected and shared.** When Wera offers a product to a buyer it shows the photos with the shop's name (the aviso's section 5, the owner's answer of 2026-10-17). ⚠️ **Kept for 1.1 (`5R-o`), though *Te lo compro* is paused:** declaring a share that is not happening today is harmless to review, and it lets *Te lo compro* come back by an update without a form change; declaring less than the app does is what Google refuses |
| Is this data processed ephemerally? | **No** |
| Is this data required, or can users choose? | **Required** |

**Why it is collected** — tick these purposes:

| Data type | Purposes |
|---|---|
| Name | App functionality · Account management |
| Email address | App functionality · Account management · Developer communications |
| User IDs | App functionality · Account management |
| Purchase history | App functionality · **Analytics** |
| Other financial info | App functionality |
| Other user-generated content | App functionality |
| Device or other IDs | App functionality |
| Photos | App functionality |
| Address | App functionality |
| Phone number | App functionality |

⚠️ ***Analytics* on Purchase history is the daily count per shop** (`docs/runbooks/engagement.sql`),
which counts every shop in the database. It stays: on 2026-10-14 the owner ruled that the count
covers every version, store builds included, and the aviso says so (finalidad 9).

**Not ticked, and why:** location, contacts, files, messages, health, web browsing —
Wera reads none of them and sends none off the phone. Photos are only the ones taken with the
camera — of a product the shop created (since `8o`), and for *Te lo compro* while it was open; the
phone's gallery is never read. *App interactions*, *Crash logs* and
*Diagnostics* — the pilot's measurements are not in the store build, and there is no crash or
analytics library. (*Phone number* was here until his ruling of 2026-10-21; it is ticked now.)

### Government apps

**No.**

### Financial features

**My app doesn't provide any financial features.** Wera records a shop's own cash sales; it
moves no money, lends nothing and takes no payment.

### Health

**My app does not have any health features.**

### Advertising ID

**No**, the app does not use an advertising ID.

## 5. Closed testing — the track

| Field | Answer |
|---|---|
| Track | the default closed track (*Closed testing – Alpha*) |
| Countries / regions | **Mexico** only |
| Testers | an email list named `Wera – prueba cerrada`, with the testers' Gmail addresses. **Not in this repository** |
| Feedback URL or email | `ayuda@tu-wera.com` |

## 6. Closed testing — the release

Upload the `.aab` (handbook, step 4). Accept Play App Signing when it offers.

| Field | Answer |
|---|---|
| Release name | leave what Play fills in |

**Release notes** (es-419):

<!-- max:500 -->
```
Primera versión de prueba de Wera: vender, comprar, registrar merma, catálogo por giro y números de venta.
```

Then *Next → Save → Send for review*.

## 7. When the 14 days are over — the questions Google asks

**Applied 2026-11-09** (the owner's word). *Dashboard → Apply for production* opens a form of three
pages — the closed test, the app, production readiness — with two answers picked from a list and six
written, **each written answer 300 characters or less** (his word; Google's help page,
support.google.com/googleplay/android-developer/answer/14151465, gives no limit). A page saves only
on **Next**; *Discard* or leaving it loses its answers. Google answers by email, *"usually … seven
days or less"*.

These are the answers drafted with him, from the plan's record of the test: the feedback of 22 and
23 October (`8g`) and the six updates sent to the Android store version from 22 October to
6 November (`5R-e`). ⚠️ **Three carry facts only he holds** — who the testers are, how their feedback
reached him, and whether Play's pre-launch report shows a crash — so what he sent may differ there.
If Google refuses, ask him what he sent before answering from this page.

**How easy was it to recruit testers** — his pick from the list. For the record: all 12 addresses
within two days (12–14 October), the twelfth opted in on 24 October.

**Engagement during the closed test**

<!-- max:300 -->
```
12 testers opted in by 24 Oct and stayed in: shop owners, cashiers, friends and family in Mexico, invited by email and WhatsApp. They made a shop, added products and suppliers, recorded sales, purchases and write-offs, and took the guided tour. We sent 6 updates during the test.
```

**Feedback, and how it was collected**

<!-- max:300 -->
```
Sent to me by WhatsApp. They couldn't see the password at sign-up; the keyboard covered boxes on newer Android; the quantity box cut long units (12 manojo read 2 manojo); adding a supplier was confusing; the tour was too fast; new shops didn't know they could add products later.
```

**Intended audience**

<!-- max:300 -->
```
Owners and cashiers of small independent shops in Mexico: corner stores (abarrotes), greengrocers and similar. Adults who speak Spanish, often with weak mobile signal at the counter. Published in Mexico only.
```

**How the app provides value**

<!-- max:300 -->
```
Wera records each sale, supplier purchase and write-off in a few taps, on the phone the shop already has. It keeps stock and prices up to date, shows what sells and what is lost, and works without signal, syncing once back online. Staff share one shop, each with a role.
```

**Installs expected in the first year** — the lowest range (0–10K): Mexico only, and a pilot.

**Changes made because of the closed test**

<!-- max:300 -->
```
All fixed and sent as updates during the test: a show-password button; forms scroll the box above the keyboard, with a key to close it; the quantity box shows the whole number; a Crear Nuevo Proveedor button with a duplicate warning; a slower tour; a hint on adding products; prices set offline.
```

**How it was decided the app is ready**

<!-- max:300 -->
```
Every issue testers raised was fixed and delivered during the test. The same app has been live on the Mexican App Store since 5 Nov, after Apple's review. Every change passes more than 2,300 automated tests before release, and the pre-launch report shows no crashes.
```

The last clause only if Play's pre-launch report shows no crash; without it the answer ends at
*"before release."* (222). *"More than 2,300"* is the CI run that merged pull request 530 (2,361 tests). *"6 updates"* are the
plan's `production --only android` groups `2e6bd55a`, `0ea14047`, `189728be`, `b98c9319`, `338f6217`
and `357313b0`.

## 8. Production — the release to everyone (done 2026-11-10/11)

Google approved production access on 2026-11-10; the owner released it the same night and it was live on
2026-11-11. **Test and release → Production:**

| Field | Answer |
|---|---|
| Countries / regions | **Mexico** only |
| App bundle | **Add from library → 7 (1.0.0)** — the closed track's bundle; never a new upload (a used version code is refused) |
| Release name | leave what Play fills in |
| Rollout | full rollout recommended (the same bundle the testers ran; every fix reaches it over the air) |

**Release notes** (es-419):

<!-- max:500 -->
```
Wera: tu tienda ya está en Google Play. Vende, compra, registra merma y ve tus números, aunque no tengas señal.
```

Then *Next → Save → Start rollout to Production* (and *Send changes for review* on *Publishing overview*
if managed publishing is on).

## 9. Wera 1.1.0 — a new production release (`5R-o`)

The handbook's *Wera 1.1 in both stores* has the steps. **Test and release → Production → Create new
release:**

| Field | Answer |
|---|---|
| App bundle | **Upload** the `.aab` the session names (a new version code; 1.0.0 was 7) |
| Release name | leave what Play fills in |
| Rollout | **100 %** |
| Countries / regions | unchanged — **Mexico** only |

**Release notes** (es-419) — the same words as the App Store's *What's New* (`app-store.md`, section 9):

<!-- max:500 -->
```
Novedades de Wera 1.1:
• Quien entra como Empleado ve solo su trabajo: Vender, Comprar, Merma y lo que registró.
• Conoce Wera: un recorrido de un minuto para el dueño y el encargado, y uno más corto para el empleado.
• Los arreglos que nos pidieron las tiendas.
```

**Nothing else changes for 1.1** — read again on 2026-11-17: the listing's text names nothing 1.1 no
longer does (it never named *Te lo compro*); *Data safety* keeps its ten types and their answers (the
*Photos* and *Address* rows above say why); the content rating, the target audience, the ads and the
app access answers are unchanged. The screenshots stay 1.0's of 2026-10-21 — not compared screen by
screen with 1.1's; new ones, styled, are `5R-q`'s (his word, 2026-11-18), taken by `README.md`'s recipe.

**Play's warning on *Publishing overview*, seen by him with 1.1 on 2026-11-18** — *Required hardware feature
declarations are restricting your app's availability*: `android.hardware.screen.portrait` and
`android.hardware.wifi`. Neither is declared; Android implies both — the first from the portrait lock
(`"orientation": "portrait"` in `app/app.json`), the second from `ACCESS_WIFI_STATE`. 1.0 carried the
same two: its version-5 bundle, the one kept in `~/RetailerToolDev/wera-builds/` (version 7, the one
released, is not kept), read with `aapt2` the same day — no `uses-feature` line, the same permission and
orientation as 1.1's version 8 — so 1.1 should restrict no device 1.0 did not. A warning, not a refusal: the release goes ahead.
Marking them optional is a manifest change, so a native build — worth it only if a device a shop uses
is ever refused.

## 10. Wera Tienda 1.2.0 — the release, and the listing in the same visit (`13.4`)

✅ **Sent for review 2026-11-25** (the owner's word): the release — a draft already holding version code 9, edited rather than created — and the listing, in one send; release notes as below. The handbook's *Wera 1.2 in both stores* has the steps. ⚠️ **One visit, one send:** the release and the
listing changes (`13.3`'s texts and feature graphic, and the first screenshot) wait together in
*Publishing overview* and go to Google's review once — a release sent while a listing change is in
review moves the app to the back of the queue.

**Test and release → Production → Create new release:**

| Field | Answer |
|---|---|
| App bundle | **Upload** the `.aab` the session names (1.1.0 was version code 8) |
| Release name | leave what Play fills in |
| Rollout | **100 %** |
| Countries / regions | unchanged — **Mexico** only |

**Release notes** (es-419) — the same words as the App Store's *What's New* (`app-store.md`, section 10):

<!-- max:500 -->
```
Novedades de Wera Tienda 1.2:
• Wera ahora se llama Wera Tienda, también bajo el ícono de tu teléfono.
• En Costos ves cuánto ha cambiado lo que pagas por cada producto en 15 días, 1, 3 y 6 meses y 1 año, en pesos y en porcentaje.
• Conoce Wera Tienda ahora también se pasa deslizando el dedo.
• Los arreglos que nos pidieron las tiendas.
```

***Store presence → Main store listing***, in the same visit:

| Field | Answer |
|---|---|
| App name | `Wera Tienda` — already approved (2026-11-23); nothing to type |
| Short description | section 2's block — unchanged |
| Full description | section 2's block, rewritten for *Wera Tienda* by `13.3` |
| Feature graphic | `google-play/grafico-1024x500.jpg`, redrawn by `13.3` (*Wera Tienda*, and *Merma*) |
| Phone screenshots | replace the **first** with the new `google-play/captura-1-bienvenida.jpg` — the welcome, retaken from this version's code on 2026-11-23, saying *Wera Tienda*; the other five stay |

**Data safety** — unchanged: 1.2 adds no library and no permission (the bundle is read before it is
sent). The two hardware warnings of section 9 will show again; they restrict no device 1.1 reaches.

