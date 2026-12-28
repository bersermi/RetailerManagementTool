# Wera — the owner's handbook

What the app does today and how to do by hand what only you can do: ship a fix, open a shop, delete an account.

**What is pending, in progress or waiting on you is on the board**, not here: https://github.com/wera-mx/pendientes.
What this file used to say about status, dates and screens to look at is kept, unedited, in
[`plan/archive/handbook/handbook-status-through-2026-12-25.md`](plan/archive/handbook/handbook-status-through-2026-12-25.md).
Some sections below are steps already done once, such as the stores' first builds; they stay for the values they hold.

---

## How a working session goes

One card per session. Any of these is enough to start:

- *Toma la siguiente.* The first card in **Lista** that waits on nobody.
- *Toma la 14.* That card.
- *¿Qué me espera?* What needs your answer, each with a recommendation.
- *Anota esto: …* A new card, of the right type.

The session reads the card, moves it to **En curso**, does the work, and ends saying what was done, how it was checked, what to
look at on your phone, and what it decided for you. A finished change that has not reached the phones waits in **Falta enviar**.
Then clear the conversation and start again: everything that matters is on the card.

---

## What the app does today

Wera is an **alpha** — your word, and accurate. Every screen reads and writes your
real database; none runs on sample data.

- **Getting in** — sign in by email or Google, create the shop (the first giro you pick is its
  *giro principal*, starred; it picks the drawing at the top of the tabs), invite somebody by
  their email (Wera shows a code once and you send it to them), let in somebody who asks.
  **Apple's sign-in is built for iPhone and is not switched on yet**: see *Turning on Entrar
  con Apple*, below.
- **Productos** — the catalog: search, add, edit, open a family, and retire any
  product, including the ones that came with the app (your ruling of 14 October, which
  replaced *"only what you created"*). Nothing brings a retired product back.
- **The starter catalog** — creating the shop asks for your giros only and brings all
  their products (14 October); *Agregar del catálogo* in Productos brings more later and
  still lets you untick. A product brought in can be renamed, repriced and retired.
- **Vender** — the counter, **redrawn on 15 October as your row B**: each product with its
  initials on the left (its photo's place, for when there are photos), the name, the price and a
  round green `+`; a basket, and a slide that commits the sale. **Works with no signal**, and
  sends what it held when the signal comes back. For you and a manager the price is a chip with a
  pencil, and a tap changes it. **A product with no price never goes in the basket**: your `+`
  asks its price first and adds it; a cashier's `+` says who can price it.
- **Comprar** — a delivery from a supplier, in its own blue: each product shows what
  that supplier charged last time and the margin it leaves, and a product with no cost
  asks its cost first. And **Costos**: what you have paid for a product over time, as a
  chart and a PDF.
- **Merma** (called *Desperdicio* until 20 October) — in its own berenjena, and since 27 October it
  is **Tirar** for everyone: what was thrown away, with *Hoy* and *Caducado* already chosen and
  changeable, and each product's expiry; Rosa never sees what it cost. It no longer asks for the
  store's address. **Te lo compro** — one product at a time for Wera to collect at the store — is
  **paused** at your word of 27 October: hidden, not deleted, and the requests already made stay.
- **Proveedores** — the supplier directory: add, rename, look up, remove.
- **Lo último** — the last seven days of purchases, sales and write-offs, each with
  **Corregir** and **Eliminar**. Stock is a **ledger**, like a bank statement:
  nothing is erased, an undo writes a mirror-image entry, as a bank posts a refund.
- **Números** — what sold, by day, week or month, with IVA; **Precios** for how one
  product's buying and selling prices have moved; *Se tiró*, which opens **Lo que se tiró**:
  each product thrown away that month, how much, how many times and why; and **Descargar un
  mes**: the PDF is the month's **estado de cuenta**, a few sheets with the totals, day by day,
  product by product and delivery by delivery; the spreadsheet has every line.

⚠️ **Not there: how much stock you have.** Every sale, delivery and write-off moves the
stock in the database, and no screen shows the result (found 13 October). So the store
listings do not say *inventario*, nor, since `5R-r`, tu-wera.com's own pages; Wera's aviso de
privacidad still does, in its first section — legal text, yours to change.

---

## Shipping a fix to the phones

A change that is only JavaScript reaches the phones in minutes, without the stores and
without reinstalling. Once the fix has merged green, from this Mac:

```
bash docs/runbooks/ship-an-update.sh preview "what the fix does"
```

It refuses, and sends nothing, if the fix is not on `main`, if EAS is missing one of the
app's three settings, or if no phone could run it (a fix that needs a new build). It also says
whether the fix carries the pilot's measurements, and it refuses to send them to the store
versions (`production`). On the
phone: close Wera completely, open it, close it, open it again. **Measured 10 October: 4 min
43 s from merge to seen on a pilot Android; on your iPhone a test fix appeared about 3 minutes
after it was published.**

**If a fix turns out to be bad, undo it first.** The undo command is at the top of
`docs/runbooks/ship-an-update.sh`. ⚠️ **Run it twice**: as written for the Android, then
with `--platform ios` and the iPhone's runtime (the script prints both runtimes when it
ships). Each sends those phones back to the version they were installed with. That took 1
min 55 s on the Android and about 5 minutes on your iPhone.

**To switch the pilot's measurements off**, take the setting away and ship once more. Phones
stop measuring the second time they open Wera after that:

```
(cd app && npx eas-cli env:delete preview --variable-name EXPO_PUBLIC_PILOT --non-interactive)
bash docs/runbooks/ship-an-update.sh preview "Apaga las lecturas del piloto"
```

⏸️ **On hold by you (10 October): a copy of the Android signing key.** EAS holds the only
copy. A phone accepts an update to Wera only if it is signed with the same key, so losing it
would mean uninstalling. When you want the copy: in Terminal.app, `cd` into `app` and run
`npx eas-cli credentials -p android`.

---

## Opening Wera on a computer

⏸️ **Not open yet.** `tienda.tu-wera.com` and `cocina.tu-wera.com` are the same two apps as a page, on Cloudflare Pages (your
ruling, 26 December). The website stays where it is and the DNS stays at GoDaddy. In this order:

1. **The privacy text, and its email.** Both notices promise an email before a change like this one. The text is written and is
   put up a few days after that email, before step 6.
2. **Cloudflare: two projects.** *Workers & Pages → Create → Pages → Direct Upload*, named exactly `wera-tienda` and
   `wera-cocina`, with production branch `main`. Leave them empty.
3. **Cloudflare: one key.** *Account API tokens → Create Token → Custom Token*: *Account · Cloudflare Pages · Edit*, and nothing
   else. ⚠️ **Never paste it in a chat.** Turn on two-step sign-in for that account the same day.
4. **GitHub: four secrets.** *Settings → Secrets and variables → Actions*: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and the
   two values the apps already carry, `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Expo has them).
5. **Supabase: where Google sends a person back.** *Authentication → URL Configuration → Redirect URLs*, add
   `https://tienda.tu-wera.com/auth/callback` and `https://cocina.tu-wera.com/auth/callback`. Missing, there is no error: the
   person lands on another page.
6. **Publish.** GitHub → *Actions → computadora → Run workflow*, once per app. From a Mac it is
   `scripts/web/publicar.sh app` (then `cocina`), with the key in the environment.
7. **The addresses, Cloudflare first.** In each project, *Custom domains → Set up a custom domain*. Then at GoDaddy a `CNAME` named
   `tienda` → `wera-tienda.pages.dev`, and one named `cocina` → `wera-cocina.pages.dev`. The other way round the page may answer 522.

**A change reaches the computers** when you publish again: `ship-an-update.sh` carries it to the phones only. An open window takes
it the next time it is closed and opened. **If one turns out bad:** Cloudflare → the project → *Deployments* → the one before →
*Rollback*.

---

## When a shop that is not yours is live

Everything you run once a real shop keeps its records in Wera, in one place (`5P-e`, 12 November).
Each line points to its own section. Everything runs from this Mac, in the repository folder.

**The day before the first one signs up: Supabase Pro.** Dashboard → your organization's
*Billing* → *Subscription Plan* → *Change subscription plan* → *Pro*. What Supabase's own pages say
(read 12 November): *"Upgrades take effect immediately"*, with nothing about a restart, a new
address or new keys, so the apps and their builds do not change. Daily backups start on their own,
and *"Pro Plan projects can access the last 7 days of daily backups"*, which is what the avisos
promise. A Pro project is never paused for inactivity. The plan belongs to the organization, so
every project in it moves together. ⚠️ **Leave *Compute size* alone that day.** Changing it is a
separate step, *"usually applied with less than 2 minutes of downtime"*, and Pro does not ask for
it. Afterwards, tell a session: it reads the backup list and turns off the Mac's nightly copy,
which Pro replaces (your ruling of 15 October).

**Putting Wera on the shop's phone.** From the store: *Wera: tu tienda* on Google Play, or Wera
on the App Store. There is nothing to switch off or register, and every fix reaches it over the
air. ⚠️ **A phone with the store's copy takes no pilot readings** (the panel behind the long press on
*Ajustes*' title). Those come only from the test build, which is also what puts a phone on the
`preview` channel. For a phone you want measured:

- **Android:** `~/RetailerToolDev/wera-builds/android-3fd48b8c/wera-preview-6.apk`, the newest
  test build. Inside the file (read 12 November): the `preview` channel and runtime `5a4a7a5d`,
  the one every update goes to. ⚠️ Not the older `wera-android-preview-24376f0a-camara.apk` in the
  same folder: no update reaches it. Send it by WhatsApp or cable. **On a Samsung, first:**
  *Ajustes → Seguridad y privacidad → Bloqueador automático* → off. It is on by default on phones
  sold with One UI 6.1.1 or newer, it refuses any app that is not from a store, and Samsung says it
  also stops such an app's updates, so leave it off while the phone runs the test build. Then open
  the file. If the phone asks, allow the app that opened it (WhatsApp, *Mis archivos*): *Ajustes →
  Seguridad y privacidad → Más ajustes de seguridad → Instalar aplic. desconocidas*. (Samsung's
  Mexican page, read 12 November. The names can vary a little by model.)
- **iPhone:** the phone is registered first, then gets a new iPhone test build that includes it
  (*Another iPhone in the pilot*, under *What is on your phone*: `npx eas-cli device:create`, then
  the iOS build again). Allow a day.
- ⚠️ **A phone cannot switch between the two copies without uninstalling.** Google signs the
  store's copy and Expo signs the test build, so Android refuses to install one over the other.
  Uninstall only once *Lo último* shows nothing waiting: a write still on the phone goes with it.

**Every few days, two reads:**

- How much each shop uses Wera: *Seeing how much each shop uses Wera*, below.
- Whether any shop's record is broken: *Is any shop's record broken?*, below.

**When somebody writes to you:**

- Forgot their password: *If somebody forgot their password*.
- Wants their account deleted, or only their kitchen: *If somebody asks to delete their account*.

**What runs without you, and how to see that it did:**

- The nightly copy at 03:30, until Pro: *The nightly copy*.
- A line on Discord for each new account and each new shop: *Wera's alerts on Discord*.

**Every 30 days:** the photos of businesses that no longer exist (*Photos of a shop or a kitchen
that no longer exists*). The next date is in the plan's dates block.

---

## Seeing how much each shop uses Wera

From this Mac, in the project folder. It reads and changes nothing:

```
supabase db query --linked -o table -f docs/runbooks/engagement.sql
```

One row per shop per day, newest first, for the last 14 days: how many **sales**, **purchases**
and **write-offs** (Merma) were recorded that day. It counts records, not pesos. Swap
`-o table` for `-o csv` and add `> uso.csv` to get a file a spreadsheet opens.

How to read it:

- **A row of zeros is a day nothing was recorded.** That is the point of the read: a shop that
  stops using Wera shows up as zeros, and a shop that signed up and never recorded anything is
  listed too, from the day it signed up.
- **A zero from the last few days can still change.** A phone with no signal keeps its sales and
  sends them when it reconnects, and each one counts on the day it was made. So a recent zero
  means *nothing has arrived*, which is not always *nothing was sold*. Wera cannot tell those
  apart from here; ask the shop.
