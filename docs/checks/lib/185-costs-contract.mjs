// The body of `docs/checks/185-costs-contract.sh`: Wera Cocina's own `costos.ts` run against a real PostgREST. What it
// asserts is written there.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [file, supplies, recipes, purchases, waste, orders, api, key] = process.argv.slice(2);
const C = await import(pathToFileURL(file).href);
const I = await import(pathToFileURL(supplies).href);
const R = await import(pathToFileURL(recipes).href);
const B = await import(pathToFileURL(purchases).href);
const M = await import(pathToFileURL(waste).href);
const P = await import(pathToFileURL(orders).href);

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
const kitchen = (await rpc('onboard_workspace', { p_display_name: 'Fonda Cuentas', p_kind: 'cocina' }, fonda)).body;
if (typeof kitchen !== 'string') { fail('her kitchen could not be made'); process.exit(1); }
const hecho = (r, que) => { if (r.status !== 200) { fail(`${que}: ${JSON.stringify(r.body).slice(0, 200)}`); process.exit(1); } return r.body; };
// Her kitchen's day, by the database: a run near midnight must ask for the same one.
const hoy = P.pedidosFrom(hecho(await rpc(P.KITCHEN_ORDERS, P.kitchenOrdersArgs(kitchen, null), fonda), 'her day could not be read')).hoy;
const margen = async (token = fonda) => rpc(C.KITCHEN_MARGIN, C.kitchenMarginArgs(kitchen, hoy, hoy, null), token);
const precios = async (token = fonda) => rpc(C.SUPPLY_PRICES, C.supplyPricesArgs(kitchen), token);

const nada = [read(C.SUPPLY_PRICES, await precios(), C.preciosFrom), read(C.KITCHEN_MARGIN, await margen(), C.margenFrom)];
if (nada[0] && nada[1]) {
  const cero = { costo: 0, entero: true };
  same(nada, [{ seOfrece: true, precios: [] }, { seOfrece: true, vendido: 0, conocido: { vendido: 0, costo: 0 }, platillos: [], cancelado: cero, tirado: cero }]) ? ok('nothing bought nor sold yet: read by the app, empty and offered') : fail(`nothing yet read ${JSON.stringify(nada)}`);
}

const [queso, sal, crema, torta, chica, grande, agua, taco] = Array.from({ length: 8 }, () => randomUUID());
const plato = (id, name, position, parte) => ({ id, category_id: null, name, description: null, photo_path: null, price: null, days: null, from_minute: null, to_minute: null, active: true, position, sizes: [], groups: [], ...parte });
hecho(await rpc('save_dishes', { p_workspace_id: kitchen, p_changes: { categories: [], groups: [], remove: { categories: [], groups: [], dishes: [] }, dishes: [
  plato(torta, 'Torta', 0, { sizes: [{ id: chica, name: 'Chica', price: '40.00' }, { id: grande, name: 'Grande', price: '60.00' }] }), plato(agua, 'Agua', 1, { price: '20.00' }), plato(taco, 'Taco', 2, { price: '25.00' }),
] } }, fonda), 'her menu could not be made');
const insumo = (id, nombre, porCantidad = true) => ({ id, nombre, unidad: porCantidad ? 'kg' : null, porCantidad, guardado: false });
hecho(await rpc(I.SAVE_SUPPLIES, I.saveSuppliesArgs(kitchen, { insumos: [insumo(queso, 'Queso'), insumo(sal, 'Sal', false), insumo(crema, 'Crema')], minimos: [] }), fonda), 'her supplies could not be made');
const lugar = I.insumosFrom(hecho(await rpc(I.KITCHEN_SUPPLIES, I.kitchenSuppliesArgs(kitchen), fonda), 'her supplies could not be read')).insumos[0].lugares[0].lugar;
hecho(await rpc(R.SAVE_RECIPES, R.saveRecipesArgs(kitchen, [
  { id: grande, de: 'tamano', lleva: [{ insumo: queso, cantidad: 100, unidad: 'g' }, { insumo: sal, cantidad: null, unidad: null }] },
  { id: taco, de: 'platillo', lleva: [{ insumo: crema, cantidad: 10, unidad: 'g' }] },
]), fonda), 'her recipes could not be made');

