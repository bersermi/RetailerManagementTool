#!/usr/bin/env node
// ============================================================================
// THE STORES' REVIEWERS' DEMO KITCHEN, AND ITS OFFER EVERY DAY. Plan task `10.5b-vi-b`.
//
// Apple's and Google's reviewers sign in to Wera Cocina and to Wera (the
// neighbours' app) with two demo accounts (`store/cocina-itacate-app-store.md`,
// section 5). The neighbours' reviewer types the postal code the notes give and
// must find a dish to reserve — but an offer lasts at most 12 hours and must
// start within a day (`publish_listing`, `0087`), so the review's days cannot be
// published at once. This publishes each day's, as the kitchen's own account,
// through the door Wera Cocina's *Publicar* uses.
//
//   node docs/runbooks/cocina-demo.mjs crear                 # once: both accounts, the kitchen, its page
//   node docs/runbooks/cocina-demo.mjs oferta [--hasta DÍA]  # each day: today's two windows, and tomorrow's first
//
// `.github/workflows/cocina-demo.yml` runs `oferta` twice a day, until the date
// written there. Run it by hand from the repository folder with the same
// environment:
//   SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY   the project's address and its public key (the apps carry both)
//   COCINA_DEMO_EMAIL, COCINA_DEMO_PASSWORD  the Wera Cocina demo account, which owns the demo kitchen
//   VECINOS_DEMO_EMAIL, VECINOS_DEMO_PASSWORD  the Wera demo account, which owns nothing (`crear` only)
// Never a service key and never the database's password: it can do only what
// the demo kitchen's own phone could. The passwords are the owner's — in App
// Store Connect, Play Console and the repository's secrets, never in a file.
//
// ⚠️ `oferta` REFUSES, AND PUBLISHES NOTHING, unless the account belongs to
// exactly one kitchen and it is named `Cocina Demo` — so a wrong secret can never
// publish at a real kitchen.
//
// ⚠️ EACH DAY HAS TWO WINDOWS, Mexico City time: 11:00–23:00, and 23:00 to 11:00
// the next day; a run after 11:00 also publishes tomorrow's first — so a reviewer in California, Europe or India finds a dish at
// any hour. Each window's id is made from the kitchen and the day, so a second
// run the same day publishes nothing new (`publish_listing` answers a retry with
// the id it already has), and a run after a window ended skips it.
//
// Nothing in CI runs this: it writes to the live database. Rehearse it against
// the local stack (`supabase status` prints its address and publishable key).
// ============================================================================
import { createHash } from 'node:crypto';

const ZONA = 'America/Mexico_City';
const COCINA = 'Cocina Demo';
/** How far ahead a window may start (`publish_listing`). */
const UN_DIA_MS = 24 * 60 * 60_000;
const LINEA = 'Cocina de demostración: aquí no hay comida.';
const NOMBRE_DE_CUENTA = 'Cuenta Demo';

// The kitchen stands in Ciudad Universitaria, nobody's home and away from the
// launch's colonias. Its pin is the point Google's Geocoding answers for 04510
// as the neighbours' app asks it (`itacate/src/lib/google.ts`,
// `urlDelCodigoPostal`; read 2026-12-03), so the code in the review notes lists
// it at 0 km.
const DIRECCION = {
  p_street: 'Circuito Escolar',
  p_street_number: 's/n',
  p_colonia: 'Ciudad Universitaria',
  p_city: 'Coyoacán',
  p_postal_code: '04510',
};
const PUNTO = { p_lat: 19.33038, p_lng: -99.189196 };
const GIRO = 'giro-fonda';

// One dish, as Wera Cocina's `lineBody` sends it: a usual price above its price
// (the form requires one), no photo, how it is eaten left to the kitchen.
const PLATILLO = {
  name: 'Platillo de demostración',
  description: LINEA,
  tags: [],
  unit_price: '50.00',
  quantity: 50,
  surprise: false,
  usual_price: '70.00',
  image_path: null,
  para_llevar: null,
  para_aqui: null,
};

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`falta la variable ${name}`);
  return value;
}

const URL_BASE = () => env('SUPABASE_URL').replace(/\/+$/, '');
const KEY = () => env('SUPABASE_PUBLISHABLE_KEY');

