// The body of `docs/checks/185-purchases-contract.sh`: Wera Cocina's own `compras.ts` run against a real PostgREST. What it
// asserts is written there.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [file, supplies, api, key] = process.argv.slice(2);
const C = await import(pathToFileURL(file).href);
const I = await import(pathToFileURL(supplies).href);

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
const kitchen = (await rpc('onboard_workspace', { p_display_name: 'Fonda Compras', p_kind: 'cocina' }, fonda)).body;
if (typeof kitchen !== 'string') { fail('her kitchen could not be made'); process.exit(1); }

const [queso, sal] = [randomUUID(), randomUUID()];
const hecho = (r, que) => { if (r.status !== 200) { fail(`${que}: ${JSON.stringify(r.body).slice(0, 200)}`); process.exit(1); } return r.body; };
hecho(await rpc(I.SAVE_SUPPLIES, I.saveSuppliesArgs(kitchen, { insumos: [{ id: queso, nombre: 'Queso', unidad: 'kg', porCantidad: true, guardado: false }, { id: sal, nombre: 'Sal', unidad: null, porCantidad: false, guardado: false }], minimos: [] }), fonda), 'her supplies could not be made');
const suyos = async () => read(I.KITCHEN_SUPPLIES, await rpc(I.KITCHEN_SUPPLIES, I.kitchenSuppliesArgs(kitchen), fonda), I.insumosFrom);
const antes = await suyos();
const lugar = antes?.insumos[0]?.lugares[0]?.lugar;
if (antes) antes.compras === true ? ok('her supplies say that purchases are offered') : fail('that purchases are offered read false');
const ahora = new Date();
hecho(await rpc(I.MARK_SUPPLY, I.markSupplyArgs(kitchen, { id: randomUUID(), insumo: queso, lugar, dicho: { que: 'conteo', cantidad: 2, unidad: 'kg', porque: null } }, ahora, ahora), fonda), 'her count could not be made');

const lee = async (antesDe = null) => read(C.KITCHEN_PURCHASES, await rpc(C.KITCHEN_PURCHASES, C.kitchenPurchasesArgs(kitchen, antesDe), fonda), C.comprasFrom);
const guarda = (c, token = fonda) => { const t = new Date(); return rpc(C.SAVE_PURCHASE, C.savePurchaseArgs(kitchen, c, t, t), token); };
const linea = (nombre, parte = {}) => ({ id: randomUUID(), insumo: null, nombre, cantidad: null, unidad: null, bultos: null, pagado: null, ...parte });
const compra = (renglones, parte = {}) => ({ id: randomUUID(), lugar, proveedor: null, total: null, iva: null, renglones, ...parte });
const dice = (c) => [c.proveedor, c.montos, c.total, c.iva, c.renglones.map((r) => [r.insumo, r.nombre, r.cantidad, r.unidad, r.bultos, r.pagado])];

const nada = await lee();
if (nada) same([nada.seOfrece, nada.montos, nada.cambia, nada.proveedores, nada.compras, nada.sigue], [true, true, true, [], [], null]) ? ok('none yet: read by the app, empty and offered') : fail(`none yet read ${JSON.stringify(nada)}`);

const toda = compra([linea('Queso', { insumo: queso, cantidad: 1.5, unidad: 'kg', bultos: 3, pagado: 24050 }), linea('Bolsas', { pagado: 1950 })], { proveedor: 'La Paloma', total: 30000, iva: 4138 });
const guardada = read(C.SAVE_PURCHASE, await guarda(toda), C.compraFrom);
if (guardada) same(dice(guardada), ['La Paloma', true, 30000, 4138, [[queso, 'Queso', 1.5, 'kg', 3, 24050], [null, 'Bolsas', null, null, null, 1950]]]) ? ok('one with all of it: read back as it was written') : fail(`one with all of it read ${JSON.stringify(dice(guardada))}`);

