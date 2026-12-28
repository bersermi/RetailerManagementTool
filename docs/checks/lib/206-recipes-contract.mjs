// The body of `docs/checks/206-recipes-contract.sh`: Wera Cocina's own `recetas.ts`, `insumos.ts` and `ofertaDelMenu.ts` run against a real PostgREST. What it
// asserts is written there.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [file, supplies, offer, api, key] = process.argv.slice(2);
const R = await import(pathToFileURL(file).href);
const I = await import(pathToFileURL(supplies).href);
const O = await import(pathToFileURL(offer).href);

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
/** An answer through one of the app's own readers, or a failure that says which function and why. */
function read(name, r, reader) {
  if (r.status !== 200) { fail(`${name} answered ${r.status}: ${JSON.stringify(r.body).slice(0, 200)}`); return undefined; }
  const leido = reader(r.body);
  if (leido === undefined) fail(`${name}: the app cannot read the answer`);
  return leido;
}

const fonda = await signup('fonda');
const vecina = await signup('vecina');
const kitchen = (await rpc('onboard_workspace', { p_display_name: 'Fonda Recetas', p_kind: 'cocina' }, fonda)).body;
if (typeof kitchen !== 'string') { fail('her kitchen could not be made'); process.exit(1); }

const [sopa, comida, media, completa, guisado, tinga, jitomate, tortilla, sal] = Array.from({ length: 9 }, () => randomUUID());
const plato = (id, name, position, parte = {}) => ({ id, category_id: null, name, description: null, photo_path: null, price: '75.00', days: null, from_minute: null, to_minute: null, active: true, position, sizes: [], groups: [], ...parte });
const suMenu = await rpc('save_dishes', {
  p_workspace_id: kitchen,
  p_changes: {
    categories: [],
    groups: [{ id: guisado, name: 'Guisado', min_choices: 1, max_choices: 1, position: 0, options: [{ id: tinga, name: 'Tinga', extra_price: '0.00' }] }],
    dishes: [plato(sopa, 'Sopa', 0), plato(comida, 'Comida', 1, { price: null, sizes: [{ id: media, name: 'Media', price: '50.00' }, { id: completa, name: 'Completa', price: '90.00' }], groups: [guisado] })],
    remove: { categories: [], groups: [], dishes: [] },
  },
}, fonda);
const lista = (unidad) => rpc('save_supplies', {
  p_workspace_id: kitchen,
  p_changes: {
    supplies: [[jitomate, 'Jitomate', 'kg', true], [tortilla, 'Tortilla', unidad, true], [sal, 'Sal', null, false]].map(([id, name, unit, by_quantity]) => ({ id, name, unit, by_quantity, away: false })),
    minimums: [],
  },
}, fonda);
const suLista = await lista('pza');
if (suMenu.status !== 200 || suLista.status !== 200) { fail(`her menu or her supplies could not be made: ${JSON.stringify([suMenu.body, suLista.body]).slice(0, 300)}`); process.exit(1); }

const lee = (token = fonda) => rpc(R.KITCHEN_RECIPES, R.kitchenRecipesArgs(kitchen), token);
const guarda = (recetas, token = fonda) => rpc(R.SAVE_RECIPES, R.saveRecipesArgs(kitchen, recetas), token);
const l = (insumo, cantidad = null, unidad = null) => ({ insumo, cantidad, unidad });
const de = (recetas, id) => recetas.recetas.filter((r) => r.id === id).map((r) => [r.de, r.lleva.map((x) => [x.insumo, x.cantidad, x.unidad, x.otraMedida])]);

const nada = read(R.KITCHEN_RECIPES, await lee(), R.recetasFrom);
if (nada) same(nada, { seOfrece: true, recetas: [] }) ? ok('none yet: read by the app, empty and offered') : fail(`none yet read ${JSON.stringify(nada)}`);

