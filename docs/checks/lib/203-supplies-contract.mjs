// The body of `docs/checks/203-supplies-contract.sh`: Wera Cocina's own `insumos.ts` run against a real PostgREST. What it
// asserts is written there.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const [file, api, key, final] = process.argv.slice(2);
const I = await import(pathToFileURL(file).href);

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
const kitchen = (await rpc('onboard_workspace', { p_display_name: 'Fonda Insumos', p_kind: 'cocina' }, fonda)).body;
const place = (await fetch(`${api}/rest/v1/location?select=id&workspace_id=eq.${kitchen}`, { headers: { apikey: key, Authorization: `Bearer ${fonda}` } }).then((r) => r.json()))[0]?.id;
if (typeof kitchen !== 'string' || !place) { fail('her kitchen could not be made'); process.exit(1); }

// ⚠️ In tenths of a second: a count from before she turned the quantity on is not taken for what there is.
const hace = (decimas) => new Date(Date.now() - decimas * 100);
const lee = async (token = fonda) => rpc(I.KITCHEN_SUPPLIES, I.kitchenSuppliesArgs(kitchen), token);
const suyos = async () => read(I.KITCHEN_SUPPLIES, await lee(), I.insumosFrom);
const guarda = (insumos, minimos = []) => rpc(I.SAVE_SUPPLIES, I.saveSuppliesArgs(kitchen, { insumos, minimos }), fonda);
const marca = (insumo, dicho, cuando = new Date(), ahora = new Date(), token = fonda, id = randomUUID()) => rpc(I.MARK_SUPPLY, I.markSupplyArgs(kitchen, { id, insumo, lugar: place, dicho }, cuando, ahora), token);
/** Sent twice, as a lost reply would. */
const dos = async (insumo, dicho, cuando, ahora) => {
  const id = randomUUID();
  await marca(insumo, dicho, cuando, ahora, fonda, id);
  return read(I.MARK_SUPPLY, await marca(insumo, dicho, cuando, ahora, fonda, id), I.insumoFrom);
};
const de = (i) => { const l = i?.lugares[0]; return [l?.estado, l?.cantidad, l?.real, l?.minimo, l?.faltaContar, l?.antes]; };
const cuanto = (que, cantidad, unidad, porque = null) => ({ que, cantidad, unidad, porque });

const nada = await suyos();
if (nada) same(nada, { seOfrece: true, cambia: true, compras: false, insumos: [] }) ? ok('none yet: read by the app, empty, offered, and hers to change') : fail(`none yet read ${JSON.stringify(nada)}`);

const aceite = { id: randomUUID(), nombre: 'Aceite', unidad: null, porCantidad: false, guardado: false };
const jitomate = { id: randomUUID(), nombre: 'Jitomate', unidad: 'kg', porCantidad: true, guardado: false };
const lista = read(I.SAVE_SUPPLIES, await guarda([jitomate, aceite], [{ insumo: jitomate.id, lugar: place, minimo: 1.5 }]), I.insumosFrom);
if (lista) {
  same([lista.insumos.map(({ lugares: _l, usadoEn: _u, ...i }) => i), lista.insumos.map(de)], [[aceite, jitomate], [[null, null, null, null, false, null], [null, null, null, 1.5, true, null]]])
    ? ok('her list, whole, with its minimum, by name') : fail(`her list read ${JSON.stringify(lista.insumos)}`);
}
const repetido = await guarda([{ ...aceite, id: randomUUID(), nombre: ' aceite ' }]);
repetido.body?.code === I.YA_HAY_UNO ? ok('the same name twice is refused by the code the app knows') : fail(`the same name twice answered ${JSON.stringify(repetido.body)}`);

const poco = await dos(aceite.id, { que: 'estado', estado: 'poco' });
if (poco) same([de(poco), poco.lugares[0].quien], [['poco', null, null, null, false, null], 'fonda']) ? ok('poco, in one tap, and who said it') : fail(`poco read ${JSON.stringify(poco)}`);

