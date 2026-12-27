// The body of `docs/checks/156-till-contract.sh`: Wera Cocina's own `caja.ts` run against a real PostgREST. What it
// asserts is written there.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [file, orders, api, key, final, state] = process.argv.slice(2);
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

if (state !== undefined) {
  // ⚠️ The neighbour, made a helper of that kitchen by the shell: she counts it, and what the app reads has none of it.
  const { kitchen, till, token } = JSON.parse(state);
  const r = await rpc(C.COUNT_TILL, C.countTillArgs(kitchen, till, { id: randomUUID(), contado: 100, cierra: false, nota: null }, new Date()), token);
  const suya = read(C.COUNT_TILL, r, C.cajaGuardadaFrom)?.caja;
  const lista = read(C.MY_TILLS, await rpc(C.MY_TILLS, C.myTillsArgs(kitchen), token), C.cajasFrom);
  const de = (c) => [c?.debe, c?.conteos.map((x) => [x.contado, x.debia, x.diferencia, x.tarde])];
  if (suya && lista) same([de(suya), de(lista.cajas.find((c) => c.id === till)), lista.aCiegas, lista.sinCaja], [[null, [[100, null, null, null]]], [null, [[100, null, null, null]]], true, null]) && !/expected|difference|charged|outside/.test(JSON.stringify(r.body))
    ? ok('⚠️ a helper counts blind: the answer has neither what should be there nor the difference') : fail(`a helper was told ${JSON.stringify([de(suya), lista.aCiegas, lista.sinCaja])}`);
  process.exit(fails ? 1 : 0);
}

const fonda = await signup('fonda');
const vecina = await signup('vecina');
const kitchen = (await rpc('onboard_workspace', { p_display_name: 'Fonda Caja', p_kind: 'cocina' }, fonda)).body;
const place = (await fetch(`${api}/rest/v1/location?select=id&workspace_id=eq.${kitchen}`, { headers: { apikey: key, Authorization: `Bearer ${fonda}` } }).then((r) => r.json()))[0]?.id;
if (typeof kitchen !== 'string' || !place) { fail('her kitchen could not be made'); process.exit(1); }

// ⚠️ Never before her kitchen's midnight (Mexico City, UTC-6): just after it, an hour ago is yesterday's cash.
const deHoy = (Date.now() - 6 * 3_600_000) % 86_400_000;
const hace = (min) => new Date(Date.now() - Math.min(min * 60_000, (deHoy * min) / 120));
const tills = async (token = fonda) => read(C.MY_TILLS, await rpc(C.MY_TILLS, C.myTillsArgs(kitchen), token), C.cajasFrom);
/** Sent twice, as a lost reply would. */
const dos = async (name, args) => { await rpc(name, args, fonda); return read(name, await rpc(name, args, fonda), C.cajaGuardadaFrom); };

const nada = await tills();
if (nada) same([nada.seOfrece, nada.aCiegas, nada.cajas.length, nada.sinCaja], [true, false, 0, 0]) ? ok('none yet: read by the app, empty, offered, and hers to see whole') : fail(`none yet read ${JSON.stringify(nada)}`);

const nueva = { id: randomUUID(), lugar: place, nombre: null, fondo: 50050 };
const [t0, t1, t2, t3] = [hace(60), hace(50), hace(40), hace(30)];
const abierta = await dos(C.OPEN_TILL, C.openTillArgs(kitchen, nueva, t0));
if (abierta) same([abierta.hecho, abierta.caja.id, abierta.caja.nombre, abierta.caja.fondo, abierta.caja.abiertaEn, abierta.caja.debe, abierta.caja.abrio], [true, nueva.id, 'Caja', 50050, t0, 50050, 'fonda']) ? ok('opened once, with its float, at the moment she tapped') : fail(`a till opened read ${JSON.stringify(abierta)}`);

const mete = { id: randomUUID(), que: 'entrada', monto: 20000, porque: 'Más cambio' };
const saca = { id: randomUUID(), que: 'retiro', monto: 12050, porque: 'Compras' };
await dos(C.MOVE_TILL, C.moveTillArgs(kitchen, nueva.id, mete, t1));
const movida = await dos(C.MOVE_TILL, C.moveTillArgs(kitchen, nueva.id, saca, t2));
if (movida) same([movida.hecho, movida.caja.movimientos.map((m) => [m.id, m.que, m.monto, m.porque, m.en]), movida.caja.debe], [true, [[mete.id, 'entrada', 20000, 'Más cambio', t1], [saca.id, 'retiro', 12050, 'Compras', t2]], 58000]) ? ok('money in and money out, each once, with why, and what should be there moves with them') : fail(`the movements read ${JSON.stringify(movida.caja)}`);