const escrita = read(R.SAVE_RECIPES, await guarda([
  { de: 'platillo', id: comida, lleva: [l(tortilla, 3, 'pza'), l(sal)] },
  { de: 'tamano', id: completa, lleva: [l(tortilla, 2, 'pza')] },
  { de: 'opcion', id: tinga, lleva: [l(jitomate, 150.5, 'g')] },
]), R.recetasFrom);
if (escrita) {
  same([comida, completa, media, tinga].map((id) => de(escrita, id)), [
    [['platillo', [[tortilla, 3, 'pza', false], [sal, null, null, false]]]], [['tamano', [[tortilla, 2, 'pza', false]]]], [], [['opcion', [[jitomate, 150.5, 'g', false]]]],
  ]) ? ok('of a dish, a size and an option, in the order she wrote them, and one only named') : fail(`what they take read ${JSON.stringify(escrita.recetas)}`);
}

const otra = read(R.SAVE_RECIPES, await guarda([{ de: 'platillo', id: comida, lleva: [l(sal)] }]), R.recetasFrom);
if (otra) same([de(otra, comida), de(otra, tinga).length], [[['platillo', [[sal, null, null, false]]]], 1]) ? ok('⚠️ saved whole, what was left out of it is off, and the others stay') : fail(`saved whole read ${JSON.stringify(otra.recetas)}`);

// Counted, sold, and one cancelled once it was being prepared: the option takes 150.5 g of jitomate.
const suInsumo = async () => read(I.KITCHEN_SUPPLIES, await rpc(I.KITCHEN_SUPPLIES, I.kitchenSuppliesArgs(kitchen), fonda), I.insumosFrom)?.insumos.find((i) => i.id === jitomate);
const lugar = (await suInsumo())?.lugares[0]?.lugar;
const cuenta = async (cantidad) => {
  const ahora = new Date();
  const r = await rpc(I.MARK_SUPPLY, I.markSupplyArgs(kitchen, { id: randomUUID(), insumo: jitomate, lugar, dicho: { que: 'conteo', cantidad, unidad: 'kg', porque: null } }, ahora, ahora), fonda);
  if (r.status !== 200) fail(`counting answered ${r.status}: ${JSON.stringify(r.body).slice(0, 200)}`);
};
const vende = async (quantity) => {
  const id = randomUUID();
  const r = await rpc('take_order', { p_workspace_id: kitchen, p_order: { id, channel: 'mostrador', eat: 'aqui', taken_at: new Date().toISOString(), lines: [{ id: randomUUID(), dish_id: comida, size_id: media, name: 'Comida', size: 'Media', price: '50.00', quantity, choices: [{ option_id: tinga, group: 'Guisado', name: 'Tinga', extra_price: '0.00' }] }] } }, fonda);
  if (r.status !== 200) fail(`an order could not be taken: ${JSON.stringify(r.body).slice(0, 200)}`);
  return id;
};
await cuenta(5);
await vende(2);
const deOtro = await vende(1);
await rpc('set_order_state', { p_workspace_id: kitchen, p_order_id: deOtro, p_state: 'preparando', p_at: new Date().toISOString() }, fonda);
await rpc('cancel_order', { p_workspace_id: kitchen, p_order_id: deOtro, p_reason: 'Se fue', p_at: new Date().toISOString() }, fonda);
const bajo = await suInsumo();
if (bajo) {
  const l0 = bajo.lugares[0];
  same([l0.cantidad, l0.vendido, l0.cancelado], [4.5485, 0.301, 0.1505])
    ? ok('⚠️ what sales took since it was counted, apart from what was made and cancelled, and what is left') : fail(`what sales took read ${JSON.stringify(l0)}`);
  same(bajo.usadoEn, [{ de: 'opcion', id: tinga }]) ? ok('⚠️ and what is made with it') : fail(`what is made with it read ${JSON.stringify(bajo.usadoEn)}`);
}
await cuenta(4);
const dicho = read(I.SUPPLY_MARKS, await rpc(I.SUPPLY_MARKS, I.supplyMarksArgs(kitchen, jitomate, lugar, null), fonda), I.anotadoFrom)?.anotado[0];
if (dicho) same([dicho.vendido, dicho.cancelado, dicho.debia], [0.301, 0.1505, 4.5485]) ? ok('⚠️ a count says what sales had taken before it') : fail(`the count after them read ${JSON.stringify(dicho)}`);

