// The body of `docs/checks/154-history-contract.sh`: Wera Cocina's own `historial.ts` run against a real PostgREST. What it
// asserts is written there.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [file, orders, till, api, key, state] = process.argv.slice(2);
const H = await import(pathToFileURL(file).href);
const P = await import(pathToFileURL(orders).href);
const C = await import(pathToFileURL(till).href);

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

const dia = (dias) => new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);
const [DESDE, HASTA] = [dia(-2), dia(1)];
const historia = (kitchen, token, { desde = DESDE, hasta = HASTA, persona = null, sigue = null } = {}) => rpc(H.KITCHEN_HISTORY, H.historyArgs(kitchen, desde, hasta, persona, sigue, null), token);

if (state !== undefined) {
  // ⚠️ The neighbour, made a helper of that kitchen by the shell: what was done there is not hers to read.
  const { kitchen, token } = JSON.parse(state);
  const r = await historia(kitchen, token);
  r.body?.code === '42501' ? ok('⚠️ a helper reads none of it') : fail(`a helper was answered ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
  process.exit(fails ? 1 : 0);
}

const fonda = await signup('fonda');
const vecina = await signup('vecina');
const kitchen = (await rpc('onboard_workspace', { p_display_name: 'Fonda Historial', p_kind: 'cocina' }, fonda)).body;
const place = (await fetch(`${api}/rest/v1/location?select=id&workspace_id=eq.${kitchen}`, { headers: { apikey: key, Authorization: `Bearer ${fonda}` } }).then((r) => r.json()))[0]?.id;
if (typeof kitchen !== 'string' || !place) { fail('her kitchen could not be made'); process.exit(1); }

const nada = read(H.KITCHEN_HISTORY, await historia(kitchen, fonda), H.paginaFrom);
if (nada) same([nada.hechos, nada.sigue, nada.personas.map((p) => p.nombre)], [[], null, ['fonda']]) ? ok('nothing done yet: read, empty, with who works there') : fail(`nothing done yet read ${JSON.stringify(nada)}`);

const hace = (min) => new Date(Date.now() - min * 60_000);
/** What has to have gone well for the rest to mean anything. */
const hazlo = async (name, args) => { const r = await rpc(name, args, fonda); if (r.status !== 200) { fail(`${name} answered ${r.status}: ${JSON.stringify(r.body).slice(0, 200)}`); process.exit(1); } return r.body; };
const renglon = (nombre, precio) => ({ id: randomUUID(), platillo: null, tamanoId: null, nombre, tamano: null, precio, cantidad: 1, nota: null, elecciones: [] });
const pedido = (cuando, ...renglones) => ({ id: randomUUID(), folio: null, canal: 'mostrador', comer: 'llevar', nombre: null, nota: null, paraLas: null, en: cuando.toISOString(), renglones });

const caja = { id: randomUUID(), lugar: place, nombre: null, fondo: 10000 };
await hazlo(C.OPEN_TILL, C.openTillArgs(kitchen, caja, hace(60)));
const a = pedido(hace(50), renglon('Comida', 7000), renglon('Flan', 3000));
const deA = await hazlo(P.TAKE_ORDER, P.takeOrderArgs(kitchen, a));
const [descuento, pago, devuelto, retiro, corte] = Array.from({ length: 5 }, () => randomUUID());
const t = { descuento: hace(45), quitado: hace(40), devuelto: hace(35), cancelado: hace(30), retiro: hace(25), corte: hace(20) };
await hazlo(P.DISCOUNT_ORDER, P.discountOrderArgs(kitchen, a.id, { id: descuento, monto: 1000, porque: 'Cortesía', quita: false }, t.descuento));
await hazlo(P.PAY_ORDER, P.payOrderArgs(kitchen, a.id, [{ id: pago, metodo: 'efectivo', monto: 9000, propina: 0, recibido: null }], hace(44)));
await hazlo(P.CHANGE_ORDER, P.changeOrderArgs(kitchen, a.id, { agrega: [], quita: [{ id: a.renglones[1].id, porque: 'Se acabó', por: null }] }, t.quitado));
await hazlo(P.REFUND_PAYMENT, P.refundPaymentArgs(kitchen, { id: devuelto, pago, metodo: 'efectivo', monto: 3000, propina: 0, porque: 'Se acabó' }, t.devuelto));
const b = pedido(hace(34), renglon('Mole', 5000));
const deB = await hazlo(P.TAKE_ORDER, P.takeOrderArgs(kitchen, b));
await hazlo(P.CANCEL_ORDER, P.cancelOrderArgs(kitchen, b.id, 'Se equivocó', t.cancelado));
await hazlo(C.MOVE_TILL, C.moveTillArgs(kitchen, caja.id, { id: retiro, que: 'retiro', monto: 2000, porque: 'Compras' }, t.retiro));
await hazlo(C.COUNT_TILL, C.countTillArgs(kitchen, caja.id, { id: corte, contado: 13000, cierra: false, nota: 'Falta un vale' }, t.corte));

const suyo = (o) => { const x = o.order ?? o; return { id: x.id, folio: x.folio, dia: x.day }; };
const [pa, pb] = [suyo(deA), suyo(deB)];
const linea = (que, id, monto, porque, detalle, pedido) => ({ que, id, en: t[que], monto, porque, detalle, quien: 'fonda', cuenta: 'fonda', sinRevisar: false, permitio: null, pedido, deApartado: false, lugar: place });
const espera = [
  linea('corte', corte, -1000, 'Falta un vale', 'Caja', null),
  linea('retiro', retiro, 2000, 'Compras', 'Caja', null),
  linea('cancelado', b.id, 5000, 'Se equivocó', null, pb),
  linea('devuelto', devuelto, 3000, 'Se acabó', 'efectivo', pa),
  linea('quitado', a.renglones[1].id, 3000, 'Se acabó', 'Flan', pa),
  linea('descuento', descuento, 1000, 'Cortesía', null, pa),
];
const cruda = await historia(kitchen, fonda);
const leida = read(H.KITCHEN_HISTORY, cruda, H.paginaFrom);
if (leida) {
  const mal = espera.findIndex((x, i) => !same(x, leida.hechos[i]));
  mal === -1 && leida.hechos.length === espera.length && leida.sigue === null ? ok('six things done, the latest first, each with who, when, why, how much and its order') : fail(`what was done read ${JSON.stringify(leida.hechos[mal] ?? leida)} for ${JSON.stringify(espera[mal])}`);
}

const fila = cruda.body?.rows?.[3];
const sigue = H.paginaFrom({ ...cruda.body, rows: cruda.body?.rows?.slice(0, 4), more: true })?.sigue;
if (fila && sigue) {
  const resto = read(H.KITCHEN_HISTORY, await historia(kitchen, fonda, { sigue }), H.paginaFrom);
  if (resto) same(resto.hechos.map((h) => h.que), ['quitado', 'descuento']) ? ok('it goes on from the last line read, as the database wrote it') : fail(`the page after read ${JSON.stringify(resto.hechos.map((h) => h.que))}`);
} else fail('there is no line to go on from');

const yo = leida?.personas[0]?.id;
const mia = read(H.KITCHEN_HISTORY, await historia(kitchen, fonda, { persona: yo }), H.paginaFrom);
const deNadie = read(H.KITCHEN_HISTORY, await historia(kitchen, fonda, { persona: randomUUID() }), H.paginaFrom);
if (mia && deNadie) same([mia.hechos.length, deNadie.hechos.length], [6, 0]) ? ok('by person: hers alone') : fail(`by person it read ${JSON.stringify([mia.hechos.length, deNadie.hechos.length])}`);
const antes = read(H.KITCHEN_HISTORY, await historia(kitchen, fonda, { desde: dia(-12), hasta: dia(-9) }), H.paginaFrom);
if (antes) antes.hechos.length === 0 ? ok('days with nothing done have none of it') : fail(`other days read ${JSON.stringify(antes.hechos)}`);

for (const [who, token] of [['a neighbour', vecina], ['a signed-out caller', undefined]]) {
  const r = await historia(kitchen, token);
  r.body?.code === '42501' ? ok(`${who} reads none of it`) : fail(`${who} was answered ${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
}
console.log(`STATE ${JSON.stringify({ kitchen, token: vecina, id: JSON.parse(Buffer.from(vecina.split('.')[1], 'base64url').toString()).sub })}`);
process.exit(fails ? 1 : 0);
