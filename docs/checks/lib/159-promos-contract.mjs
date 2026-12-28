// The body of `docs/checks/159-promos-contract.sh`: Wera Cocina's own `promos.ts` run against a real PostgREST. What it
// asserts is written there.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [file, orders, api, key] = process.argv.slice(2);
const C = await import(pathToFileURL(file).href);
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
const kitchen = (await rpc('onboard_workspace', { p_display_name: 'Fonda Promos', p_kind: 'cocina' }, fonda)).body;
if (typeof kitchen !== 'string') { fail('her kitchen could not be made'); process.exit(1); }
const suyas = async (token = fonda) => read(C.KITCHEN_PROMOS, await rpc(C.KITCHEN_PROMOS, C.kitchenPromosArgs(kitchen), token), C.promosFrom);
/** Sent twice, as a lost reply would. */
const dos = async (name, args, reader) => { await rpc(name, args, fonda); return read(name, await rpc(name, args, fonda), reader); };

const nada = await suyas();
if (nada) same(nada, { seOfrecen: true, promos: [] }) ? ok('none yet: read by the app, empty and offered') : fail(`none yet read ${JSON.stringify(nada)}`);

const plato = randomUUID();
await rpc('save_dishes', { p_workspace_id: kitchen, p_changes: { dishes: [{ id: plato, name: 'Tacos', price: '80.00', position: 0, groups: [], sizes: [] }] } }, fonda);
const manana = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
const pesos = { id: randomUUID(), nombre: 'Jueves', tipo: 'pesos', valor: 2050, platillos: [plato], dias: [4, 5], horas: { desde: 780, hasta: 1020 }, hasta: manana };
const parte = { id: randomUUID(), nombre: '15% menos', tipo: 'porciento', valor: 15, platillos: null, dias: null, horas: null, hasta: null };
const dosPorUno = { id: randomUUID(), nombre: '2×1', tipo: '2x1', valor: null, platillos: null, dias: null, horas: null, hasta: null };
for (const p of [pesos, parte]) await dos(C.SAVE_PROMO, C.savePromoArgs(kitchen, p), C.promosFrom);
const guardadas = await dos(C.SAVE_PROMO, C.savePromoArgs(kitchen, dosPorUno), C.promosFrom);
if (guardadas) {
  const de = (id) => guardadas.promos.find((p) => p.id === id);
  guardadas.promos.length === 3 && [pesos, parte, dosPorUno].every((p) => same(Object.entries({ ...p, terminada: false }).sort(), Object.entries(de(p.id) ?? {}).sort()))
    ? ok('made by the app, each once and read back as she made it: pesos, a part, 2x1') : fail(`those made read ${JSON.stringify(guardadas.promos)}`);
}

const linea = (cantidad) => ({ id: randomUUID(), platillo: plato, tamanoId: null, nombre: 'Tacos', tamano: null, precio: 8000, cantidad, nota: null, elecciones: [] });
const nuevo = (canal, renglones, promo) => ({ id: randomUUID(), folio: null, canal, comer: canal === 'mostrador' ? 'llevar' : 'domicilio', nombre: null, nota: null, paraLas: null, en: new Date().toISOString(), renglones, ...(promo ? { promo: { id: promo.id, nombre: promo.nombre, regla: { tipo: promo.tipo, valor: promo.valor } } } : {}) });
const conDos = nuevo('mostrador', [linea(2)], dosPorUno);
const vendido = await dos(P.TAKE_ORDER, P.takeOrderArgs(kitchen, conDos), P.pedidoFrom);
if (vendido) same([vendido.total, vendido.promo, vendido.renglones[0]?.enPromo], [8000, { id: dosPorUno.id, nombre: '2×1', quita: 8000, regla: { tipo: '2x1', valor: null } }, true]) ? ok('⚠️ sold with one: the database takes off what the app says it does, and says which') : fail(`sold with one read ${JSON.stringify([vendido.total, vendido.promo, vendido.renglones])}`);
const conParte = read(P.TAKE_ORDER, await rpc(P.TAKE_ORDER, P.takeOrderArgs(kitchen, nuevo('mostrador', [linea(1)], parte)), fonda), P.pedidoFrom);
if (conParte) same([conParte.total, conParte.promo?.regla], [6800, { tipo: 'porciento', valor: 15 }]) ? ok('a part of it, with its figure') : fail(`a part read ${JSON.stringify([conParte.total, conParte.promo])}`);

