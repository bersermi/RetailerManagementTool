// ============================================================================
// DOES EVERY SCREEN OF THE COMPUTER'S VERSION OPEN? Card wera-mx/pendientes#46.
//
//   EXPO_PUBLIC_SUPABASE_URL=https://base.prueba EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<the local key> \
//     scripts/web/exportar.sh app        # or cocina; the build this reads
//   supabase start && node docs/checks/computadora.mjs app
//
// A suite imports no screen (`R2`), so nothing else can see a module that exists only on a phone
// reached from a page: that is a screen that opens blank, and only in a browser. This opens EVERY file
// under `src/app/`, wide and as narrow as a phone, signed in, against the local database, and goes red
// on an exception, an error in the console, a blank or unknown page, a box or a switch
// whose state no screen reader is told, a refusal by `_headers`' policy, or
// a page wider than its window. The list is the folder's, so a new screen is opened the day it is added.
//
// ⚠️ IT DOES NOT SAY A SCREEN IS RIGHT: a screen that sends a person elsewhere passes, and is printed
// with where it went. How one looks is a person's to say.
//
// `https://base.prueba` is no address: the browser's calls to it are handed to the local API, because
// the app refuses one that is not https.
// ============================================================================
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

const app = process.argv[2];
if (app !== 'app' && app !== 'cocina') {
  console.error('usage: node docs/checks/computadora.mjs app|cocina [dist-web]');
  process.exit(2);
}
const raiz = path.resolve(import.meta.dirname, '../..');
const carpeta = path.resolve(process.argv[3] ?? path.join(raiz, app, 'dist-web'));
const { chromium } = createRequire(process.env.PLAYWRIGHT_DESDE ?? path.join(process.execPath, '../../lib/node_modules/'))('playwright');

const BASE = 'https://base.prueba';
const CLAVE = 'prueba-computadora-1';
const ANCHOS = { computadora: 1366, angosta: 390 };
const A_LA_VEZ = 5;

