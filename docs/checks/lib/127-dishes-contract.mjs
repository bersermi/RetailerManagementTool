// The body of `docs/checks/127-dishes-contract.sh`: Wera Cocina's own `platillos.ts` run against a real
// PostgREST. What it asserts is written there.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [file, api, key, step, state] = process.argv.slice(2);
const P = await import(pathToFileURL(file).href);

let fails = 0;
const ok = (t) => console.log(`  ok    ${t}`);
const fail = (t) => { console.log(`FAIL: ${t}`); fails += 1; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function call(path, body, token) {
  const r = await fetch(api + path, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const rpc = (name, args, token) => call(`/rest/v1/rpc/${name}`, args, token);

// ⚠️ GoTrue rate-limits sign-ups; a limited one is tried again, past its 5-minute window.
async function signup(who) {
  for (let i = 0; i < 24; i += 1) {
    const r = await call('/auth/v1/signup', { email: `${who}-${randomUUID()}@example.invalid`, password: 'cocina-probe-123', data: { full_name: who } });
    if (r.body?.access_token) return r.body.access_token;
    await new Promise((done) => setTimeout(done, 15000));
  }
  throw new Error(`could not sign ${who} up`);
}
/** The menu read by the app's own reader, or a failure that says which function and why. */
function read(name, r) {
  if (r.status !== 200) { fail(`${name} answered ${r.status}: ${JSON.stringify(r.body).slice(0, 200)}`); return undefined; }
  const menu = P.platillosFrom(r.body);
  if (menu === undefined) fail(`${name}: the app cannot read the answer`);
  return menu;
}
const refused = (label, r, code) => (r.body?.code === code ? ok(label) : fail(`${label} — answered ${r.status} ${r.body?.code}, the app reads ${code}`));

if (step === 'off') {
  // Wera's switch off: `state` is what the run with it on left behind.
  const { fonda, vecina, kitchen, dish } = JSON.parse(state);
  refused("Wera's switch off: a save is refused by the code the app reads", await rpc(P.SAVE_DISHES, P.saveDishesArgs(kitchen, { platillos: [{ ...dish, precio: 9900 }] }), fonda), 'TD024');
  const menu = read(P.KITCHEN_DISHES, await rpc(P.KITCHEN_DISHES, P.platillosArgs(kitchen), fonda));
  if (menu) menu.seOfrecen === false && menu.platillos.length === 2 ? ok('and she still reads hers, told it is not offered') : fail(`hers with the switch off: ${JSON.stringify(menu).slice(0, 200)}`);
  const v = await rpc('dishes_of', { p_workspace_id: kitchen }, vecina);
  same(v.body?.dishes, []) ? ok('and a neighbour is shown none') : fail(`a neighbour with the switch off: ${JSON.stringify(v.body).slice(0, 200)}`);
  process.exit(fails ? 1 : 0);
}

const fonda = await signup('fonda');
const vecina = await signup('vecina');
const made = await rpc('onboard_workspace', { p_display_name: 'Fonda Platillos', p_kind: 'cocina' }, fonda);
const kitchen = made.body;
if (typeof kitchen !== 'string') { fail(`her kitchen could not be made: ${JSON.stringify(made)}`); process.exit(1); }

const empty = read(P.KITCHEN_DISHES, await rpc(P.KITCHEN_DISHES, P.platillosArgs(kitchen), fonda));
if (empty) empty.seOfrecen && empty.platillos.length === 0 ? ok(`no dish yet: ${P.KITCHEN_DISHES} read by the app, empty and offered`) : fail(`an empty menu read ${JSON.stringify(empty)}`);

// Every field the app holds, filled in once: what it sends must be what it reads back.
const categoria = { id: randomUUID(), nombre: 'Desayunos', orden: 3 };
const grupo = { id: randomUUID(), nombre: 'Elige tu guisado', minimo: 1, maximo: 2, orden: 4, opciones: [
  { id: randomUUID(), nombre: 'Mole', extra: 0, noHay: null }, { id: randomUUID(), nombre: 'Con huevo', extra: 1550, noHay: null }] };
const todo = { id: randomUUID(), categoria: categoria.id, nombre: 'Chilaquiles ☕', descripcion: 'Verdes o rojos', foto: `${kitchen}/${randomUUID()}`,
  precio: null, dias: [1, 6], desde: 480, hasta: 720, activo: false, orden: 5, noHay: null,
  tamanos: [{ id: randomUUID(), nombre: 'Chico', precio: 4505, noHay: null }, { id: randomUUID(), nombre: 'Grande', precio: 9000, noHay: null }], grupos: [grupo.id] };
const simple = { id: randomUUID(), categoria: null, nombre: 'Tamal', descripcion: null, foto: null, precio: 2000, dias: null, desde: null, hasta: null, activo: true, orden: 6, noHay: null, tamanos: [], grupos: [grupo.id] };
const bare = ({ version, ...rest }) => rest;
const sent = P.saveDishesArgs(kitchen, { categorias: [categoria], grupos: [grupo], platillos: [todo, simple] });
const saved = read(P.SAVE_DISHES, await rpc(P.SAVE_DISHES, sent, fonda));
if (!saved) process.exit(1);
for (const [what, want, got] of [['category', categoria, saved.categorias[0]], ['group', grupo, saved.grupos[0]], ['dish with everything', todo, saved.platillos[0]], ['dish with a name and a price', simple, saved.platillos[1]]]) {
  const back = got && Object.fromEntries(Object.keys(want).map((k) => [k, bare(got)[k]]));
  same(back, want) ? ok(`a ${what} comes back as the app sent it`) : fail(`a ${what} came back ${JSON.stringify(back)}, sent ${JSON.stringify(want)}`);
}
same(read(P.SAVE_DISHES, await rpc(P.SAVE_DISHES, sent, fonda)), saved) ? ok('sent again after a lost reply, nothing moves') : fail('the same save again changed the menu');

const dish = saved.platillos[1];
const edited = read(P.SAVE_DISHES, await rpc(P.SAVE_DISHES, P.saveDishesArgs(kitchen, { platillos: [{ ...dish, precio: 2500 }] }), fonda));
if (edited) edited.platillos[1]?.precio === 2500 ? ok('an edit names the version it saw and is kept') : fail('an edit was not kept');
const late = await rpc(P.SAVE_DISHES, P.saveDishesArgs(kitchen, { platillos: [{ ...dish, precio: 2200 }] }), fonda);
refused('a second phone with the older version is told by the code the app reads', late, P.CAMBIO_EN_OTRO);
late.body?.details === dish.id ? ok('and which dish') : fail(`the refusal's details are ${late.body?.details}, not the dish`);

for (const [que, id, where] of [['platillo', dish.id, (m) => m.platillos[1]], ['tamano', todo.tamanos[0].id, (m) => m.platillos[0].tamanos[0]], ['opcion', grupo.opciones[0].id, (m) => m.grupos[0].opciones[0]]]) {
  const r = await rpc(P.SET_DISH_OUT, P.setDishOutArgs(kitchen, que, id, true, new Date()), fonda);
  const stands = r.status === 200 ? P.noHayFrom(r.body) : undefined;
  const now = read(P.KITCHEN_DISHES, await rpc(P.KITCHEN_DISHES, P.platillosArgs(kitchen), fonda));
  stands?.sigue && stands.noHay === now?.hoy && where(now).noHay === now.hoy ? ok(`Hoy ya no hay of a ${que}, by the app's names`) : fail(`${P.SET_DISH_OUT} of a ${que} answered ${r.status}: ${JSON.stringify(r.body).slice(0, 200)}`);
}

const v = await rpc('dishes_of', { p_workspace_id: kitchen }, vecina);
v.status === 200 && same(v.body.dishes.map((d) => [d.name, d.price, d.out]), [['Tamal', '25.00', true]])
  ? ok('a neighbour is sent the dish on sale, out today, and not the other') : fail(`dishes_of answered ${v.status}: ${JSON.stringify(v.body).slice(0, 300)}`);
refused('a neighbour may not read the kitchen’s side', await rpc(P.KITCHEN_DISHES, P.platillosArgs(kitchen), vecina), '42501');
refused('nor save', await rpc(P.SAVE_DISHES, P.saveDishesArgs(kitchen, {}), vecina), '42501');
for (const [n, a] of [[P.KITCHEN_DISHES, P.platillosArgs(kitchen)], [P.SAVE_DISHES, P.saveDishesArgs(kitchen, {})], [P.SET_DISH_OUT, P.setDishOutArgs(kitchen, 'platillo', dish.id, true, new Date())], ['dishes_of', { p_workspace_id: kitchen }]]) {
  const r = await rpc(n, a);
  [401, 403].includes(r.status) ? ok(`signed out, ${n} is refused`) : fail(`signed out, ${n} answered ${r.status}`);
}

const kept = read(P.SAVE_DISHES, await rpc(P.SAVE_DISHES, P.saveDishesArgs(kitchen, { quitar: { categorias: [categoria.id], grupos: [grupo.id] } }), fonda));
if (kept) kept.categorias.length === 0 && kept.grupos.length === 0 && kept.platillos.length === 2 && kept.platillos[0].categoria === null && kept.platillos[1].grupos.length === 0
  ? ok('a category and a group taken off leave their dishes') : fail(`after taking them off: ${JSON.stringify(kept).slice(0, 300)}`);

console.log(`STATE ${JSON.stringify({ fonda, vecina, kitchen, dish: kept?.platillos[1] })}`);
process.exit(fails ? 1 : 0);
