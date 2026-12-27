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
  if (hers) hers.seOfrecen === false && hers.pedidos.length === 3 ? ok("Wera's switch off: she still reads hers, told they are not offered") : fail(`hers with the switch off: ${JSON.stringify(hers).slice(0, 200)}`);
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

// Taken by the database's own names: taking one is not this file's.
const hace = (min) => new Date(Date.now() - min * 60_000);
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
const want = (o, rest) => ({ id: o.id, dia: hers.hoy, canal: o.channel, comer: o.eat, nombre: o.label ?? null, nota: o.note ?? null, estado: 'tomado', paraLas: o.due_at ?? null, tomadoEn: o.taken_at, listoEn: null, entregadoEn: null, tomadoPor: 'fonda', canceladoEn: null, canceladoPor: null, porque: null, ...rest });
const con = [
  ['with every field', a, want(todo, { total: 20500, renglones: [{ id: todo.lines[0].id, nombre: 'Chilaquiles', tamano: 'Grande', cantidad: 2, nota: 'Sin cebolla', total: 20500, cancelado: false, cambiado: false, porque: null, elecciones: [{ grupo: 'Salsa', nombre: 'Verdes', extra: 0 }, { grupo: 'Extras', nombre: 'Huevo', extra: 1250 }] }] })],
  ['with a dish alone', b, want(simple, { total: 2000, renglones: [{ id: simple.lines[0].id, nombre: 'Café', tamano: null, cantidad: 1, nota: null, total: 2000, cancelado: false, cambiado: false, porque: null, elecciones: [] }] })],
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