// Card 208: an offer that says which dish it is, set aside by a neighbour, takes what the dish takes.
const cruda = (id, cuerpo) => rpc('publish_listing', { p_id: id, ...cuerpo }, fonda);
await guarda([{ de: 'platillo', id: sopa, lleva: [l(jitomate, 200, 'g')] }]);
await rpc('give_my_yes', {}, vecina);
const q0 = Math.floor(Date.now() / 900_000) * 900_000;
const oferta = randomUUID();
const linea = { name: 'Sopa del día', description: null, tags: [], unit_price: '40.00', quantity: 5, surprise: false, usual_price: '80.00', image_path: null, para_llevar: null, para_aqui: null };
const publicada = await cruda(oferta, {
  p_location_id: lugar, p_pickup_start: new Date(q0).toISOString(), p_pickup_end: new Date(q0 + 4 * 3_600_000).toISOString(),
  p_lines: [{ ...linea, ...O.delMenuBody(null) }, { ...linea, ...O.delMenuBody({ platillo: sopa, tamano: null }) }, { ...linea, ...O.delMenuBody({ platillo: comida, tamano: media }) }],
});
if (publicada.status !== 200) fail(`an offer could not be published: ${JSON.stringify(publicada.body).slice(0, 300)}`);
const suyos = read(O.OFFER_DISHES, await rpc(O.OFFER_DISHES, O.offerDishesArgs(kitchen), fonda), O.platillosDeOfertasFrom);
if (suyos) same(suyos.map((x) => [x.ofertaId, x.linea, x.dicho?.platillo ?? null, x.dicho?.tamano ?? null]).sort((a, b) => a[1] - b[1]), [[oferta, 1, null, null], [oferta, 2, sopa, null], [oferta, 3, comida, media]])
  ? ok('⚠️ an offer says which dish and size each line is, and of one she said is none, that') : fail(`which dish an offer is read ${JSON.stringify(suyos)}`);
const antesDe = (await suInsumo())?.lugares[0]?.vendido;
const apartado = await rpc('reserve_plate', { p_id: randomUUID(), p_listing_id: oferta, p_line_no: 2, p_pickup_at: new Date(q0 + 3_600_000).toISOString(), p_payment: 'efectivo', p_eat: 'llevar' }, vecina);
if (apartado.status !== 200) fail(`a neighbour could not reserve: ${JSON.stringify(apartado.body).slice(0, 300)}`);
const luego = (await suInsumo())?.lugares[0]?.vendido;
Math.abs(luego - antesDe - 0.2) < 1e-9 ? ok('⚠️ and what a neighbour sets aside takes it off') : fail(`what an apartado took read ${JSON.stringify([antesDe, luego])}`);
const ajeno = await rpc(O.OFFER_DISHES, O.offerDishesArgs(kitchen), vecina);
ajeno.body?.code === '42501' ? ok('a neighbour is not told which dish it is') : fail(`a neighbour asking which dish it is was answered ${JSON.stringify(ajeno.body)}`);

await lista('kg');
const medida = read(R.KITCHEN_RECIPES, await lee(), R.recetasFrom);
if (medida) same(de(medida, completa), [['tamano', [[tortilla, 2, 'pza', true]]]]) ? ok('⚠️ a supply measured otherwise since then says so') : fail(`another measure read ${JSON.stringify(medida.recetas)}`);

const fuera = await guarda([{ de: 'platillo', id: randomUUID(), lleva: [l(sal)] }]);
fuera.body?.code === R.YA_NO_ESTA_EN_EL_MENU ? ok('what is not in her menu is refused by the code the app knows') : fail(`what is not in her menu answered ${JSON.stringify(fuera.body)}`);
const mal = await guarda([{ de: 'platillo', id: sopa, lleva: [l(jitomate, 1, 'pza')] }]);
mal.body?.code === '22023' ? ok('a measure that is not the supply\u2019s is refused') : fail(`a measure that is not its own answered ${JSON.stringify(mal.body)}`);
for (const [quien, token] of [['a neighbour', vecina], ['a signed-out caller', null]]) {
  const las = [await lee(token), await guarda([], token)];
  las.every((r) => r.body?.code === '42501') ? ok(`${quien} is refused both`) : fail(`${quien} was answered ${JSON.stringify(las.map((r) => r.body)).slice(0, 300)}`);
}
process.exit(fails ? 1 : 0);
