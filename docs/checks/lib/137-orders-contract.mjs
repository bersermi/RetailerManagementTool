// The body of `docs/checks/137-orders-contract.sh`: Wera Cocina's own `pedidos.ts` run against a real
// PostgREST. What it asserts is written there.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [file, api, key, final, step, state] = process.argv.slice(2);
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
/** An answer through one of the app's own readers, or a failure that says which function and why. */
function read(name, r, reader) {
  if (r.status !== 200) { fail(`${name} answered ${r.status}: ${JSON.stringify(r.body).slice(0, 200)}`); return undefined; }
  const leido = reader(r.body);
  if (leido === undefined) fail(`${name}: the app cannot read the answer`);
  return leido;
}
const orders = async (kitchen, dia, token) => read(P.KITCHEN_ORDERS, await rpc(P.KITCHEN_ORDERS, P.kitchenOrdersArgs(kitchen, dia), token), P.pedidosFrom);
const move = async (kitchen, id, estado, at, token) => read(`${P.SET_ORDER_STATE} to ${estado}`, await rpc(P.SET_ORDER_STATE, P.setOrderStateArgs(kitchen, id, estado, at), token), P.pedidoFrom);

if (step === 'off') {
  const { fonda, kitchen, id } = JSON.parse(state);
  const hers = await orders(kitchen, null, fonda);
  if (hers) hers.seOfrecen === false && hers.pedidos.length === 6 ? ok("Wera's switch off: she still reads hers, told they are not offered") : fail(`hers with the switch off: ${JSON.stringify(hers).slice(0, 200)}`);
  const dado = await move(kitchen, id, 'entregado', new Date(), fonda);
  if (dado) dado.estado === 'entregado' ? ok('and still hands one over') : fail(`handed over with the switch off: ${dado.estado}`);
  process.exit(fails ? 1 : 0);
}

const fonda = await signup('fonda');
const vecina = await signup('vecina');
const made = await rpc('onboard_workspace', { p_display_name: 'Fonda Pedidos', p_kind: 'cocina' }, fonda);
const kitchen = made.body;
if (typeof kitchen !== 'string') { fail(`her kitchen could not be made: ${JSON.stringify(made)}`); process.exit(1); }

const empty = await orders(kitchen, null, fonda);
if (empty) empty.seOfrecen && empty.pedidos.length === 0 ? ok(`no order yet: ${P.KITCHEN_ORDERS} read by the app, empty and offered`) : fail(`an empty list read ${JSON.stringify(empty)}`);

const place = (await fetch(`${api}/rest/v1/location?select=id&workspace_id=eq.${kitchen}`, { headers: { apikey: key, Authorization: `Bearer ${fonda}` } }).then((r) => r.json()))[0]?.id;
// Taken by the database's own names: taking one is not this file's.
// ⚠️ Never before her kitchen's midnight (Mexico City, UTC-6): just after it, ten minutes ago is yesterday's order.
const deHoy = (Date.now() - 6 * 3_600_000) % 86_400_000;
const hace = (min) => new Date(Date.now() - Math.min(min * 60_000, (deHoy * min) / 60));
const [tomado, para] = [hace(10), new Date(Date.now() + 30 * 60_000)];
const todo = { id: randomUUID(), channel: 'telefono', eat: 'llevar', label: 'Ana ☕', note: 'Toca el timbre', due_at: para.toISOString(), taken_at: tomado.toISOString(),
  lines: [{ id: randomUUID(), name: 'Chilaquiles', size: 'Grande', price: '90.00', quantity: 2, note: 'Sin cebolla',
    choices: [{ group: 'Salsa', name: 'Verdes', extra_price: '0.00' }, { group: 'Extras', name: 'Huevo', extra_price: '12.50' }] }] };