- **The day is the shop's own day**, midnight to midnight where the shop is.
- **A cancelled sale still counts** on the day it was recorded. The cancellation itself does not.
- **A shop with two stores gets a row per store**, named *shop · store*.
- It counts shops, never people. The aviso promises that (*"conteos por tienda, no por
  persona"*), so adding a column about a person means changing the aviso first.

To look further back, change the one number at the top of the query (`14`).

**Is a phone measuring?** The pilot's measurements are a different read:

```
supabase db query --linked -o table "select build, count(*) from public.pilot_reading group by build"
```

A row named `piloto-1` means a phone on the test channel has measured. **On 13 October there was
none yet** (the row `8d8758c` is the 28 September build; ignore it). To make one on your phone: close Wera completely, open it, close it, open it again,
then record one sale. Run the line above a minute later.

---

## Is any shop's record broken?

From this Mac, in the project folder. It reads and changes nothing:

```
supabase db query --linked -o table -f docs/runbooks/health.sql
```

One row per shop. Shops with something to look at come first and read `look`. The rest read `ok`.

- **unsaved**: things a phone recorded that the database refused, and nobody has put back yet. The
  shop's Inicio already says *Una operación no se guardó*. **oldest** is the day of the first one,
  on the shop's own calendar. **unsaved_sales**, **unsaved_purchases** and **unsaved_waste** are
  what they are worth in pesos: sales and Merma at the shelf price, deliveries at cost, worked out
  the way the phone works them out. **unpriced** counts the ones that could not be priced from what
  they carry, and their pesos are in none of the three columns.
- **lots_off**: lots whose stock no longer adds up from their movements. It must always be 0, and
  anything else is never the shop's doing.

If a row reads `look`, paste it to a session. A delivery is never put back without asking the shop
first: they may already have typed it again.

**The first run on the live project, 12 November:** 18 shops, and every lot adds up. One row to look
at, yours: the delivery of the night of 24 September, *unpriced* because one of its lines was in a
unit that measures something else (the bug fixed the next day). *Inicio, Una operación no se
guardó* under *What only you can judge* asks you about it.

This read stands in for the nightly check the architecture promises. Nothing sends it to you on
its own yet.

---

## The nightly copy

Until the pilot starts, the live database is copied onto this Mac every night at 03:30, your
ruling of 15 October: every table, into `~/RetailerToolDev/wera-backups/`, one folder per
night, seven nights kept. Supabase's free plan keeps no backups at all. **The day before the
first real shop signs up, move the project to Supabase Pro**: what Supabase says about it is in
*When a shop that is not yours is live*, above.

- **Did it run?** `~/RetailerToolDev/wera-backups/nightly-copy.log` ends each night with *… tables,
  0 failed*. The Mac has to be on and awake at 03:30, and a night it was asleep is simply missing.
- **Since 12 November it copies every part of the database, not only Wera's**: Wera Cocina's and
  Itacate's tables (a neighbour's yes, the ratings) and the starter catalog were in no copy before.
  A table that fails is now tried three times, and a copy is deleted once it is seven days old,
  as the avisos promise. Before, a copy could stay eight.
- ⚠️ **Found 30 November, and yours: the folder `2026-10-13` is still there**, 48 days old, while both notices
  promise 7. It was named by hand, and the cleanup only removes names like `2026-11-29T0930Z`. Delete it:
  `rm -r ~/RetailerToolDev/wera-backups/2026-10-13`. 25 November's copy is an empty folder: that night saved nothing.
- ⚠️ **Found the same day: the copies hold Google's point for each kitchen**, so it can last up to 36 days, and
  Google allows 30. The fix, not built, is to leave those columns out.
- **One now, by hand:** `bash docs/runbooks/nightly-copy.sh` from the repository folder.
- ⚠️ **It is a copy of the shops' records, not of the logins.** If it is ever needed, a
  session puts the rows back by hand and everybody signs in again.

---

## Wera's alerts on Discord

Your Discord server gets one line each time:

- somebody makes an account — *👤 Nueva cuenta (con Google). Ya son 15 cuentas.*
  (*con correo*, *con Google* or *con Apple*: how they signed up);
- somebody opens a shop — *🏪 Nueva tienda en Wera Tienda. Ya son 4 tiendas.* (it said *en Wera* until 22 November, `13.3`);
- somebody opens a kitchen in Wera Cocina — *🍲 Nueva cocina en Wera Cocina. Ya son 2 cocinas.*
  (since 29 October; shops and kitchens are counted apart). Since 3 November the account line
  names no app: one login opens Wera Tienda, Wera Cocina and Wera, and the database cannot tell which
  app made it.

**The lines never name the person or the shop.** Your privacy notice does not list Discord as
receiving anyone's data, so a name in a line would mean changing the notice first. To see who it
was, open the Supabase dashboard → *Authentication* → *Users* (newest first), or run
*Seeing how much each shop uses Wera*. Your own test accounts and the store reviewers' count too.

### What each app is used for, each on its own channel

Since `0153`, once you give them a webhook, two more channels, one per app:

- **Wera (vecinos):** somebody reserves, cancels, taps *Ya lo tengo*, follows a kitchen or rates one.
- **Wera Cocina:** a kitchen opens (this line leaves the general channel), publishes an offer, hands a
  plate over, or makes its first loyalty card, promotion or menu.
- **Each night at 21:00, on each:** the last 24 hours in counts, and how many of the last 14 days' have done
  nothing for three. It arrives on a day of zeros too.

A line says *Cocina Demo*, *una cocina de prueba* (*Prueba* is in its name) or *una cocina*, which is how you
tell the testers from everybody else. It names no person and no kitchen. What Cocina Demo publishes by itself is
not counted.

⚠️ **They cannot tell you that somebody opened the app and did nothing.** For installs and opens, Play Console.

To turn one on: in Discord, make the channel, then its ⚙️ → *Integrations* → *Webhooks* → *New Webhook* →
*Copy Webhook URL*. From the repository folder, `bash docs/runbooks/set-discord-webhook.sh vecinos` (or `cocina`)
and paste it: the app's last 24 hours arrive at once. To turn it off, delete the webhook in Discord — for Wera
Cocina, a new kitchen is then told nowhere until the secret `discord_uso_cocina_webhook` is deleted too
(Supabase dashboard → *Vault*).

### The general channel

- **Move the alerts to another channel, or after deleting the webhook:** in Discord, the
  channel's ⚙️ → *Integrations* → *Webhooks* → *New Webhook* → *Copy Webhook URL*. Then, from the
  repository folder: `bash docs/runbooks/set-discord-webhook.sh` and paste it. It sends a test
  line and tells you whether Discord took it.
- **Stop them:** delete the webhook in Discord. Nothing in Wera notices.
- **A line never holds up a signup.** If Discord is down or the webhook is gone, the account
  is made anyway; you only miss the line.

---

## Turning on Expo's push security

✅ **On since 21 November** (`10.5b-v-iii`, with you). The database sends both apps' messages through Expo, which
hands them to Google or Apple. Until that evening Expo accepted a message from anyone who held a phone's token —
measured that day: one sent from a Mac with no token showed on the test Android. Now Expo refuses any message without
your `wera-app` account's access token, and the database carries it on every message.

- **What there is:** a robot user, *push-sender*, of `wera-app` (expo.dev → `wera-app` → *Settings* → *Access tokens*),
  and its token, kept only in the database's vault as the Discord link is; and on the same page, the switch
  *Enhanced security for push notifications* — on. A robot's token acts only on `wera-app`; yours would act as you
  on everything in Expo.
- **The proof, any time:** a session runs `bash docs/checks/10.5b-v-iii-push-security.sh` with a test phone's token —
  a message from the Mac with no token refused, the database's accepted.
- **Replacing the token** (lost, leaked, or the robot deleted): make a new one for *push-sender*, then from the
  repository folder `bash docs/runbooks/set-expo-push-token.sh` and paste it. It asks Expo first and **changes nothing
  if Expo refuses it**. The switch stays on.
- **Undoing it:** the switch off **first**, then delete the secret (Supabase dashboard → *Vault*). The other order stops
  every message in both apps — and so does a wrong token stored, switched on or off (measured 20 November): nothing on
  a phone would show it, only missing messages.

---

## Starting a campaign

Since 21 November (`10.5c-ii`) a campaign is a few lines of SQL you run from this Mac, never a build.
The template, step by step, is `docs/runbooks/campaigns.sql`: copy a step into a file **outside** the
project folder (step 0 holds your email), put in your email or the campaign's number where the step
says, and run it with `supabase db query --linked -o table -f ~/campana.sql`.

0. **Your test accounts, once.** Each account you add gets every test on every phone signed in to it.
1. **A draft** — which app, its audience (everyone who said yes, or one fact from a short list), when
   it goes and when it expires, how many hours after the message a reservation still counts, the share
   held back (sent nothing, counted all the same) and its wordings. Nothing is sent; it answers a number.
2. **A preview** — per group, how many people it reaches now, how many have a phone that will show it.
3. **A test** — every wording to your own phones, now. It says which of your phones could not show it.
4. **Launch** — refused until the test went out. From its start the database sends it each minute,
   9:00 to 20:00, at most one a day and three a week per person, never to someone who said no since.
5. **Results** — one row per group: people, reached, accepted by Expo, handed to Apple or Google,
   tapped, reserved within the window, and the shares. Counts, never a name; thirty days on, the rows
   naming who got what are deleted and the counts stay.
6. **Stop** — anything not yet sent stays unsent.

⚠️ **Dark until your analyst rules.** No words are approved, so nobody can say yes, and both kinds of
promotion are off, so step 4 is refused with *the kind … is off*. Steps 0 to 3 work today. Turning
promotions on is the last section of the same file: her words exactly as the sheet shows them (one
statement, both apps), then one line turning both kinds on. Her other answers are one line each — the hours and limits, an audience off, the 30
days — and the file says which. **So are her answers on the services' messages** (`10.9h-i`): each
message on or off for everyone; the bell's hour; the reminder's days, hour and shortest card; the nudge's
day and hour; and whether a message counts as a promotion (then it needs her yes and keeps the hours and
limits) — the same file's last lines.

**What a person sees, since `10.5c-iii`.** Nobody gets a campaign without a yes on a sheet of its own: in
Itacate, ***¿Te avisamos de ofertas?*** once after a *Ya lo tengo*; in Wera Cocina, ***¿Te mandamos novedades de
Wera Cocina?*** once after a handover; and from the switch in *Tú → Notificaciones* or *Mi cocina*, where she
also turns it off. Her yes is kept with the exact words she saw; *Ahora no* is kept too, so she is not asked
again. Itacate's words are the notifications page's draft and Wera Cocina's a draft written by `10.5c-iii` —
**your analyst approves both, word for word, or changes them** (then the apps change too). A tap opens what
your campaign names in step 1 (`p_opens`) — Itacate: *cerca* (the list), *mis_cocinas*, *apartados*, or
*cocina* with a kitchen's id (its page); Wera Cocina: *hoy*, *publicar*, *apartados*, *mi_cocina* — and is
counted in step 5's *tapped*.

⚠️ **At pilot size, test whether to send at all, not which wording**: about 200 people a group are
needed to tell 10 % from 20 %. One wording with a group held back answers the first question.

---

## If somebody forgot their password

They tap *¿Olvidaste tu contraseña?* on *Entrar* and a WhatsApp chat opens with you, naming
their email if they had typed it (otherwise ask them for it). **Before you change anything, make sure the person writing is the person who owns
that account** — a voice note, a call, or someone you know by sight. Anyone can type someone
else's email.

Then, from the repository folder on the Mac:

```
bash docs/runbooks/reset-a-password.sh their@email.com
```

It prints a new password like `wera-k7mq-3xtp`. Send it to them; they sign in with it. It changes
nothing and tells you why when the email has no account, or when the account signs in with
Google (tell them to tap *Entrar con Google*). To try it safely first, add `--local`.

There is no *Cambiar contraseña* in the app yet, so the password you send is theirs until they
ask for another.

**From Wera Cocina too** (since 31 October): the same link opens the same chat, and its message
says *Wera Cocina*. It is the same login as Wera, so the same script resets it — for both apps at
once.

---

## Handling a Te lo compro request

⚠️ **Paused since 27 October** (`10.0a`): no shop can make a request or see its own. The seven
already made stay in the table — all yours, from testing (your word, 27 October), so nothing waits
on them — and the steps below still work.

A request arrives as *enviada*, usually with a WhatsApp from the shop. Everything after that is
yours, in the Supabase dashboard: *supabase.com/dashboard → your project → Table Editor →
`collection_request`*, then the request's row.

1. **You will go:** set `status` to `confirmada`. From then on the shop can no longer cancel it.
2. **You will not take it:** set `status` to `rechazada`.
3. **You picked it up:** set `status` to `recogida`, and type **what you paid** in `wera_paid`, in
   pesos (`180`, or `95.50`). Leave it empty if you paid nothing. Either cell can go first.
   That amount is what *Rescatado* adds up on the shop's Inicio (its owner and manager see it),
   and a coin drops into the jar the next time they look. A negative amount is refused.

The shop can cancel only while it is *enviada*.

## If somebody asks to delete their account

Most people do it themselves: in Wera, *Inicio → Ajustes → Tu cuenta → Eliminar mi cuenta*; in
Wera Cocina, *Eliminar mi cuenta* at the foot of her kitchen's screen. The pages at
`tu-wera.com/eliminar-cuenta` (Wera's) and `tu-wera.com/eliminar-cuenta/cocina` (Wera Cocina's)
also offer email, because Google requires a way that does not need the app. **Act only on a
request sent from the account's own address**; if it comes from another one, ask the person to
prove who they are first.

From the repository folder on the Mac:

```
bash docs/runbooks/delete-an-account.sh their@email.com
```

It does exactly what the apps' button does — and one login serves Wera and Wera Cocina, so the
account goes from both. Their login goes, and a shop keeps their name as *(ex-miembro)*. **If they
are the only owner of a shop or a kitchen, it stops and lists each one** — *shop:* and *kitchen:*,
because deleting them deletes those too — **and prints the line to run again, with one `--shop`
for each name**. Write back, make sure they understand, then paste that line. It changes nothing
when the email has no account or a name is wrong. **Since 10 November it also stops, changing nothing, while a neighbour
has a plate reserved at a kitchen that would go with the account** — the database says *a reservation is still to hand
over*; run the same line again once that day's pickup window has ended. A neighbour's own reservations never stop it:
they are given back. To try it safely first, add `--local`. Then
reply that it is done; the pages promise an answer within 20 business days.

**If they signed in with Apple and hid their email**, their account is under an address Apple
invented, not the one they write from, so the script finds nothing. Ask them for the shop's
name and tell a session: it can find the account's address, and you run the script with that.
⚠️ The script does not tell Apple, which only the app can do. In your reply, add: *"Para que
Wera deje de aparecer en tu cuenta de Apple: en tu iPhone, Configuración → tu nombre → Inicio de
sesión y seguridad → Iniciar sesión con Apple → Wera → Eliminar."*

