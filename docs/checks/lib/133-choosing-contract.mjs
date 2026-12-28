// The body of `docs/checks/133-choosing-contract.sh`: both apps' own `guisados.ts` run against a real
// PostgREST. What it asserts is written there.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [cocina, vecinos, api, key, step, state] = process.argv.slice(2);
const C = await import(pathToFileURL(cocina).href);
const V = await import(pathToFileURL(vecinos).href);

let fails = 0;
const ok = (t) => console.log(`  ok    ${t}`);
const fail = (t) => { console.log(`FAIL: ${t}`); fails += 1; };
const is = (cond, t, got) => (cond ? ok(t) : fail(`${t} — got ${JSON.stringify(got)?.slice(0, 260)}`));

async function call(path, body, token) {
  const r = await fetch(api + path, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const rpc = (name, args, token) => call(`/rest/v1/rpc/${name}`, args, token);
/** The answer of a call that must work; one that does not is said with its function's name. */
async function sale(name, args, token) {
  const r = await rpc(name, args, token);
  if (r.status !== 200) fail(`${name} answered ${r.status}: ${JSON.stringify(r.body).slice(0, 200)}`);
  return r.body;
}

// ⚠️ GoTrue rate-limits sign-ups; a limited one is tried again, past its 5-minute window.
async function signup(who) {
  for (let i = 0; i < 24; i += 1) {
    const r = await call('/auth/v1/signup', { email: `${who}-${randomUUID()}@example.invalid`, password: 'cocina-probe-123', data: { full_name: `${who} Prueba` } });
    if (r.body?.access_token) return r.body.access_token;
    await new Promise((done) => setTimeout(done, 15000));
  }
  throw new Error(`could not sign ${who} up`);
}

if (step === 'off') {
  const { fonda, vecina, kitchen, listing, args } = JSON.parse(state);
  const r = await rpc(C.PUBLISH_CHOOSING, { ...args, p_id: randomUUID() }, fonda);
  is(r.body?.code === 'TD024', "Wera's switch off: publishing with choices is refused by the code the app reads", r);
  is(C.eleccionesFrom(await sale(C.KITCHEN_CHOICES, C.kitchenChoicesArgs(kitchen, null), fonda))?.seOfrece === false, 'and the kitchen is told it is not offered');
  is(V.seEligeFrom(await sale(V.OFFER_CHOICES, V.offerChoicesArgs(listing), vecina)).length === 0, 'and a neighbour is asked nothing');
  process.exit(fails ? 1 : 0);
}

const fonda = await signup('fonda');
const vecina = await signup('vecina');
const kitchen = await sale('onboard_workspace', { p_display_name: 'Fonda Guisados', p_kind: 'cocina' }, fonda);
const places = await fetch(`${api}/rest/v1/location?select=id&workspace_id=eq.${kitchen}`, { headers: { apikey: key, Authorization: `Bearer ${fonda}` } }).then((r) => r.json());
await sale('give_my_yes', {}, vecina);

const q0 = new Date(Math.floor(Date.now() / 900_000) * 900_000);
const listing = randomUUID();
// ⚠️ Typed by the app: a body `choicesDe` could make (`cocina/src/lib/guisados.ts`).
const p_choices = [{ line_no: 1, asks: 'Guisado', options: [{ name: 'Mole', quantity: 1, menu_option_id: null }, { name: 'Rajas', quantity: null, menu_option_id: null }] }];
const args = {
  p_location_id: places[0].id, p_pickup_start: q0.toISOString(), p_pickup_end: new Date(q0.getTime() + 4 * 3_600_000).toISOString(),
  p_lines: [{ name: 'Comida corrida', description: null, tags: [], unit_price: '60.00', quantity: 5, surprise: false, usual_price: '120.00', image_path: null, para_llevar: null, para_aqui: null }],
  p_choices,
};
is((await sale(C.PUBLISH_CHOOSING, { p_id: listing, ...args }, fonda)) === listing, 'an offer that asks is published, and answers its id');

const elige = V.seEligeFrom(await sale(V.OFFER_CHOICES, V.offerChoicesArgs(listing), vecina));
const guisados = elige[0]?.guisados ?? [];
is(elige[0]?.linea === 1 && elige[0]?.pregunta === 'Guisado' && guisados.map((g) => `${g.nombre} ${g.quedan}`).join() === 'Mole 1,Rajas 5', 'a neighbour reads what is asked and how many are left', elige);

const id = randomUUID();
const reserva = { p_id: id, p_listing_id: listing, p_line_no: 1, p_pickup_at: q0.toISOString(), p_payment: 'efectivo', p_eat: 'llevar' };
/** The key the app's type names for the choice, read as it writes it. */
const eleccion = { [state]: guisados[0]?.id };
const hecha = await sale(V.RESERVE_CHOOSING, { ...reserva, ...eleccion }, vecina);
is(typeof hecha?.code === 'number' && hecha.choice === 'Mole', 'she reserves the last mole and is given her code', hecha);

const suyas = V.conLoElegido(await sale('my_reservations', {}, vecina), await sale(V.MY_CHOICES, {}, vecina));
is(suyas?.[0]?.choice?.name === 'Mole', 'and her ticket says so', suyas?.[0]?.choice);

const de = C.eleccionesFrom(await sale(C.KITCHEN_CHOICES, C.kitchenChoicesArgs(kitchen, new Date(q0.getTime() - 3_600_000)), fonda));
is(de?.seOfrece === true && de?.ofertas[0]?.opciones.map((o) => `${o.nombre} ${o.cuantos} ${o.quedan}`).join() === 'Mole 1 0,Rajas null 4', 'the kitchen reads what is left of each', de);
const [pedido] = C.conLoElegido([{ id, ofertaId: listing, platos: [{ lineaDeOferta: 1 }] }], de ?? C.NADA_QUE_ELEGIR);
is(pedido.platos[0].elegido === 'Mole', 'and which one to serve', pedido);

const otra = await signup('otra');
await sale('give_my_yes', {}, otra);
const tarde = await rpc(V.RESERVE_CHOOSING, { ...reserva, p_id: randomUUID(), ...eleccion }, otra);
is(tarde.body?.code === V.YA_NO_ESE, 'nobody else gets that mole, told by the code the app reads', tarde);

for (const [name, a] of [[C.KITCHEN_CHOICES, C.kitchenChoicesArgs(kitchen, null)], [V.OFFER_CHOICES, V.offerChoicesArgs(listing)], [V.MY_CHOICES, {}]]) {
  const r = await rpc(name, a);
  is(r.status === 401 || r.status === 403, `signed out, ${name} answers nothing`, r);
}
is((await rpc(C.KITCHEN_CHOICES, C.kitchenChoicesArgs(kitchen, null), vecina)).body?.code === '42501', 'and a neighbour never reads the kitchen’s side');

console.log(`STATE ${JSON.stringify({ fonda, vecina, kitchen, listing, args })}`);
process.exit(fails ? 1 : 0);