const simple = { id: randomUUID(), channel: 'mostrador', eat: 'aqui', taken_at: hace(5).toISOString(), lines: [{ id: randomUUID(), name: 'Café', price: '20.00', quantity: 1 }] };
for (const o of [todo, simple]) {
  const r = await rpc('take_order', { p_workspace_id: kitchen, p_order: o }, fonda);
  if (r.status !== 200) { fail(`an order could not be taken: ${JSON.stringify(r.body).slice(0, 200)}`); process.exit(1); }
}
const hers = await orders(kitchen, null, fonda);
if (!hers) process.exit(1);
const [a, b] = hers.pedidos;
const sinFolio = ({ folio, ...rest }) => rest;
const want = (o, rest) => ({ id: o.id, dia: hers.hoy, canal: o.channel, comer: o.eat, sentada: null, mesas: [], lugar: place, nombre: o.label ?? null, nota: o.note ?? null, estado: 'tomado', paraLas: o.due_at ?? null, tomadoEn: o.taken_at, listoEn: null, entregadoEn: null, tomadoPor: 'fonda', canceladoEn: null, canceladoPor: null, porque: null, total: rest.total, debe: rest.total, pagos: [], descuentos: [], promo: null, envio: null, renglones: rest.renglones });
const con = [
  ['with every field', a, want(todo, { total: 20500, renglones: [{ id: todo.lines[0].id, platillo: null, tamanoId: null, nombre: 'Chilaquiles', tamano: 'Grande', precio: 9000, cantidad: 2, nota: 'Sin cebolla', total: 20500, cancelado: false, cambiado: false, porque: null, elecciones: [{ opcion: null, grupo: 'Salsa', nombre: 'Verdes', extra: 0 }, { opcion: null, grupo: 'Extras', nombre: 'Huevo', extra: 1250 }], cubiertos: 0 }] })],
  ['with a dish alone', b, want(simple, { total: 2000, renglones: [{ id: simple.lines[0].id, platillo: null, tamanoId: null, nombre: 'Café', tamano: null, precio: 2000, cantidad: 1, nota: null, total: 2000, cancelado: false, cambiado: false, porque: null, elecciones: [], cubiertos: 0 }] })],
];
for (const [what, got, esperado] of con) {
  got && got.folio !== '' && same(sinFolio(got), esperado) ? ok(`an order ${what} is read as it was taken`) : fail(`an order ${what} was read ${JSON.stringify(got)}, taken ${JSON.stringify(esperado)}`);
}

const [t1, t2, t3] = [hace(4), hace(3), hace(2)];
await move(kitchen, todo.id, 'preparando', t1, fonda);
const listo = await move(kitchen, todo.id, 'listo', t3, fonda);
if (listo) listo.estado === 'listo' && same(listo.listoEn, t3) ? ok('a step is answered with the moment she tapped') : fail(`ready at ${t3.toISOString()} read ${JSON.stringify([listo.estado, listo.listoEn])}`);
const tarde = await move(kitchen, todo.id, 'preparando', t2, fonda);
if (tarde) tarde.estado === 'listo' ? ok('a tap made earlier and sent later moves nothing') : fail(`an earlier tap sent later moved it to ${tarde.estado}`);

// Cancelled by the database's own name (card 136): the app reads it, and says who and why.
const otro = { ...simple, id: randomUUID(), taken_at: hace(4).toISOString(), lines: [{ ...simple.lines[0], id: randomUUID() }] };
await rpc('take_order', { p_workspace_id: kitchen, p_order: otro }, fonda);
await rpc('cancel_order', { p_workspace_id: kitchen, p_order_id: otro.id, p_reason: 'Se fue', p_at: t3.toISOString() }, fonda);
const cancelado = (await orders(kitchen, null, fonda))?.pedidos.find((p) => p.id === otro.id);
cancelado?.estado === 'cancelado' && same([cancelado.canceladoEn, cancelado.canceladoPor, cancelado.porque], [t3, 'fonda', 'Se fue']) ? ok('a cancelled one says when, who and why') : fail(`a cancelled order read ${JSON.stringify(cancelado)}`);

// Cards 140 to 143: sold, charged and cancelled by the app's own calls, each sent twice as a lost reply would.
const nuevo = (parte) => ({ id: randomUUID(), folio: null, canal: 'mostrador', comer: 'llevar', nombre: 'Beto', nota: null, paraLas: null, en: hace(1).toISOString(),
  renglones: [{ id: randomUUID(), platillo: null, tamanoId: null, nombre: 'Comida', tamano: 'Chica', precio: 7050, cantidad: 2, nota: 'Sin sal', elecciones: [{ opcion: null, grupo: 'Extras', nombre: 'Queso', extra: 500 }] }], ...parte });