const compra = { id: randomUUID(), lugar, proveedor: null, total: null, iva: null, renglones: [{ id: randomUUID(), insumo: queso, nombre: 'Queso', cantidad: 2, unidad: 'kg', bultos: null, pagado: 25050 }] };
const t = new Date();
hecho(await rpc(B.SAVE_PURCHASE, B.savePurchaseArgs(kitchen, compra, t, t), fonda), 'her purchase could not be made');
const pagado = read(C.SUPPLY_PRICES, await precios(), C.preciosFrom);
if (pagado) same(pagado.precios, [{ insumo: queso, pagado: 25050, cantidad: 2, unidad: 'kg' }]) ? ok('what was last paid is read as she wrote it, and what she never bought is not there') : fail(`what was paid read ${JSON.stringify(pagado.precios)}`);

const renglon = (platillo, tamanoId, nombre, tamano, precio, cantidad) => ({ id: randomUUID(), platillo, tamanoId, nombre, tamano, precio, cantidad, nota: null, elecciones: [] });
const pedido = { id: randomUUID(), folio: null, canal: 'mostrador', comer: 'aqui', nombre: null, nota: null, paraLas: null, en: t.toISOString(),
  renglones: [renglon(torta, grande, 'Torta', 'Grande', 6000, 3), renglon(agua, null, 'Agua', null, 2000, 2), renglon(taco, null, 'Taco', null, 2500, 1)] };
hecho(await rpc(P.TAKE_ORDER, P.takeOrderArgs(kitchen, pedido), fonda), 'an order could not be taken');
hecho(await rpc(M.SAVE_WASTE, M.saveWasteArgs(kitchen, { id: randomUUID(), lugar, insumo: queso, platillo: null, tamano: null, nombre: 'Queso', cantidad: 0.4, unidad: 'kg', porque: 'accidente' }, t, t), fonda), 'what was thrown away could not be written');

const m = read(C.KITCHEN_MARGIN, await margen(), C.margenFrom);
if (m) {
  // 100 g of a cheese of $125.25 the kilo, three times: $37.58.
  same([m.vendido, m.conocido], [24500, { vendido: 18000, costo: 3758 }]) ? ok('⚠️ what was sold, and beside it only what has its whole cost') : fail(`what was sold read ${JSON.stringify([m.vendido, m.conocido])}`);
  const [t1, a, c] = ['Torta', 'Agua', 'Taco'].map((n) => m.platillos.find((p) => p.nombre === n));
  same(t1, { platillo: torta, tamano: grande, nombre: 'Torta', deTamano: 'Grande', cuantos: 3, vendido: 18000, costo: 3758, sinEscribir: false, faltan: [], aparte: ['Sal'] }) ? ok('a dish of one size: how many, for how much, what it cost, and what is not in it') : fail(`a dish read ${JSON.stringify(t1)}`);
  same([a?.costo, a?.sinEscribir, c?.costo, c?.sinEscribir, c?.faltan], [null, true, null, false, ['Crema']]) ? ok('⚠️ with no recipe or with no price there is no cost, and which of the two it is') : fail(`without a cost read ${JSON.stringify([a, c])}`);
  same([m.cancelado, m.tirado], [{ costo: 0, entero: true }, { costo: 5010, entero: true }]) ? ok('what was thrown away, at what it cost') : fail(`what was lost read ${JSON.stringify([m.cancelado, m.tirado])}`);
}

const ajena = [await precios(vecina), await margen(vecina)];
const sin = [await precios(null), await margen(null)];
ajena.every((r) => r.status === 403 && r.body?.code === C.NO_VE_LOS_NUMEROS) && sin.every((r) => [401, 403].includes(r.status)) ? ok('a neighbour is refused by the code the app hides it for, and a signed-out caller too') : fail(`a neighbour answered ${JSON.stringify(ajena.map((r) => [r.status, r.body?.code]))}, signed out ${sin.map((r) => r.status)}`);

process.exit(fails === 0 ? 0 : 1);
