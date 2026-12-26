// ============================================================================
// MAKES AN EXPORTED APP INSTALLABLE: `node instalable.cjs <dist-web> app|cocina`, run by
// `scripts/web/exportar.sh` after the export. It writes the page's words, the manifest, the icon,
// and `sw.js` with this build's own list of files.
//
// ⚠️ NONE OF IT LIVES IN AN APP'S FOLDER: a public folder there would be part of what Expo
// exports, and what Expo reads there moves the runtime (`plataforma-web.cjs`).
// ============================================================================
const { createHash } = require('node:crypto');
const { copyFileSync, readFileSync, readdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const NOMBRES = { app: 'Wera Tienda', cocina: 'Wera Cocina' };

const [, , destino, app] = process.argv;
const nombre = NOMBRES[app];
if (destino === undefined || nombre === undefined) throw new Error('usage: instalable.cjs <dist-web> app|cocina');
const raiz = path.join(__dirname, '..', '..');
const en = (archivo) => path.join(destino, archivo);

/** The app's own paper, so the window opens in it instead of flashing white. */
function fondo() {
  const paleta = readFileSync(path.join(raiz, app, 'src', 'theme', 'palette.ts'), 'utf8');
  const color = /\bfondo: '(#[0-9A-Fa-f]{6})'/.exec(paleta)?.[1];
  if (color === undefined) throw new Error(`instalable: no 'fondo' in ${app}/src/theme/palette.ts`);
  return color;
}

/** Replaces exactly once, or stops the build: a new Expo template must be read, not half changed. */
function cambiar(texto, antes, despues) {
  if (texto.split(antes).length !== 2) throw new Error(`instalable: index.html does not hold «${antes}» once`);
  return texto.replace(antes, () => despues);
}

const color = fondo();
copyFileSync(path.join(raiz, app, 'assets', 'images', 'icon.png'), en('icono.png'));
copyFileSync(path.join(__dirname, 'arranque.js'), en('arranque.js'));
writeFileSync(
  en('manifest.webmanifest'),
  JSON.stringify({
    id: '/',
    name: nombre,
    short_name: nombre,
    lang: 'es-MX',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: color,
    theme_color: color,
    icons: [{ src: '/icono.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' }],
  }),
);

let pagina = readFileSync(en('index.html'), 'utf8');
pagina = pagina.replace(/<html lang="[^"]*">/, '<html lang="es-MX">').replace(/<title>[^<]*<\/title>/, `<title>${nombre}</title>`);
pagina = cambiar(pagina, 'You need to enable JavaScript to run this app.', `Activa JavaScript en tu navegador para usar ${nombre}.`);
pagina = cambiar(
  pagina,
  '</head>',
  `  <meta name="theme-color" content="${color}" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="icon" type="image/png" href="/icono.png" />
    <link rel="apple-touch-icon" href="/icono.png" />
    <script src="/arranque.js"></script>
  </head>`,
);
writeFileSync(en('index.html'), pagina);

const archivos = readdirSync(destino, { recursive: true, withFileTypes: true })
  .filter((entrada) => entrada.isFile())
  .map((entrada) => `/${path.relative(destino, path.join(entrada.parentPath, entrada.name)).split(path.sep).join('/')}`)
  .filter((ruta) => ruta !== '/sw.js' && ruta !== '/metadata.json')
  .sort();
const huella = createHash('sha256');
for (const ruta of archivos) huella.update(ruta).update(readFileSync(en(ruta)));
const obrero = readFileSync(path.join(__dirname, 'sw.js'), 'utf8')
  .replace("'__VERSION__'", () => JSON.stringify(huella.digest('hex').slice(0, 16)))
  .replace('/* __ARCHIVOS__ */ []', () => JSON.stringify(archivos));
if (obrero.includes('__')) throw new Error('instalable: sw.js was not filled in');
writeFileSync(en('sw.js'), obrero);