const sin = await dos(C.PROMO_ON_ORDER, C.sinPromoArgs(kitchen, conDos.id), P.pedidoFrom);
if (sin) same([sin.total, sin.promo], [16000, null]) ? ok('taken off, the order is whole again') : fail(`taken off read ${JSON.stringify([sin.total, sin.promo])}`);

const acabada = await dos(C.END_PROMO, C.endPromoArgs(kitchen, dosPorUno.id), C.promosFrom);
if (acabada) same(acabada.promos.map((p) => [p.id, p.terminada]).at(-1), [dosPorUno.id, true]) ? ok('ended, it goes last and says so') : fail(`ended read ${JSON.stringify(acabada.promos)}`);

// What an app keeps.
const [antes, despues] = [nuevo('rappi', [linea(1)]), nuevo('rappi', [linea(1)])];
await rpc(P.TAKE_ORDER, P.takeOrderArgs(kitchen, antes), fonda);
const puesto = await rpc(C.SET_APP_COMMISSION, C.setAppCommissionArgs(kitchen, 'rappi', 27.5), fonda);
if (puesto.status >= 300) fail(`${C.SET_APP_COMMISSION} answered ${puesto.status}: ${JSON.stringify(puesto.body)}`);
await rpc(P.TAKE_ORDER, P.takeOrderArgs(kitchen, despues), fonda);
const dia = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const comisiones = async (token = fonda) => rpc(C.APP_FEES, C.appFeesArgs(kitchen, dia(-2), dia(1), null), token);
const vistas = (c) => [c.porcientos, [antes, despues].map((n) => c.pedidos.find((p) => p.id === n.id)).map((p) => [p?.app, p?.total, p?.comision, p?.corregida])];
const primeras = read(C.APP_FEES, await comisiones(), C.comisionesFrom);
if (primeras) same(vistas(primeras), [{ rappi: 27.5 }, [['rappi', 8000, null, false], ['rappi', 8000, 2200, false]]]) ? ok('⚠️ what the app keeps: from the order after she said it, and one before it is not known, never nothing') : fail(`what an app keeps read ${JSON.stringify(vistas(primeras))}`);
const corregido = await rpc(C.CORRECT_APP_FEE, C.correctAppFeeArgs(kitchen, antes.id, 1950), fonda);
if (corregido.status >= 300) fail(`${C.CORRECT_APP_FEE} answered ${corregido.status}: ${JSON.stringify(corregido.body)}`);
const luego = read(C.APP_FEES, await comisiones(), C.comisionesFrom);
if (luego) same(vistas(luego)[1][0], ['rappi', 8000, 1950, true]) ? ok('corrected on one order, it is hers') : fail(`corrected read ${JSON.stringify(vistas(luego))}`);

const ajenas = [await rpc(C.KITCHEN_PROMOS, C.kitchenPromosArgs(kitchen), vecina), await rpc(C.SAVE_PROMO, C.savePromoArgs(kitchen, { ...parte, id: randomUUID() }), vecina), await rpc(C.END_PROMO, C.endPromoArgs(kitchen, parte.id), vecina), await comisiones(vecina), await rpc(C.KITCHEN_PROMOS, C.kitchenPromosArgs(kitchen))];
ajenas.every((r) => r.body?.code === '42501') ? ok('a neighbour and a signed-out caller read nothing and change nothing') : fail(`somebody else was answered ${JSON.stringify(ajenas.map((r) => [r.status, r.body?.code]))}`);
process.exit(fails ? 1 : 0);