const env = execFileSync('supabase', ['status', '-o', 'env'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const valor = (nombre) => new RegExp(`^${nombre}="(.*)"$`, 'm').exec(env)?.[1];
const API = valor('API_URL');
const LLAVE = valor('PUBLISHABLE_KEY');
if (!API || !LLAVE) throw new Error('the local database is not running: supabase start');

// ---- the person, her business and one row of each kind a screen asks for ----
async function llamar(ruta, cuerpo, ficha, metodo = 'POST') {
  const respuesta = await fetch(API + ruta, {
    method: metodo,
    headers: { apikey: LLAVE, 'content-type': 'application/json', prefer: 'return=representation', ...(ficha ? { authorization: `Bearer ${ficha}` } : {}) },
    ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
  });
  const texto = await respuesta.text();
  if (!respuesta.ok) throw new Error(`${metodo} ${ruta}: ${respuesta.status} ${texto}`);
  return texto === '' ? null : JSON.parse(texto);
}
const correo = `computadora-${Date.now()}@example.com`;
const { access_token: ficha } = await llamar('/auth/v1/signup', { email: correo, password: CLAVE });
const negocio = await llamar(
  '/rest/v1/rpc/onboard_workspace',
  { p_display_name: 'Prueba', p_prices_include_tax: true, p_location_name: null, ...(app === 'cocina' ? { p_kind: 'cocina' } : {}) },
  ficha,
);
const primero = async (tabla) => (await llamar(`/rest/v1/${tabla}?select=id&workspace_id=eq.${negocio}&limit=1`, undefined, ficha, 'GET'))[0]?.id;
const ids = {};
if (app === 'app') {
  ids.proveedor = await primero('provider');
} else {
  const contenedor = `supabase_db_${/^project_id\s*=\s*"(.*)"/m.exec(readFileSync(path.join(raiz, 'supabase/config.toml'), 'utf8'))[1]}`;
  // Dark services are not drawn at all, and only the owner of the database turns one on.
  execFileSync('docker', ['exec', contenedor, 'psql', '-U', 'postgres', '-qc', 'update servicio.feature_switch set is_on = true']);
  const lugar = await primero('location');
  await llamar(
    `/rest/v1/location?id=eq.${lugar}`,
    { street: 'Calle Uno', street_number: '1', colonia: 'Centro', city: 'Ciudad de México', postal_code: '06000', pin_lat: 19.43, pin_lng: -99.13 },
    ficha,
    'PATCH',
  );
}

// ---- the screens, from the folder ----
function pantallas(carpetaDe) {
  return readdirSync(carpetaDe, { recursive: true, encoding: 'utf8' })
    .filter((archivo) => archivo.endsWith('.tsx') && !/(^|\/)[_+]|\.web\.tsx$/.test(archivo))
    .map((archivo) => archivo.replace(/\.tsx$/, '').replace(/\([^)]*\)\//g, '').replace(/(^|\/)index$/, ''))
    .map((ruta) => ruta.replace(/^(\w+)\/\[id\]/, (todo, de) => `${de}/${ids[de] ?? randomUUID()}`).replace(/\[servicio\]/, 'tarjeta').replace(/\[[^\]]+\]/g, () => randomUUID()))
    .sort();
}
const rutas = pantallas(path.join(raiz, app, 'src/app'));
if (rutas.length < 15) throw new Error(`only ${rutas.length} screens were found under ${app}/src/app: this read almost nothing`);

// ---- the site, with the host's own headers and its rule for an address with no file ----
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const encabezados = Object.fromEntries(
  readFileSync(path.join(carpeta, '_headers'), 'utf8').split('\n').filter((linea) => linea.startsWith('  ')).map((linea) => {
    const corte = linea.indexOf(':');
    return [linea.slice(0, corte).trim(), linea.slice(corte + 1).trim()];
  }),
);
if (!encabezados['Content-Security-Policy']?.includes(BASE)) throw new Error(`${carpeta} was not built for ${BASE}: see how to run this, above`);
const sitio = http.createServer((pedido, respuesta) => {
  let archivo = path.join(carpeta, decodeURIComponent(new URL(pedido.url, 'http://x').pathname));
  if (!archivo.startsWith(carpeta) || !existsSync(archivo) || statSync(archivo).isDirectory()) archivo = path.join(carpeta, 'index.html');
  respuesta.writeHead(200, { ...encabezados, 'content-type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream' });
  respuesta.end(readFileSync(archivo));
});
await new Promise((listo) => sitio.listen(0, '127.0.0.1', listo));
const sitioEn = `http://localhost:${sitio.address().port}`;

const navegador = await chromium.launch();
async function ventana(ancho, sesion) {
  const contexto = await navegador.newContext({
    viewport: { width: ancho, height: 800 },
    locale: 'es-MX',
    timezoneId: 'America/Mexico_City',
    // The worker keeps files between screens and hides what the page itself asked for.
    serviceWorkers: 'block',
    ...(sesion ? { storageState: sesion } : {}),
  });
  await contexto.route(`${BASE}/**`, async (ruta) => {
    const pedido = ruta.request();
    const abierto = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
    if (pedido.method() === 'OPTIONS') return ruta.fulfill({ status: 204, headers: abierto });
    try {
      const respuesta = await ruta.fetch({ url: pedido.url().replace(BASE, API) });
      return await ruta.fulfill({ response: respuesta, headers: { ...respuesta.headers(), ...abierto } });
    } catch {
      return ruta.abort().catch(() => {});
    }
  });
  // The live line (card 172) opens and says nothing: here there is no Realtime, and a screen must not need it.
  await contexto.routeWebSocket((url) => url.href.startsWith(BASE.replace('https', 'wss')), () => {});
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', (error) => errores.push(`exception: ${error.message}`));
  pagina.on('console', (mensaje) => {
    // A refusal from the database is the screen's to answer; the rest of what a page calls an error is ours.
    if (mensaje.type() === 'error' && !mensaje.text().startsWith('Failed to load resource')) errores.push(`console: ${mensaje.text()}`);
  });
  return { contexto, pagina, errores };
}

/** What a screen says: its words and the names of its buttons (*Tu semana* with no sales is only its ✕). */
const palabras = (pagina) =>
  pagina.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll('[aria-label]')].map((una) => una.getAttribute('aria-label'))].join(' '));

