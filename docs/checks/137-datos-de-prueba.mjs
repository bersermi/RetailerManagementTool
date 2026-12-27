// Fills a LOCAL database with one kitchen that uses *Pedidos*, a menu to sell from, eight orders and three *apartados*, to open them on
// a phone or an emulator (cards 137 to 143). A person runs it, no workflow:
//   supabase start && supabase db reset && node docs/checks/137-datos-de-prueba.mjs
import { execFileSync } from 'node:child_process';
import { randomUUID as u } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '../..');
const env = execFileSync('supabase', ['status', '-o', 'env'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const valor = (n) => new RegExp(`^${n}="(.*)"$`, 'm').exec(env)?.[1];
const API = valor('API_URL');
const LLAVE = valor('PUBLISHABLE_KEY');
if (!API || !/^http:\/\/(127\.0\.0\.1|localhost):/.test(API)) throw new Error('only a local database: supabase start');
const CLAVE = 'prueba-local-1';

async function llamar(ruta, cuerpo, ficha, metodo = 'POST') {
  const r = await fetch(API + ruta, {
    method: metodo,
    headers: { apikey: LLAVE, 'content-type': 'application/json', prefer: 'return=representation', ...(ficha ? { authorization: `Bearer ${ficha}` } : {}) },
    ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${metodo} ${ruta}: ${r.status} ${texto}`);
  return texto === '' ? null : JSON.parse(texto);
}
const cuenta = async (nombre) => {
  const correo = `${nombre.toLowerCase()}-${Date.now()}@example.com`;
  const { access_token } = await llamar('/auth/v1/signup', { email: correo, password: CLAVE, data: { full_name: `${nombre} Prueba` } });
  return { correo, ficha: access_token };
};

const db = `supabase_db_${/^project_id\s*=\s*"(.*)"/m.exec(readFileSync(path.join(raiz, 'supabase/config.toml'), 'utf8'))[1]}`;
execFileSync('docker', ['exec', db, 'psql', '-U', 'postgres', '-qc', 'update servicio.feature_switch set is_on = true']);

const cocina = await cuenta('Cocina');
const negocio = await llamar('/rest/v1/rpc/onboard_workspace', { p_display_name: 'Cocina de prueba', p_prices_include_tax: true, p_location_name: null, p_kind: 'cocina' }, cocina.ficha);
const lugar = (await llamar(`/rest/v1/location?select=id&workspace_id=eq.${negocio}&limit=1`, undefined, cocina.ficha, 'GET'))[0].id;
await llamar(`/rest/v1/location?id=eq.${lugar}`, { street: 'Calle Uno', street_number: '1', colonia: 'Centro', city: 'Ciudad de México', postal_code: '06000', pin_lat: 19.43, pin_lng: -99.13 }, cocina.ficha, 'PATCH');

// Card 137: she uses *Pedidos*, with one order of yesterday never handed over and seven of today.
await llamar('/rest/v1/rpc/set_kitchen_features', { p_workspace_id: negocio, p_choices: { pedidos: 'on' } }, cocina.ficha);

// Cards 140 to 143: what she sells, one dish with sizes and options, one there is none of today.
const [comidas, bebidas, guisado, extras] = [u(), u(), u(), u()];
const opciones = (...de) => de.map(([name, extra_price]) => ({ id: u(), name, extra_price }));
const vende = (name, price, m = {}) => ({ id: u(), category_id: comidas, name, description: null, photo_path: null, price, days: null, from_minute: null, to_minute: null, active: true, sizes: [], groups: [], ...m });
const menu = [
  vende('Comida corrida', null, { description: 'Sopa, arroz, guisado y agua', sizes: [{ id: u(), name: 'Media', price: '70.00' }, { id: u(), name: 'Completa', price: '90.00' }], groups: [guisado, extras] }),
  ...[['Enchiladas verdes', '85.00'], ['Chilaquiles rojos con pollo y crema', '75.00'], ['Pozole', '95.00'], ['Torta de milanesa', '55.00'], ['Sopa de fideo', '35.00'], ['Quesadilla', '25.00']].map(([n, p]) => vende(n, p)),
  ...[['Agua de jamaica', '20.00'], ['Café de olla', '22.50'], ['Refresco', '25.00']].map(([n, p]) => vende(n, p, { category_id: bebidas })),
].map((d, position) => ({ ...d, position }));
await llamar('/rest/v1/rpc/save_dishes', { p_workspace_id: negocio, p_changes: {
  categories: [{ id: comidas, name: 'Comidas', position: 0 }, { id: bebidas, name: 'Bebidas', position: 1 }],
  groups: [
    { id: guisado, name: 'Guisado', min_choices: 1, max_choices: 1, position: 0, options: opciones(['Mole con pollo', '0.00'], ['Tinga', '0.00'], ['Rajas con crema y elote tierno', '0.00']) },
    { id: extras, name: 'Extras', min_choices: 0, max_choices: null, position: 1, options: opciones(['Aguacate', '15.00'], ['Huevo', '12.00']) },
  ],
  dishes: menu, remove: { categories: [], groups: [], dishes: [] },
} }, cocina.ficha);
await llamar('/rest/v1/rpc/set_dish_out', { p_workspace_id: negocio, p_what: 'platillo', p_id: menu[3].id, p_out: true, p_at: new Date().toISOString() }, cocina.ficha);

const plato = (name, price, quantity, mas = {}) => ({ id: u(), name, price, quantity, choices: [], ...mas });
const guiso = (name, extra_price = '0.00') => ({ group: 'Guisado', name, extra_price });
const pedidos = [
  [26 * 60, 'mostrador', 'llevar', 'Doña Lupe', null, [plato('Agua de jamaica', '20.00', 2)], null],
  [150, 'mostrador', 'aqui', null, 'entregado', [plato('Comida corrida', '90.00', 1, { choices: [guiso('Tinga')] })], null],
  [95, 'rappi', 'domicilio', null, 'entregado', [plato('Enchiladas verdes', '85.00', 2)], null],
  [48, 'telefono', 'llevar', 'Ana', 'listo', [plato('Comida corrida', '90.00', 2, { note: 'Una sin cebolla', choices: [guiso('Arrachera', '25.00'), { group: 'Extras', name: 'Aguacate', extra_price: '15.00' }] }), plato('Agua de jamaica', '20.00', 2, { size: 'Litro' })], 15],
  [30, 'mesa', 'aqui', 'Mesa 4', 'preparando', [plato('Enchiladas verdes', '85.00', 3), plato('Comida corrida', '90.00', 1, { choices: [guiso('Rajas con crema y elote tierno')] }), plato('Agua de jamaica', '20.00', 4)], null],
  [12, 'uber_eats', 'domicilio', null, null, [plato('Comida corrida', '90.00', 1, { choices: [guiso('Mole')] })], null],
  [4, 'telefono', 'llevar', 'Familia Hernández Villaseñor de la Torre', null, [plato('Comida corrida', '90.00', 5, { choices: [guiso('Mole')] })], 60],
  [1, 'mostrador', 'llevar', null, null, [plato('Agua de jamaica', '20.00', 1)], null],
];
for (const [hace, channel, eat, label, estado, lines, faltan] of pedidos) {
  const id = u();
  await llamar('/rest/v1/rpc/take_order', { p_workspace_id: negocio, p_order: { id, channel, eat, label, taken_at: new Date(Date.now() - hace * 6e4).toISOString(), due_at: faltan === null ? null : new Date(Date.now() + faltan * 6e4).toISOString(), even_if_out: true, lines } }, cocina.ficha);
  if (estado !== null) await llamar('/rest/v1/rpc/set_order_state', { p_workspace_id: negocio, p_order_id: id, p_state: estado, p_at: new Date(Date.now() - hace * 3e4).toISOString() }, cocina.ficha);
}

// Card 138: three *apartados*, one of them handed over.
const inicio = new Date(Math.floor(Date.now() / 9e5) * 9e5);
const oferta = u();
await llamar('/rest/v1/rpc/publish_listing', {
  p_id: oferta, p_location_id: lugar, p_pickup_start: inicio.toISOString(), p_pickup_end: new Date(+inicio + 3 * 36e5).toISOString(),
  p_lines: [{ name: 'Mole con arroz', description: 'Con tortillas', tags: [], unit_price: '65.00', quantity: 5, surprise: false, usual_price: '120.00' }],
}, cocina.ficha);
for (const [nombre, minutos, dado] of [['Ana', 30, false], ['Beto', 15, true], ['Carla', 90, false]]) {
  const vecino = await cuenta(nombre);
  await llamar('/rest/v1/rpc/give_my_yes', {}, vecino.ficha);
  const id = u();
  await llamar('/rest/v1/rpc/reserve_plate', { p_id: id, p_listing_id: oferta, p_line_no: 1, p_pickup_at: new Date(+inicio + minutos * 6e4).toISOString(), p_payment: 'efectivo', p_eat: 'llevar' }, vecino.ficha);
  if (dado) await llamar('/rest/v1/rpc/hand_over_reservation', { p_id: id }, cocina.ficha);
}

console.log(`Local API: ${API}\nWera Cocina: ${cocina.correo}\nPassword: ${CLAVE}`);
