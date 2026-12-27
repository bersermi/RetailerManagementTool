// ============================================================================
// WHO HEARS A KITCHEN'S LIVE CHANNEL, AND WHO CAN SPEAK ON IT? Card wera-mx/pendientes#172, migration `0135`.
//
//   supabase start && node docs/checks/en-vivo-paredes.mjs [the folder of that local project]
//
// `supabase/tests/0135…` reads the policy inside the database. This asks the real server, over the wire, because it
// is that server, and not the database, that lets a device join, keeps it joined and passes a message on. No job of the
// checks starts Realtime, so ⚠️ run it by hand whenever `0135`'s policy, `my_workspaces` or Realtime's version changes.
//
// Every way in is tried, not only the app's: the channel private and public, by the socket and by HTTP, and joined with
// one door and spoken on by the other. ⚠️ Silence proves nothing by itself: each time nobody else must hear, her own
// device must.
// ============================================================================
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const { createClient } = createRequire(new URL('../../cocina/package.json', import.meta.url))('@supabase/supabase-js');
const env = execFileSync('supabase', ['status', '-o', 'env'], { cwd: process.argv[2] ?? process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const valor = (nombre) => new RegExp(`^${nombre}="(.*)"$`, 'm').exec(env)?.[1];
const [API, LLAVE, DB] = ['API_URL', 'PUBLISHABLE_KEY', 'DB_URL'].map(valor);
if (!API || !LLAVE || !/^http:\/\/(127\.0\.0\.1|localhost):/.test(API)) throw new Error('only against a local project: supabase start');
const puerto = new URL(DB).port;
const contenedor = execFileSync('docker', ['ps', '--filter', `publish=${puerto}`, '--format', '{{.Names}}'], { encoding: 'utf8' }).trim();
const sql = (q) => execFileSync('docker', ['exec', contenedor, 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim();
const espera = (ms) => new Promise((listo) => setTimeout(listo, ms));

const fallas = [];
let hechas = 0;
function revisa(que, bien, detalle = '') {
  hechas += 1;
  if (!bien) fallas.push(que);
  console.log(`${bien ? 'ok  ' : 'FALLA'} ${que}${detalle === '' ? '' : ` — ${detalle}`}`);
}

// ---- the people ----
async function persona(nombre) {
  const cliente = createClient(API, LLAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await cliente.auth.signUp({ email: `${nombre}-${randomUUID()}@example.com`, password: `prueba-${randomUUID()}` });
  if (error || !data.session) throw new Error(`${nombre}: ${error?.message ?? 'no session'}`);
  await cliente.realtime.setAuth(data.session.access_token);
  return { nombre, cliente, ficha: data.session.access_token, id: data.user.id };
}
const nadie = { nombre: 'sin sesión', cliente: createClient(API, LLAVE, { auth: { persistSession: false } }), ficha: null };
const cocina = async (p, nombre) => {
  const { data, error } = await p.cliente.rpc('onboard_workspace', { p_display_name: nombre, p_kind: 'cocina' });
  if (error) throw error;
  return data;
};
const [mari, tere, beto] = [await persona('mari'), await persona('tere'), await persona('beto')];
const suya = await cocina(mari, 'Cocina de Mari');
await cocina(tere, 'Cocina de Tere');
sql(`insert into public.workspace_member (workspace_id, user_id, role, display_name) values ('${suya}', '${beto.id}', 'staff', 'Beto');
     insert into public.member_location (member_id, location_id, workspace_id) select m.id, l.id, m.workspace_id from public.workspace_member m join public.location l on l.workspace_id = m.workspace_id where m.workspace_id = '${suya}' and m.user_id = '${beto.id}' on conflict do nothing`);
const antes = sql("select is_on from servicio.feature_switch where name = 'pedidos'");
sql("update servicio.feature_switch set is_on = true where name = 'pedidos'");
const TEMA = `cocina:${suya}`;

/** ⚠️ A connection of its own each time: one client gives back the channel it already has for a topic, whichever door. */
async function otraLinea(p) {
  const cliente = createClient(API, LLAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  if (p.ficha) await cliente.realtime.setAuth(p.ficha);
  return { ...p, cliente };
}

/** Joins as the app does, or by the other door; what it heard is kept with what it was told. */
function entra(p, privado) {
  const oido = [];
  const estados = [];
  const canal = p.cliente.channel(TEMA, { config: { private: privado, broadcast: { ack: true, self: false } } }).on('broadcast', { event: '*' }, (m) => oido.push(m.payload));
  const listo = new Promise((ya) => {
    canal.subscribe((estado, error) => {
      estados.push(`${estado}${error ? ` ${error.message}` : ''}`);
      ya(estado);
    });
    setTimeout(() => ya('sin respuesta'), 8_000);
  });
  return { p, canal, oido, estados, listo, sale: () => p.cliente.removeChannel(canal) };
}
const pedido = async () => {
  const { error } = await mari.cliente.rpc('take_order', { p_workspace_id: suya, p_order: { id: randomUUID(), channel: 'mostrador', eat: 'llevar', lines: [{ id: randomUUID(), name: 'Tamal', price: '20' }] } });
  if (error) throw error;
  await espera(1_500);
};
const porHttp = (p, privado) =>
  fetch(`${API}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: { apikey: LLAVE, 'content-type': 'application/json', ...(p.ficha ? { authorization: `Bearer ${p.ficha}` } : {}) },
    body: JSON.stringify({ messages: [{ topic: TEMA, event: 'cambio', payload: { que: 'falso', de: p.nombre }, private: privado }] }),
  }).then((r) => r.status);

try {
  const suyo = entra(mari, true);
  const ayuda = entra(beto, true);
  revisa('1 the owner and her helper join', (await suyo.listo) === 'SUBSCRIBED' && (await ayuda.listo) === 'SUBSCRIBED', [...suyo.estados, ...ayuda.estados].join(' | '));
  await pedido();
  revisa('2 an order is heard by both, and says only its kind', [suyo, ayuda].every((x) => x.oido.length === 1 && x.oido[0].que === 'pedidos'), JSON.stringify([suyo.oido, ayuda.oido]));

  // ---- others, by both doors ----
  for (const p of [tere, nadie]) {
    const dentro = entra(await otraLinea(p), true);
    const estado = await dentro.listo;
    revisa(`3 ${p.nombre}: the private channel is refused`, estado === 'CHANNEL_ERROR', dentro.estados.join(' | '));
    const fuera = entra(await otraLinea(p), false);
    const publico = await fuera.listo;
    if (publico === 'sin respuesta') throw new Error('the public door gave no answer: nothing was tried');
    const cuenta = suyo.oido.length;
    await pedido();
    revisa(`4 ${p.nombre}: hears nothing, by either door, while she does`, dentro.oido.length === 0 && fuera.oido.length === 0 && suyo.oido.length === cuenta + 1, `public door: ${publico}`);
    const oidos = suyo.oido.length + ayuda.oido.length;
    const dichos = [];
    for (const c of [dentro, fuera]) dichos.push(await c.canal.send({ type: 'broadcast', event: 'cambio', payload: { que: 'falso', de: p.nombre } }).catch((e) => e.message));
    dichos.push(await porHttp(p, true), await porHttp(p, false));
    await espera(1_500);
    revisa(`5 ${p.nombre}: whatever is said, by socket or HTTP, reaches nobody of the kitchen`, suyo.oido.length + ayuda.oido.length === oidos, dichos.join(', '));
    await dentro.sale();
    await fuera.sale();
  }

  // ---- those of the kitchen do not speak either ----
  let oidos = suyo.oido.length;
  const propio = [await ayuda.canal.send({ type: 'broadcast', event: 'cambio', payload: { que: 'falso', de: 'beto' } }), await porHttp(beto, true), await porHttp(mari, true)];
  await espera(1_500);
  revisa('6 nor does anybody of the kitchen announce: only the database', suyo.oido.length === oidos && !ayuda.oido.some((m) => m.que === 'falso'), propio.join(', '));

  // ---- taken off the team with the line open ----
  const { error } = await mari.cliente.from('workspace_member').update({ is_active: false }).eq('workspace_id', suya).eq('user_id', beto.id);
  if (error) throw error;
  revisa('7 he is off the team', sql(`select is_active from public.workspace_member where workspace_id = '${suya}' and user_id = '${beto.id}'`) === 'f');
  const otra = entra(await otraLinea(beto), true);
  revisa('8 he cannot join again, with the same session', (await otra.listo) === 'CHANNEL_ERROR', otra.estados.join(' | '));
  oidos = suyo.oido.length;
  let suyos = ayuda.oido.length;
  await pedido();
  const abierta = ayuda.oido.length - suyos;
  revisa('9 she still hears', suyo.oido.length === oidos + 1);
  console.log(`dato la línea que ya tenía abierta oyó ${abierta} aviso(s) después de quitarlo: ${JSON.stringify(ayuda.oido.slice(suyos))}`);
  revisa('10 what that line may still hear is the kind and no more', ayuda.oido.every((m) => Object.keys(m).filter((k) => k !== 'id').join() === 'que'));
  const { data: leido, error: porque } = await beto.cliente.rpc('kitchen_orders', { p_workspace_id: suya });
  revisa('11 and when he reads, the database refuses', leido === null && porque !== null, porque?.message ?? '');
  // His session renews within the hour, and the app hands the new one to the line.
  const { data: nueva } = await beto.cliente.auth.refreshSession();
  await beto.cliente.realtime.setAuth(nueva.session.access_token);
  await espera(2_500);
  suyos = ayuda.oido.length;
  oidos = suyo.oido.length;
  await pedido();
  revisa('12 from the moment his session renews, that line hears nothing', ayuda.oido.length === suyos && suyo.oido.length === oidos + 1, ayuda.estados.join(' | '));
} finally {
  sql(`update servicio.feature_switch set is_on = ${antes === 't'} where name = 'pedidos'`);
}
console.log(fallas.length === 0 ? `todas pasan: ${hechas}` : `${fallas.length} de ${hechas} FALLAN`);
process.exit(fallas.length === 0 ? 0 : 1);
