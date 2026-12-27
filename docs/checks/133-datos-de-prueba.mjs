// Fills a LOCAL database with one kitchen, her menu, an offer that asks for a guisado and two neighbours, to open
// the menu and the reservation on a phone or an emulator (cards 129, 130, 131 and 133). A person runs it, no workflow:
//   supabase start && supabase db reset && node docs/checks/133-datos-de-prueba.mjs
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

const guisado = u();
const extras = u();
const grupo = (id, name, min_choices, max_choices, position, options) => ({ id, name, min_choices, max_choices, position, options: options.map(([n, extra_price]) => ({ id: u(), name: n, extra_price })) });
await llamar('/rest/v1/rpc/save_dishes', { p_workspace_id: negocio, p_changes: {
  groups: [
    grupo(guisado, 'Guisado', 1, 1, 0, [['Mole', '0.00'], ['Tinga', '0.00'], ['Rajas con crema y elote tierno', '0.00'], ['Arrachera', '25.00']]),
    grupo(extras, 'Extras', 0, 2, 1, [['Queso', '10.00'], ['Aguacate', '15.00']]),
  ],
  dishes: [
    { id: u(), name: 'Comida corrida', price: '90.00', position: 0, groups: [guisado, extras], sizes: [] },
    { id: u(), name: 'Enchiladas verdes', price: '85.00', position: 1, groups: [extras], sizes: [] },
    { id: u(), name: 'Agua de jamaica', price: '20.00', position: 2, groups: [], sizes: [] },
  ] } }, cocina.ficha);

const inicio = new Date(Math.floor(Date.now() / 9e5) * 9e5);
const oferta = u();
await llamar('/rest/v1/rpc/publish_listing_choosing', {
  p_id: oferta, p_location_id: lugar, p_pickup_start: inicio.toISOString(), p_pickup_end: new Date(+inicio + 3 * 36e5).toISOString(),
  p_lines: [{ name: 'Comida corrida', description: 'Sopa, arroz y guisado', tags: [], unit_price: '60.00', quantity: 5, surprise: false, usual_price: '120.00' }],
  p_choices: [{ line_no: 1, asks: 'Guisado', options: [{ name: 'Mole', quantity: 1 }, { name: 'Tinga', quantity: null }, { name: 'Rajas con crema y elote tierno', quantity: 1 }] }],
}, cocina.ficha);

const ana = await cuenta('Ana');
const beto = await cuenta('Beto');
for (const v of [ana, beto]) await llamar('/rest/v1/rpc/give_my_yes', {}, v.ficha);
const que = (await llamar('/rest/v1/rpc/offer_choices', { p_listing_id: oferta }, beto.ficha))[0].options;
const apartado = await llamar('/rest/v1/rpc/reserve_plate_choosing', {
  p_id: u(), p_listing_id: oferta, p_line_no: 1, p_pickup_at: new Date(+inicio + 9e5).toISOString(), p_payment: 'efectivo', p_eat: 'llevar',
  p_choice_id: que.find((q) => q.name.startsWith('Rajas')).id,
}, beto.ficha);

console.log(`Local API: ${API}\nPassword of the three: ${CLAVE}
Wera Cocina:            ${cocina.correo}
Wera (vecinos), Ana:    ${ana.correo}   (nothing reserved yet)
Wera (vecinos), Beto:   ${beto.correo}   (holds the only Rajas; pickup code ${apartado.code})
The offer: "Comida corrida", $60, pickup from now for three hours. Mole has 1 left, Tinga has no limit of its own, Rajas has run out.
A neighbour's phone needs a location near 19.4301, -99.1301.`);
