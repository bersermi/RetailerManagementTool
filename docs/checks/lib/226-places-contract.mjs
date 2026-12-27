// The body of `docs/checks/226-places-contract.sh`: Wera Cocina's own `sucursales.ts`, `platillos.ts`, `pedidos.ts`, `caja.ts`,
// `costos.ts`, `promos.ts` and `historial.ts` run against a real PostgREST. What it asserts is written there.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [places, dishes, orders, till, api, key] = process.argv.slice(2);
const [S, P, O, V, G, A, H] = await Promise.all([places, dishes, orders, till, ...['costos', 'promos', 'historial'].map((f) => `cocina/src/api/${f}.ts`)].map((f) => import(pathToFileURL(f).href)));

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
const kitchen = (await rpc('onboard_workspace', { p_display_name: 'Fonda Sucursales', p_kind: 'cocina' }, fonda)).body;
if (typeof kitchen !== 'string') { fail('her kitchen could not be made'); process.exit(1); }
await rpc('set_kitchen_features', { p_workspace_id: kitchen, p_choices: { pedidos: 'on' } }, fonda);

// ---- the places ----
const lee = async () => read(S.KITCHEN_PLACES, await rpc(S.KITCHEN_PLACES, S.kitchenPlacesArgs(kitchen), fonda), S.sucursalesFrom);
const guarda = async (id, algo) => read(S.SAVE_PLACE, await rpc(S.SAVE_PLACE, S.savePlaceArgs(kitchen, id, algo), fonda), S.sucursalGuardadaFrom);
const una = await lee();
const centro = una?.lugares[0]?.id;
if (una) same([una.seOfrece, una.cambia, una.varias, una.lugares.length, una.lugares[0]?.cerradaEn], [true, true, false, 1, null]) ? ok('one place, open, and hers to change') : fail(`one place read ${JSON.stringify(una)}`);

const norte = randomUUID();
await guarda(norte, { nombre: ' Norte ' });
const abierta = await guarda(norte, { nombre: 'Norte' });
const dos = await lee();
if (abierta && dos) same([abierta.kind, abierta.sucursal?.id, dos.lugares.map((s) => s.nombre)], ['guardada', norte, ['Fonda Sucursales', 'Norte']]) ? ok('another, sent twice, is one, after the first') : fail(`another read ${JSON.stringify([abierta, dos.lugares])}`);
const igual = await guarda(randomUUID(), { nombre: 'norte' });
if (igual) same(igual, { kind: 'no', porque: 'nombre' }) ? ok('the same name twice is not saved, and says why') : fail(`the same name twice read ${JSON.stringify(igual)}`);

// ---- what each charges and has ----
const mole = randomUUID();
const agua = randomUUID();
const [medio, litro] = [randomUUID(), randomUUID()];
const plato = (id, nombre, precio, tamanos = []) => ({ id, categoria: null, nombre, descripcion: null, foto: null, precio, dias: null, desde: null, hasta: null, activo: true, orden: 0, tamanos, grupos: [] });
read(P.SAVE_DISHES, await rpc(P.SAVE_DISHES, P.saveDishesArgs(kitchen, { platillos: [plato(mole, 'Mole', 8500), plato(agua, 'Agua', null, [{ id: medio, nombre: 'Medio', precio: 2000 }, { id: litro, nombre: 'Litro', precio: 3500 }])] }), fonda), P.platillosFrom);
const precios = read(P.SAVE_PLACE_PRICES, await rpc(P.SAVE_PLACE_PRICES, P.savePlacePricesArgs(kitchen, [{ lugar: norte, que: 'platillo', id: mole, precio: 9950 }, { lugar: norte, que: 'tamano', id: medio, precio: 2500 }]), fonda), P.platillosFrom);
const suyo = (menu, id) => { const d = menu?.lugares?.find((x) => x.lugar === norte && x.id === id); return d && [d.que, d.precio, d.noHay]; };
if (precios) {
  same([suyo(precios, mole), suyo(precios, medio), suyo(precios, litro) ?? null, precios.platillos.find((p) => p.id === mole)?.precio], [['platillo', 9950, null], ['tamano', 2500, null], null, 8500])
    ? ok('⚠️ a price of its own, of a dish and of a size, and the menu’s stays') : fail(`its own prices read ${JSON.stringify(precios.lugares)}`);
}
const vuelve = read(P.SAVE_PLACE_PRICES, await rpc(P.SAVE_PLACE_PRICES, P.savePlacePricesArgs(kitchen, [{ lugar: norte, que: 'tamano', id: medio, precio: null }]), fonda), P.platillosFrom);
if (vuelve) suyo(vuelve, medio) === undefined ? ok('and back to the menu’s') : fail(`back to the menu's read ${JSON.stringify(vuelve.lugares)}`);

const noHay = read(P.SET_DISH_OUT, await rpc(P.SET_DISH_OUT, P.setDishOutArgs(kitchen, 'platillo', mole, true, new Date(), norte), fonda), P.noHayFrom);
const menu = read(P.KITCHEN_DISHES, await rpc(P.KITCHEN_DISHES, { p_workspace_id: kitchen }, fonda), P.platillosFrom);
if (noHay && menu) {
  same([noHay.sigue, suyo(menu, mole), menu.platillos.find((p) => p.id === mole)?.noHay], [true, ['platillo', 9950, menu.hoy], null])
    ? ok('⚠️ out at that place, and not on the menu') : fail(`out at one place read ${JSON.stringify([noHay, menu.lugares, menu.platillos.map((p) => p.noHay)])}`);
}