// A sale in cash goes to the only one open; with two, to the one the phone says.
const vende = async (monto, caja) => {
  const n = { id: randomUUID(), folio: null, canal: 'mostrador', comer: 'llevar', nombre: null, nota: null, paraLas: null, en: hace(35).toISOString(), renglones: [{ id: randomUUID(), platillo: null, tamanoId: null, nombre: 'Comida', tamano: null, precio: monto, cantidad: 1, nota: null, elecciones: [] }] };
  await rpc(P.TAKE_ORDER, P.takeOrderArgs(kitchen, n), fonda);
  return read(P.PAY_ORDER, await rpc(P.PAY_ORDER, P.payOrderArgs(kitchen, n.id, [{ id: randomUUID(), metodo: 'efectivo', monto, propina: 0, recibido: null }], hace(35), caja), fonda), P.pedidoFrom);
};
await vende(7000);
const conteo = { id: randomUUID(), contado: 64000, cierra: false, nota: 'Falta un vale' };
const contada = await dos(C.COUNT_TILL, C.countTillArgs(kitchen, nueva.id, conteo, t3));
if (contada) same([contada.hecho, contada.caja.cerradaEn, contada.caja.conteos], [true, null, [{ id: conteo.id, cierra: false, contado: 64000, nota: 'Falta un vale', en: t3, quien: 'fonda', debia: 65000, diferencia: -1000, tarde: 0, cerroLaOtra: false }]]) ? ok('a count along the day says what should have been there, a sale in cash with it, and what is missing') : fail(`a count read ${JSON.stringify(contada.caja)}`);

const otra = { id: randomUUID(), lugar: place, nombre: 'Barra', fondo: 0 };
await dos(C.OPEN_TILL, C.openTillArgs(kitchen, otra, t0));
await vende(3000, otra.id);
await vende(1500);
const conDos = await tills();
if (conDos) same([conDos.cajas.map((c) => [c.nombre, c.debe]).sort(), conDos.sinCaja], [[['Barra', 3000], ['Caja', 65000]], 1500]) ? ok('with two open, a charge goes to the one the phone says, and to none when it does not say') : fail(`with two open: ${JSON.stringify([conDos.cajas.map((c) => [c.nombre, c.debe]), conDos.sinCaja])}`);

// Two phones: one that taps now is given the one open; one that waited for signal opens its own, at its hour.
const segunda = await dos(C.OPEN_TILL, C.openTillArgs(kitchen, { ...nueva, id: randomUUID(), fondo: 100 }, hace(1), true));
if (segunda) same([segunda.hecho, segunda.caja.id, segunda.caja.fondo], [false, nueva.id, 50050]) ? ok('opened now where one of that name is open: answered with that one, its float untouched') : fail(`opened twice read ${JSON.stringify(segunda)}`);

const cierre = { id: randomUUID(), contado: 65000, cierra: true, nota: null };
const cerrada = await dos(C.COUNT_TILL, C.countTillArgs(kitchen, nueva.id, cierre, hace(20)));
if (cerrada) cerrada.hecho && cerrada.caja.cerradaEn !== null && cerrada.caja.conteos.find((c) => c.cierra)?.diferencia === 0 ? ok('counted and closed, it squares') : fail(`a till closed read ${JSON.stringify(cerrada.caja)}`);
const tarde = await dos(C.MOVE_TILL, C.moveTillArgs(kitchen, nueva.id, { ...saca, id: randomUUID() }, hace(10)));
if (tarde) !tarde.hecho && tarde.caja.movimientos.length === 2 ? ok('money moved after it was closed is answered as not written') : fail(`moved after closing read ${JSON.stringify(tarde)}`);

const largo = await rpc(C.MOVE_TILL, C.moveTillArgs(kitchen, otra.id, { ...saca, id: randomUUID(), porque: 'Tarjeta 4111 1111 1111 1111' }, new Date()), fonda);
largo.body?.code === '22023' ? ok('a reason with a card number is refused, as the app says before sending it') : fail(`a reason with a card number answered ${JSON.stringify(largo.body)}`);

const ajena = await rpc(C.COUNT_TILL, C.countTillArgs(kitchen, randomUUID(), cierre, new Date()), fonda);
ajena.body?.code === '42501' && new RegExp(final).test(ajena.body?.message ?? '') ? ok('a till not at her kitchens is refused with the words the queue takes as final') : fail(`a till not hers answered ${JSON.stringify(ajena.body)}, the queue reads 42501 /${final}/`);