### If somebody asks to delete only their kitchen

Since 4 November a fonda can delete her kitchen and keep her account: in Wera Cocina, *Eliminar
esta cocina* at the foot of her kitchen's screen, or by email — Wera Cocina's deletion page says
so (`tu-wera.com/eliminar-cuenta/cocina`, *Eliminar solo tu cocina*). The same rule: **act only
on a request from the account's own address.** From the repository folder on the Mac:

```
bash docs/runbooks/delete-a-kitchen.sh their@email.com
```

It lists every kitchen they alone own and prints the line to run for each — **paste the line
for the kitchen they named.** It does exactly what the app's button does: the kitchen goes with
its address, its page and everything it published; their account, their name and any shop or
other kitchen of theirs stay. ⚠️ It is a different script on purpose: `delete-an-account.sh`
deletes the login, and this one never can — it reads the account back afterwards and says so.
It refuses a shop's name (a shop goes only with its owner's account) and changes nothing when
the email has no account or the name is wrong — **or, since 10 November, while a neighbour has a plate reserved there**: run it again once that day's pickup
window has ended. `--local` to try it first. Within 30 days, run
`delete-orphan-photos.sh` (*Photos of a shop or a kitchen that no longer exists*), then reply
that it is done.

---

## If a neighbour disagrees with their score

In Wera they tap *¿Algo no cuadra? Escríbenos* (it opens WhatsApp and carries their email) or write to
privacidad@tu-wera.com. The aviso promises that **a person reviews it and corrects an error**, an answer
within 20 business days, and what you agreed to done within 15 more. **Act only on a request from the
account's own address**; a WhatsApp only says which address, so ask them to write from it. From the
repository folder on the Mac:

```
bash docs/runbooks/neighbour-score.sh their@email.com
```

It reads and changes nothing: their yes, their score, how many plates they may hold, and every order with the
thumb it got. *BY THE CLOCK* is a 👎 no kitchen gave: nobody marked the plate collected or rated it in 24 hours,
so the app counted *No se presentó*. **What it prints is for you**: tell them how many and what for, never which
kitchen gave it, and tell a kitchen nothing. Then, with the order's id from that list:

| What happened | Add to the line |
|---|---|
| A kitchen's thumb is wrong | `--remove-thumb <id>` |
| They did collect it and nobody recorded it | `--picked-up <id>`. It gives no loyalty stamp: the kitchen gives that. The kitchen's *Tus números* count the plate from then on |
| They did not collect it, and it was not their fault (the kitchen was closed) | `--unlink <id>`. The order stops being theirs, and leaves their app's list |
| They withdraw their yes | `--withdraw-yes`. They cannot reserve until they accept again |
| They want their score deleted | `--delete-score`. ⚠️ It cannot be undone, and it clears the misses that lowered their limit |

Each one shows the score before and after, or says why it changed nothing. **An order still open stays open**: until
24 hours after its window that kitchen still sees the score and can rate them, and the last two print which and until
when. After `--delete-score`, run it once more when that hour has passed. To try any of them safely first, add
`--local`.

**If they object to the app deciding alone** (*artículo 26, fracción II*), review their orders and correct what is
wrong. What you can truthfully offer is that, or deleting the score: with fewer than three thumbs no kitchen's
minimum applies to them. **What nobody can do for one person today**, without a change to the database: exempt them
from a kitchen's minimum or from the limit of one or three, or stop new thumbs while they keep reserving.

**If they ask to be left out of the weekly counts**, the ones by kitchen that the aviso calls not necessary:

```
bash docs/runbooks/weekly-counts.sh --leave-out their@email.com
```

From then on read those counts only with `bash docs/runbooks/weekly-counts.sh`, which leaves out everybody on that
list. The list is a file on this Mac (`~/.wera/fuera-de-conteos.txt`, account ids only). The taps on notifications are
theirs to stop: *Tú → Notificaciones*.

**And out of the use counts and their Discord lines** (`0153`; the same email usually asks for both). What they do,
and what the kitchens they own do, is told and counted no more:

```
supabase db query --linked "select servicio.no_contar_uso('their@email.com')"
```

---

## Putting tu-wera.com up

✅ **Done on 12 and 13 October, and kept as the record.** ✅ Step 7 too: Google's sign-in is
*In production* (your word, 9 November). Still yours: pressing *Verify* in step 2 — a session
cannot see whether it was pressed.

The pages are in `site/` and GitHub publishes them every time a change to them merges. The
aviso's copy of your name and address is **never in the repository**: GitHub keeps them as
two secrets and fills them in when it builds the site. ⚠️ Your address is nowhere in it. Your
name is, once: in an old file of the abandoned Power Apps version (see the questions waiting
on you). Seven steps, in this order — **1 and 2 first**, because
nothing can build without them, and **3 before 4**, because the pages promise something
about deleted accounts that is true only once 3 is done.

1. **GitHub — your name and address.** github.com/bersermi/RetailerManagementTool →
   *Settings → Secrets and variables → Actions → New repository secret*, twice:
   `RESPONSABLE` = your full legal name as the aviso should print it; `DOMICILIO` = your
   address on one line (street and number, interior, colonia, alcaldía, C.P., Ciudad de
   México). GitHub never shows them again. To change one later, overwrite it, then
   *Actions → site → Run workflow*. **Since 20 November (`5R-r`) two more, your WhatsApp on your page
   (tu-wera.com/bernardo):** `WHATSAPP` = the number as `wa.me` takes it, country code first, digits only
   (52 and the ten digits); `WHATSAPP_TEXTO` = the number as the page shows it. Set by the session that day;
   change them the same way, and the build refuses a shown number that is not the dialled one.
2. **GitHub — switch the site on.** Same repository → *Settings → Pages*: *Source* =
   **GitHub Actions**; *Custom domain* = `tu-wera.com` → Save (it says the DNS check failed
   until step 4). Then github.com/settings/pages → *Add a domain* → `tu-wera.com`: it shows
   a TXT record for step 4, and after step 4 you come back and press *Verify*. That stops
   anybody else's GitHub site from claiming the domain.
3. **Supabase — the audit log.** Your project → *Authentication* → turn **off** *Write audit
   logs to the database*. Then *SQL Editor*: `delete from auth.audit_log_entries;` → Run.
   Without this, a deleted account leaves its email behind in that log.
4. **GoDaddy — the records.** *My Products → tu-wera.com → DNS*. **Delete** the `A` record
   for `@` (it says *Parked*) and the `CNAME` for `www`; if *Forwarding* is on, remove it.
   **Add:** four `A` records named `@` — `185.199.108.153`, `185.199.109.153`,
   `185.199.110.153`, `185.199.111.153`; a `CNAME` named `www` → `bersermi.github.io`; the
   `TXT` from step 2; and for email — **since 27 November Google Workspace's** (*Your mail on
   tu-wera.com*, below) — one `MX` `@` → `smtp.google.com` (priority 1), one `TXT` `@` →
   `v=spf1 include:_spf.google.com ~all`, and Google's DKIM key as `TXT` `google._domainkey`.
   Until 27 November they were ImprovMX's (`mx1`/`mx2.improvmx.com` and its SPF).
5. **The email.** Until 27 November, ImprovMX (free forwarding: aliases `privacidad` and
   `ayuda` to your Gmail, your replies from your Gmail). Since then, Google Workspace — below.
6. **When tu-wera.com opens** (minutes, at most an hour after step 4): GitHub → *Settings →
   Pages* → tick **Enforce HTTPS**. Then a session runs `bash docs/checks/5R-d-ii-site-live.sh`,
   which checks every page, that nothing sets a cookie, and the email records.
7. **Google Cloud — Google sign-in for everybody.** console.cloud.google.com → the project
   with Wera's sign-in → *Google Auth Platform → Branding*: home page `https://tu-wera.com/`,
   privacy policy `https://tu-wera.com/privacidad/`, authorized domain `tu-wera.com`. Then
   *Audience → Publish app*. After that nobody has to be added as a test user. Google's
   screen will still name the *supabase.co* address rather than *Wera*; showing the name is
   Google's brand verification, which the pilot does not need.

### Your mail on tu-wera.com

✅ **Since 27 November, Google Workspace** — you opened it and moved the mail that day; what it costs is
on your private price sheet. `privacidad@`, `ayuda@` and `hola@` are **aliases of your user**, so their
mail lands in your Workspace inbox, no longer in your personal Gmail. In GoDaddy: one `MX`
(`smtp.google.com`, priority 1), one SPF (`v=spf1 include:_spf.google.com ~all`), Google's DKIM key at
`google._domainkey`, and the `_dmarc` record GoDaddy set (`p=quarantine`) as it was. Read from outside
the same day: Google's server accepts each of the three addresses and refuses a made-up one, and
`5R-d-ii-site-live.sh` holds. Both avisos' section 5 say the mail reaches Google Workspace (dated
27 November).

- ⚠️ **A new address goes in as an alias first, before it is printed anywhere or the records change.**
  Google refuses mail to an address it does not have, and the sender gets it back — on 27 November the
  three addresses bounced for a while, because Google's `MX` went in before their aliases existed.
- ⚠️ **One SPF record, ever.** A second `v=spf1` record breaks both, and with `p=quarantine` your mail
  then lands in spam.
- ⚠️ **Replying to someone who entered with Apple's hidden address:** Apple's relay passes only mail from
  the sources registered in your Apple developer account, and today that is your Gmail (*Turning on
  Entrar con Apple*, below). Add `ayuda@tu-wera.com` and `privacidad@tu-wera.com` there too —
  developer.apple.com → *Certificates, Identifiers & Profiles → Services → Sign in with Apple for Email
  Communication* — or answer those people from your Gmail.
- **ImprovMX is no longer used**: tu-wera.com can be removed from it whenever suits.
- **A change of mail provider is an aviso change** (both avisos name it, section 5).

---

## Turning on Entrar con Apple

✅ **Done 12 November — Apple sign-in works end to end, and deleting an account tells Apple.**
Your reading that day (`5R-k-b`): a new account made with a hidden address, deleted from Wera with
Apple's sheet once more, Apple's answer `200` in the function's log, Wera gone from your iPhone's list,
Apple asking for your name and email again — and then your own shop again by sharing your Gmail.
**Step 4's email is owed to nobody**: the only account made before 14 October is yours (read that
day). **Your Gmail is registered with Apple's relay** (*Sign in with Apple for Email Communication*),
so mail you send from it reaches a hidden address — your test email arrived. ⚠️ **Since 27 November
your replies can also leave from tu-wera.com**, which Apple does not know yet: *Your mail on tu-wera.com*,
above.

**On your iPhone, the apps you entered with Apple are listed at** *Settings → your name → Sign-In &
Security → Sign in with Apple* (in Spanish, *Configuración → tu nombre → Inicio de sesión y seguridad →
Iniciar sesión con Apple*). Until 12 November the pages and this file skipped *Sign-In & Security*;
Apple's own help page still does.

### Testing a deletion with Apple, safely

⚠️⚠️ **Your Apple ID is joined to your own account** (since 26 October, and again since 12 November).
Apple gives you one id across Wera, Wera Cocina and Itacate, and Supabase finds you by that id before
anything else — so *Continuar con Apple* in any of the three opens **your** account, whichever email
you choose, and *Eliminar mi cuenta* there would delete your shop and your kitchen. To test a deletion
with Apple — Wera Cocina's or Itacate's proof — do it in this order, with a session (about ten minutes):

1. The session gives you one command that takes Apple off your account. Your shop, your kitchen and
   your Google sign-in stay; step 6 puts Apple back.
2. On the iPhone, the list above → *Wera* → *Delete*, so Apple asks you again.
3. In the app being tested: *Cerrar sesión*, then *Continuar con Apple* and **Ocultar mi correo** — a
   new, empty account. ⚠️ **If you land in your own shop or kitchen, stop.**
4. *Eliminar mi cuenta* and confirm; Apple's sheet appears once more. ⚠️ **If it asks you to type a
   shop's or a kitchen's name, tap *Cancelar*** — that is your own account.
5. The list no longer shows Wera, and the session reads Apple's answer in the function's log.
6. *Continuar con Apple* again and **Compartir mi correo**: you are back in your own account, with
   Apple joined to it again.

Kept as the record of how it was turned on:

The code is merged (`5R-k-a`, 13 October). **Nothing works until these five steps are done**,
and they are yours because each needs your Apple account, your Supabase account or your mail.
About half an hour in all. Do them in this order, then tell a session; it checks each one.

⚠️ I have not seen Apple's or Supabase's consoles: the names below are from their help pages,
and a label may read a little differently.

**1. The key, on Apple's developer site** (developer.apple.com/account → *Certificates, IDs &
Profiles*).
- *Identifiers* → `mx.wera.app` → tick **Sign In with Apple** → *Save*. Skip this if it is
  already ticked.
- *Keys* → **+** → name it `Wera Sign in with Apple` → tick **Sign in with Apple** →
  *Configure* → Primary App ID `mx.wera.app` → *Save* → *Continue* → *Register* → **Download**.
- ⚠️ **The file downloads once and never again.** It is called `AuthKey_XXXXXXXXXX.p8`; the ten
  characters are its **Key ID**. Keep it outside the repository, for example in
  `~/RetailerToolDev/wera-keys/`. Never paste it into a chat or a commit.