const [venta, sinSenal] = [nuevo({}), nuevo({ folio: 'B7', canal: 'telefono', nombre: null, paraLas: para.toISOString() })];
const vendida = async (n) => read(P.TAKE_ORDER, await rpc(P.TAKE_ORDER, P.takeOrderArgs(kitchen, n), fonda), P.pedidoFrom);
await vendida(venta);
const [v, s] = [await vendida(venta), await vendida(sinSenal)];
if (v && s) {
  const suma = P.totalDeRenglon(venta.renglones[0]);
  v.id === venta.id && v.nombre === 'Beto' && v.total === suma && v.debe === suma && v.renglones.length === 1 && v.renglones[0].elecciones[0].extra === 500 ? ok('a sale is taken as she made it, once, and all of it is owed') : fail(`a sale was read ${JSON.stringify(v)}`);
  s.folio === 'B7' && same(s.paraLas, para) ? ok("one taken with no signal keeps its phone's own number") : fail(`one taken with no signal read ${JSON.stringify([s.folio, s.paraLas])}`);
}
const pago = { id: randomUUID(), metodo: 'efectivo', monto: 10000, propina: 550, recibido: 20000, lineas: [{ id: venta.renglones[0].id, cantidad: 1 }] };
const paga = async (p) => read(P.PAY_ORDER, await rpc(P.PAY_ORDER, P.payOrderArgs(kitchen, venta.id, [p], new Date()), fonda), P.pedidoFrom);
await paga(pago);
const pagado = await paga(pago);
if (pagado) pagado.debe === 5100 && same(pagado.pagos, [{ id: pago.id, devuelve: null, metodo: 'efectivo', monto: 10000, propina: 550, recibido: 20000 }]) ? ok('a payment is counted once, its tip apart, and the rest is owed') : fail(`a payment was read ${JSON.stringify([pagado.debe, pagado.pagos])}`);
// Card 198: split by dish, the payment says what it covers.
if (pagado) pagado.renglones[0].cubiertos === 1 ? ok('and one of its two dishes is paid') : fail(`what it covers was read ${JSON.stringify(pagado.renglones[0])}`);
const debe = async () => read(P.KITCHEN_ORDERS_OWED, await rpc(P.KITCHEN_ORDERS_OWED, { p_workspace_id: kitchen }, fonda), (d) => P.porCobrarFrom(d, hers.hoy));
const antes = await debe();
const quitado = read(P.CANCEL_ORDER, await rpc(P.CANCEL_ORDER, P.cancelOrderArgs(kitchen, sinSenal.id, 'Lo anoté mal', new Date()), fonda), P.pedidoFrom);
const despues = await debe();
if (antes && quitado && despues) {
  const estan = (l) => [venta.id, sinSenal.id].map((id) => l.pedidos.some((p) => p.id === id));
  same([estan(antes), estan(despues), quitado.estado, quitado.debe, quitado.porque], [[true, true], [true, false], 'cancelado', 0, 'Lo anoté mal']) ? ok('what is still to charge holds both, and not the one she cancelled') : fail(`owed before ${JSON.stringify(estan(antes))}, after ${JSON.stringify(estan(despues))}, cancelled ${JSON.stringify([quitado.estado, quitado.debe, quitado.porque])}`);
}