// Card 211: two phones opened one drawer. Seen first, joined, and taken apart, each as the app asks for it and reads it.
const [ana, luis] = [randomUUID(), randomUUID()];
await dos(C.OPEN_TILL, C.openTillArgs(kitchen, { id: ana, lugar: place, nombre: 'Doble', fondo: 50000 }, hace(9)));
await dos(C.OPEN_TILL, C.openTillArgs(kitchen, { id: luis, lugar: place, nombre: 'Doble', fondo: 50000 }, hace(8)));
const junta = { id: randomUUID(), una: ana, otra: luis, fondo: 50000 };
const ver = read(C.JOIN_TILLS, await rpc(C.JOIN_TILLS, C.joinTillsArgs(kitchen, junta, true), fonda), C.juntadasFrom);
if (ver) same([ver.k, ver.antes?.map((c) => c.debe), ver.caja?.debe, ver.dosConteos, (await tills())?.cajas.filter((c) => c.nombre === 'Doble').length], ['ver', [50000, 50000], 50000, false, 2]) ? ok('what two would come to joined is told, and nothing is written') : fail(`joined to see read ${JSON.stringify(ver)}`);
const juntas = read(C.JOIN_TILLS, await rpc(C.JOIN_TILLS, C.joinTillsArgs(kitchen, junta), fonda), C.juntadasFrom);
if (juntas) same([juntas.k, juntas.caja?.id, juntas.caja?.juntas.map((j) => [j.id, j.caja, j.fondo, j.quien, j.seSepara])], ['juntas', ana, [[junta.id, luis, 50000, 'fonda', true]]]) ? ok('two joined are one, which says the other, by whom and that it can be taken apart') : fail(`joined read ${JSON.stringify(juntas)}`);
const separadas = read(C.SPLIT_TILLS, await rpc(C.SPLIT_TILLS, C.splitTillsArgs(kitchen, junta.id), fonda), C.separadasFrom);
if (separadas) same([separadas.hecho, separadas.cajas.map((c) => c.debe)], [true, [50000, 50000]]) ? ok('taken apart, each is as it was') : fail(`taken apart read ${JSON.stringify(separadas)}`);
const nunca = read(C.JOIN_TILLS, await rpc(C.JOIN_TILLS, C.joinTillsArgs(kitchen, { ...junta, id: randomUUID(), una: nueva.id }), fonda), C.juntadasFrom);
if (nunca) same(nunca, { k: 'no', porque: 'no_a_la_vez' }) ? ok('two that were never open at once are not joined, and it says why') : fail(`never open at once read ${JSON.stringify(nunca)}`);

const dia = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const ventas = async (token = fonda) => rpc(C.KITCHEN_SALES, C.salesArgs(kitchen, dia(-2), dia(1), null), token);
const suyas = read(C.KITCHEN_SALES, await ventas(), C.ventasFrom);
if (suyas) same([suyas.ventas, suyas.cajas.map((c) => [c.id, c.conteos.find((x) => x.cierra)?.diferencia])], [[{ quien: 'fonda', canal: 'mostrador', metodo: 'efectivo', cobros: 3, cobrado: 11500, propinas: 0, devuelto: 0, propinasDevueltas: 0 }], [[nueva.id, 0]]]) ? ok('what was charged those days, by whom, from where and how; and the till closed in them, not the one still open') : fail(`what was charged read ${JSON.stringify(suyas)}`);
const detalle = async (token = fonda) => rpc(C.KITCHEN_SALES_DETAIL, C.salesArgs(kitchen, dia(-2), dia(1), null), token);
const numeros = read(C.KITCHEN_SALES_DETAIL, await detalle(), C.detalleDeVentasFrom);
const sumadas = (l) => l.reduce((n, x) => n + x.cobrado, 0);
if (numeros) same([numeros.ventas, sumadas(numeros.dias), sumadas(numeros.horas)], [3, 11500, 11500]) && numeros.platillos.length > 0 ? ok('by day and by hour it comes to the same, in three sales, and says what was sold') : fail(`the numbers of those days read ${JSON.stringify(numeros)}`);
const deOtra = await detalle(vecina);
deOtra.body?.code === '42501' ? ok('a neighbour reads none of those numbers') : fail(`a neighbour reads those numbers: ${JSON.stringify(deOtra.body).slice(0, 120)}`);
const enteras = read(C.TILL_SHEET, await rpc(C.TILL_SHEET, C.sheetArgs(kitchen, nueva.id), fonda), C.hojaDeCajaFrom);
if (enteras) enteras.efectivo.cobrado > 0 && enteras.otras.length === 0 && same(enteras.personas, [{ quien: 'fonda', ...enteras.efectivo }]) ? ok('one till whole: what was charged into it, and by whom, the same') : fail(`one till whole read ${JSON.stringify(enteras)}`);
const ajenaEntera = await rpc(C.TILL_SHEET, C.sheetArgs(kitchen, nueva.id), vecina);
ajenaEntera.body?.code === '42501' ? ok('a neighbour reads no till') : fail(`a neighbour reads a till: ${JSON.stringify(ajenaEntera.body).slice(0, 120)}`);
const suya = await ventas(vecina);
suya.body?.code === '42501' ? ok('a neighbour reads nothing of what was charged') : fail(`a neighbour reads what was charged: ${JSON.stringify(suya.body).slice(0, 120)}`);

for (const [who, token] of [['a neighbour', vecina], ['a signed-out caller', undefined]]) {
  const r = await rpc(C.MY_TILLS, C.myTillsArgs(kitchen), token);
  r.body?.code === '42501' ? ok(`${who} reads none of them`) : fail(`${who} was answered ${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
}
console.log(`STATE ${JSON.stringify({ kitchen, till: otra.id, token: vecina, id: JSON.parse(Buffer.from(vecina.split('.')[1], 'base64url').toString()).sub })}`);
process.exit(fails ? 1 : 0);
