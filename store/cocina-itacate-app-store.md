# Wera Cocina and Wera (the neighbours' app) — App Store listings, review notes and Apple's featuring nomination

Written by plan task `10.5b-vi-b` (2026-11-30), on the shape of [`app-store.md`](app-store.md), Wera Tienda's.
**Nothing here has been entered anywhere**: `10.5b-vi-d` pastes it, except section 6 — the nomination — which is
not sent at the launch (the owner's ruling of 2026-12-03). The records exist since `13.1`: Wera Cocina `6837963326`, Wera `6837963460`. Apple's privacy
answers are in [`cocina-itacate.md`](cocina-itacate.md); Play's texts are its section 2.

What each limit stands on, read on Apple's pages on 2026-11-30: *Platform version information* (promotional text
170 characters; keywords *"up to 100 bytes"*, each longer than two characters, never the app's name or another
app's; review notes *"up to 4000 bytes"*; **no *What's New* on a first version**; the support URL *"must lead to
actual contact information"*), *App information* (name and subtitle 30) and the review guidelines 2.2, 2.3.3,
2.3.7 and 2.3.10 (no beta, the app in use, no prices in the metadata, no other platform). A block marked
`<!-- max:N -->` is counted in characters, `<!-- max-bytes:N -->` in bytes: run `python3 store/limits.py`.

**Every sentence below was read against the apps' code** (`strings.ts` and the screens, `main` at `852e57f`). Left out
on purpose, because a listing's promise must still be true after the next update:
- **anything about where her location goes** (`10.5d-iii` changes it, after the launch);
- ***no tiene anuncios***, which the closed tests' text says: kitchens' promotions are built and switched off;
- **the bell**, *Promociones* and *Tu menú*: off, or not built;
- ***elimina tu cuenta cuando quieras***: with a reservation waiting, an account that owns a kitchen must wait for it.

## 1. App information

| Field | Wera Cocina | Wera |
|---|---|---|
| Name | `Wera Cocina` | `Wera, para vecinos` — ⚠️ the owner's ruling of 2026-12-02 (the record was made as *Wera* at `13.1`); he changes it by hand in *App Information*. The name under the icon stays *Wera* |
| Primary language | Spanish (Mexico) | same |
| Category | Primary **Business**; secondary **Food & Drink** | Primary **Food & Drink**; secondary none |
| Content rights | **Yes**, it shows third-party content (Google's map), and Wera has the rights to it under Google's terms | same |
| Privacy Policy URL | `https://tu-wera.com/privacidad/cocina-e-itacate/` | same |
| Price and availability | **Free**; **Mexico** only | same |
| Digital Services Act | ***This is not a trader account***, as Wera Tienda's | same |

**Wera Cocina — Subtitle**

<!-- max:30 -->
```
Ofertas, apartados y sellos
```

**Wera — Subtitle**

<!-- max:30 -->
```
Comida del día en tu colonia
```

## 2. The version page — Wera Cocina

**Wera Cocina — Promotional text**

<!-- max:170 -->
```
¡Publica tus ofertas y aparece en el mapa! Que más personas descubran tu cocina y haz que se vuelvan tus clientes.
```

**Wera Cocina — Description** — the same words as Play's full description ([`cocina-itacate.md`](cocina-itacate.md), section 2)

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
```

**Wera Cocina — Keywords**

<!-- max-bytes:100 -->
```
fonda,comida corrida,restaurante,taquería,panadería,antojitos,clientes,lealtad,negocio,entrega
```

| Field | Wera Cocina |
|---|---|
| Support URL | `https://tu-wera.com/ayuda/` |
| Marketing URL | `https://tu-wera.com/para-cocinas/` |

## 3. The version page — Wera

**Wera — Promotional text**

<!-- max:170 -->
```
Mira lo que las cocinas cercanas ofrecen hoy, aparta tu platillo y pasa por él a la hora que elijas. Le pagas directo a la cocina.
```

**Wera — Description** — the same words as Play's full description ([`cocina-itacate.md`](cocina-itacate.md), section 2)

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
```

**Wera — Keywords** — *vecinos* added by the owner's ruling of 2026-12-02; *lealtad* came out to keep it within 100 bytes (*sellos* stays)

<!-- max-bytes:100 -->
```
fonda,comida corrida,restaurantes,cerca,apartar,tacos,antojitos,panadería,sellos,CDMX,vecinos
```

| Field | Wera |
|---|---|
| Support URL | `https://tu-wera.com/ayuda/` |
| Marketing URL | `https://tu-wera.com/vecinos/` |

**Both:** *Copyright* is `2026` and your legal name, as the aviso prints it. **Not written in this repository.**
*What's New* is not asked on a first version. *Version release*: ***Manually release this version***.

**Screenshots, both:** the framed ones, in file order, from
[`cocina-itacate/marcos/`](cocina-itacate/marcos/) — `iphone-6.9/` in *iPhone with Dynamic Island (large
display)*, `iphone-6.5/` in *iPhone with Face ID (large display)*, `iphone-6.3/` in *Dynamic Island (medium
display)*: seven `cocina-*` for Wera Cocina, six `itacate-*` for Wera. **Never the ones outside `marcos/`**: those
are the captures the frames are drawn from. **No app previews (videos) at the launch** — `10.5b-vi-b`'s recommendation
of 2026-12-03, the owner's to rule (the plan's decisions block): Apple takes a preview only while a version is being
prepared, so one comes with the first version after the launch.

## 4. Age rating — both

Apple's definitions, read 2026-11-30 (*Age ratings values and definitions*).

| Step | Wera Cocina | Wera |
|---|---|---|
| **User-Generated Content** (*"broadly distributed videos, photos, text … created by users"*) | **Yes** — a fonda's page, photos and dishes reach every signed-in neighbour | **Yes** — it shows them |
| Social Media · Messaging and Chat · Unrestricted Web Access | **No** — no feed that spreads posts, no messages between users; help opens WhatsApp, outside the app | **No** |
| Advertising | **No** | **No** — read again before kitchens' promotions are switched on |
| Shared Location (*"sharing of real-world location with another person"*) | **Read Apple's full definition in the form**: her kitchen's address is shown to neighbours, as an address and not as where she is now | **No** — no kitchen and no neighbour receives where she is |
| Contests · Loot boxes | **None** — a loyalty card's reward is the same for everyone who completes it, with no chance and no ranking | **None** |
| **Alcohol, Tobacco, or Drug Use or References** | ⚠️ **Infrequent** — since his ruling of 2026-12-12 (`10.9o`; until then *None*): a kitchen with its licence may offer a drink, or give one as its card's reward, to people of 18 or more (the terms, section 5). Tobacco stays forbidden | ⚠️ **Infrequent** — it shows what those kitchens offer |
| Everything else | **None** | **None** |

**The alcohol answer is changed before any kitchen publishes alcohol**, by the form's own wording. Apple's guideline 1.4.3 (read
2026-12-12) refuses an app that encourages excessive drinking, or minors to drink: a fifth beer after four is a card's reward,
and no text of ours invites to drink more.

## 5. App Review information — both

| Field | Wera Cocina | Wera |
|---|---|---|
| Sign-in required | **Yes** — its demo account, which owns the demo kitchen (below) | **Yes** — its demo account, which owns nothing |
| Password | typed in App Store Connect. **Never in this repository** | same |
| Contact | your name, phone and email. **Not in this repository** | same |

### The two demo accounts and the demo kitchen — ✅ made on the live database, 2026-12-03

The same two accounts serve Google's *App access* ([`cocina-itacate.md`](cocina-itacate.md), section 4). Never your own
login, and never one account for both: in Wera, *Eliminar mi cuenta* would also delete the kitchen it owns. **Their
emails and passwords are the keychain items *Wera revisión — Wera Cocina* and *Wera revisión — Wera, para vecinos* on
the owner's Mac — never in this repository.** Both were made by `node docs/runbooks/cocina-demo.mjs crear`, through the
apps' own sign-up and Wera Cocina's own calls, and read back as a neighbour sees them.

1. **The kitchen: *Cocina Demo***, a fonda, at *Circuito Escolar s/n, Ciudad Universitaria, Coyoacán, C.P. 04510* —
   a university campus, nobody's home, about 13 km from the launch's colonias. Its pin is the point Google's
   Geocoding answers for `04510` as the neighbours' app asks it (read 2026-12-03), so that code lists it at 0 km; the
   nearest other kitchen with offers, the owner's test, is 13.9 km away, outside the 3 km list. ⚠️ **Neighbours near it
   see it like any other kitchen and can reserve its plates**, so its page and its pin's line say `Cocina de
   demostración: aquí no hay comida.`, and its one dish is `Platillo de demostración` ($50, usually $70, 50 of them).
2. **Its postal code, `04510`,** is in both notes below. A reviewer's own ZIP code does not work: `-c` asked Google's
   Geocoding for `94103` as the app does (2026-11-30) and it came back as a place in Veracruz, outside the area Wera
   covers.
3. **An offer at every hour of the review, published by itself.** An offer lasts at most 12 hours and must start
   within a day, so `.github/workflows/cocina-demo.yml` publishes each day's two — **11:00 to 23:00 and 23:00 to 11:00,
   Mexico City** — at 09:07 and again at 12:37 (a second run adds nothing), with tomorrow's first since GitHub starts them hours late, as the kitchen's own account, until the
   date written in the workflow (**2027-01-31**). It needs four repository secrets, set once by the owner with
   `bash docs/runbooks/set-cocina-demo-secrets.sh`. A neighbour can reserve in either window (measured on a local
   stack, 2026-12-03); the demo neighbour account can hold one reservation at a time, as any new account.
4. **After both apps are approved in both stores**, let the date pass: a run after it publishes nothing, and 14 days
   after its last offer the kitchen leaves the neighbours' list by itself. **Before each later version is sent for
   review, move the date in the workflow.**

### Before pasting the notes — the three things they waited for, all in

1. ✅ The postal code, `04510`, above.
2. ✅ **What a reviewer outside Mexico sees — measured by `10.5b-vi-c`'s session on 2026-11-30**: the iPhone Simulator,
   `852e57f`'s code in a Release build, the phone in Spanish, placed in Cupertino with location allowed, a new account,
   the LOCAL database. It does not open empty: Google's map centred on Mexico City, with the kitchens' circle faded; under
   it *Wera aún no llega a tu zona.*, where Wera is, and the postal code box. `94103` answers *Wera aún no llega a esa
   zona.* and the box stays. A Mexico City code lists the kitchens near it; none had an offer, so nothing could be
   reserved. **Not tried when this was written:** location refused; the same on Android; section 5's steps against
   the device; anything on the hosted database.
3. ✅ **Reporting content (Apple 1.2).** Apps that show what users post must have a filter, a way to report it, a way to
   block an abusive user, and contact information. Since 2026-12-03 the build has *Reportar esta cocina* at the foot of
   every kitchen's page (pull request 718, WhatsApp with the kitchen's name typed), *Reportar* on each rating in Wera
   Cocina's *Tus calificaciones* (`10.9i-i`), and the terms of use with their rules on content and *Cómo reportar*
   (`10.5b-vi-a`). Each note's *USER CONTENT* paragraph says only that. ⚠️ **No user can block another**: nobody writes
   to anybody, and a kitchen's only say over who reserves is its minimum score. If Apple asks for a block, that is the
   answer to give, word for word from the build.

**Wera Cocina — App Review notes** (English)

<!-- max-bytes:4000 -->
```
Wera Cocina is for small restaurants (fondas) in Mexico: a kitchen publishes today's dishes, neighbours reserve them in our other app, Wera, and collect and pay at the counter. The interface is in Spanish.

No widgets and no widget extension: WidgetKit is linked only by Expo's UI library (pulled in by expo-router), unused.

SIGN IN: on the first screen tap "Ya tengo cuenta", then type the email and password. There is no second factor. The demo account owns a demo kitchen, "Cocina Demo", so the app opens on it.

WHAT TO TRY
- "Hoy" > "Publicar una oferta": name a dish, its price, its usual price, how many, and the pickup hours.
- "Apartados": reservations appear here when a neighbour reserves in Wera. To hand one over, tap "Entregar un apartado" and type its 3-digit code, or scan its QR. To make a reservation, use Wera with its own demo account (Apple ID 6837963460) and the postal code 04510.
- "Mi cocina": the kitchen's page, payment methods, and who works there. "Lo que usas" adds the loyalty card and the kitchen's numbers.

USER CONTENT: a kitchen's page, photos and dishes are shown to neighbours in Wera. A new account accepts our terms of use (https://tu-wera.com/terminos/cocina-e-itacate/) before its kitchen publishes; they forbid offensive or illegal content. Neighbours' ratings of the kitchen appear in "Mi cocina" > "Tus calificaciones", each with "Reportar". Users never message each other. Any report also reaches us at ayuda@tu-wera.com; a person reviews each one within 3 business days and may remove the content, stop showing a kitchen, or suspend the account.

NO PAYMENTS: no payment is made in the app. Neighbours pay the kitchen at its counter for food they collect there. There are no in-app purchases.

CAMERA: to take photos of food and to scan a customer's code. Stamping a loyalty card needs a second phone running Wera; each code changes every minute, so we cannot attach one.

ACCOUNT DELETION: "Mi cocina" > "Eliminar mi cuenta". Please do not delete the demo account: to test deletion, create a new account. Deleting an account made with Sign in with Apple shows Apple's sheet once more, so we can revoke its tokens.

The same account signs in to Wera Tienda, Wera Cocina and Wera.
```

**Wera — App Review notes** (English)

⚠️ **Since 2026-12-07 (pull request 733; built into 1.0.1) the first screen is Wera Cocina's opening — *Crear cuenta* and *Ya tengo cuenta*.** *SIGN IN* said *«¿Ya tienes cuenta? Entrar»* until then: paste it again with 1.0.1.

<!-- max-bytes:4000 -->
```
Wera shows dishes that small restaurants near you in Mexico offer today. You reserve one, choose when to collect it, and pay the kitchen at its counter. The kitchens publish from our other app, Wera Cocina. The interface is in Spanish.

No widgets and no widget extension: WidgetKit is linked only by Expo's UI library (pulled in by expo-router), unused.

SIGN IN: on the first screen tap "Ya tengo cuenta", then type the email and password. There is no second factor. The demo account owns nothing.

IF YOU ARE OUTSIDE MEXICO, PLEASE READ THIS: Wera covers Mexico City and the State of Mexico only. From anywhere else, with location allowed, the first tab, "Cerca", shows a map of Mexico City and, below it, "Wera aún no llega a tu zona" ("Wera is not in your area yet") and a postal code box. Type this Mexican postal code: 04510. A postal code from another country will not work. "Cocina Demo", our demo kitchen, then appears in the list. It has a dish on offer at every hour of the review: each day one offer runs from 11:00 to 23:00 and another from 23:00 to 11:00, Mexico City time.

WHAT TO TRY
- Open "Cocina Demo" and its dish, then tap "Apartar" to reserve it. Before the first reservation, a sheet explains how it works and asks you to accept. Choose an hour and how you pay. You get a 3-digit code and a QR to show at the kitchen. A new account can hold one reservation at a time: if one from an earlier review is still open, cancel it first.
- "Mis cocinas": the kitchens you follow. "Escanear" and "Mi código" collect loyalty stamps; they need a second phone running Wera Cocina, because each code changes every minute.
- "Tú": your account, notifications, and what each kitchen sees of you.

LOCATION: optional, and only while the app is open. It shows kitchens nearby; a postal code works without it.

USER CONTENT: kitchens publish their page, photos and dishes. Before the first reservation, a neighbour accepts our terms of use (https://tu-wera.com/terminos/cocina-e-itacate/), which forbid offensive or illegal content. "Reportar esta cocina", at the foot of every kitchen's page, opens WhatsApp to us with the kitchen's name; any other report goes to ayuda@tu-wera.com. A person reviews each report within 3 business days and may remove the content, stop showing the kitchen, or suspend the account. Users never message each other.

NO PAYMENTS: no payment is made in the app. The food is collected and paid for at the kitchen. There are no in-app purchases.

ACCOUNT DELETION: "Tú" > "Eliminar mi cuenta". Please do not delete the demo account: to test deletion, create a new account. Deleting an account made with Sign in with Apple shows Apple's sheet once more, so we can revoke its tokens.

The same account signs in to Wera Tienda, Wera Cocina and Wera.
```

## 6. Apple's featuring nomination — not sent at the launch

⚠️ **The owner's ruling of 2026-12-03:** no nomination at the launch. His first users are the people of his kitchens' loyalty
cards, and a feature would bring neighbours from all of Mexico to *Wera aún no llega a tu zona*, whose first ratings stay
on the listing. It is taken up again once kitchens cover several colonias, as *App Enhancements* or *New Content*, with
this section's text brought up to date. The neighbours' app is named «Wera, para vecinos» (his ruling of 2026-12-02),
and the nomination's own name would be `Wera, para vecinos and Wera Cocina: launch in Mexico`. What follows is the text
as written for the launch.

Apple's pages give two notice periods (both read 2026-11-30): *Getting Featured* says *"please give our team a minimum of
two weeks notice"*, and App Store Connect Help says *"a minimum lead time of 3 weeks"*. **For a launch on 15
December, the two weeks end on 1 December; the three ended on 24 November.** It costs nothing, and a late one
may simply not be picked. Neither page says the app must be approved, or have a build, before it is nominated.
Role: Account Holder, Admin, App Manager or Marketing. **Once sent, its type and its apps cannot be changed**; the
rest can, the date included.

App Store Connect → *Apps* → **Wera** → *Featuring → Nominations* → **+** → *Create Nomination*. Apple states no
character limits.

| Field | Answer |
|---|---|
| Name (only you and Apple see it) | `Wera and Wera Cocina: launch in Mexico` |
| Type | **App Launch** |
| Publish date | **15 December 2026**, or a range ending that day; change it if the launch moves |
| Related apps | **Wera** and **Wera Cocina** — one nomination for both. Add both before sending |
| Platforms | iPhone |
| Countries or regions | Mexico |
| Localizations | Spanish (Mexico) |
| In-App Events | none |
| Supplemental materials | `https://tu-wera.com/vecinos/` and `https://tu-wera.com/para-cocinas/` |

**Description**

```
Wera and Wera Cocina launch together in Mexico. They connect neighbours with the fondas, the small family kitchens that cook Mexico's comida corrida, and with the taquerías and bakeries near them. A kitchen publishes today's dish in Wera Cocina, with its price and how many plates there are. A neighbour sees it on a map in Wera, reserves it for an hour that suits them, and collects it and pays at the counter. There is no delivery. A kitchen can also keep a loyalty card whose stamps are collected by QR code. At the counter, a kitchen can hand over an order without signal, and the handover is sent when the connection returns. Both apps are designed in Mexican Spanish around a counter's own objects: tickets, stamps, price tags and hand-drawn food.
```

**Helpful details**

```
Both apps are made in Mexico City by an independent developer. In both apps, screens open without their entrance motion when Reduce Motion is on. Wera works with a postal code, without sharing location. This nomination covers the launch of both apps, which are designed to be used together.
```