// Cards 136 and 142: put right by the app's own calls, each sent twice too.
const dos = async (name, args) => { await rpc(name, args, fonda); return read(name, await rpc(name, args, fonda), P.pedidoFrom); };
const [viejo] = venta.renglones;
const queda = { ...viejo, id: randomUUID(), cantidad: 1 };
const menos = await dos(P.CHANGE_ORDER, P.changeOrderArgs(kitchen, venta.id, { agrega: [queda], quita: [{ id: viejo.id, porque: 'Ya no había', por: queda.id }] }, new Date()));
if (menos) same([menos.total, menos.debe, menos.renglones.map((r) => [r.cantidad, r.cancelado, r.cambiado, r.porque])], [7550, -2450, [[2, true, true, 'Ya no había'], [1, false, false, null]]]) ? ok('one of two taken off leaves the other in its place, and what was charged over it is to give back') : fail(`one taken off read ${JSON.stringify([menos.total, menos.debe, menos.renglones])}`);
const rebaja = { id: randomUUID(), monto: 1050, porque: 'Se tardó mucho', quita: false };
const rebajado = await dos(P.DISCOUNT_ORDER, P.discountOrderArgs(kitchen, venta.id, rebaja, new Date()));
if (rebajado) same([rebajado.total, rebajado.descuentos], [6500, [{ id: rebaja.id, monto: 1050, porque: 'Se tardó mucho', quitado: false }]]) ? ok('a discount is taken once, with why') : fail(`a discount was read ${JSON.stringify([rebajado.total, rebajado.descuentos])}`);
const devuelta = { id: randomUUID(), pago: pago.id, metodo: 'transferencia', monto: 3500, propina: 0, porque: 'Se tardó mucho' };
const cuadrado = await dos(P.REFUND_PAYMENT, P.refundPaymentArgs(kitchen, devuelta, new Date()));
if (cuadrado) cuadrado.debe === 0 && same(cuadrado.pagos[1], { id: devuelta.id, devuelve: pago.id, metodo: 'transferencia', monto: 3500, propina: 0, recibido: null }) ? ok('money given back is counted once, on the payment it came from') : fail(`a refund was read ${JSON.stringify([cuadrado.debe, cuadrado.pagos])}`);
// Card 206, `0137`: another phone that had not seen it is refused by the code the app says it for; one that had, is not.
const otra = async (visto) => (await rpc(P.DISCOUNT_ORDER, P.discountOrderArgs(kitchen, venta.id, { ...rebaja, id: randomUUID(), monto: 100, visto }, new Date()), fonda));
const ciega = await otra(0);
ciega.body?.code === P.YA_LE_DESCONTARON ? ok('⚠️ a discount given without having seen the other is refused, by its code') : fail(`a discount given blind answered ${ciega.status} ${JSON.stringify(ciega.body).slice(0, 120)}`);
const entera = await dos(P.DISCOUNT_ORDER, P.discountOrderArgs(kitchen, venta.id, { ...rebaja, quita: true }, new Date()));
if (entera) entera.total === 7550 && entera.descuentos[0]?.quitado === true ? ok('and a discount taken back counts for nothing') : fail(`a discount taken back read ${JSON.stringify([entera.total, entera.descuentos])}`);
const demas = await rpc(P.REFUND_PAYMENT, P.refundPaymentArgs(kitchen, { ...devuelta, id: randomUUID(), monto: 9000 }, new Date()), fonda);
demas.body?.code === 'TD037' ? ok('more than is left of a payment is refused, TD037') : fail(`more than is left answered ${JSON.stringify(demas.body)}`);

// Card 214: what it costs to take it to her door, said when it is taken and again after, by the app's own calls.
const lejos = nuevo({ canal: 'telefono', comer: 'domicilio', envio: { id: randomUUID(), costo: 3550, zona: 'Centro' } });
const porLlevar = await dos(P.TAKE_ORDER, P.takeOrderArgs(kitchen, lejos));
if (porLlevar) same([porLlevar.total, porLlevar.debe, porLlevar.envio], [15100 + 3550, 15100 + 3550, { costo: 3550, zona: 'Centro' }]) ? ok('delivering it is charged once, apart, with its area') : fail(`a delivery was read ${JSON.stringify([porLlevar.total, porLlevar.debe, porLlevar.envio])}`);
const porVer = await dos(P.SET_ORDER_DELIVERY, P.setOrderDeliveryArgs(kitchen, lejos.id, { id: randomUUID(), costo: null, zona: null }, new Date()));
if (porVer) same([porVer.total, porVer.envio], [15100, { costo: null, zona: null }]) ? ok('and said again, not known yet is never free') : fail(`a delivery said again read ${JSON.stringify([porVer.total, porVer.envio])}`);

const ayer = new Date(Date.parse(`${hers.hoy}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const deAyer = await orders(kitchen, ayer, fonda);
if (deAyer) deAyer.pedidos.length === 0 ? ok('the day before, asked for by itself, holds neither') : fail(`the day before holds ${deAyer.pedidos.length}`);

const ajeno = await rpc(P.SET_ORDER_STATE, P.setOrderStateArgs(kitchen, randomUUID(), 'listo', t3), fonda);
ajeno.body?.code === '42501' && new RegExp(final).test(ajeno.body?.message ?? '') ? ok('an order not at her kitchens is refused with the words the queue takes as final') : fail(`an order not hers answered ${JSON.stringify(ajeno.body)}, the queue reads 42501 /${final}/`);
for (const [who, token] of [['a neighbour', vecina], ['a signed-out caller', undefined]]) {
  const r = await rpc(P.KITCHEN_ORDERS, P.kitchenOrdersArgs(kitchen, null), token);
  r.body?.code === '42501' ? ok(`${who} reads none of them`) : fail(`${who} was answered ${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
}
console.log(`STATE ${JSON.stringify({ fonda, kitchen, id: todo.id })}`);
process.exit(fails ? 1 : 0);