/** The page's words once they stop changing, so a screen is read after its data and not before. */
async function texto(pagina) {
  let antes = '';
  let iguales = 0;
  for (let vez = 0; vez < 40 && iguales < 4; vez += 1) {
    await pagina.waitForTimeout(250);
    const ahora = (await palabras(pagina)).replace(/\s+/g, ' ').trim();
    iguales = ahora !== '' && ahora === antes ? iguales + 1 : 0;
    antes = ahora;
  }
  return antes;
}

// ---- signing in, through the app's own screen ----
const entrada = await ventana(ANCHOS.computadora);
await entrada.pagina.goto(`${sitioEn}/entrar?cuenta=tengo`);
await texto(entrada.pagina);
await entrada.pagina.locator('input').nth(0).fill(correo);
await entrada.pagina.locator('input').nth(1).fill(CLAVE);
await entrada.pagina.getByRole('button', { name: 'Entrar', exact: true }).last().click();
await entrada.pagina.waitForURL((url) => !url.pathname.startsWith('/entrar'), { timeout: 20_000 });
await texto(entrada.pagina);
const sesion = await entrada.contexto.storageState();
let fallas = entrada.errores.map((error) => `entrar: ${error}`);
await entrada.contexto.close();

// ---- every screen, at both widths ----
const pendientes = Object.entries(ANCHOS).flatMap(([nombre, ancho]) => rutas.map((ruta) => ({ nombre, ancho, ruta })));
const total = pendientes.length;
let abiertas = 0;
await Promise.all(
  Array.from({ length: A_LA_VEZ }, async () => {
    for (let una = pendientes.shift(); una !== undefined; una = pendientes.shift()) {
      const { contexto, pagina, errores } = await ventana(una.ancho, sesion);
      const donde = `/${una.ruta} (${una.nombre})`;
      try {
        await pagina.goto(`${sitioEn}/${una.ruta}`);
        const dice = await texto(pagina);
        if (dice === '') errores.push('it opened blank');
        if (/Unmatched Route|Something went wrong/i.test(dice)) errores.push('the app does not know this address');
        const sobra = await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (sobra > 1) errores.push(`the page is ${sobra} px wider than its window`);
        // React Native Web drops `accessibilityState`: `lib/lectores.web.ts` is what puts it back.
        const mudos = await pagina.locator('[role=checkbox], [role=switch], [role=radio]').evaluateAll((unos) => unos.filter((uno) => !uno.hasAttribute('aria-checked')).map((uno) => uno.getAttribute('aria-label') ?? uno.textContent));
        if (mudos.length > 0) errores.push(`a screen reader is not told the state of: ${mudos.join(', ')}`);
        const quedo = new URL(pagina.url()).pathname;
        console.log(`  ${errores.length === 0 ? 'ok   ' : 'FALLA'} ${donde}${quedo === `/${una.ruta}` ? '' : ` → ${quedo}`}`);
        abiertas += 1;
      } catch (error) {
        errores.push(error.message.split('\n')[0]);
      }
      fallas.push(...errores.map((error) => `${donde}: ${error.slice(0, 400)}`));
      await contexto.close();
    }
  }),
);
await navegador.close();
sitio.close();

fallas = [...new Set(fallas)];
if (fallas.length > 0 || abiertas !== total) {
  console.log(`\nFAIL: ${fallas.length} problem(s) in ${app}, ${abiertas} of ${total} openings read`);
  for (const falla of fallas) console.log(`  ${falla}`);
  process.exit(1);
}
console.log(`\nall ${rutas.length} screens of ${app} opened at both widths`);