await new Promise((done) => setTimeout(done, 7000));
const primero = hace(40);
const contado = await dos(jitomate.id, cuanto('conteo', 3, 'kg'), primero);
if (contado) same(de(contado), ['hay', 3, 3, 1.5, false, null]) ? ok('counted once') : fail(`a count read ${JSON.stringify(contado)}`);
const sale = await dos(jitomate.id, cuanto('salida', 1750, 'g', 'Se usó'), hace(20));
if (sale) same(de(sale), ['poco', 1.25, 1.25, 1.5, false, null]) ? ok('what went out, in grams, comes off the kilos once, and there is little') : fail(`what went out read ${JSON.stringify(sale)}`);
const bajo = await dos(jitomate.id, cuanto('salida', 2, 'kg'), hace(15));
if (bajo) same(de(bajo), ['no_hay', 0, -0.75, 1.5, true, null]) ? ok('⚠️ below nothing it reads 0, says what it came to and asks for a count') : fail(`below nothing read ${JSON.stringify(bajo)}`);
const entra = await dos(jitomate.id, cuanto('entrada', 4, 'kg', 'Compra'), hace(10));
if (entra) same(de(entra), ['hay', 4, 4, 1.5, false, null]) ? ok('what came in after that is all there, never less') : fail(`what came in read ${JSON.stringify(entra)}`);

// ⚠️ Two hours fast, tapped before all of the above but the count.
const adelantado = await dos(jitomate.id, cuanto('conteo', 9, 'kg'), new Date(primero.getTime() + 100 + 7_200_000), new Date(Date.now() + 7_200_000));
if (adelantado) same(de(adelantado), ['hay', 9.25, 9.25, 1.5, false, null]) ? ok('⚠️ a count from a phone two hours wrong falls where it was made') : fail(`a wrong clock read ${JSON.stringify(adelantado)}`);
const antiguo = await dos(jitomate.id, cuanto('conteo', 50, 'kg'), hace(60));
if (antiguo) same(de(antiguo), ['hay', 9.25, 9.25, 1.5, false, null]) ? ok('⚠️ an older count that arrives later does not decide') : fail(`an older count read ${JSON.stringify(antiguo)}`);

const anotado = read(I.SUPPLY_MARKS, await rpc(I.SUPPLY_MARKS, I.supplyMarksArgs(kitchen, jitomate.id, place, null), fonda), I.anotadoFrom);
if (anotado) {
  const filas = anotado.anotado.map((a) => [a.que, a.cantidad, a.unidad, a.debia, a.porque, a.quien]);
  same([filas, anotado.sigue], [[['entrada', 4, 'kg', null, 'Compra', 'fonda'], ['salida', 2, 'kg', null, null, 'fonda'], ['salida', 1.75, 'kg', null, 'Se usó', 'fonda'], ['conteo', 9, 'kg', 3, null, 'fonda'], ['conteo', 3, 'kg', 50, null, 'fonda'], ['conteo', 50, 'kg', null, null, 'fonda']], null])
    ? ok('what was said of it, the latest first, each written once, with what there should have been') : fail(`what was said read ${JSON.stringify([filas, anotado.sigue])}`);
}

const nadie = await marca(randomUUID(), { que: 'estado', estado: 'hay' });
nadie.body?.code === '42501' && new RegExp(final).test(nadie.body.message) ? ok('a supply that is not hers is refused, and the queue knows it') : fail(`a supply that is not hers answered ${JSON.stringify(nadie.body)}`);
const otra = await marca(jitomate.id, cuanto('conteo', 3, 'pza'));
otra.body?.code === '22023' ? ok('a measure that is not its own is refused') : fail(`another measure answered ${JSON.stringify(otra.body)}`);
for (const [quien, token] of [['a neighbour', vecina], ['a signed-out caller', null]]) {
  const todas = [await lee(token), await marca(aceite.id, { que: 'estado', estado: 'hay' }, new Date(), new Date(), token), await rpc(I.SUPPLY_MARKS, I.supplyMarksArgs(kitchen, aceite.id, place, null), token), await rpc(I.SAVE_SUPPLIES, I.saveSuppliesArgs(kitchen, { insumos: [], minimos: [] }), token)];
  todas.every((r) => r.body?.code === '42501') ? ok(`${quien} is refused all four`) : fail(`${quien} was answered ${JSON.stringify(todas.map((r) => r.body)).slice(0, 300)}`);
}
process.exit(fails ? 1 : 0);