const sola = compra([linea('Sal', { insumo: sal }), linea('Hielo', { pagado: 3000 })]);
await guarda(sola);
const t = new Date();
const args = C.savePurchaseArgs(kitchen, sola, t, t);
const una = await rpc(C.SAVE_PURCHASE, args, fonda);
const pagina = await lee();
if (pagina) same(pagina.compras.filter((c) => c.id === sola.id).map(dice), [[null, true, null, null, [[sal, 'Sal', null, null, null, null], [null, 'Hielo', null, null, null, 3000]]]]) ? ok('⚠️ a name alone: nothing is made up of it') : fail(`a name alone read ${JSON.stringify(pagina.compras.map(dice))}`);
una.status === 400 && una.body?.code === '22023' ? ok('another moment under its id is another purchase, and is refused') : fail(`another under its id answered ${una.status}`);

const luego = await suyos();
const hay = luego?.insumos.find((i) => i.id === queso)?.lugares[0]?.cantidad;
if (luego) hay === 3.5 ? ok('⚠️ what came in is added to what was counted') : fail(`what there is after it read ${hay}`);

const quitada = read(C.CANCEL_PURCHASE, await rpc(C.CANCEL_PURCHASE, C.cancelPurchaseArgs(kitchen, toda.id), fonda), C.compraFrom);
if (quitada) quitada.quitada?.en instanceof Date && quitada.sePuedeQuitar === false && guardada?.sePuedeQuitar === true ? ok('taken back, it stays and says so') : fail(`taken back read ${JSON.stringify([quitada.quitada, quitada.sePuedeQuitar])}`);

// ⚠️ The words the queue knows a thing that never arrived by (`NO_LLEGO`, `@/api/cola`), as it has them.
const noLlego = new RegExp(/export const NO_LLEGO = \/(.*)\/;/.exec(readFileSync(new URL('../../../cocina/src/api/cola.ts', import.meta.url), 'utf8'))?.[1] ?? '$^');
const nunca = await rpc(C.CANCEL_PURCHASE, C.cancelPurchaseArgs(kitchen, randomUUID()), fonda);
nunca.body?.code === '42501' && noLlego.test(nunca.body.message) ? ok('one that never arrived has nothing to take back, in the words the queue knows') : fail(`one that never arrived read ${JSON.stringify(nunca)}`);

await guarda(compra([linea('Pan')], { proveedor: 'Don Beto' }));
const dos = (await lee())?.proveedores ?? [];
const paloma = dos.find((p) => p.nombre === 'La Paloma');
if (paloma === undefined) fail(`her suppliers read ${JSON.stringify(dos)}`);
else {
  const otro = await rpc(C.SAVE_SUPPLIER, C.saveSupplierArgs(kitchen, { ...paloma, nombre: 'Don Beto' }, false), fonda);
  otro.body?.code === C.YA_HAY_PROVEEDOR ? ok('a name another has is refused by the code the app knows') : fail(`a name another has answered ${JSON.stringify(otro.body)}`);
  const lista = read(C.SAVE_SUPPLIER, await rpc(C.SAVE_SUPPLIER, C.saveSupplierArgs(kitchen, paloma, true), fonda), C.proveedoresFrom);
  if (lista) same(lista.map((p) => p.nombre), ['Don Beto']) ? ok('off the list, it is no longer read') : fail(`her list of suppliers read ${JSON.stringify(lista)}`);
}

for (let n = 0; n < 30; n += 1) await guarda(compra([linea(`Cosa ${n}`)]));
const primera = await lee();
const segunda = primera?.sigue ? await lee(primera.sigue) : undefined;
if (primera) primera.compras.length === 30 && segunda?.compras.length === 3 && new Set([...primera.compras, ...segunda.compras].map((c) => c.id)).size === 33 ? ok('⚠️ the page after thirty begins where the last one ended') : fail(`the pages read ${primera.compras.length} and ${segunda?.compras.length}`);

const ajena = await guarda(compra([linea('Pan')]), vecina);
const sin = await guarda(compra([linea('Pan')]), null);
ajena.status === 403 && [401, 403].includes(sin.status) ? ok('a neighbour and a signed-out caller are refused') : fail(`a neighbour answered ${ajena.status}, signed out ${sin.status}`);

process.exit(fails === 0 ? 0 : 1);