// ---- a sale says where it was made ----
const pedido = { id: randomUUID(), folio: null, canal: 'mostrador', comer: 'aqui', nombre: null, nota: null, paraLas: null, en: new Date().toISOString(), lugar: norte, renglones: [{ id: randomUUID(), platillo: mole, tamanoId: null, nombre: 'Mole', tamano: null, precio: 9950, cantidad: 1, nota: null, elecciones: [] }] };
const tomado = read(O.TAKE_ORDER, await rpc(O.TAKE_ORDER, O.takeOrderArgs(kitchen, pedido), fonda), O.pedidoFrom);
if (tomado) same([tomado.lugar, tomado.total], [norte, 9950]) ? ok('⚠️ an order is of the place it says, at its price') : fail(`an order read ${JSON.stringify([tomado.lugar, tomado.total])}`);

// ---- what each one sold, and all of them ----
if (tomado) {
  const pago = { id: randomUUID(), metodo: 'efectivo', monto: 9950, propina: 500, recibido: null };
  read(O.PAY_ORDER, await rpc(O.PAY_ORDER, O.payOrderArgs(kitchen, pedido.id, [pago], new Date()), fonda), O.pedidoFrom);
  const de = async (lugar) => read(V.KITCHEN_SALES, await rpc(V.KITCHEN_SALES, V.salesArgs(kitchen, tomado.dia, tomado.dia, lugar), fonda), V.ventasFrom);
  const [todas, deNorte, deCentro] = [await de(null), await de(norte), await de(centro)];
  if (todas && deNorte && deCentro) {
    same(todas.lugares, [{ lugar: norte, cobros: 1, cobrado: 9950, propinas: 500 }]) ? ok('what each place took, by its own name') : fail(`what each place took read ${JSON.stringify(todas.lugares)}`);
    same([todas, deNorte, deCentro].map((v) => v.ventas?.map((x) => x.cobrado)), [[9950], [9950], []]) ? ok('⚠️ the sales of one place are its own alone') : fail(`the sales of one place read ${JSON.stringify([deNorte.ventas, deCentro.ventas])}`);
  }
  for (const [nombre, args, lector] of [
    [V.KITCHEN_SALES_DETAIL, V.salesArgs(kitchen, tomado.dia, tomado.dia, norte), V.detalleDeVentasFrom],
    [G.KITCHEN_MARGIN, G.kitchenMarginArgs(kitchen, tomado.dia, tomado.dia, norte), (x) => x ?? undefined],
    [H.KITCHEN_HISTORY, H.historyArgs(kitchen, tomado.dia, tomado.dia, null, null, norte), H.paginaFrom],
  ]) if (read(nombre, await rpc(nombre, args, fonda), lector)) ok(`${nombre} of one place`);
  const apps = read(A.APP_FEES, await rpc(A.APP_FEES, A.appFeesArgs(kitchen, tomado.dia, tomado.dia, norte), fonda), A.comisionesFrom);
  if (apps) apps.cambia === true ? ok('app_fees of one place, and she may say what an app keeps') : fail(`app_fees read ${JSON.stringify(apps)}`);
}
const conPedido = await guarda(norte, { cerrada: true });
if (conPedido) same(conPedido, { kind: 'no', porque: 'pedidos' }) ? ok('with an order to deliver it is not closed, and says why') : fail(`closing it with an order read ${JSON.stringify(conPedido)}`);
await rpc(O.SET_ORDER_STATE, O.setOrderStateArgs(kitchen, pedido.id, 'entregado', new Date()), fonda);
const cerrada = await guarda(norte, { cerrada: true });
if (cerrada) cerrada.kind === 'guardada' && cerrada.sucursal.cerradaEn instanceof Date ? ok('and then it is') : fail(`closing it read ${JSON.stringify(cerrada)}`);
const ultima = await guarda(centro, { cerrada: true });
if (ultima) same(ultima, { kind: 'no', porque: 'ultima' }) ? ok('the last one open is not closed') : fail(`closing the last read ${JSON.stringify(ultima)}`);

for (const [quien, token] of [['a neighbour', vecina], ['a signed-out caller', null]]) {
  const todas = [await rpc(S.KITCHEN_PLACES, S.kitchenPlacesArgs(kitchen), token), await rpc(S.SAVE_PLACE, S.savePlaceArgs(kitchen, randomUUID(), { nombre: 'Otra' }), token), await rpc(P.SAVE_PLACE_PRICES, P.savePlacePricesArgs(kitchen, []), token), await rpc(P.SET_DISH_OUT, P.setDishOutArgs(kitchen, 'platillo', mole, true, new Date(), centro), token)];
  todas.every((r) => r.body?.code === '42501') ? ok(`${quien} is refused all four`) : fail(`${quien} was answered ${JSON.stringify(todas.map((r) => r.body)).slice(0, 300)}`);
}
process.exit(fails ? 1 : 0);