**2. Give the key to the function** (Terminal, from the repository folder; put your Key ID in
both places):

```
supabase secrets set APPLE_TEAM_ID=RGWA74UM3G APPLE_KEY_ID=XXXXXXXXXX APPLE_PRIVATE_KEY="$(cat ~/RetailerToolDev/wera-keys/AuthKey_XXXXXXXXXX.p8)"
bash docs/checks/5R-k-function-deployed.sh
```

The second line should end *all … assertion groups passed*. The function itself is already
on the live project since 13 October; all it lacks is this key.

**3. Supabase's switch** (supabase.com/dashboard → your project → *Authentication* → *Sign In /
Providers* → **Apple**). Turn it on. In **Client IDs** type `mx.wera.app`. Leave *Secret Key*
empty: that is for a website's sign-in, which Wera does not have. *Save*.

**4. The notice.** The aviso promises an email before a change to what data is used. Since 14 October it announces two changes, Apple's and the daily count's. Send this
from your own mail to every account that is not yours, before step 5. There are three accounts
today; a session can tell you which are not yours.

> **Asunto:** Cambio al aviso de privacidad de Wera
>
> Hola:
>
> Te escribimos porque tienes una cuenta en Wera. El 14 de octubre de 2026 actualizamos
> nuestro aviso de privacidad: tu-wera.com/privacidad
>
> Qué cambia:
>
> 1. En iPhone, Wera ahora también permite entrar con Apple. Quien elige entrar así nos
>    comparte, a través de Apple, su nombre y su correo (o una dirección que lo oculta, si así
>    lo prefiere). Cuando esa persona elimina su cuenta, le avisamos a Apple para que retire
>    el acceso.
> 2. Contamos cuántas ventas, compras y desperdicios registra cada tienda por día, para saber
>    si Wera le sirve. Antes lo decíamos solo de las versiones de prueba; ahora aplica también
>    a las versiones de la App Store y de Google Play. Son conteos por tienda, no por persona.
>
> Para ti no cambia nada en cómo usas Wera, y no usamos tus datos para nada más.
>
> Si tienes dudas o no estás de acuerdo, responde a este correo o escribe a
> privacidad@tu-wera.com.
>
> Wera: tu tienda

**5. The iPhone's build** — ✅ **done 14 October** (EAS `5f9a384f`, installed from its QR
code). For the next time (Terminal.app itself, not a `!` line: it asks you questions).

```
cd ~/RetailerToolDev/RetailerManagementTool/app && npx eas-cli build -p ios --profile preview
```

It asks for your Apple ID and a six-digit code, because the build has to add *Sign in with
Apple* to the app's signing profile. Say yes when it offers to. About ten minutes later
expo.dev shows the build with an install link; open it on the iPhone, or tell a session and it
installs over Wi-Fi. It installs over the Wera you have; your session and your shop stay.

**6. The reading** — ✅ done 12 November, in the order of *Testing a deletion with Apple, safely* above:
the order this step gave first (hide, delete, share) stopped being safe once your Apple ID was joined to
your own account.

⚠️ **What this does not cover:** somebody who makes their account with Apple and later moves
to an Android phone cannot get in there. Apple's button is on iPhone only, as you ruled. It
can be added later without touching anybody's account.

---

## Before the two new apps' first builds

Wera Cocina and Itacate (`10.2b`) need two things only your accounts can make, and both go
**inside each app's first store build**, so they come first: **a map key** — Google draws the map
on an Android phone only with one (an iPhone uses Apple's map, which needs none) — and
**Firebase's file**, without which an Android phone never receives a notification from the app.
About half an hour, all in the browser. It should cost nothing: Google's maps inside a phone app
are free and unlimited, but Google wants a card on file before it gives out the key.

⚠️ I have not seen these consoles: the names below are from Google's and Expo's help pages, and a
label may read a little differently.

1. **Billing, in Google Cloud.** console.cloud.google.com → the project with Wera's sign-in (step 7
   of *Putting tu-wera.com up*) → *Billing* → link a billing account, with your card.
2. **The map, switched on.** Same project → *APIs & Services → Library* → **Maps SDK for
   Android** → *Enable*.
3. **The key.** *APIs & Services → Credentials → Create credentials → API key*. Open it, name it
   `Mapa Android — Cocina e Itacate`, and under *API restrictions* choose *Restrict key* and tick
   only **Maps SDK for Android** → *Save*. Leave *Application restrictions* alone: the session adds
   the two apps once Google Play shows their signing fingerprints. One key serves both apps.
4. **Firebase, on the same project.** console.firebase.google.com → *Add project* → choose **the
   same Google Cloud project**, not a new one → Google Analytics **off**. Then *Add app → Android*
   twice: package `mx.wera.cocina`, then `mx.wera.vecino` (skip every step about the SDK).
   Download `google-services.json` **after adding the second** — that copy holds both apps. Keep
   it outside the repository, for example in `~/RetailerToolDev/wera-keys/`; never paste it into a
   chat or a commit.
5. **Both values into Expo.** expo.dev → the organization **wera-app** → *Settings → Environment
   variables* → *Add*, twice:
   - `GOOGLE_MAPS_ANDROID_API_KEY` — the key; visibility *Sensitive*; environments *preview* and
     *production*.
   - `GOOGLE_SERVICES_JSON` — type *File*, upload `google-services.json`; visibility *Sensitive*;
     environments *preview* and *production*.
   Variables of the organization reach every project in it, so the two new apps get them the
   moment they exist. Wera ignores them.
6. **The two apps' projects in Expo.** The session was not allowed to create them in your account.
   Paste these two lines into the conversation (each takes a few seconds):
   ```
   ! cd cocina && npx eas-cli init --account wera-app --non-interactive --force --no-icon
   ! cd itacate && npx eas-cli init --account wera-app --non-interactive --force --no-icon
   ```
   Each creates the app's project under **wera-app** and writes its id into the app's settings,
   which shows as a changed file; the session commits it.
7. **Tell a session.** It checks each step, builds both apps, and walks you through Play Console.

✅ **Steps 1 to 6 were done on 27 October**, and checked that night: the Firebase file lists both
apps, Expo holds both values in both environments (the Firebase one as a file), and the two
projects are `@wera-app/cocina` and `@wera-app/itacate`.

**Then Play Console, once per app** — everything to paste is in
[`store/cocina-itacate.md`](../store/cocina-itacate.md), and the pictures beside it in
`store/cocina-itacate/`:

8. **Create app** (section 1), then *Dashboard → Set up your app*: the listing, the store settings
   and every *App content* form (sections 2 to 4). The privacy link is
   `https://tu-wera.com/privacidad/cocina-e-itacate/`, a page made for these two test versions.
9. **Closed testing → Create new release** and upload that app's `.aab`, which the session puts in
   `~/RetailerToolDev/wera-builds/`. ⚠️ **This makes its id permanent** — `mx.wera.cocina` or
   `mx.wera.vecino`, as you ruled. Accept *Play App Signing*; countries **Mexico**; testers the same
   list as Wera's; then *Send for review*.
10. **App integrity → App signing**: copy the **SHA-1** shown there into the conversation. It is
    not a secret. Then lock the map key to the two apps: Google Cloud → *Credentials* → the key →
    *Application restrictions* → **Android apps** → add four items, each app's package with two
    fingerprints — the one Play just showed, and the one Expo signs the test builds with:
    `mx.wera.cocina` with `4C:38:47:6F:5A:81:5C:5F:D5:7C:65:9F:17:B3:33:1E:CD:77:F1:D0`; `mx.wera.vecino` with `86:EC:1B:C6:D2:B2:69:83:F4:53:4D:F8:71:38:63:9A:A2:21:E2:2F`
    (read off the test builds on 27 October). → *Save*. A session then checks the map still draws. ✅ **Done 28 October** with Play's own two — Cocina `D6:0D:F0:9E:62:2A:12:F8:1B:69:C4:BA:67:0F:35:0A:13:85:C2:C0`, Itacate `E1:D7:F8:DD:1E:86:97:8A:56:9D:1F:74:60:99:DF:AE:35:48:F0:73` — and tried both ways on the emulator.
11. **When Google approves each release**, send the twelve testers that app's link, as you did for
    Wera. If Play asks for twelve testers again for each app — Google does not say, and creating
    the first one shows it — the same people can join each, and each app's 14 days start when
    they do. Tell a session the day the twelfth joins each one: that date goes into the plan.

---

## The freeze — your steps (5 December)

⏳ **8 December, evening, and the night after: all three are sent** — Wera Cocina and the neighbours' app in Google's review, *Wera, para vecinos* 1.0.1 in Apple's. That morning nothing was sent on Google Play (your screenshot: Wera Cocina's version 7 and its *Data safety* waited in *Publishing overview*). **Your steps, in order:** (1) ✅ **sent before 18:02** — your screenshot then: *Changes in review*, with version 7, the new listing and *Data safety* in one submission. **Wera Cocina on Play:** its listing if not yet pasted (the guide page), then ***Submit changes for review*** once — a second submission while one is in review goes to the back of the queue; (2) ✅ **sent about 20:15**, your word — ✅ **live since 9 December**, its name without the full stop. **App Store Connect, *Wera, para vecinos*:** **+ Version 1.0.1** with build 6 once TestFlight lists it, *What's New*, the name without its full stop, and in the review notes the *SIGN IN* line that now says *Ya tengo cuenta* ([`store/cocina-itacate-app-store.md`](../store/cocina-itacate-app-store.md) §5), then submit; (3) ✅ **sent about 00:45** (9 December), your word: *Changes in review*. **The neighbours' app on Play:** *App access*, *Content rating* and *Data safety* from [`store/cocina-itacate.md`](../store/cocina-itacate.md) §4 (Play still holds version 3's answers), the listing named *Wera, para vecinos*, the closed test's release with `itacate-1.0.1-7-produccion-google.aab`, then one submission; (4) ✅ **done 11 December, night** (your word). *Apply for production* on both; (5) **on Google's yes:** each closed test's release to production, Mexico only. Play's new question about precise location stays unanswered for now: it binds from 27 January 2027 (*The dates*).

✅ **7 December, 10:07 and 10:11: Apple approved both new apps, and each went public by itself** — *Wera, para vecinos* and *Wera Cocina* are in Mexico's App Store (your calls to release automatically). ⚠️ **One thing to look at: the neighbours' name in the App Store ends in a full stop** — *Wera, para vecinos.* Apple locks the name while a version is live, so if the full stop is a slip, it is fixed with that app's next version (*App Information*), not now. **What is left here:** step 2 (both closed tests on Google Play), step 4 (the third iPhone) and step 5 (the pass on real phones). **Step 5 now tests what anyone in Mexico can install**, so run it soon. A blocking bug is fixed over the air or with a new version. tu-wera.com's page for a kitchen now links the App Store; the store buttons on the rest of the site go up on the launch day, with Google's.

✅ **6 December, evening: the fix is in and the builds are made again — the freeze is now `d184edb`.** Apple had refused Wera Cocina's iPhone build 5 while processing it (`ITMS-90683`: a sentence about the phone's motion that Apple requires, missing in both apps). Since the fix, a session built every store build again and checked each one inside: **Wera Cocina** iPhone **1.0.0 (6)** and Android **7**, **the neighbours' app** iPhone **1.0.0 (5)** and Android **6**, and two new twins. Both iPhone builds are in **TestFlight**, so Apple has accepted them.

**Both iPhone apps are in Apple's review: Wera Cocina since 6 December, 18:33, and *Wera, para vecinos* since 23:26**, each set by you to ***Automatically release this version***. Each goes public the moment Apple approves it (your calls that evening; your rulings file has them). **So the pass on real phones (step 5) goes first, now, on the twins**: they carry the same code. If it finds a blocking bug before Apple answers, remove that version from review.

⏳ **Since 5 December, evening (`10.5b-vi-d`).** Both new apps' code is frozen at `4b923f6`. From now on, nothing reaches them except the fix for a blocking bug.

**Wera Cocina is ready.** A session built it for both stores and checked each file inside: version 6 for Google, build 5 for Apple (already in App Store Connect, from your command), and a twin for the third iPhone.

**The neighbours' app needs step 1 first.** Expo's *production* settings for that app lack three values that its *preview* settings (the test builds) have: the database's address, its public key and the support WhatsApp. So the two store builds made today would open and reach nothing.

A session tried to copy the values and was refused by its own permission check, so the copy is yours. Steps 2 and 3 for Wera Cocina can be done today, before step 1.

**1. The neighbours' app: three values, then two builds.** In Terminal.app, run this. It copies the three values without printing them:

```
cd /private/tmp/claude-501/s/151850200625/scratchpad/wt/itacate
npx eas-cli@27.11.0 env:list --environment preview --include-sensitive --format short | grep '^EXPO_PUBLIC_' | while IFS='=' read -r n v; do vis=plaintext; [ "$n" = EXPO_PUBLIC_SUPPORT_WHATSAPP ] && vis=sensitive; npx eas-cli@27.11.0 env:create --environment production --name "$n" --value "$v" --visibility "$vis" --scope project --type string --non-interactive < /dev/null; done
npx eas-cli@27.11.0 env:list --environment production --format short
```

The last line must list six names, three of them starting with `EXPO_PUBLIC_`. Then make the two builds:

```
npx eas-cli@27.11.0 build --platform android --profile production --non-interactive --no-wait
npx eas-cli@27.11.0 build --platform ios --profile production --auto-submit
```