async function call(path, { method = 'GET', token, body, prefer } = {}) {
  const headers = { apikey: KEY(), 'Content-Type': 'application/json' };
  headers.Authorization = `Bearer ${token ?? KEY()}`;
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${URL_BASE()}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data = null;
  try {
    data = text === '' ? null : JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

function fail(what, answer) {
  const detail = typeof answer.data === 'object' && answer.data !== null
    ? answer.data.message ?? answer.data.msg ?? answer.data.error_description ?? JSON.stringify(answer.data)
    : String(answer.data);
  throw new Error(`${what}: HTTP ${answer.status} — ${detail}`);
}

async function signIn(email, password) {
  const a = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  if (a.status !== 200 || !a.data?.access_token) fail(`no pudo entrar ${email}`, a);
  return a.data.access_token;
}

// As the apps' email sign-up: the name under the key Google already uses
// (`FULL_NAME_KEY`). An account that already exists is signed in instead.
async function signUpOrIn(email, password) {
  const a = await call('/auth/v1/signup', {
    method: 'POST',
    body: { email, password, data: { full_name: NOMBRE_DE_CUENTA } },
  });
  if (a.status === 200 && a.data?.access_token) {
    console.log(`  cuenta creada: ${email}`);
    return a.data.access_token;
  }
  const token = await signIn(email, password);
  console.log(`  la cuenta ya existía: ${email}`);
  return token;
}

async function rpc(token, name, args) {
  const a = await call(`/rest/v1/rpc/${name}`, { method: 'POST', token, body: args });
  if (a.status !== 200 && a.status !== 204) fail(name, a);
  return a.data;
}

async function myKitchens(token) {
  const a = await call('/rest/v1/workspace?select=id,display_name,giro_principal&kind=eq.cocina&order=created_at', { token });
  if (a.status !== 200) fail('sus cocinas', a);
  return a.data;
}

async function firstPlace(token, kitchenId) {
  const a = await call(
    `/rest/v1/location?select=id&workspace_id=eq.${kitchenId}&is_active=eq.true&order=created_at&limit=1`,
    { token },
  );
  if (a.status !== 200 || a.data.length !== 1) fail('el lugar de la cocina', a);
  return a.data[0].id;
}

/** The one kitchen this account may publish at, or a refusal. */
async function theDemoKitchen(token) {
  const kitchens = await myKitchens(token);
  if (kitchens.length !== 1 || kitchens[0].display_name !== COCINA) {
    throw new Error(
      `la cuenta debe tener una sola cocina, «${COCINA}»; tiene ${kitchens.length}: ` +
        kitchens.map((k) => `«${k.display_name}»`).join(', '),
    );
  }
  return kitchens[0];
}

// ----------------------------------------------------------------------------
// Mexico City's day and its two windows
// ----------------------------------------------------------------------------

/** `YYYY-MM-DD` of `at` in Mexico City. */
function diaEnMexico(at) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

/** Mexico City's offset on `at`, as `-06:00` (no summer time since 2022; read, never assumed). */
function offsetEnMexico(at) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: ZONA, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName').value;
  const m = /^GMT([+-]\d{2}:\d{2})$/.exec(name);
  if (!m) throw new Error(`no entiendo el huso de ${ZONA}: ${name}`);
  return m[1];
}

function horaEnMexico(dia, hora, at) {
  return new Date(`${dia}T${hora}:00${offsetEnMexico(at)}`);
}

function siguienteDia(dia) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Today's two windows in Mexico City — 11:00–23:00, and 23:00 to 11:00 the next day — and
 * tomorrow's first. ⚠️ TOMORROW'S IS WHAT LEAVES NO GAP: GitHub starts the 09:07 run hours late
 * (13:37 on 2026-12-26 and 27), so with today's two alone there was no dish from 11:00 until then.
 * The caller leaves out a window that starts more than a day away, which `publish_listing` refuses.
 */
function ventanasDe(at) {
  const hoy = diaEnMexico(at);
  const manana = siguienteDia(hoy);
  const ventanas = [
    { clave: 'dia', start: horaEnMexico(hoy, '11:00', at), end: horaEnMexico(hoy, '23:00', at) },
    { clave: 'noche', start: horaEnMexico(hoy, '23:00', at), end: horaEnMexico(manana, '11:00', at) },
  ].map((v) => ({ ...v, dia: hoy }));
  return [...ventanas, { clave: 'dia', start: horaEnMexico(manana, '11:00', at), end: horaEnMexico(manana, '23:00', at), dia: manana }];
}

/** A UUID made from its text (version 5's shape), so the same day's window has the same id. */
function idDe(texto) {
  const h = createHash('sha1').update(texto).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

// ----------------------------------------------------------------------------
// The two commands
// ----------------------------------------------------------------------------

async function crear() {
  const cocinaEmail = env('COCINA_DEMO_EMAIL');
  const vecinosEmail = env('VECINOS_DEMO_EMAIL');
  if (cocinaEmail.toLowerCase() === vecinosEmail.toLowerCase()) {
    throw new Error('las dos cuentas deben ser distintas: en Wera, «Eliminar mi cuenta» borraría la cocina');
  }

  console.log('Wera Cocina:');
  const token = await signUpOrIn(cocinaEmail, env('COCINA_DEMO_PASSWORD'));
  let kitchens = await myKitchens(token);
  if (kitchens.length === 0) {
    const id = await rpc(token, 'onboard_workspace', { p_display_name: COCINA, p_kind: 'cocina' });
    console.log(`  cocina creada: ${COCINA} (${id})`);
    kitchens = await myKitchens(token);
  }
  const kitchen = await theDemoKitchen(token);

  if (kitchen.giro_principal !== GIRO) {
    const giros = await rpc(token, 'kitchen_giros', {});
    if (!JSON.stringify(giros).includes(`"${GIRO}"`)) throw new Error(`${GIRO} no está entre los giros de cocina`);
    const a = await call(`/rest/v1/workspace?id=eq.${kitchen.id}&select=id`, {
      method: 'PATCH',
      token,
      body: { giro_principal: GIRO },
      prefer: 'return=representation',
    });
    if (a.status !== 200 || a.data.length !== 1) fail('su giro', a);
  }
  const placeId = await firstPlace(token, kitchen.id);
  await rpc(token, 'set_store_address', { p_location_id: placeId, ...DIRECCION });
  await rpc(token, 'set_store_pin', { p_location_id: placeId, ...PUNTO, p_directions: LINEA });
  await rpc(token, 'set_kitchen_page', { p_workspace_id: kitchen.id, p_page: { sentence: LINEA } });
  console.log(`  giro, dirección, punto y página: listos (${DIRECCION.p_street} ${DIRECCION.p_street_number}, ${DIRECCION.p_colonia}, C.P. ${DIRECCION.p_postal_code})`);

  console.log('Wera (vecinos):');
  const vtoken = await signUpOrIn(vecinosEmail, env('VECINOS_DEMO_PASSWORD'));
  const owns = await call('/rest/v1/workspace?select=id,display_name', { token: vtoken });
  if (owns.status !== 200) fail('lo que tiene la cuenta de vecinos', owns);
  if (owns.data.length !== 0) {
    throw new Error(`la cuenta de vecinos no debe tener negocio; tiene ${owns.data.map((w) => w.display_name).join(', ')}`);
  }
  console.log('  no tiene negocio: bien');
}

async function oferta(hasta) {
  const now = new Date();
  const hoy = diaEnMexico(now);
  if (hasta !== null && hoy > hasta) {
    console.log(`Hoy (${hoy}, Ciudad de México) es después de ${hasta}: no se publica nada.`);
    return;
  }
  const token = await signIn(env('COCINA_DEMO_EMAIL'), env('COCINA_DEMO_PASSWORD'));
  const kitchen = await theDemoKitchen(token);
  const placeId = await firstPlace(token, kitchen.id);

  const ids = [];
  for (const v of ventanasDe(now)) {
    const id = idDe(`wera:cocina-demo:${kitchen.id}:${v.dia}:${v.clave}`);
    if (v.end <= now) {
      console.log(`  ${v.dia} ${v.clave}: ya terminó, no se publica`);
      continue;
    }
    if (v.start.getTime() > now.getTime() + UN_DIA_MS || (hasta !== null && v.dia > hasta)) {
      console.log(`  ${v.dia} ${v.clave}: todavía no toca, no se publica`);
      continue;
    }
    const got = await rpc(token, 'publish_listing', {
      p_id: id,
      p_location_id: placeId,
      p_pickup_start: v.start.toISOString(),
      p_pickup_end: v.end.toISOString(),
      p_lines: [PLATILLO],
    });
    if (got !== id) throw new Error(`publish_listing devolvió ${JSON.stringify(got)}, no ${id}`);
    ids.push(id);
  }

  // ⚠️ READ BACK, NEVER TRUSTED: each window is on the kitchen, not withdrawn, not over.
  const a = await call(
    `/rest/v1/listing?select=id,pickup_start,pickup_end,withdrawn_at&workspace_id=eq.${kitchen.id}` +
      `&pickup_end=gt.${encodeURIComponent(now.toISOString())}&order=pickup_start`,
    { token },
  );
  if (a.status !== 200) fail('leer sus ofertas', a);
  const vivas = a.data.filter((l) => l.withdrawn_at === null);
  for (const id of ids) {
    if (!vivas.some((l) => l.id === id)) throw new Error(`la oferta ${id} no se lee de vuelta`);
  }
  const fmt = (s) => new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, dateStyle: 'short', timeStyle: 'short' }).format(new Date(s));
  console.log(`${COCINA}: ${vivas.length} oferta(s) por venir o abiertas, leídas de vuelta:`);
  for (const l of vivas) console.log(`  ${fmt(l.pickup_start)} → ${fmt(l.pickup_end)} (Ciudad de México)`);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command === 'crear' && rest.length === 0) return crear();
  if (command === 'oferta') {
    if (rest.length === 0) return oferta(null);
    if (rest.length === 2 && rest[0] === '--hasta' && /^\d{4}-\d{2}-\d{2}$/.test(rest[1])) return oferta(rest[1]);
  }
  console.error('uso: node docs/runbooks/cocina-demo.mjs crear | oferta [--hasta AAAA-MM-DD]');
  process.exit(2);
}

main().catch((e) => {
  console.error(`FALLÓ: ${e.message}`);
  process.exit(1);
});
