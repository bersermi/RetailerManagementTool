// The body of `docs/checks/185-waste-contract.sh`: Wera Cocina's own `merma.ts` run against a real PostgREST. What it
// asserts is written there.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [file, supplies, recipes, api, key] = process.argv.slice(2);
const M = await import(pathToFileURL(file).href);
const I = await import(pathToFileURL(supplies).href);
const R = await import(pathToFileURL(recipes).href);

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
const kitchen = (await rpc('onboard_workspace', { p_display_name: 'Fonda Tirado', p_kind: 'cocina' }, fonda)).body;
if (typeof kitchen !== 'string') { fail('her kitchen could not be made'); process.exit(1); }
const hecho = (r, que) => { if (r.status !== 200) { fail(`${que}: ${JSON.stringify(r.body).slice(0, 200)}`); process.exit(1); } return r.body; };

const [queso, torta, chica, grande] = Array.from({ length: 4 }, () => randomUUID());
hecho(await rpc('save_dishes', {
  p_workspace_id: kitchen,
  p_changes: {
    categories: [], groups: [],
    dishes: [{ id: torta, category_id: null, name: 'Torta', description: null, photo_path: null, price: null, days: null, from_minute: null, to_minute: null, active: true, position: 0, sizes: [{ id: chica, name: 'Chica', price: '40.00' }, { id: grande, name: 'Grande', price: '60.00' }], groups: [] }],
    remove: { categories: [], groups: [], dishes: [] },
  },
}, fonda), 'her menu could not be made');
hecho(await rpc(I.SAVE_SUPPLIES, I.saveSuppliesArgs(kitchen, { insumos: [{ id: queso, nombre: 'Queso', unidad: 'kg', porCantidad: true, guardado: false }], minimos: [] }), fonda), 'her supplies could not be made');
hecho(await rpc(R.SAVE_RECIPES, R.saveRecipesArgs(kitchen, [{ id: grande, de: 'tamano', lleva: [{ insumo: queso, cantidad: 100, unidad: 'g' }] }]), fonda), 'her recipe could not be made');
const queda = async () => read(I.KITCHEN_SUPPLIES, await rpc(I.KITCHEN_SUPPLIES, I.kitchenSuppliesArgs(kitchen), fonda), I.insumosFrom)?.insumos[0]?.lugares[0];
const lugar = (await queda())?.lugar;
const ahora = new Date();
hecho(await rpc(I.MARK_SUPPLY, I.markSupplyArgs(kitchen, { id: randomUUID(), insumo: queso, lugar, dicho: { que: 'conteo', cantidad: 2, unidad: 'kg', porque: null } }, ahora, ahora), fonda), 'her count could not be made');

const lee = async (antesDe = null) => read(M.KITCHEN_WASTE, await rpc(M.KITCHEN_WASTE, M.kitchenWasteArgs(kitchen, antesDe), fonda), M.mermaFrom);
const guarda = (m, token = fonda, t = new Date()) => rpc(M.SAVE_WASTE, M.saveWasteArgs(kitchen, m, t, t), token);
const tira = (parte) => ({ id: randomUUID(), lugar, insumo: null, platillo: null, tamano: null, nombre: 'Queso', cantidad: null, unidad: null, porque: 'echado_a_perder', ...parte });
const dice = (m) => [m.insumo, m.platillo, m.tamano, m.nombre, m.cantidad, m.unidad, m.porque, m.desconto];

const nada = await lee();
if (nada) same(nada, { seOfrece: true, todo: true, merma: [], sigue: null }) ? ok('none yet: read by the app, empty and offered') : fail(`none yet read ${JSON.stringify(nada)}`);

const medio = tira({ insumo: queso, cantidad: 0.5, unidad: 'kg' });
const t = new Date();
const una = read(M.SAVE_WASTE, await guarda(medio, fonda, t), M.unaMermaFrom);
if (una) same(dice(una), [queso, null, null, 'Queso', 0.5, 'kg', 'echado_a_perder', true]) && una.quien !== undefined && una.sePuedeQuitar ? ok('a supply with its quantity: read back as it was written') : fail(`a supply with its quantity read ${JSON.stringify(dice(una))}`);
await guarda(medio, fonda, t);
let hay = (await queda())?.cantidad;
hay === 1.5 ? ok('⚠️ it is taken off what there is, and sent twice it is one') : fail(`what there is after it read ${hay}`);

const plato = read(M.SAVE_WASTE, await guarda(tira({ platillo: torta, tamano: grande, nombre: 'Torta Grande', cantidad: 3, porque: 'sobro' })), M.unaMermaFrom);
hay = (await queda())?.cantidad;
if (plato) same(dice(plato), [null, torta, grande, 'Torta Grande', 3, null, 'sobro', true]) && hay === 1.2 ? ok('⚠️ a dish of one size takes off what it takes by its recipe') : fail(`a dish read ${JSON.stringify([dice(plato), hay])}`);

const sola = read(M.SAVE_WASTE, await guarda(tira({ insumo: queso, porque: 'accidente' })), M.unaMermaFrom);
if (sola) same(dice(sola), [queso, null, null, 'Queso', null, null, 'accidente', false]) ? ok('⚠️ with no quantity nothing is made up, and it says that it took nothing off') : fail(`with no quantity read ${JSON.stringify(dice(sola))}`);

const quitada = read(M.CANCEL_WASTE, await rpc(M.CANCEL_WASTE, M.cancelWasteArgs(kitchen, medio.id), fonda), M.unaMermaFrom);
hay = (await queda())?.cantidad;
if (quitada) quitada.quitada?.en instanceof Date && quitada.sePuedeQuitar === false && hay === 1.7 ? ok('taken back, it stays, says so, and what it took is there again') : fail(`taken back read ${JSON.stringify([quitada.quitada, quitada.sePuedeQuitar, hay])}`);

// ⚠️ The words the queue knows a thing that never arrived by (`NO_LLEGO`, `@/api/cola`), as it has them.
const noLlego = new RegExp(/export const NO_LLEGO = \/(.*)\/;/.exec(readFileSync(new URL('../../../cocina/src/api/cola.ts', import.meta.url), 'utf8'))?.[1] ?? '$^');
const nunca = await rpc(M.CANCEL_WASTE, M.cancelWasteArgs(kitchen, randomUUID()), fonda);
nunca.body?.code === '42501' && noLlego.test(nunca.body.message) ? ok('one that never arrived has nothing to take back, in the words the queue knows') : fail(`one that never arrived read ${JSON.stringify(nunca)}`);

for (let n = 0; n < 30; n += 1) await guarda(tira({ insumo: queso, porque: 'otro' }));
const primera = await lee();
const segunda = primera?.sigue ? await lee(primera.sigue) : undefined;
if (primera) primera.merma.length === 30 && segunda?.merma.length === 3 && new Set([...primera.merma, ...segunda.merma].map((m) => m.id)).size === 33 ? ok('⚠️ the page after thirty begins where the last one ended') : fail(`the pages read ${primera.merma.length} and ${segunda?.merma.length}`);

const ajena = await guarda(tira({ insumo: queso }), vecina);
const sin = await guarda(tira({ insumo: queso }), null);
ajena.status === 403 && [401, 403].includes(sin.status) ? ok('a neighbour and a signed-out caller are refused') : fail(`a neighbour answered ${ajena.status}, signed out ${sin.status}`);

process.exit(fails === 0 ? 0 : 1);