The second build asks for your Apple sign-in, as today, and puts build 4 in App Store Connect when it finishes. Then tell a session: it checks both files inside before either goes to Google or Apple.

⚠️ **Build 3 of the neighbours' app, in App Store Connect since today, has no server: never choose it.**

⚠️ The folder above is a session's working copy. If it is gone (a restart can clear it), ask a session for a fresh one at `4b923f6`.

**2. Google Play: each app's closed test.** Your twelve testers get the real app here, after Google reviews the release.

- **First, if it is not done yet:** for both apps, paste *App content* from [`store/cocina-itacate.md`](../store/cocina-itacate.md) section 4 (*Data safety*, *App access*, *Content rating*).
- **Wera Cocina:** Play Console → **Wera Cocina** → *Test and release* → *Testing* → **Closed testing** → your testers' track → **Create new release**.
  - Upload `~/RetailerToolDev/wera-builds/cocina-1.0.0-7-produccion-google.aab`. **Never version 6**: it was built before the fix.
  - *Release notes*: paste *Wera Cocina — Release notes* from section 6, *The release builds*.
  - *Next* → *Save and publish*.
- **The neighbours' app** (*Wera* in Play Console, *Itacate* before): the same, with `~/RetailerToolDev/wera-builds/itacate-1.0.1-7-produccion-google.aab` (1.0.1, the blue splash — **not** 1.0.0 (6)) and *Wera — Release notes*. **Never upload** version 4 or 5.

**3. App Store Connect: each app sent for Apple's review.**

- **Wera Cocina:** ✅ **sent 6 December, 18:33, with build 1.0.0 (6)**, set to release automatically (your call). How, for the next app: App Store Connect → *Apps* → the app → the iOS version *1.0* (set *Version* to `1.0.0`, the builds' number).
  1. Under *Build*, choose the build a session names. It must be listed in **TestFlight** first: if the page says *Upload your builds*, Apple has not accepted one.
  2. Check the page against [`store/cocina-itacate-app-store.md`](../store/cocina-itacate-app-store.md): §2 the listing, §4 the age rating, §5 *App Review Information* (the demo account and the notes). Then check *App Privacy* against `store/cocina-itacate.md` §7.
  3. Under *Version Release*, choose how it goes public: ***Manually*** keeps it until you press *Release*; ***Automatically*** releases it on Apple's approval. Both apps are set to *Automatically* (your calls).
  4. *Save* → **Add for Review** → **Submit to App Review**.
- **The neighbours' app:** ✅ **sent 6 December, 23:26, with build 1.0.0 (5)**, named *Wera, para vecinos*, set to release automatically (your call). **Never builds 3 or 4.**

With *Manually*, an approval releases nothing and you press *Release this version*; the launch is 15 December at the latest.

**4. The third iPhone.** Send your tester the two twins, made from the same code as the store builds:

- Wera Cocina: https://expo.dev/accounts/wera-app/projects/cocina/builds/af9813b1-6125-4256-bafd-76ed6f7d287a
- The neighbours' app: https://expo.dev/accounts/wera-app/projects/itacate/builds/a198e3a1-b102-4983-87c8-3df56aab0b67

Both are from `d184edb`, as the store builds, and both expire on 20 December. The twins of 5 December are older code: don't send them.

**5. The pass on real phones.** You on your iPhone and your Android, your tester on theirs, run `10.5b-vi-c`'s script against the live database with your own test accounts.

- **Your Android** gets the store version from the closed test once Google approves it.
- **Your iPhone** gets it from TestFlight or from the twins.
- **A blocking bug** means a new build of that app, checked again, which replaces the one in Apple's review. **What is released is what passed.**

---

## Before Wera Cocina reaches your testers

✅ **26 November: you started sending your twelve both tests' links** — Wera Cocina's and Wera's (the neighbours' app). They get version 3 of each, the October builds: a map, nothing to sign into. The store versions with today's code come by 3 December (`10.5b-vi-d`), after the new look; meanwhile Google's 14 days run — ✅ **with all twelve in both since 28 November** (your word), so they end on 12 December (*The dates*).

⚠️ **Since 30 November the answers to paste are new, for both apps** (`10.5b-vi-a`, once you approve it and its pages
are live; the counts in item 3 below are the old ones): [`store/cocina-itacate.md`](../store/cocina-itacate.md),
section 4 for Play — *Data safety* with **13 types for Wera Cocina and 11 for Wera**, and *Content rating* —, and for
the App Store section 7 (Wera Cocina) and section 8 (Wera). Paste them in one sitting, **before either store version
reaches a tester**.

Your twelve testers have Wera Cocina's first build from Play — the map and nothing else. **Version 5,
built on 3 November (`10.4g-ii`), brings them everything since** — signing in, the kitchen with its
address, publishing, and Google's map and search — as a new store version, not an update.
**Six things are true before it: 1, 4, 5 and 6 are done; 2 and 3 are yours, in one sitting after `10.5b`** — your
ruling of 9 November: testers are asked once both apps do what we agreed, and `10.5b` changes the privacy forms again
(plans `10.4b-iv-b`,
`10.4d-i`, `10.4g-ii` and `10.5-iv-a-i`):

1. ✅ **The privacy page says what Wera Cocina holds** — published when `10.4b-iv-b` merged, with
   Wera Cocina's own deletion page; since 3 November it says her point on the map is kept only if she sets one,
   and since 4 November her page in Itacate and her photos (`10.5-ii`), what neighbours will see, and — that
   night — that the point where Google places her address is kept up to 30 days (`10.5-i-b-ii`). ⚠️ **Since 10 November, evening (`10.5b-iv-b`), it says less
   than the truth about her phone**: it says Wera Cocina keeps only her session there, and it now also keeps her kitchen, her
   offers, her reservations with who reserved each, and the handovers not yet sent. It gets that paragraph in `10.5b-vi`,
   before Wera Cocina reaches anyone — **do not send Wera Cocina's store version, or a production update, to your testers before then**.
2. ✅ **Made by a session on 3 December** (`10.5b-vi-b`): the account and *Cocina Demo*, its password in your Keychain
   (*Wera revisión — Wera Cocina*) — don't make another. As written before:
   **A demo account for Google's reviewers**, which must keep working. On a phone with Wera
   Cocina's test build: *Crear cuenta* with an email you control that is not your own (a new Gmail
   works) and a password you keep; register a kitchen — **Cocina Demo**, any trade, any address in
   the city; no point on the map is needed since 3 November. Keep both, and never delete the account.
   Not Wera's demo account: that one owns a shop.
3. **Play Console → Wera Cocina**, pasting from
   [`store/cocina-itacate.md`](../store/cocina-itacate.md): *App content → Data safety* (section 4,
   *Data safety — Wera Cocina*, with the delete link `https://tu-wera.com/eliminar-cuenta/cocina/` —
   ⚠️ since 4 November **eleven** types: *Photos* added (`10.5-ii`), answered *Users can choose*, and the
   other ten *required* — ⚠️ **since 4 November, night, *Precise location* too** (`10.5-i-b-ii`: every kitchen
   now keeps a point, hers or Google's for her address; it was *Users can choose*, so change it if that is
   what you pasted));
   *App content → App access* — Play may call it *Sign-in details* — with the demo account and the
   English line; and *Main store listing → Full description* (section 2: the old one says it shows
   only a map) — ⚠️ **since 6 November (`10.5-v-a`) both apps' descriptions open on their line and say no word of
   leftovers, and the *App access* note names *Publicar una oferta*: paste Itacate's description too**. ⚠️ **Since 5 November (`10.5-iv-a-i`), also *App content → Content rating***: two answers
   change for Wera Cocina — *Users interact or exchange content with other users* **Yes**, and *Shares the user's
   location with others* **Yes** — because Itacate now shows each kitchen, its address and what it publishes
   (section 3 there). Then send the changes for review (*Publishing overview*).
4. ✅ **Done by your word of 6 November** — *"The privacy email: reading it is enough. The only accounts are my own tests."* Nothing to send: anyone who signs up from now on reads the privacy page as it stands. Kept for the record:
   **The privacy page's email — one, for both apps' accounts** (since 5 November: `10.5-ii`, `10.5-i-b-ii` and `10.5-iv-a-i`;
   it replaces the text of 4 November and covers it): the privacy page's section 11 promises every account an email before a
   change about what is used applies, and its section 4 one before Itacate shows a kitchen — since `10.4g-i` Google receives,
   on both phones, what a fonda types while she looks for her address, her address to show it on the map, and the point under
   the pin while she sets one; since `10.5-ii` the app takes photos, which neighbours see; since `10.5-i-b-ii` the point where
   Google places her address is kept up to 30 days; and **since `10.5-iv-a-i` Itacate shows each kitchen to the neighbours who
   sign in to it**, and asks a neighbour for her location (used on her phone alone) or her postal code (asked of Google). Today
   the only accounts are yours — the three kitchens on the live database are your tests (read 5 November) — so send it to them
   (or tell a session it is enough that you read it here). **Before a photo or a kitchen reaches anyone but you**: before Wera
   Cocina's version 5 reaches your testers, and before Itacate's first `production` update. The text, from the address you use
   for Wera:
   > **Asunto:** Cambió el aviso de privacidad de Wera Cocina e Itacate
   >
   > Hola: actualizamos el aviso de privacidad de Wera Cocina e Itacate (tu-wera.com/privacidad/cocina-e-itacate).
   > Desde la próxima versión de las apps:
   >
   > **Google.** Wera Cocina usa los servicios de Google en Android y en iPhone. El mapa es de Google.
   > Mientras escribes tu dirección, le enviamos a Google lo que escribes para sugerirte direcciones; si
   > eliges una, con ella llenamos tu dirección, que puedes corregir. Para mostrar tu cocina en el mapa, le
   > preguntamos a Google por tu dirección y guardamos, hasta 30 días, el punto donde la ubica y, si elegiste
   > una sugerencia, el identificador de ese lugar; una vez por semana, mientras usas la app, se lo volvemos a
   > preguntar y guardamos la respuesta nueva en lugar de la anterior. De lo que Google responde no guardamos
   > nada más. El punto exacto en el mapa es opcional: si lo pones, se usa el tuyo, y cuando dejas de mover el
   > mapa le enviamos a Google el punto que queda bajo el pin, para avisarte si está en otra calle. Guardamos tu
   > dirección como la dejas y, solo si lo pones, el punto donde dejas el pin; si después cambias tu dirección,
   > el punto de Google se borra, y si cambias la calle o el número, también el tuyo. Google lo trata según su
   > propio aviso, y el uso de Google Maps en la app se rige por nuestros términos de uso
   > (tu-wera.com/terminos/cocina-e-itacate). Ya no usamos LocationIQ ni la búsqueda de Apple.
   >
   > **Tu página en Itacate y tus fotos.** Puedes armar la página que verán los vecinos en Itacate: una foto de
   > portada, tu color, una frase, tu logo y tu enlace de Google Maps, y una foto de cada platillo que
   > publiques. Todo es opcional. La app te pide la cámara solo cuando tocas *Tomar foto*, y de tus fotos solo
   > recibe la que eliges; antes de subirlas les quita los datos de dónde y cuándo se tomaron. Se guardan en un
   > almacén privado. Si eliminas tu cocina, sus fotos dejan de estar al alcance de nadie en ese momento y las
   > borramos en un máximo de 30 días.
   >
   > **Lo que ven los vecinos en Itacate.** Itacate, la app de Wera para vecinos, muestra las cocinas que tienen
   > algo publicado, de la más cercana a la más lejana. De tu cocina, los vecinos que entran con su cuenta pueden
   > ver tu página, el nombre de tu cocina, su giro, tu dirección y dónde queda en el mapa —tu propio punto, si lo
   > pusiste, o el punto donde Google ubica tu dirección—, qué tan lejos les queda, lo que publicas mientras está
   > en oferta, con la foto de cada platillo, y tu cocina durante los 14 días que siguen a cada publicación, con
   > cuándo y qué sueles publicar. Si pasan 14 días sin que publiques, tu cocina deja de aparecer.
   >
   > **Si usas Itacate.** Te pide tu ubicación solo mientras tienes la app abierta, y la usa solo en tu teléfono
   > para ordenar las cocinas por cercanía: no nos llega. Si no se la das, puedes escribir tu código postal, y tu
   > teléfono le pregunta a Google dónde está. Para decirte qué tan lejos te queda una cocina sin punto en el mapa,
   > tu teléfono le pregunta a Google por la dirección de esa cocina.
   >
   > Si tienes dudas, escríbenos a privacidad@tu-wera.com. — Wera
5. ✅ **Done by you on 6 November** (both store versions — *When the stores approve Wera*, step 1). Kept for the record:
   **Your command for Android's store version of Wera** — ⚠️ **it now carries two changes, not one**:
   Wera reading the shop open in it alone (29 October), and a price set with or without signal (`8i`,
   1 November), because an update carries everything merged into Wera since the last one. So run it
   after your look at *Vender → a price with no signal* (*What only you can judge*). A session's is
   refused:
   ```
   ! bash docs/runbooks/ship-an-update.sh production "Wera lee solo la tienda abierta, y un precio con o sin señal" --only android
   ```

6. ✅ **Done by you on 9 November** — and asked again the same day as each app: Google answers Wera Cocina and
   Itacate, test builds and store versions alike, and still refuses any other app. Kept for the record:
   **Let Google's Android key answer the search — found on 5 November (`10.5-iv-a-i`).** Asked from this Mac exactly as
   each app asks, **Google's Android key refuses Places and Geocoding — for Wera Cocina and for Itacate**. It gets past the
   app check (with a wrong signature Google answers *API_KEY_ANDROID_APP_BLOCKED*; with each app's own, *API_KEY_SERVICE_BLOCKED*
   — the key's list of services) and then says it may not use those two. The iPhone key answers both apps, which is why your
   iPhone's search works. So **on Android, Wera Cocina's address search has never worked** — and your testers' version 5 is
   Android — and Itacate cannot place a kitchen with no point or a postal code. Step 2 of *Google's search for Wera Cocina*
   (3 November) is not in effect. Two minutes: console.cloud.google.com → *APIs & Services → Credentials* → **Mapa Android —
   Cocina e Itacate** → *API restrictions* → tick **Places API (New)** and **Geocoding API**, keeping **Maps SDK for Android** →
   *Save* (Google may take a few minutes). Leave *Application restrictions* as they are. Then tell a session: it asks Google
   again the same way and records the answer. No new build and no update: the apps already send the key.

⚠️ **Since 18 November (`10.9c`) version 5 is no longer the file**: the camera and printing changed what is inside Wera Cocina, so a version 5 your testers installed would take no update after it. The store version comes from a new build, made with the public release (`10.5b-vi`) or when you ask for one sooner. The steps below stay the way to send one.

**Then version 5 reaches your testers** — after `10.5b` (your ruling of 9 November); the session that takes it says
whether version 5 is still the file. Play Console → **Wera Cocina** → *Closed testing* → its track →
**Create new release** → upload `~/RetailerToolDev/wera-builds/cocina-1.0.0-5-produccion-google.aab` →
the release notes from [`store/cocina-itacate.md`](../store/cocina-itacate.md), section 6 → *Next* →
*Save* → send it for review (*Publishing overview*). No update could bring it instead: the version
your testers have was built before three changes inside the app — Wera Cocina's own search piece
(`10.4d-i`), its icon and launch screen (`10.4d-ii`) and Google's map settings (`10.4g-i`) — so the
update command refuses (*this update would reach no phone*) until they install version 5, and with it
they get everything at once. **My recommendation:** send it after your look at *Wera Cocina → address
first* on your iPhone — your test build runs the same code as version 5 — so your testers never meet
something you would have caught first. Once they have it, later updates go the usual way — your command:
```
! bash docs/runbooks/ship-an-update.sh production "…" --app cocina --only android
```
⚠️ **Never send version 4** (`cocina-1.0.0-4-produccion-verde.aab`, `10.4d-ii`): it searched with the
phone's own geocoder, which Google's replaced. **The iPhone's store version** (build 4,
`cocina-1.0.0-4-produccion-google.ipa`) waits for its App Store record (`10.5b`); its privacy answers
are written ([`store/cocina-itacate.md`](../store/cocina-itacate.md), section 7).

---

## Photos of a shop or a kitchen that no longer exists

Both privacy pages promise it: when a shop or a kitchen is deleted, its photos stop being visible at
once, and **we delete them by hand within 30 days**. The database cannot delete a photo by itself, so
`10.5-ii` wrote the hand: `bash docs/runbooks/delete-orphan-photos.sh` lists every photo whose shop or
kitchen is gone (it deletes nothing), and with `--delete` it deletes them. **Since 20 November (`10.9i-ii`)
it also lists a living kitchen's photos that nothing uses any more, over a day old** — a cover Wera
Cocina could not delete with no signal, or one replaced with a build from before that change; Wera Cocina's
privacy page says we delete those by hand in our monthly round. A session can run the list; deleting is a
write to the shop, so it is yours:
```
! bash docs/runbooks/delete-orphan-photos.sh --delete
```
The plan's dated obligations hold it every 30 days (first: 4 December). On 4 November it found 4 photos,
none of a deleted business; on 20 November, after `10.9i-ii`, 12 photos, none of a deleted business and
none that nothing uses. If you would rather nothing ever depend on remembering it, a database change
could delete a business's photos the moment it is deleted — ask a session to draw it for you.

## Itacate's iPhone build, with app links

`10.9c` (18 November) gave Itacate links on tu-wera.com. On an iPhone that is a permission Apple gives the app — *Associated Domains* — and only your Apple sign-in can add it to Itacate's test profile, so the iPhone build a session started stopped there (*"doesn't include the Associated Domains capability"*). Two steps, both yours:

1. ✅ **Done 18 November** (build `de2ae178`, read inside: the link permission, the camera sentence, your two iPhones and your tester's). **The iPhone build — in Terminal.app** (it asks for your Apple ID, its password and the six-digit code; say **yes** when it offers to turn on *Associated Domains* and to make a new profile, and keep **every iPhone** ticked when it lists them):
   ```
   cd /private/tmp/claude-501/-Users-bernardoserafin-RetailerToolDev-RetailerManagementTool/34f55bca-bf43-4517-a75c-6a92bf9e9179/scratchpad/wt/itacate && npx eas-cli@27.10.0 build --platform ios --profile preview
   ```
   It uploads and builds on Expo (about twenty minutes, more when the queue is long), then prints the build's page: open that page on your iPhone and install, as before. Tell a session it is done; it reads the build and records it. ⚠️ That folder is a session's working copy: if it is gone (a restart of the Mac can clear it), ask a session for a fresh one.
2. ✅ **Done 12 December — Play's keys for the neighbours' app.** Play signs what it installs with keys of its own, and Play Console warned you: *1 domain not verified*. A session read them in your Play Console (*Protected with Play* → *App signing*): three, one for phones up to Android 16 and two for Android 17 and later. All three are in the site's file. **A phone that already has the app checks the site again when the app is updated or reinstalled.**
3. ✅ **Done 13 December — the map on Android 17.** Google's map key only answers to the signatures on its list, and the two new ones of each app were missing. You asked a session to add them from your Chrome: Google Cloud → *Credentials* → *Mapa Android - Cocina e Itacate* now lists eight, the four from before and these:

   | Package | SHA-1 |
   |---|---|
   | `mx.wera.vecino` | `48:D4:E7:ED:0C:6F:C5:89:53:3B:58:62:94:20:A1:21:EE:92:08:36` |
   | `mx.wera.vecino` | `E2:45:6B:93:B3:B3:F4:57:0E:37:B1:C0:A7:C3:99:EF:BA:93:7F:02` |
   | `mx.wera.cocina` | `0D:DC:05:97:74:E7:17:41:41:63:BF:B3:1A:9D:EB:B5:6C:FD:6B:3F` |
   | `mx.wera.cocina` | `83:46:F2:82:56:E2:14:EE:C0:0A:17:40:08:45:43:3C:EC:2A:04:45` |

   They are not secrets. The key was asked again with each of the eight: all accepted. The map itself has not been seen on a phone with Android 17 yet. Play Console's warning from step 2 is gone too: *All links working*.

## Itacate's sign-in

✅ **Done 4 November** — you ran it (*both settings hold*), a session read both back with `--check`, and the
update went out the same morning. Kept as the record.

Itacate's sign-in (`10.5-iii-a`) needs two settings outside the code, and a session is not allowed to
make either — so they are **one command of yours**, which changes nothing else and prints no secret:
```
! bash docs/runbooks/set-itacate-sign-in.sh
```
1. **Itacate's Expo project gets the three values its sign-in reads** — the database's address and key,
   and your WhatsApp number for *¿Olvidaste tu contraseña?* — copied from Wera Cocina's project. Without
   them nothing can be sent to Itacate's phones.
2. **Supabase's sign-in settings learn Itacate**, beside Wera and Wera Cocina: without it *Continuar con
   Apple* is refused, and *Continuar con Google* opens Google and never comes back. Everything already
   there stays.

It ends with *both settings hold*. Then tell a session: it sends the update to Itacate's test build and
watches it arrive. Since `10.5-iii-b` *Eliminar mi cuenta* is in Itacate too, so the store version — the
one your closed testers have — may get both, when you choose: *Itacate's way out*, next.

## Itacate's way out

*Eliminar mi cuenta* is in Itacate since `10.5-iii-b` (4 November): a neighbour who owns nothing just
confirms; whoever alone owns a kitchen or a shop types each one's name, as in Wera Cocina. Nothing here
blocks anything; each step is yours because it needs your accounts.

**A. Before Itacate's first iPhone build — Apple's portal, once.** ✅ *"I think I did it"* (your word, 9 November). **The proof, when you like** (about ten minutes, with a session): *Testing a deletion with Apple, safely* (*Turning on Entrar con Apple*), with Itacate as the app being tested. If Wera is still listed afterwards, or the session reads Apple's refusal in the function's log, the grouping did not take. ⚠️ Not in the order this paragraph gave until 12 November — your Apple ID opens your own account. What it was for: So that deleting an account made with
Apple tells Apple, as Wera Cocina does since you grouped it on 30 October: developer.apple.com/account →
*Certificates, IDs & Profiles* → *Identifiers* → `mx.wera.vecino` → *Sign In with Apple* → *Edit* →
*Group with an existing primary App ID* → `mx.wera.app` → *Save*. `mx.wera.vecino` is in that list since
Itacate's first iPhone build (9 November). Until it is done, a deletion from an iPhone
still deletes the account — Apple just isn't told, and Wera stays listed in that person's Apple settings.

**B. When you want your closed testers' Itacate to have the sign-in and the way out** — ✅ **your ruling of 9 November:
after `10.5b`, with Wera Cocina's Play steps, in one sitting.** Four steps, in
this order. ⚠️ **Since 5 November (`10.5-iv-a-i`) Itacate shows the kitchens near you**, and Play's form changed with it
(*Data safety — Itacate*: one more type, *Approximate location*; and the content rating) — the map did not change it (read
again on 8 November); `10.5b` does, with a device identifier for push. I recommend doing these four after your look at the list (on your iPhone, 9 November ✅)
and after the privacy page's email (*Before Wera Cocina reaches your testers*, item 4): the list shows your testers the
kitchens on the live database.

1. **The three values for the store version**, the same command as before; it adds only what is missing
   and prints no secret:
   ```
   ! bash docs/runbooks/set-itacate-sign-in.sh
   ```
   It ends with *both settings hold*.
2. ✅ **Made by a session on 3 December** (`10.5b-vi-b`), its password in your Keychain (*Wera revisión — Wera, para
   vecinos*) — don't make another. As written before:
   **Itacate's demo account for Google's reviewers**: in Itacate on your iPhone (its test build), *Crear
   cuenta* with an email of yours that has no shop or kitchen (a new Gmail, or `you+itacate@gmail.com`),
   and a password. ⚠️ Not your own login and not Wera Cocina's demo account: in Itacate, *Eliminar mi
   cuenta* would name their businesses, and a reviewer who deleted it would end that app's way in too.
3. **Play Console → Itacate → App content**: *App access* and *Data safety*, pasted from
   [`store/cocina-itacate.md`](../store/cocina-itacate.md) (*App access — Sign-in details*, Itacate's
   part, with the demo account's email and password, and *Data safety — Itacate*). *Save*; Play may
   review it.
4. **The update to your testers** — yours, as for Wera Cocina:
   ```
   ! bash docs/runbooks/ship-an-update.sh production "Itacate: entra con tu cuenta y elimínala si quieres (10.5-iii-b)" --app itacate
   ```

## A written question to Google, before Itacate's map

✅ **Google answered on 12 November, and refused nothing.** It gives guidance, not a confirmation (*"Google Support cannot provide formal legal advice … or provide written compliance confirmations"*). **Question 1** (the listings clause): showing *"your own registered, independent business partners or merchants on a Google map as part of your specialized marketplace workflow is a standard integration pattern"*, as long as the app is not a general directory — your reading of 6 November. **Question 2** (the 30-day copy): coordinates up to 30 days and Place IDs without limit, nothing else of Google's kept — what we do; it did not say whether that point may be sent to other neighbours' phones. **Question 3**: a plain yes — distance on her phone, ordering by it, and hiding what is past 1.5 or 3 km. **Question 4** (her phone's own lookup): allowed, but Google's credit must still show — and Itacate shows none when the list covers the map or on a kitchen's page. **Two questions for you came out of it**, and you ruled both on 19 November, evening: the list stops at 3 km (*"let's proceed with the 3km"* — the recommendation, no limit for the pilot, declined), with *Buscar en esta zona* added at your question; and the list and the pages say *Google Maps*, small and grey (*"agree"*). Both built on 20 November (`10.5-iv-b-iii`). The full reply is in your private notes' rulings log. What follows is the record of how the question was sent.

✅ **Sent by you on 5 November, evening.** ✅ **And on 6 November you ruled the clause yourself**: read as its heading says, and
Itacate's map built as you chose it (C, `10.5-iv-b`) without waiting for the reply. When Google answers, paste its reply to a
session: if it refuses something, what changes is yours to rule then; the 1.5 and 3 km limits on the list waited for it (it refused nothing; the list stops at 3 km since 20 November). What
follows is how it was sent, kept for the record.

For `10.5-iv-b` (Itacate's map) — your word of 4 November, night: before Itacate draws kitchens on Google's map, ask Google
in writing how it reads its *listings or directory* clause, and the two other things the plan's decisions block names.
Itacate's list (`10.5-iv-a-i`) goes ahead meanwhile; the map waits for the answer. **Your hands, in English, about ten
minutes:**

1. **console.cloud.google.com/google/maps-apis/support** (*Google Maps Platform → Support*), signed in with the account that
   owns the project with the map keys. In the top bar, pick that project.
2. **Create case** → an issue type that is not billing (a technical or general question) → the lowest priority (*Low impact
   — service fully usable*).
3. **Subject:** `Terms question: our own registered kitchens on a Google map — caching, drawing and distance`
4. **Description:** the text below, as it is. *Submit*. If a screen offers Email or Chat, pick Email. Keep the case number
   and the emails.
5. **Tell a session what comes back** (paste it): it goes into the plan's decisions block, beside your ruling on the clause.

⚠️ Standard support is free with the billing account and answers within about a day on weekdays, in English only (Google's
*Google Maps Platform Support* page, read 4 November). ⚠️ **Google's own FAQ says its engineers *"are not qualified to offer
legal advice"***, so the answer may be *ask your own counsel* — an answer too, and the decisions block's recommendation
stands without it. A support reply does not change the terms (only an amendment signed by both does), but it is the written
record your word asked for. If the form refuses the text's length (3,457 characters), a session shortens it; if the form
itself fails, Google's web form, support.google.com/cloud/contact/maps_technical_support, takes 1,000 characters per box.

```
Hello,

I build two apps for Mexico City on Google Maps Platform, in this project:
- Wera Cocina, for small kitchens (fondas) that sell their unsold meals. Each kitchen registers with us and types its own business address; Places Autocomplete (New), Place Details (Essentials) and the Geocoding API help her find it, on Google's map (Maps SDK for Android and iOS).
- Itacate, for neighbours, who see the kitchens near them, reserve a meal and collect it in person.

What we do today:
1. For each kitchen we store the latitude/longitude Google returns for that kitchen's own address, with the Place ID when she picked a suggestion, and nothing else from the response. It is a temporary copy: refreshed from the kitchen owner's phone at most once a week while she uses the app, and deleted by a nightly job before it is 30 days old. If she sets her own point on the map, we use hers instead.
2. Itacate shows a neighbour a list, with no map, of the kitchens with something on offer: the straight-line distance from her to each kitchen, computed on her phone (her location never leaves her phone). The list is ordered on her phone: by default what she can pick up now comes first, nearest first within that; she can also sort it by distance alone or by price. A kitchen's position is its own point, else the stored copy from (1), else her phone geocodes the kitchen's address for her alone, kept only while the app is open. A neighbour who does not share her location types her postal code, and her phone geocodes it.

What we plan: draw each kitchen as a marker on a Google map in Itacate (Maps SDK for Android and iOS), at the same point, so neighbours can browse the kitchens across the city, with the list from (2) sliding over the map.

None of the kitchens comes from Google: each is a business that registered with us and gave us its own address. We import nothing about places from Google (no names, ratings, photos or opening hours) and show no Google listings or ads.

Our questions, under the Terms of Service and Service Specific Terms in force today:

Q1. Section 3.2.3(d)(iii) of the Terms prohibits using the Core Services "in a listings or directory service". Is a marketplace of our own registered kitchens, each drawn on a Google map at the point Google geocodes for its own address, a "listings or directory service" in that sense? If it is, is the list in (2), which shows no map, one as well?

Q2. Service Specific Terms 14.3 (Places API) and 6.3.1 (Geocoding API) allow caching latitude/longitude values for up to 30 consecutive calendar days. Does that allow (1), keeping on our server the point for each kitchen's own address for less than 30 days, and sending that cached point to other end users (the neighbours) to draw the kitchen's marker on a Google map and to compute its distance?

Q3. Section 3.2.3(c)(iv) prohibits using latitude/longitude values from the Places API "as an input for point-in-polygon analysis". Does computing on the neighbour's phone the distance from her to each kitchen's point, and ordering the list by it, fall under that prohibition? Would hiding the kitchens more than 1.5 km or 3 km away from her fall under it?

Q4. Is the neighbour's own lookup in (2), her phone geocoding a kitchen's address or the postal code she typed, for her alone, not stored after the app closes and shown in a list with no map, permitted?

We would be grateful for a written answer we can keep with our records.

Thank you.
```

## Google's search for Wera Cocina

✅ **Done 3 November, for `10.4g-i`** — steps 1–5 by you (your word), step 6 by a session the same day: you pasted the iPhone key into the conversation, so it went into Expo from there, and its lock was tried — Google answers it for Wera Cocina and Itacate and refuses it for any other app. Kept as the record. ⚠️ **Measured 5 November (`10.5-iv-a-i`): step 2 is not in effect** — the Android key refuses Places and
Geocoding for both apps, so Wera Cocina's search has never worked on Android (*Before Wera Cocina reaches your testers*,
item 6, has the fix). ✅ **In effect since 9 November** — you ticked the two services, and Google answers both apps on
Android. Your ruling: Wera Cocina on
Google on both phones. Everything is inside the free amounts Google gives each month; the alert and the limits are there so it
can never cost money by surprise. ⚠️ I have not seen these consoles: a label may read a little differently.

**In Google Cloud** (console.cloud.google.com, the same project as Android's map key and Wera's sign-in):

1. **Switch on three services.** *APIs & Services → Library*, search each one and press *Enable*: **Places API (New)** (not the
   one called just "Places API"), **Geocoding API**, **Maps SDK for iOS**.
2. **Let the Android key use two of them.** *APIs & Services → Credentials* → open **Mapa Android — Cocina e Itacate** → under
   *API restrictions* also tick **Places API (New)** and **Geocoding API** (keep Maps SDK for Android) → *Save*. Leave
   *Application restrictions* as they are.
3. **Make the iPhone key.** Same page → *Create credentials → API key* → open it: name **Mapa iPhone — Cocina e Itacate**;
   *Application restrictions* **iOS apps**, adding `mx.wera.cocina` and `mx.wera.vecino`; *API restrictions* → *Restrict key* →
   **Maps SDK for iOS**, **Places API (New)**, **Geocoding API** → *Save*, and copy the key.
4. **The alert.** *Billing → Budgets & alerts → Create budget* → **Alerts only** (not *Spend cap enforcement*: it covers only
   Gemini and Cloud Run) → name **Mapas** → *Next*; leave *Scope* as it comes, every *Savings* box ticked (so Google's free
   amounts don't count as spending) → amount **US$1** (or MXN 20 if it shows pesos) → keep the thresholds and *Email alerts to
   billing admins and users* → *Finish*.
5. **The limits** — worth doing: the iPhone key ships inside the app, and a limit is the only thing that stops spending.
   *Google Maps Platform → Quotas*: **Geocoding API**, *Requests per day* **300** and *per minute* **60**; **Places API (New)**
   has a row per kind of request — *Autocomplete* and *GetPlace* **60** a minute each, and any row that says *per day* **300**.
   At 300 a day no service can pass its free amount in a month (31 × 300 = 9,300); the pilot uses about 10–25 a day.

**In Expo** (expo.dev → **wera-app** → *Settings → Environment variables → Add*):

6. ✅ **`GOOGLE_MAPS_IOS_API_KEY`** — done by a session on 3 November: the iPhone key, *Sensitive*, *preview* and
   *production*, the organization's, as the Android key was on 27 October. An iPhone key ships inside the app anyway, so
   having pasted it is no harm; its lock (step 3) and the limits (step 5) are what protect it.

---

## A free account for Wera Cocina's address search

✅ **Done 31 October; retired 3 November** — Wera Cocina's search is Google's since `10.4g-i`, so
nothing reads the token any more. You may delete `EXPO_PUBLIC_LOCATIONIQ_TOKEN` from Wera Cocina's Expo
settings and close the LocationIQ account whenever you like; nothing breaks either way. Kept as the record.

For `10.4c`, your ruling of 31 October. The search box that suggests addresses as a fonda types
uses **LocationIQ**, a service built on OpenStreetMap's open data, whose terms let us keep what it
answers and which publishes a processing agreement. Its free plan is enough for the pilot.

⚠️ I have not seen this console; a label may read a little differently.

1. **locationiq.com → Sign up**, with your email, on the free plan.
2. **In its dashboard, copy the access token** it made for you.
3. **Paste it into the conversation** when you start `10.4c`'s session. A session puts it in Wera
   Cocina's Expo settings, as it did your support number. It is made to sit inside an app, so it
   is not a password — but it still never goes into this public repository.

---

## Putting Wera on Google Play's closed test

✅ **Done — Google approved the test by 22 October, your twelve testers had joined by 24 October, and you applied
for production on 9 November.** Kept as the record.

Google will not let a personal account publish an app until **12 people have been opted in to a
closed test for 14 days in a row**. Nothing about it is public: only the people on your list
can see the listing or install the app. Everything you paste is in
[`store/google-play.md`](../store/google-play.md), in the order Play Console asks, and the
pictures are in `store/google-play/`.

**The store build has the cow**, and since the evening of 13 October a newer one also drops
three permissions Wera never used; it does not wait for Apple sign-in. Neither Google nor
your testers ever see Expo's blue "A". **All six steps can start now**: the store file is in
your Downloads folder, and step 4 names it.

Once it is uploaded, Google reviews the first release before anybody can join (hours,
sometimes up to seven days). You do not need all twelve testers to upload: each tester's 14
days start the day they join.

⚠️ **Two things to know before you upload:**

- **Uploading the app in step 4 makes `mx.wera.app` permanent** on Google's side. A package
  name can never be changed, deleted or used again.
- **A pilot phone must not install the Play version.** It is the same app to Android, so the
  phone would have to uninstall the pilot build first, and the Play version does not take the
  pilot's measurements. A pilot member can be a tester on a different phone.

1. **Google sign-in for everybody** — step 7 of *Putting tu-wera.com up*, above, if you have
   not done it. Until then a tester who taps *Entrar con Google* is refused.
2. **Make the demo account**, which Google's reviewers sign in with. On your iPhone, with
   signal: *Ajustes → Cerrar sesión*, then *¿No tienes cuenta? Crear una* with an address you
   can read (your Gmail with `+wera` before the `@` works) and a password you will give to
   Google. Create a shop called *Tienda Demo*, take a giro's products, record two sales. Sign
   out and back in with Google: your own shop comes back. This is also the first email
   sign-up anybody has made on the live project, which *What only you can judge* asks you to
   try.
3. **Play Console → Create app**, then *Dashboard → Set up your app*. Paste sections 1 to 4
   of `store/google-play.md`: the listing, the store settings and every *App content* form.
   The demo account's email and password go in *App access*. The icon and the wide picture
   in `store/google-play/` are the cow's since 13 October.
4. **Closed testing → Create new release.** Upload
   `~/Downloads/wera-tienda-1.0.0-7-primer-dia.aab`, the newest store build, made on 21
   October with the first day (it is also on expo.dev under *Builds*, the newest Android one
   marked `production`, until 20 November). ⚠️ Not the `-3-`, `-4-` or `-5-` files beside it,
   which are older builds that today's updates can no longer reach; if you already uploaded
   one of them, make a new release with this one. Accept
   *Play App Signing*. Countries: **Mexico** only. Testers: a list with the Gmail addresses.
5. **Send for review.** When Google approves it, *Closed testing → Testers* shows a link:
   *Copy link*, and send it to each tester. They open it signed in to the Gmail on your list,
   tap *Become a tester*, and install Wera from Google Play.
6. **Tell a session the day the twelfth tester joins.** The 14 days end two weeks after that,
   and the date goes into the plan so nobody has to remember it. Then *Dashboard → Apply for
   production* opens, and Google asks how the test went: section 7 of the same file lists the
   questions, so keep a note of what the testers tell you. ✅ **Twelve on 24 October: it opens
   7 November.**

Add a tester later in *Closed testing → Testers*; nothing restarts for the others. A tester
who leaves and comes back starts their own 14 days again.

---

## Putting Wera on the App Store

Apple reviews each version before anybody can download it, usually within a day or two.
Everything you paste is in [`store/app-store.md`](../store/app-store.md), in the order App
Store Connect asks, and the pictures are in `store/app-store/`. **The store build is made:**
build 3 (EAS `d0246560`, 21 October, from your Terminal), with Sign in with Apple and the
same update runtime as your iPhone's, so a fix sent over the air reaches both.

✅ **Apple approved Wera on 5 November with *Continuar con Apple* on the account screen** (Apple
requires it next to Google's). Steps 1, 2, 3 and 5 of *Turning on Entrar con Apple* were done before;
step 4 turned out to be owed to nobody (12 November).

1. **The record.** appstoreconnect.apple.com → *Apps* → **+** → *New App*: iOS, name
   `Wera: tu tienda`, Spanish (Mexico), bundle ID `mx.wera.app`, SKU `wera-mx` (it can never be
   changed), full access. Make it before step 2, or EAS makes one with its own name and SKU.
2. **Upload the build**, in Terminal.app. It asks for your Apple ID and a code, and offers to
   make an App Store Connect key: say yes.

   ```
   cd ~/RetailerToolDev/RetailerManagementTool/app && npx eas-cli submit --platform ios --id d0246560-c3ae-4bcc-b3ad-4d364e01dc29
   ```

   Apple processes it for 5 to 30 minutes, then emails you. ⚠️ **Do not install it on your own
   iPhone through *TestFlight*:** your iPhone is a pilot phone, and like the Play version on a
   pilot Android, the store version replaces the build that takes the pilot's measurements.
3. **The pages**, sections 2 to 8 of `store/app-store.md`: app information, price (free, Mexico
   only), the version page, age rating, app privacy, and review information with the demo
   account's email and password (the same account Google's reviewers get). Pictures, in file
   order, from the folder that matches the box's title: a **6.5-inch** box takes
   `store/app-store/iphone-6.5/`, a 6.9-inch one `iphone-6.9/`, a 6.3-inch one `iphone-6.3/`.
   One large box filled is enough; Apple scales it for the smaller phones. The wrong size is
   refused as *"File dimensions are invalid"*.
4. **The version page → *Build* → choose 3 → *Add for Review* → *Submit for Review*.** Apple
   answers by email. If it refuses something, give a session its words.

---

## When the stores approve Wera

✅ **Both stores: *Wera: tu tienda* is on the App Store in Mexico since 5 November and on Google Play in
Mexico since 11 November** (your words; Apple's record read on 6 November, Play's public listing on 11
November). Nothing here waits on you any more but the list at the foot.

1. ✅ **Sent by you on 6 November, evening** (`0b53a0d`, both stores — iPhone group `6872e4aa`, Android
   `357313b0`). Each store version takes it on its second open. Kept for the record: what waited
   went to the store versions in one command, yours (a session's permission check refuses an update to
   the store channel). From a clean `main`, in a terminal:

   ```
   bash docs/runbooks/ship-an-update.sh production "Wera: lo que esperaba la aprobación de Apple — tu tienda sola y precios sin señal (5R-e)"
   ```

   It brings the iPhone's store version up to date — *Conoce Wera*, *Crear Nuevo Proveedor*, the
   pause of *Te lo compro*, Wera opening shops only, *Eliminar mi cuenta* naming every business —
   and gives **both** store versions two changes that no store version has yet: every screen
   reading only the shop open in it, and setting a price without signal. Nobody notices either
   unless an account has a shop and a kitchen, or sets a price offline. A session dry-ran it on
   6 November: both stores' builds take it. Then open the store Wera, close it completely and
   open it again. (Android's store version got the first five as they went out, the last on
   29 October.)
2. **Google:** ✅ **approved 10 November, live 11 November.** You applied on 9 November; on Google's
   approval you released it yourself in Play Console — *Production*, Mexico only, the build your testers
   had (version 7) added from the library, with the release notes in `store/google-play.md` section 8.
   Nothing had to be built or updated first. Every fix still reaches it over the air, as on the iPhone.
3. **If a store refuses something**, paste its words to a session.

**Still yours from 21 October, none of them blocking the review:**

- ✅ **Sign in with Apple, for real** — seen working on 12 November, a deletion included.
- ✅ **The notice email** of that section's step 4 — owed to nobody: the only account made before
  14 October is yours (read 12 November).
- ✅ **Google sign-in for everybody** — *In production* (your word, 9 November).
- **How a pilot shop installs Wera** — from its store, since 12 November; the test build only for a phone you want
  measured (*When a shop that is not yours is live*).
- **Supabase Pro** — the day before a shop that is not yours starts keeping its real records (the same page says how).

---

## Wera 1.1 in both stores

✅ **Submitted to both stores, 18 November** — your word: *"Both consoles done, 1.1 submitted"*. Wait for both emails. ✅ **Ready, 18 November, night.** Both store versions were built from one commit and read inside. The iPhone's, **1.1.0 (4)**, was sent to Apple — wait for Apple's email that it is processed (5 to 30 minutes) before App Store Connect lists it. The Android's is the file **`wera-tienda-1.1.0-8.aab`** in `~/RetailerToolDev/wera-builds/` on this Mac. **These steps are yours, about twenty minutes.** Every word to paste is in section 9 of [`store/app-store.md`](../store/app-store.md) and [`store/google-play.md`](../store/google-play.md).

**Why 1.1 at all:** a phone that installs Wera from a store runs that version's own code on its first open — 1.0's is
from 21 October, with *Te lo compro* in Merma and no tour. 1.1 opens on today's code, waits a few seconds for anything
newer, and its camera question no longer names *Te lo compro*. ⚠️ **From the moment the 1.1 builds exist, an update
reaches 1.1 only** — a phone on 1.0 takes 1.1 from its store first.

**App Store Connect** (appstoreconnect.apple.com) — once Apple's email says the build is processed:

1. *Apps* → *Wera: tu tienda* → in the left column, the **+** beside *iOS App* → type `1.1.0` → *Create*. Apple copies
   1.0's description, keywords, screenshots and review information into it.
2. ***What's New in This Version*** — paste section 9's block.
3. ***Build*** — the **+** beside it → **1.1.0 (4)** → *Done*.
4. ***App Review Information → Notes*** — paste section 7's block again (it now mentions the tour a new phone opens).
   The demo account stays as it is.
5. ***App Store Version Release*** — **recommended: *Automatically release this version***, so nothing waits on you after
   Apple's yes. *Manually release this version* if you would rather press it yourself.
6. *Save* (top right) → *Add for Review* → *Submit for Review*. Apple answers by email, usually within a day or two.

**Play Console** (play.google.com/console):

1. *Wera: tu tienda* → *Test and release* → *Production*. ⚠️ **If 1.0's release still shows a rollout below 100 %, raise
   it to 100 % first** — Play refuses a new release while one is still rolling out (its help page, *Prepare and roll out a
   release*).
2. *Create new release* → under *App bundles*, *Upload* → **`wera-tienda-1.1.0-8.aab`**, from
   `~/RetailerToolDev/wera-builds/`.
3. *Release name* — leave what Play fills in.
4. ***What's new in this release?*** — between `<es-419>` and `</es-419>`, paste section 9's block.
5. *Next* → on *Preview and confirm*, the rollout percentage **100** → *Save* → *Start rollout*; then, if *Publishing
   overview* lists changes waiting, *Send changes for review*. Google's review can take up to seven days.
6. ***Data safety*** — nothing changes for 1.1 (section 9 says why); leave it.

✅ **Both approved, and `5R-p` done 22 November:** both listings read at 1.1.0, Merma's *Próximamente* switched on
(as doors Merma opens on, your choice), and Wera installed fresh from each store on your two phones.

---

## Wera Tienda 1.2 in both stores

✅ **28 November: Apple approved — Wera Tienda 1.2.0 is on the App Store** (your word; its public page read the same night: *Wera Tienda*, version 1.2.0). iPhones that update get the new name and, once you send the iPhone's update (*What is on your phone*), everything Android has had over the air since 27 November.

✅ **26 November: Google approved — Wera Tienda 1.2.0 is live on Google Play** (your word; the public listing read the same day shows 1.2.0 and the new description). Android phones that update get the new name and, over the air, the new Costos. The App Store still shows 1.1: Apple's answer is the 27 November date.

✅ **25 November: both stores are reviewing it** — the App Store's sent in the afternoon, Google Play's (with the listings of all three apps) that evening. 1.2.0 changes two things a phone shows that no update could: the name under the icon, **Wera Tienda**, and the iPhone's camera question, *Wera Tienda usa la cámara para tomar fotos de tus productos.* Everything else in it you already have over the air. Android's version is built from `a1d7012`; the iPhone's will be built from the newest version with the same runtime, so it also carries what was added since (`5R-t`'s Costos and walkthrough), which Android's phones receive over the air. ⚠️ **From that commit on, an update reaches 1.2 only** — phones on 1.1 take the fixes again from their store.

✅ **Google Play — done 25 November.** *Create new release* was greyed out: a draft holding 1.2.0 (9) was already saved, so you edited that one. The steps as they were: **Google Play — one visit, about fifteen minutes.** Everything below waits together in *Publishing overview* and goes to Google **once**: a release sent while a listing change is in review sends the app to the back of the queue. Every word to paste is in [`store/google-play.md`](../store/google-play.md) (sections 2 and 10) and [`store/cocina-itacate.md`](../store/cocina-itacate.md) (section 2).

1. *Wera Tienda* → *Test and release* → *Production* → *Create new release* → under *App bundles*, *Upload* →
   **`wera-tienda-1.2.0-9.aab`**, from `~/RetailerToolDev/wera-builds/`. *Release name*: leave what Play fills in.
   *What's new in this release?*: between `<es-419>` and `</es-419>`, paste section 10's block. *Next* → rollout
   **100** → *Save*. **Do not send it yet.**
2. Still in *Wera Tienda*: *Store presence* → *Main store listing* → *Full description*: paste section 2's block.
   *Feature graphic*: replace it with `store/google-play/grafico-1024x500.jpg`. *Phone screenshots*: delete the
   first (the welcome saying *Wera*), upload `store/google-play/captura-1-bienvenida.jpg` and drag it to the first
   place. *Save*.
3. *Publishing overview* → *Send changes for review* — once, for both.
4. **The neighbours' app** (its title already *Wera*): *Main store listing* → *Short description* and *Full
   description* from the *Itacate* heading of `store/cocina-itacate.md` section 2; *Feature graphic*:
   `store/cocina-itacate/itacate-grafico-1024x500.png`. *Save* → *Publishing overview* → *Send changes for review*.
5. **Wera Cocina**: *Main store listing* → *Full description* from the *Wera Cocina* heading → *Save* →
   *Publishing overview* → *Send changes for review*.

Google's review can take up to seven days. *Data safety* stays as it is: 1.2 adds no library and no permission.

✅ **App Store Connect — done 25 November: sent for review, released when Apple approves.** The steps as they were: **the iPhone's build is already there: 1.2.0 (6), uploaded on 23 November, evening** (the file is `wera-tienda-1.2.0-ios.ipa` in `~/RetailerToolDev/wera-builds/`). If *TestFlight* does not list it, tell a session. Every word is in
[`store/app-store.md`](../store/app-store.md) (sections 2, 4, 7 and 10):

1. *Apps* → *Wera: tu tienda* → the **+** beside *iOS App* → type `1.2.0` → *Create*. Apple copies 1.1's
   texts, screenshots and review information into it.
2. *App Information* (left column) → *Name* → **`Wera Tienda`** → *Save*. It was greyed out while 1.1 alone was live.
3. Back on *1.2.0*: *Description* → section 4's block.
4. *Screenshots*: in each size box that holds Wera's pictures, delete the first and add `captura-1-bienvenida.jpg`
   from `store/app-store/iphone-6.9/`, `iphone-6.5/` or `iphone-6.3/` (the folder named like the box); drag it first.
5. *What's New in This Version* → section 10's block.
6. *Build* → **+** → **1.2.0 (6)** → *Done*.
7. *App Review Information → Notes* → section 7's block (it now says *Wera Tienda* and what Merma's doors are).
8. *App Store Version Release* → *Automatically release this version*, as for 1.1.
9. *Save* → *Add for Review* → *Submit for Review*. Apple usually answers within a day or two.

**After each store approves:** update Wera Tienda from that store on your phone and look at the name under the icon.
The iPhone's new camera question shows only on a phone that has never answered it — yours answered under 1.1, so
you will not see it; Apple's reviewer will.

---

## The demo shop, to show Wera

A made-up shop for showing Wera to people: **Pollería y Recaudería La Güera**, with sales since 1 May,
deliveries from six providers whose prices move (chicken up in September, jitomate in July, limón down
from May), its Merma, and an Empleado, **Lucía**. None of it is a real shop's. Its login (email and
password) is in the message of 20 November, and is not written here because this repository is public.
Forgot the password: `bash docs/runbooks/reset-a-password.sh <its email>`.

**The morning of a demo**, from the repository folder, so today has sales:

```
bash docs/runbooks/demo-polleria.sh <its email>
```

It writes only what is missing, up to the minute you run it, never twice, and ends with the shop month
by month. It touches nothing but the shop that email owns, and refuses an email that owns more than one
shop. It writes to the live database, so a session runs it only with your OK. To try it safely first,
add `--local`. A sale or delivery somebody types in the app on the demo shop stays as it is, and the
refresh fills the days around it (since 16 December: before, one sale typed on 1 December would have
left 21 November to 1 December empty).

Where each thing shows:

- **Ventas** — *Números*: six months by day, week and month, by product, the hours and the weekdays.
  *Inicio*: today.
- **Compras and their prices** — a product's page → *Costos*: each delivery, by provider (*Pollo
  entero* comes from two distributors, the second cheaper since September). *Números* → *Lo que más
  subió*.
- **Merma** — *Documentos*: the last 7 days, what, how much and why. *Números* → *Tu mes* → *Se tiró*:
  the month, product by product.
- **Lucía** — your team list, as Empleado at the store; the month's download names who recorded each
  line. She cannot sign in: her login exists only because the database wants one for every member. To
  show what an Empleado sees, make a second real account and ask a session to make it the employee.
- **Ganancia** — there is no *ganancia del mes* screen. A month reads as *Vendido* against *Comprado*
  in *Tu mes*, and each product's page shows *Ganas $X por kg*.

It counts as one more shop in *Seeing how much each shop uses Wera* and *Is any shop's record broken?*.
To remove it, delete the account from *Ajustes*, which removes the shop; Lucía's login stays until
`bash docs/runbooks/delete-an-account.sh` is run with her address (`lucia.…@demo.wera.invalid` — a
session can look it up).

---

## Small glossary

**Migration** — one numbered file of database changes. Never edited once applied;
a new one corrects the old, the same principle as the ledger.

**RLS (row-level security)** — the database rule that one shop can never see
another's data. The database enforces it, so a bug in a screen cannot leak it.

**Commit / push / branch** — a checkpoint on this Mac / sending it to GitHub / a
parallel copy for work in progress; `main` is the real one.

**Pull request (PR) / merge** — asking to fold a branch into `main`, with the
checks' verdict attached / accepting it. Merging deploys nothing to the app or the database; the website is the exception, and a merged change to `site/` is published.

**CI** — the automated checks GitHub runs on every push. The independent referee.

**RPC** — a database function the app calls to do something: record a sale, undo one.
